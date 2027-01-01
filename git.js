import {execFile,spawn} from 'node:child_process'
import {promisify} from 'node:util'
import {lstat, realpath, open, unlink, readFile} from 'node:fs/promises'
import {resolve, relative, sep, posix} from 'node:path'
import {createHash} from 'node:crypto'

const exec = promisify(execFile)
const locks = new Set()
// Worktree writes touch multiple canonical roots, sometimes including a new path.
export async function withGitLocks(paths,fn) {
  const roots = new Set(paths)
  for (const root of roots) if (locks.has(root)) throw Error('Git busy')
  for (const root of roots) locks.add(root)
  try { return await fn() } finally { for (const root of roots) locks.delete(root) }
}
const inspect = new Set(['status','branches','history','fileHistory','diff','show','commitFiles','commitInfo','stagedPatch','worktreePatch','remoteInfo','remoteList','branchDiff','conflictText','reviewPatch'])
const guarded = new Set(['checkDivergence','rebasePush','remoteSave','remoteRemove','pushTag','amend','reset','undoCommit','commitPush','stageHunk','discardHunk','revertCommit','rename','deleteBranch','deleteRemote','deleteTag','abortMerge','apply','drop','clear','restore','revert','revertAll','deleteUntracked','ignore'])
const lines = s => s.split('\n').filter(Boolean)
const check = (ok, message) => { if (!ok) throw Error(message) }
const isHash = x => typeof x === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(x)
const contains = (files,path) => files.some(f => f.path === path)
const stale = '仓库状态发生变化，请刷新后重新确认。'
const validRemoteName = name => typeof name==='string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)
const validUsername = name => typeof name==='string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(name)
function providerFor(address){
  if(!address)return 'custom'
  try{
    const host=address.includes('://')?new URL(address).hostname:(/^git@([^:]+):/.exec(address)?.[1]||'')
    if(host==='github.com')return 'github'
    if(host==='gitee.com')return 'gitee'
    if(host==='gitlab.com')return 'gitlab'
    if(host==='bitbucket.org')return 'bitbucket'
    return 'custom'
  }catch{return 'custom'}
}

// Only display addresses that would also be accepted as new input. Never
// return embedded HTTP credentials, query parameters or local paths to the UI.
function publicAddress(value) {
  if(typeof value!=='string'||value.length>2048||/[\s\x00-\x1f\x7f\\?#%]/.test(value))return ''
  const scp=/^git@([a-z0-9][a-z0-9.-]*):([^/:].*)$/i.exec(value)
  let path
  if(scp)path=scp[2]
  else {
    if(!/^(?:https:\/\/|ssh:\/\/(?:git@)?)[a-z0-9][a-z0-9.-]*(?::\d+)?\//i.test(value))return ''
    try {new URL(value)}catch{return ''}
    path=value.slice(value.indexOf('/',value.indexOf('://')+3)+1)
  }
  return path.replace(/\/$/,'').split('/').every(p=>p!=='.'&&p!=='..'&&/^[\p{L}\p{N}._~-]+$/u.test(p))?value:''
}

// Treat Git paths as literal names, never glob/pathspec syntax or filesystem authority.
function safePath(root,path) {
  check(typeof path==='string' && !/[\0\r\n\\\uFFFD]/.test(path) &&
    !path.split('/').some(x=>!x || x==='.' || x==='..' || /^\.git$/i.test(x)) &&
    !(process.platform==='win32' && (path.includes(':') || /[ .](?:\/|$)/.test(path))), 'Invalid file name')
  const file = resolve(root,path)
  check(relative(root,file)===path.split('/').join(sep),'Invalid path')
  return file
}

async function info(file) {
  try {return await lstat(file,{bigint:true})} catch(e) {
    if (e.code==='ENOENT' || e.code==='ENOTDIR') return null
    throw e
  }
}

function stamp(stat) {
  return stat && [stat.dev,stat.ino,stat.mode,stat.size,stat.mtimeNs,stat.ctimeNs].join(':')
}

async function regular(root,path) {
  const file = safePath(root,path)
  const stat = await info(file)
  check(stat?.isFile() && relative(root,await realpath(file))===path.split('/').join(sep),'Expected a regular file inside repository')
  return {file,stat}
}

async function appendIgnore(root,path,mode,expected) {
  const escape = name => name.replace(/[!#?*\[\]\\ ]/g,'\\$&')
  let rule
  if (mode==='extension') {
    const ext = posix.extname(path)
    check(ext.length>1,'No file extension')
    rule = '*'+escape(ext)
  } else if (mode==='directory') {
    check(path.includes('/'),'Cannot ignore repository root')
    rule = '/'+escape(posix.dirname(path))+'/'
  } else {
    check(mode==='file','Invalid ignore mode')
    rule = '/'+escape(path)
  }
  const file = safePath(root,'.gitignore')
  const before = await info(file)
  check(stamp(before)===expected,stale)
  if (before) check(before.isFile() && before.nlink===1n && before.size<=2097152n,'Unsafe or oversized .gitignore')
  const fd = await open(file,before?'r+':'wx+')
  try {
    const stat = await fd.stat({bigint:true})
    check(stat.isFile() && stat.nlink===1n && (!before || stamp(stat)===stamp(before)) && relative(root,await realpath(file))==='.gitignore',stale)
    const text = await fd.readFile('utf8')
    check(!text.includes('\0'),'Binary .gitignore')
    const eol = text.includes('\r\n')?'\r\n':'\n'
    if (!text.split(/\r?\n/).includes(rule)) {
      check(stamp(await fd.stat({bigint:true}))===stamp(stat),stale)
      await fd.writeFile((text && !text.endsWith('\n')?eol:'')+rule+eol)
    }
    return rule
  } finally {await fd.close()}
}

function parse(raw) {
  const state = {staged:[], modified:[], untracked:[], conflict:[], ahead:0, behind:0}
  for (const row of raw.split('\0')) {
    if (!row) continue
    if (row.startsWith('# branch.')) {
      const [key,a,b] = row.slice(9).split(' ')
      if (key === 'head') state.branch = a
      if (key === 'oid') state.head = a
      if (key === 'upstream') state.upstream = a
      if (key === 'ab') {state.ahead = Number(a); state.behind = -Number(b)}
    } else if (row.startsWith('? ')) state.untracked.push({code:'?', path:row.slice(2)})
    else {
      const conflict = row.startsWith('u ')
      check(conflict || row.startsWith('1 '), 'Unknown Git status format')
      const path = row.split(' ').slice(conflict ? 10 : 8).join(' ')
      if (conflict) state.conflict.push({code:row.slice(2,4),path})
      else {
        if (row[2] !== '.') state.staged.push({code:row[2],path})
        if (row[3] !== '.') state.modified.push({code:row[3],path})
      }
    }
  }
  return state
}

export async function operate(cwd, request, signal) {
  const {action, path, value, staged, mode, hash, snapshot, includeUntracked,ignoreWhitespace,remote,username} = request
  const root = await realpath(cwd)
  check(username===undefined || validUsername(username),'Invalid account username')
  const write = !inspect.has(action)
  check(!locks.has(root), 'Git busy')
  if (write) locks.add(root)
  const gitEnv={...process.env,LC_ALL:'C',GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never',GIT_OPTIONAL_LOCKS:'0',GIT_MERGE_AUTOEDIT:'no'}
  async function git(...args) {
    try {
      // Git stash internally uses pathspec magic to remove saved files. No user
      // file names are passed to stash; forcing literal paths breaks stash -u.
      const flags = args[0]==='stash' ? [] : ['--literal-pathspecs']
      const account=['push','fetch','pull','ls-remote'].includes(args[0])&&username?['-c','credential.username='+username]:[]
      const diffConfig=args[0]==='diff'?['-c','diff.suppressBlankEmpty=false']:[]
      const result = await exec('git',[...flags,'-c','core.quotepath=false',...diffConfig,...account,...args],{
        cwd:root, signal, windowsHide:true, timeout:60000, maxBuffer:4*1024*1024,
        env:gitEnv
      })
      return result.stdout
    } catch(e) {
      if(args[0]==='config'&&(args.includes('--get-all')||args.includes('--get'))&&e.code===1)return ''
      if (args[0]==='diff' && args.includes('--no-index') && e.code === 1 && e.stdout) return e.stdout
      if (args[0]==='merge-base' && e.code===1) throw Error(args.includes('--is-ancestor')?'分支尚未合入当前分支，不能删除。':'找不到共同祖先，请检查分支或浅克隆历史。')
      const detail=e.stderr || e.stdout || (e.code!==undefined?`Git 命令执行失败（退出码 ${e.code}）`:'Git failed')
      throw Error(detail.replace(/(https?:\/\/)[^/\s]+@/gi,'$1***@').slice(0,2000))
    }
  }
  function applyPatch(input,{reverse=false,cached=true}={}){
    return new Promise((resolve,reject)=>{
      const child=spawn('git',['apply',...(cached?['--cached']:[]),'--whitespace=nowarn',...(reverse?['--reverse']:[]),'-'],{
        cwd:root,env:gitEnv,windowsHide:true,stdio:['pipe','pipe','pipe'],signal,
      })
      let stderr='',done=false
      const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);error?reject(error):resolve(value)}
      const timer=setTimeout(()=>{try{child.kill()}catch{}finish(Error('应用差异超时，请刷新后重试。'))},60000)
      child.stderr.setEncoding('utf8').on('data',chunk=>{if(stderr.length<8192)stderr+=chunk})
      child.on('error',e=>finish(e))
      child.on('close',code=>finish(code===0?null:Error((stderr||'无法应用差异，请刷新后重试。').replace(/(https?:\/\/)[^/\s]+@/gi,'$1***@').slice(0,2000)),code===0?'':undefined))
      child.stdin.end(input)
    })
  }
  async function run() {
    let top
    try {top = (await git('rev-parse','--show-toplevel')).trimEnd()}
    catch(e) {
      if (!e.message.includes('not a git repository')) throw e
      if (action === 'status') return {root,empty:true}
      if (action === 'init') {
        // Read the user's configured default branch without ever writing global
        // configuration; fall back to main only when it is not set.
        const configured = (await git('config','--global','--get','init.defaultBranch')).trim()
        if (!configured) return git('init','-b','main')
        let valid = false
        if (!configured.startsWith('-') && !configured.includes('@{') && !/[\x00-\x1f\x7f]/.test(configured)) {
          try { await git('check-ref-format','--branch',configured); valid = true } catch {}
        }
        check(valid, '全局 init.defaultBranch 不是有效的分支名称，请在 Git 通用设置中修正或取消该配置。')
        return git('init','-b',configured)
      }
      throw e
    }
    check(relative(root,await realpath(top)) === '', `Open repository root: ${top}`)
    const rawStatus = () => git('status','--porcelain=v2','--branch','--no-renames','-z','-uall')
    const refs = async () => lines(await git('for-each-ref','--format=%(refname)','refs/heads','refs/remotes','refs/tags'))
    const patch = ['--no-color','--no-ext-diff','--no-textconv']
    // Reviewed coordinates and the displayed tracked diff must use the same
    // unambiguous headers and line markers regardless of local diff preferences.
    const unified = [...patch,'--no-relative','--no-renames','--word-diff=none','--src-prefix=a/','--dst-prefix=b/',
      '--output-indicator-new=+','--output-indicator-old=-','--output-indicator-context= ','--unified=3']
    const stamps = new Map()
    let refRows = []
    async function capture() {
      const [raw,all,remote,stash,mergeFile] = await Promise.all([
        rawStatus(),git('for-each-ref','--format=%(refname)%09%(objectname)%09%(upstream)%09%(symref)%09%(upstream:remotename)%09%(upstream:remoteref)','refs/heads','refs/remotes','refs/tags'),
        git('remote','-v'),git('stash','list','--format=%H %gd %s'),git('rev-parse','--git-path','MERGE_HEAD')
      ])
      const s = parse(raw)
      refRows = lines(all).map(x=>x.split('\t'))
      const merging = await info(resolve(root,mergeFile.trimEnd()))
      const digest = createHash('sha256').update(JSON.stringify([root,raw,all,remote,stash,stamp(merging)]))
      const paths = [...new Set(['.gitignore',...s.staged.concat(s.modified,s.conflict,s.untracked).map(f=>f.path)])]
      // Bound concurrent stat calls for large workspaces. Do not follow symlinks.
      for (let i=0;i<paths.length;i+=64) {
        signal?.throwIfAborted()
        const batch = paths.slice(i,i+64)
        const stats = await Promise.all(batch.map(p=>{
          let file
          try {file=safePath(root,p)} catch {return null}
          return info(file)
        }))
        stats.forEach((stat,j)=>{stamps.set(batch[j],stamp(stat));digest.update(JSON.stringify([batch[j],stamp(stat)]))})
      }
      return {...s,root,merging:!!merging,snapshot:digest.digest('hex'),
        remotes:[...new Set(lines(remote).map(x=>x.split('\t')[0]))],
        stashes:lines(stash).map(x=>x.slice(x.indexOf(' ')+1))}
    }
    const mustCheck = guarded.has(action) || (write && (mode!==undefined || hash!==undefined || includeUntracked))
    if (mustCheck) check(typeof snapshot==='string',stale)
    const state = action==='status' || action==='branchDiff' || action==='remoteInfo' || action==='remoteList' || (write && snapshot!==undefined) ? await capture() : null
    if (write && snapshot!==undefined) check(state.snapshot===snapshot,stale)
    const status = async () => state || parse(await rawStatus())
    if (action==='conflictText') {
      const s=await status()
      check(contains(s.conflict,path),'文件不再处于冲突状态，请刷新。')
      const {file,stat}=await regular(root,path)
      check(stat.nlink===1n && stat.size<=32768n,'仅支持不超过 32 KiB 的普通文本冲突文件。')
      const handle=await open(file,'r')
      try {
        const opened=await handle.stat({bigint:true})
        check(opened.isFile()&&stamp(opened)===stamp(stat)&&relative(root,await realpath(file))===path.split('/').join(sep),stale)
        const buffer=Buffer.alloc(32769)
        const {bytesRead}=await handle.read(buffer,0,buffer.length,0)
        check(bytesRead===Number(stat.size)&&stamp(await handle.stat({bigint:true}))===stamp(stat),stale)
        let text
        try {text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buffer.subarray(0,bytesRead))}
        catch {throw Error('仅支持 UTF-8 文本冲突文件。')}
        check(!text.includes('\0'),'仅支持 UTF-8 文本冲突文件。')
        return text
      } finally {await handle.close()}
    }
    if(action==='reviewPatch')return git('diff',...unified,'--diff-filter=ACDMRT','--ignore-submodules=all',...(staged?['--cached']:[]),'--')
    // Use the same target for display and push. An untracked branch publishes
    // to origin, even if the repository contains some other remote.
    function destination(s) {
      const row=refRows.find(([ref])=>ref==='refs/heads/'+s.branch)
      const remote=s.upstream?row?.[4]:'origin'
      const ref=s.upstream?row?.[5]:'refs/heads/'+s.branch
      check(remote&&remote!=='.'&&!remote.startsWith('-')&&/^[a-z0-9_./-]+$/i.test(remote)&&ref?.startsWith('refs/heads/'),'当前分支没有可配置的远程目标。')
      return {remote,ref}
    }
    async function remoteInfo(){
      const {remote,ref}=destination(state)
      const exists=state.remotes.includes(remote)
      if(!exists)return {remote,ref,exists,address:'',pushOnly:false,multiple:false}
      const [urls,pushUrls]=await Promise.all(['url','pushurl'].map(async key=>{
        const values=await git('config','--null','--get-all',`remote.${remote}.${key}`)
        return values?values.split('\0').slice(0,-1):[]
      }))
      const pushOnly=pushUrls.length>0
      const targets=lines(await git('remote','get-url','--push','--all','--',remote))
      const multiple=targets.length!==1||(pushOnly?pushUrls:urls).length!==1
      const address=multiple?'':publicAddress(targets[0])
      return {remote,ref,exists,address,pushOnly,multiple}
    }
    async function remoteList(){
      const result=[]
      for(const name of state.remotes){
        const [urls,pushUrls]=await Promise.all(['url','pushurl'].map(async key=>{
          const values=await git('config','--null','--get-all',`remote.${name}.${key}`)
          return values?values.split('\0').slice(0,-1):[]
        }))
        const pushValues=pushUrls.length?pushUrls:urls
        const fetch=urls.length===1?publicAddress(urls[0]):''
        const push=pushValues.length===1?publicAddress(pushValues[0]):''
        result.push({name,address:fetch,pushAddress:push,pushOnly:pushUrls.length>0,multiple:urls.length!==1||pushValues.length!==1,provider:providerFor(fetch||push)})
      }
      return result.sort((a,b)=>a.name.localeCompare(b.name))
    }
    const validateRef = async (name,tag=false) => {
      check(typeof name==='string' && name && !name.startsWith('-') && !name.startsWith('@{') && name!=='HEAD','分支或标签名称无效，请检查名称是否为空、以短横线开头或使用了保留名称。')
      try {await git('check-ref-format',`refs/${tag?'tags':'heads'}/${name}`)}
      catch {throw Error('分支或标签名称无效，请检查是否包含空格、连续点号、特殊符号，或以点号、斜杠、.lock 结尾。')}
    }
    const validateCommit = async id => {
      check(isHash(id) && (await git('cat-file','-t',id)).trim()==='commit','Invalid commit')
    }
    async function integrateBranch(){
      const {branch,head,remotes}=state
      check(isHash(head)&&branch&&branch!=='(detached)','请先切换到已有提交的本地分支。')
      check(validRemoteName(remote)&&remotes.includes(remote),'请选择有效的远程仓库。')
      const ref='refs/heads/'+branch
      const gitDir=(await git('rev-parse','--absolute-git-dir')).trimEnd()
      async function ready(s){
        check(s.branch===branch&&isHash(s.head),stale)
        check(!s.merging&&!s.conflict.length&&!s.modified.length&&!s.staged.length&&!s.untracked.length,'请先提交或储藏所有改动（包括未跟踪文件），再整合并推送。')
        const markers=['rebase-merge','rebase-apply','sequencer','CHERRY_PICK_HEAD','REVERT_HEAD','BISECT_START']
        const pending=await Promise.all(markers.map(file=>info(resolve(gitDir,file))))
        check(!pending.some(Boolean),'请先完成或中止当前 Git 操作。')
      }
      async function endpoint(){
        const [fetch,push,mirror]=await Promise.all([
          git('remote','get-url','--all','--',remote),git('remote','get-url','--push','--all','--',remote),
          git('config','--bool','--get-all',`remote.${remote}.mirror`)
        ])
        check(lines(fetch).length===1&&fetch===push&&!lines(mirror).includes('true'),'整合仅支持获取和推送地址相同的单地址非镜像远程。')
        return fetch
      }
      async function remoteHead(){
        const rows=lines(await git('ls-remote','--refs','--',remote,ref))
        const [id,name]=(rows[0]||'').split('\t')
        check(rows.length===1&&name===ref&&isHash(id),'所选远程没有对应的同名分支，请核对目标或使用普通推送。')
        return id
      }
      await ready(state)
      const url=await endpoint()
      const tip=await remoteHead()
      const moved='远程分支已变化，请重新检查分叉后再确认。'
      if(action==='checkDivergence'){
        // Fetch only the objects. No tracking ref updates or FETCH_HEAD changes during preview.
        await git('fetch','--no-tags','--no-prune','--no-recurse-submodules','--no-write-fetch-head','--refmap=','--',remote,ref)
      }else check(isHash(hash)&&hash===tip,moved)
      await validateCommit(tip)
      await git('merge-base',head,tip)
      const [ahead,behind]=(await git('rev-list','--left-right','--count',head+'...'+tip)).trim().split(/\s+/).map(Number)
      check(ahead>0&&behind>0,behind?'本地分支只落后于远程，请使用快进拉取。':ahead?'本地分支只领先于远程，请使用普通推送。':'分支已同步，无需整合。')
      check(!(await git('rev-list','--merges','-1',tip+'..'+head)).trim(),'本地独有历史包含合并提交，请手动整合以保留分支结构。')
      const before=await capture()
      check(before.snapshot===snapshot,stale)
      await ready(before)
      if(action==='checkDivergence')return {ahead,behind,hash:tip}
      try{
        await git('rebase','--merge','--no-autostash','--no-update-refs','--no-fork-point','--no-autosquash','--no-rebase-merges',tip)
      }catch(error){
        // Never abort a rebase belonging to another checkout or an unrelated operation.
        const marker=async file=>readFile(resolve(gitDir,'rebase-merge',file),'utf8').then(text=>text.trim(),()=>'')
        const [original,onto,source]=await Promise.all(['orig-head','onto','head-name'].map(marker))
        if(original===head&&onto===tip&&source===ref&&!signal?.aborted){
          const aborted=await git('rebase','--abort').then(()=>true,()=>false)
          if(aborted)throw Error('变基遇到冲突或失败，已自动中止并恢复原分支，未推送。\n'+error.message)
        }
        throw Error('变基未完成，未推送。请检查 git status；如仍在变基，可用 git rebase --abort 中止。\n'+error.message)
      }
      try{
        const after=await capture()
        await ready(after)
        check((await git('merge-base',tip,after.head)).trim()===tip,stale)
        check(await endpoint()===url&&await remoteHead()===tip,moved)
        await git('push','--no-force','--no-follow-tags','--recurse-submodules=no','--',remote,after.head+':'+ref)
        return true
      }catch(error){throw Error('本地变基已完成，但推送未成功确认。请刷新并核对远程后再试。\n'+error.message)}
    }
    async function commitFiles(id) {
      const fields = (await git('diff-tree','--root','--diff-merges=first-parent','--no-commit-id','--no-renames','--name-status','-r','-z',id,'--')).split('\0')
      const result=[]
      for(let i=0;i+1<fields.length;i+=2) result.push({code:fields[i],path:fields[i+1]})
      return result
    }
    if (['restore','revert','deleteUntracked','ignore'].includes(action)) {
      safePath(root,path)
      check(!contains(state.conflict,path),'Resolve conflicts first')
      if (action==='deleteUntracked'||action==='ignore') {
        check(contains(state.untracked,path),stale)
        const {file,stat} = await regular(root,path)
        check(stamp(stat)===stamps.get(path),stale)
        if (action==='ignore') return appendIgnore(root,path,mode,stamps.get('.gitignore'))
        await unlink(file)
        return path
      }
      const entry = (staged?state.staged:state.modified).find(f=>f.path===path)
      check(entry && (action!=='restore'||entry.code==='D'),stale)
      // A staged deletion may already have been replaced by an ignored file.
      // It won't appear in status, and checkout would overwrite it silently.
      if (entry.code==='D') check(stamps.get(path)===null && !(await info(safePath(root,path))),'File already exists')
      check(!contains(state.untracked,path) && !state.untracked.some(f=>f.path.startsWith(path+'/')), 'Untracked file would be overwritten')
      if (!staged) return git('restore','--worktree','--',path)
      if (entry.code==='A') return state.head==='(initial)' ? git('rm','--cached','-f','--',path) : git('restore','--staged','--',path)
      return git('restore','--source=HEAD','--staged','--worktree','--',path)
    }
    if (['stage','unstage','diff'].includes(action)) {
      check(ignoreWhitespace===undefined||typeof ignoreWhitespace==='boolean','Invalid whitespace option')
      const s = await status()
      const group = action === 'unstage' || (action === 'diff' && staged) ? s.staged : [...s.modified,...s.untracked,...s.conflict]
      if (path === undefined) check(action !== 'diff' && group.length && !s.conflict.length, 'Check changes and conflicts')
      else {
        safePath(root,path)
        if(action==='diff')check(contains(group,path),'File status changed; refresh')
        else {
          const nested=group.some(f=>f.path.startsWith(path+'/'))
          if(action==='stage'&&nested)check(group.filter(f=>f.path===path||f.path.startsWith(path+'/')).length<=500,'Too many files for one directory batch. Stage files individually.')
          const blockedConflict=action==='stage'&&s.conflict.some(f=>f.path.startsWith(path+'/'))
          check((contains(group,path)||nested)&&!blockedConflict,'File status changed; refresh')
        }
      }
      const target = path ?? '.'
      if (action === 'stage') return git('add','-A','--',path||'.')
      if (action === 'unstage') return s.head === '(initial)' ? git('rm','--cached','-r','-f','--',target) : git('restore','--staged','--',target)
      if (!staged && contains(s.untracked,path)) {
        const {stat} = await regular(root,path)
        check(stat.size <= 2097152n, 'Over 2 MiB; use an external diff viewer.')
        return git('diff',...patch,...(ignoreWhitespace===true?['--ignore-all-space']:[]),'--no-index','--','/dev/null',path)
      }
      const raw=await git('diff',...unified,...(ignoreWhitespace===true?['--ignore-all-space']:[]),...(staged?['--cached']:[]),'--',path)
      check(Buffer.byteLength(raw,'utf8')<=2097152,'Over 2 MiB; use an external diff viewer.')
      return raw
    }
    if (['create','switch','merge','tag','rename','deleteBranch','deleteRemote','deleteTag'].includes(action)) {
      await validateRef(value,action==='tag'||action==='deleteTag'||mode==='tag')
    }
    if (['create','tag','reset'].includes(action) && hash!==undefined) await validateCommit(hash)
    if (['commitInfo','commitFiles','show'].includes(action)) await validateCommit(value)
    if (['pop','drop','apply'].includes(action)) {
      check(typeof value==='string' && /^stash@\{\d+\}$/.test(value),'Invalid stash')
      if (state) check(state.stashes.some(x=>x.startsWith(value+' ')),stale)
      return git('stash',action,value)
    }
    switch (action) {
      case 'status': {
        const ancestry = state.head==='(initial)'?[]:lines(await git('rev-list','--parents','-n','1',state.head))[0].split(' ')
        const lastMessage = state.head==='(initial)'?'':(await git('log','-1','--format=%B',state.head,'--')).trimEnd()
        return {...state,lastMessage,parent:ancestry[1]||null}
      }
      case 'revertAll':
        check(state.modified.length && !state.conflict.length,'Check changes and conflicts')
        check(state.modified.every(f=>stamps.has(f.path) && (f.code!=='D'||stamps.get(f.path)===null)),'Untracked files in the way')
        return git('restore','--worktree','--','.')
      case 'commit': case 'amend': {
        check(typeof value==='string' && value.trim() && value.length<=8000,'Invalid message')
        const s = await status()
        const amend = action==='amend'
        check(!s.conflict.length && (amend ? !s.merging && s.head!=='(initial)' : s.staged.length || s.merging),'Check staged changes and conflicts')
        return git('commit',...(amend?['--amend']:[]),'-m',value)
      }
      case 'reset': {
        check(isHash(hash) && ['soft','mixed'].includes(mode) && !state.merging && !state.conflict.length,'Invalid reset')
        return git('reset','--'+mode,hash,'--')
      }
      case 'undoCommit': {
        check(state.head!=='(initial)' && !state.merging && !state.conflict.length,'Finish the merge before undoing the latest commit.')
        const ancestry = lines(await git('rev-list','--parents','-n','1',state.head))[0].split(' ')
        check(ancestry[0]===state.head && ancestry.length>1,'The first commit cannot be undone.')
        return git('reset','--mixed',ancestry[1],'--')
      }
      case 'stageHunk': {
        check(!state.conflict.length,'Resolve conflicts first')
        check(path!==undefined && Number.isSafeInteger(request.hunk) && request.hunk>=0,'Invalid hunk')
        const entry=(staged?state.staged:state.modified).find(f=>f.path===path)
        check(entry?.code==='M','Only modified tracked files can be staged by hunk')
        const raw=await git('diff',...patch,...(staged?['--cached']:[]),'--',path)
        check(!/^GIT binary patch|^Binary files /m.test(raw),'Binary changes cannot be split')
        const start=raw.search(/^@@ /m);check(start>=0,'No hunks in this file')
        const chunks=raw.slice(start).split(/(?=^@@ )/m)
        check(request.hunk<chunks.length,'Hunk changed; refresh')
        await applyPatch(raw.slice(0,start)+chunks[request.hunk],{reverse:!!staged})
        return true
      }
      case 'discardHunk': {
        check(!state.conflict.length,'Resolve conflicts first')
        check(!staged,'Only unstaged hunks can be discarded')
        check(path!==undefined && Number.isSafeInteger(request.hunk) && request.hunk>=0,'Invalid hunk')
        check(typeof value==='string'&&value.startsWith('@@ '),'Invalid hunk header')
        safePath(root,path)
        const fresh=await capture()
        check(fresh.snapshot===snapshot&&fresh.snapshot===state.snapshot,stale)
        const entry=fresh.modified.find(f=>f.path===path)
        check(entry?.code==='M','Only modified tracked files can discard a hunk')
        const raw=await git('diff',...patch,'--',path)
        check(!/^GIT binary patch|^Binary files /m.test(raw),'Binary changes cannot be split')
        const start=raw.search(/^@@ /m);check(start>=0,'No hunks in this file')
        const chunks=raw.slice(start).split(/(?=^@@ )/m)
        check(request.hunk<chunks.length,'Hunk changed; refresh')
        check(value.trimEnd()===chunks[request.hunk].split('\n',1)[0].trimEnd(),'Hunk changed; refresh')
        const verified=await capture()
        check(verified.snapshot===fresh.snapshot,stale)
        await applyPatch(raw.slice(0,start)+chunks[request.hunk],{reverse:true,cached:false})
        return true
      }
      case 'branchDiff': {
        check(state.branch!=='(detached)' && isHash(state.head),'请先切换到已有提交的分支再比较。')
        const row=refRows.find(([name])=>name===value)
        check(row && (value.startsWith('refs/heads/')||value.startsWith('refs/remotes/')) && !row[3] && isHash(row[1]),'请选择有效的分支进行比较。')
        let common
        try {common=(await git('merge-base',row[1],state.head)).trim()}
        catch {throw Error('两个分支没有共同祖先，无法比较。')}
        check(isHash(common),'无法确定分支的共同祖先。')
        check(ignoreWhitespace===undefined||typeof ignoreWhitespace==='boolean','Invalid whitespace option')
        const [behind,ahead]=(await git('rev-list','--left-right','--count',row[1]+'...'+state.head)).trim().split(/\s+/).map(Number)
        const files=async()=>{
          const fields=(await git('diff','--name-status','--no-renames','-z',common,state.head,'--')).split('\0')
          const result=[]
          for(let i=0;i+1<fields.length;i+=2)result.push({code:fields[i],path:fields[i+1]})
          return result
        }
        if(path!==undefined){
          safePath(root,path)
          const changed=await files()
          check(contains(changed,path),'该文件不在当前分支的相对改动中，请刷新。')
          let raw
          try{raw=await git('diff',...patch,...(ignoreWhitespace===true?['--ignore-all-space']:[]),common,state.head,'--',path)}
          catch(error){if(/maxBuffer/i.test(error.message))throw Error('Over 2 MiB; use an external diff viewer.');throw error}
          check(Buffer.byteLength(raw,'utf8')<=2097152,'Over 2 MiB; use an external diff viewer.')
          return raw
        }
        return {base:value,baseHash:row[1],head:state.head,branch:state.branch,mergeBase:common,ahead,behind,files:await files()}
      }
      case 'revertCommit': {
        check(isHash(value) && state.head!=='(initial)' && !state.merging && !state.conflict.length && !state.staged.length && !state.modified.length,'Commit or stash changes before reverting')
        await validateCommit(value)
        let common
        try{common=(await git('merge-base',value,'HEAD')).trim()}catch{throw Error('Only commits in the current branch history can be reverted')}
        check(common===value,'Only commits in the current branch history can be reverted')
        const ancestry=lines(await git('rev-list','--parents','-n','1',value))[0].split(' ')
        check(ancestry.length===2,'Initial commits and merge commits cannot be reverted with this button')
        try {return await git('revert','--no-edit',value)}
        catch(e){
          await git('revert','--abort').catch(()=>{})
          throw Error('撤销此提交失败，已自动中止，没有留下冲突文件。'+e.message)
        }
      }
      case 'remoteInfo': return remoteInfo()
      case 'remoteList': return remoteList()
      case 'remoteSave': {
        check(publicAddress(value),'请输入不含密码、令牌或查询参数的 HTTPS 或 Git SSH 仓库地址。')
        check(validRemoteName(request.name),'Invalid remote name')
        check(['add','both','pushOnly',undefined].includes(mode),'Invalid remote mode')
        const exists=state.remotes.includes(request.name)
        if(mode==='add')check(!exists,'Remote already exists')
        if(exists){
          const [urls,pushUrls]=await Promise.all(['url','pushurl'].map(async key=>{
            const values=await git('config','--null','--get-all',`remote.${request.name}.${key}`)
            return values?values.split('\0').slice(0,-1):[]
          }))
          check(urls.length===1&&pushUrls.length<=1,'该远程配置了多个地址，请在 Git 中单独管理。')
        }
        try {
          if(!exists)await git('remote','add','--',request.name,value)
          else if(mode==='both')await git('remote','set-url','--',request.name,value)
          else await git('remote','set-url','--push','--',request.name,value)
        }catch{throw Error('无法保存远程地址，请检查仓库配置和写入权限。')}
        return true
      }
      case 'remoteRemove': {
        check(validRemoteName(value)&&state.remotes.includes(value),'Unknown remote')
        await git('remote','remove','--',value)
        return true
      }
      case 'branches': return refs()
      case 'create': return hash || mode==='stay' ? git('branch',value,hash||'HEAD') : git('switch','-c',value)
      case 'tag': return git('tag',value,hash||'HEAD')
      case 'pushTag': {
        await validateRef(value,true)
        check(refRows.some(([ref])=>ref==='refs/tags/'+value),'Unknown tag')
        const target=remote||(state.remotes.includes('origin')?'origin':destination(state).remote)
        check(validRemoteName(target)&&state.remotes.includes(target),'Unknown push remote')
        return git('push','--no-follow-tags','--',target,'refs/tags/'+value+':refs/tags/'+value)
      }
      case 'rename':
        await validateRef(path)
        check(refRows.some(([r])=>r==='refs/heads/'+value),stale)
        return git('branch','-m',value,path)
      case 'deleteBranch': {
        const target = 'refs/heads/'+value
        check(value!==state.branch && refRows.some(([r])=>r===target),'Cannot delete current or missing branch')
        await git('merge-base','--is-ancestor',target,'HEAD')
        return git('branch','-d','--',value)
      }
      case 'deleteTag':
        check(refRows.some(([r])=>r==='refs/tags/'+value),stale)
        return git('tag','-d','--',value)
      case 'deleteRemote': {
        const tracking = 'refs/remotes/'+value
        const row = refRows.find(([r])=>r===tracking)
        const candidates = state.remotes.filter(remote=>value.startsWith(remote+'/'))
        check(candidates.length===1 && row && !row[3] && isHash(row[1]),'Ambiguous or missing remote branch')
        check(!refRows.some(([,,upstream,symref])=>upstream===tracking||symref===tracking),'Cannot delete upstream or default branch')
        const [remote]=candidates
        const branch=value.slice(remote.length+1)
        await validateRef(branch)
        const target='refs/heads/'+branch
        const pushUrls=lines(await git('remote','get-url','--push','--all','--',remote))
        check(pushUrls.length===1 && pushUrls[0]===(await git('remote','get-url','--',remote)).trimEnd(),'Fetch and push endpoints differ')
        const advertised=lines(await git('ls-remote','--symref','--',remote,'HEAD',target))
        check(advertised.includes(row[1]+'\t'+target),stale)
        check(!advertised.includes('ref: '+target+'\tHEAD'),'Cannot delete default branch')
        // An explicit lease compares against the tracking ref captured before the confirmation.
        return git('push','--no-follow-tags','--force-with-lease='+target+':'+row[1],'--',remote,':'+target)
      }
      case 'abortMerge':
        check(state.merging,'No merge in progress')
        return git('merge','--abort')
      case 'switch': case 'merge': {
        const all = await refs()
        if (action==='switch' && mode==='tag') {
          check(all.includes('refs/tags/'+value),'Unknown tag')
          return git('switch','--detach','refs/tags/'+value)
        }
        const local = all.includes('refs/heads/'+value)
        check(local || all.includes('refs/remotes/'+value),'Unknown branch')
        if (action==='merge') {
          check([undefined,'ff-only','normal','no-ff'].includes(mode),'Invalid merge mode')
          const flag = mode==='normal'?'--ff':mode==='no-ff'?'--no-ff':'--ff-only'
          return git('merge',flag,'--no-edit',(local?'refs/heads/':'refs/remotes/')+value)
        }
        return local ? git('switch','--no-guess',value) : git('switch','--track','refs/remotes/'+value)
      }
      case 'history': {
        const {offset=0,limit=150}=request
        check(Number.isSafeInteger(limit) && limit>=1 && limit<=500 && Number.isSafeInteger(offset) && offset>=0 && offset<=2147483647,'Invalid page')
        if (mode==='graph') {
          // Topological order keeps children above every parent, including across pages.
          const raw=await git('log','--all','--topo-order','--no-color','--no-show-signature','--decorate=full','-z',
            '--skip='+offset,'--max-count='+(limit+1),'--format=%H%x00%P%x00%ct%x00%an%x00%s%x00%D','--')
          const fields=raw.split('\0'), rows=[]
          for(let i=0;i+5<fields.length;i+=6){
            const [hash,parents,time,author,subject,refs]=fields.slice(i,i+6)
            check(isHash(hash),'Invalid Git history')
            const labels=refs.split(', ').filter(Boolean).map(ref=>ref.replace(/^HEAD -> /,'').replace(/^tag: refs\/tags\//,'tag: ').replace(/^refs\/(heads|remotes)\//,''))
            rows.push({hash,parents:parents.split(' ').filter(Boolean),time:Number(time)*1000,author,subject,labels})
          }
          return {rows:rows.slice(0,limit),more:rows.length>limit}
        }
        return lines(await git('log','--all','--graph','--no-color','--decorate=short','--skip='+offset,'--max-count='+limit,'--format=%H %ad %an · %s %d','--date=short'))
      }
      case 'fileHistory': {
        safePath(root,path)
        const raw=await git('log','--all','--follow','--no-color','--format=%H%x00%ct%x00%an%x00%s','-100','--',path)
        const rows=[]
        for(const line of lines(raw)){
          const [hash,time,author,subject]=line.split('\0')
          if(isHash(hash))rows.push({hash,time:Number(time)*1000,author,subject})
        }
        return rows
      }
      case 'commitFiles': return commitFiles(value)
      case 'commitInfo': return git('show','--no-color','--no-patch','--format=fuller',value,'--')
      case 'show': {
        if (path!==undefined) {
          safePath(root,path)
          check(contains(await commitFiles(value),path),'Unknown commit path')
        }
        return git('show',...patch,...(ignoreWhitespace===true?['--ignore-all-space']:[]),'--diff-merges=first-parent','--no-renames','--stat','-p','--format=fuller',value,'--',...(path===undefined?[]:[path]))
      }
      case 'stagedPatch': return git('diff',...patch,'--cached','--')
      case 'worktreePatch': return git('diff',...patch,'--')
      case 'fetch': return git('fetch')
      case 'pull': return git('pull','--ff-only','--no-rebase')
      case 'checkDivergence': case 'rebasePush': return integrateBranch()
      case 'push': {
        const s = state || await capture()
        check(s.branch !== '(detached)' && s.head!=='(initial)','No current branch commit')
        if (mode==='renameMain') {
          check(!s.upstream && s.branch==='master' && s.remotes.includes('origin') && !refRows.some(([r])=>r==='refs/heads/main'),'Cannot rename to main')
          await git('branch','-m','master','main')
          try {return await git('push','--no-follow-tags','-u','origin','HEAD:refs/heads/main')}
          catch(e) {throw Error('本地已改名为 main，推送失败：'+e.message)}
        }
        if(remote){
          check(validRemoteName(remote)&&s.remotes.includes(remote),'Unknown push remote')
          return git('push','--no-follow-tags','--',remote,'HEAD:refs/heads/'+s.branch)
        }
        const {remote:target,ref}=destination(s)
        return git('push','--no-follow-tags',...(s.upstream?[]:['-u']),'--',target,'HEAD:'+ref)
      }
      case 'commitPush': {
        const s=state
        check(typeof value==='string' && value.trim() && value.length<=8000,'Invalid commit message')
        check(s.branch!=='(detached)' && !s.conflict.length && !s.merging && s.staged.length>0,'Check the current branch, staged changes and conflicts')
        const target=remote||destination(s).remote
        const ref=remote?'refs/heads/'+s.branch:destination(s).ref
        check(validRemoteName(target)&&s.remotes.includes(target),'No remote configured')
        const committed=await git('commit','-m',value)
        try {await git('push','--no-follow-tags',...(remote||s.upstream?[]:['-u']),'--',target,'HEAD:'+ref)}
        catch(e) {throw Error('本地提交已成功，但推送失败：'+e.message)}
        return committed
      }
      case 'stash': {
        check(includeUntracked===undefined || typeof includeUntracked==='boolean','Invalid stash mode')
        if (state) check(!state.conflict.length && (state.modified.length || state.staged.length || (includeUntracked && state.untracked.length)), 'Nothing to stash or unresolved conflicts')
        return git('stash','push',...(includeUntracked?['--include-untracked']:[]),...(value?['-m',value]:[]))
      }
      case 'clear':
        check(state.stashes.length,'No stashes')
        return git('stash','clear')
      default: throw Error('Unknown action')
    }
  }
  try {return await run()} finally {if (write) locks.delete(root)}
}
