import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

async function repo(prefix) {
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,prefix))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
  return {root,git,cleanup:()=>dirname(root)===base&&basename(root).startsWith(prefix)?rm(root,{recursive:true,force:true,maxRetries:3}):Promise.resolve()}
}

test('discard only one unstaged hunk without touching the index',async()=>{
  const {root,git,cleanup}=await repo('branchlight-discard-')
  try{
    const note=join(root,'note.txt'),original=Array.from({length:12},(_,i)=>`line ${i+1}`).join('\n')+'\n'
    await writeFile(note,original);await operate(root,{action:'stage',path:'note.txt'});await operate(root,{action:'commit',value:'base'})
    const status=()=>operate(root,{action:'status'})
    const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
    await writeFile(note,original.replace('line 2','changed two').replace('line 11','changed eleven'))
    const diff=await operate(root,{action:'diff',path:'note.txt'})
    assert.equal((diff.match(/^@@ /gm)||[]).length,2)
    await call('stageHunk',{path:'note.txt',hunk:0})
    let s=await status();assert.equal(s.staged.length,1);assert.equal(s.modified.length,1)
    const stale=s.snapshot
    let work=await readFile(note,'utf8');assert.match(work,/changed two/);assert.match(work,/changed eleven/)
    const remaining=await operate(root,{action:'diff',path:'note.txt'})
    const header=remaining.split('\n').find(line=>line.startsWith('@@ '))
    await assert.rejects(call('discardHunk',{path:'note.txt',hunk:5,value:header}),/Hunk changed/)
    await assert.rejects(call('discardHunk',{path:'note.txt',hunk:0,staged:true,value:header}),/Only unstaged/)
    await assert.rejects(call('discardHunk',{path:'note.txt',hunk:0,value:'@@ -1 +1 @@'}),/Hunk changed/)
    await assert.rejects(call('discardHunk',{path:'note.txt',hunk:0}),/Invalid hunk header/)
    await writeFile(note,work.replace('changed eleven','changed again'))
    await assert.rejects(operate(root,{action:'discardHunk',path:'note.txt',hunk:0,value:header,snapshot:stale}),/仓库状态发生变化/)
    await writeFile(note,work)
    await call('discardHunk',{path:'note.txt',hunk:0,value:header})
    work=await readFile(note,'utf8');assert.match(work,/changed two/);assert.match(work,/line 11/);assert.doesNotMatch(work,/changed eleven/)
    s=await status();assert.equal(s.staged.length,1);assert.equal(s.modified.length,0)
    assert.match(git('show',':note.txt'),/changed two/)
    await assert.rejects(operate(root,{action:'diff',path:'note.txt'}),/File status changed/)
    await operate(root,{action:'unstage',path:'note.txt'})
    assert.match(await readFile(note,'utf8'),/changed two/)
    assert.equal(git('status','--porcelain'),'M note.txt')
  }finally{await cleanup()}
})

test('branchDiff compares only commits unique to the current branch and reads one file',async()=>{
  const {root,git,cleanup}=await repo('branchlight-compare-')
  try{
    await writeFile(join(root,'a.txt'),'base\n');await writeFile(join(root,'keep.txt'),'keep\n')
    git('add','-A');git('commit','-m','base')
    git('switch','-c','feature')
    await writeFile(join(root,'a.txt'),'feature one\n');git('add','-A');git('commit','-m','feature one')
    await writeFile(join(root,'b.txt'),'feature only\n');git('add','-A');git('commit','-m','feature two')
    git('switch','main');await writeFile(join(root,'c.txt'),'main only\n');git('add','-A');git('commit','-m','main only')
    git('switch','feature')
    const summary=await operate(root,{action:'branchDiff',value:'refs/heads/main'})
    assert.equal(summary.ahead,2);assert.equal(summary.behind,1)
    assert.equal(summary.base,'refs/heads/main');assert.equal(summary.branch,'feature')
    assert.deepEqual(summary.files.map(file=>[file.code,file.path]),[['M','a.txt'],['A','b.txt']])
    assert(!summary.files.some(file=>file.path==='c.txt'),'main-only changes are not presented as current-branch changes')
    assert.match(summary.mergeBase,/^[0-9a-f]{40}$/)
    const patch=await operate(root,{action:'branchDiff',value:'refs/heads/main',path:'a.txt'})
    assert.match(patch,/\+feature one/);assert.doesNotMatch(patch,/main only/)
    await assert.rejects(operate(root,{action:'branchDiff',value:'refs/heads/main',path:'c.txt'}),/不在当前分支/)
    await assert.rejects(operate(root,{action:'branchDiff',value:'refs/heads/missing'}),/请选择有效的分支/)
    await assert.rejects(operate(root,{action:'branchDiff',value:'main'}),/请选择有效的分支/)
    await assert.rejects(operate(root,{action:'branchDiff',value:'--help'}),/请选择有效的分支/)
    git('update-ref','refs/remotes/origin/main','refs/heads/main')
    const remote=await operate(root,{action:'branchDiff',value:'refs/remotes/origin/main'})
    assert.deepEqual(remote.files,summary.files)
    assert.deepEqual(summary.files.map(file=>file.path),['a.txt','b.txt'])
    git('switch','--detach','HEAD')
    await assert.rejects(operate(root,{action:'branchDiff',value:'refs/heads/main'}),/先切换到已有提交的分支/)
  }finally{await cleanup()}
})
