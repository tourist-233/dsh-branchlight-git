import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, realpath, rm, mkdir, writeFile, readFile, stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join,sep} from 'node:path'
import {execFileSync} from 'node:child_process'
import {apply} from './index.js'
import {resolveRepo,verifyLinkedRoot} from './repos.js'
import {operate,withGitLocks} from './git.js'

async function fixture(t){
  const base=await realpath(tmpdir()),dir=await mkdtemp(join(base,'branchlight-wt-host-'))
  t.after(async()=>{
    assert.equal(dirname(await realpath(dir)),base)
    assert(basename(dir).startsWith('branchlight-wt-host-'))
    await rm(dir,{recursive:true,force:true,maxRetries:5})
  })
  const main=join(dir,'主仓库 A'),linked=join(dir,'linked')
  const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8',timeout:15000,stdio:'pipe'}).trim()
  git('init','-b','main',main)
  git('-C',main,'-c','user.name=test','-c','user.email=test@example.invalid','commit','--no-gpg-sign','--allow-empty','-m','base')
  git('-C',main,'worktree','add','-b','topic',linked)
  return {main,linked,dir,git}
}

test('linked checkout needs reciprocal pointers, full access and the session root',async t=>{
  const {main,linked,dir}=await fixture(t)
  assert.equal(await verifyLinkedRoot(linked),main)
  assert.equal(await resolveRepo(linked,'.',true),linked)
  await assert.rejects(resolveRepo(linked,'.'))
  const fake=join(dir,'fake');await mkdir(fake)
  await writeFile(join(fake,'.git'),await readFile(join(linked,'.git')))
  await assert.rejects(resolveRepo(fake,'.',true))
  await assert.rejects(verifyLinkedRoot(fake))
  await withGitLocks([main,linked],async()=>{
    await assert.rejects(operate(linked,{action:'status'}),/Git busy/)
    await assert.rejects(withGitLocks([main],async()=>{}),/Git busy/)
  })
  assert.equal((await operate(linked,{action:'status'})).branch,'topic')
})

test('worktree RPC moves one idle session, protects occupied trees and keeps writes off the read tool',async t=>{
  const {main,linked,git}=await fixture(t)
  const first={id:'first',cwd:main}, second={id:'second',cwd:main}
  const live=[first,second]
  let route,tool,busy=false,mode='danger-full-access',moves=0
  const ctx={
    sessions:{get:id=>live.find(s=>s.id===id),list:()=>live},
    agents:{get:id=>({session:ctx.sessions.get(id),status:busy?'running':'idle',runMaintenance(job){
      if(busy)throw Error('already running')
      return job(new AbortController().signal)
    }})},
    workingDirectory:{get:s=>s.cwd,host:s=>s.remote,set:async(agent,path,signal)=>{
      signal.throwIfAborted();moves++;agent.session.cwd=path;return path
    }},
    sandboxPolicy:{resolve:({session})=>({mode,workspaceRoot:session.cwd})},
    tools:{register:v=>{tool=v}},effect:fn=>t.after(fn()),webServer:{getOrigin:()=>'http://localhost:1234'},
    connection:{fetch:{register:v=>{route=v}}},
  }
  apply(ctx)
  const rpc=async(session,action,extra={})=>{
    const request={action,workspace:session.cwd,repo:'.',...extra}
    const msg={type:'client-request',method:'branchlight-git/operate',rpcId:'wt',payload:{sessionId:session.id,request}}
    const res=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',headers:{host:'localhost','content-type':'application/json'},body:JSON.stringify(msg)}))
    const {result}=await res.json();if(!result.ok)throw Error(result.error.message);return result.value
  }
  const exec={signal:new AbortController().signal,agent:first}
  const list=await rpc(first,'wtList')
  assert.equal(list.trees.find(t=>t.main).bound,2)
  assert.deepEqual(JSON.parse(await tool.execute({action:'wtList'},exec)),list)
  const change={value:linked,snapshot:list.snapshot}
  for(const action of ['wtCreate','wtRemove','wtSwitch','wtTransfer']){
    await assert.rejects(tool.execute({action,...change},exec),/Invalid or unsupported/)
    await assert.rejects(rpc(first,action),/刷新/)
  }
  mode='workspace-write'
  assert.equal((await rpc(first,'wtList')).full,false)
  for(const action of ['wtCreate','wtRemove','wtSwitch','wtTransfer','wtScan'])await assert.rejects(rpc(first,action,change),/完全访问/)
  mode='danger-full-access';busy=true
  await assert.rejects(rpc(first,'wtSwitch',change),/本轮结束/)
  assert.equal(moves,0);busy=false
  assert.equal((await rpc(first,'wtSwitch',change)).workspace,linked)
  assert.equal(second.cwd,main);assert.equal(moves,1)
  await assert.rejects(rpc(first,'wtList',{workspace:main}),/工作目录已更改/)
  assert.deepEqual((await rpc(first,'repositories')).repos,['.'])
  assert.equal((await rpc(first,'status')).branch,'topic')
  const occupied=await rpc(second,'wtList')
  assert.equal(occupied.trees.find(t=>!t.main).canRemove,false)
  await assert.rejects(rpc(second,'wtRemove',{value:linked,snapshot:occupied.snapshot}),/会话/)
  first.cwd=join(linked,'nested');await mkdir(first.cwd)
  assert.equal((await rpc(second,'wtList')).trees.find(t=>!t.main).bound,1)
  first.cwd=linked
  git('-C',linked,'-c','user.name=test','-c','user.email=test@example.invalid','commit','--no-gpg-sign','--allow-empty','-m','handoff')
  const back=await rpc(first,'wtList')
  const handoff={value:linked,snapshot:back.snapshot}
  busy=true
  await assert.rejects(rpc(first,'wtTransfer',handoff),/会话正在运行/)
  busy=false
  await rpc(first,'wtTransfer',handoff)
  assert.equal(git('-C',main,'rev-parse','HEAD'),git('-C',linked,'rev-parse','HEAD'))
  await rpc(first,'wtSwitch',{value:main,snapshot:(await rpc(first,'wtList')).snapshot})
  assert.equal(first.cwd,main);assert.equal(moves,2)
  await rpc(first,'wtRemove',{value:linked,snapshot:(await rpc(first,'wtScan')).snapshot})
  assert.equal(git('-C',main,'rev-parse','topic'),git('-C',main,'rev-parse','HEAD'))
  assert.equal((await rpc(first,'wtList')).trees.length,1)
})

test('worktree RPC accepts directory only for list, scan and create',async t=>{
  const {main,linked,dir,git}=await fixture(t)
  const first={id:'first',cwd:main}
  const live=[first]
  let route,tool,mode='danger-full-access'
  const ctx={
    sessions:{get:id=>live.find(s=>s.id===id),list:()=>live},
    agents:{get:id=>({session:ctx.sessions.get(id),status:'idle',runMaintenance(job){return job(new AbortController().signal)}})},
    workingDirectory:{get:s=>s.cwd,host:s=>s.remote,set:async(agent,path)=>{agent.session.cwd=path;return path}},
    sandboxPolicy:{resolve:({session})=>({mode,workspaceRoot:session.cwd})},
    tools:{register:v=>{tool=v}},effect:fn=>t.after(fn()),webServer:{getOrigin:()=>'http://localhost:1234'},
    connection:{fetch:{register:v=>{route=v}}},
  }
  apply(ctx)
  const rpc=async(action,extra={})=>{
    const request={action,workspace:first.cwd,repo:'.',...extra}
    const msg={type:'client-request',method:'branchlight-git/operate',rpcId:'wt-dir',payload:{sessionId:first.id,request}}
    const res=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',headers:{host:'localhost','content-type':'application/json'},body:JSON.stringify(msg)}))
    const {result}=await res.json();if(!result.ok)throw Error(result.error.message);return result.value
  }
  const exec={signal:new AbortController().signal,agent:first}
  const exists=p=>stat(p).then(()=>true,()=>false)
  const custom=join(dir,'custom trees')

  assert.ok(tool.parameters.properties.directory,'read tool exposes directory')
  assert.equal(tool.parameters.required.includes('directory'),false)
  const listed=await rpc('wtList',{directory:custom})
  assert.equal(listed.createPrefix,`${custom}${sep}`)
  assert.deepEqual(JSON.parse(await tool.execute({action:'wtList',directory:custom},exec)),listed)
  assert.equal(await exists(custom),false,'listing does not create or probe the custom directory')
  const scanned=await rpc('wtScan',{directory:custom})
  assert.equal(scanned.createPrefix,`${custom}${sep}`)
  assert.equal(scanned.snapshot,listed.snapshot)
  assert.equal(await exists(custom),false)

  // Listing in workspace-write mode also accepts a directory it must not probe.
  const blocker=join(dir,'not-a-directory')
  await writeFile(blocker,'keep\n')
  const unprobed=join(blocker,'nested')
  mode='workspace-write'
  const readOnly=await rpc('wtList',{directory:unprobed})
  assert.equal(readOnly.full,false)
  assert.equal(readOnly.createPrefix,`${unprobed}${sep}`)
  await assert.rejects(rpc('wtScan',{directory:custom}),/完全访问/)
  await assert.rejects(rpc('wtCreate',{name:'ro-branch',snapshot:listed.snapshot,directory:custom}),/完全访问/)
  assert.equal(await exists(custom),false)
  mode='danger-full-access'

  // The read tool stays read-only even when directory is supplied.
  await assert.rejects(tool.execute({action:'wtCreate',name:'tool-made',snapshot:listed.snapshot,directory:custom},exec),/Invalid or unsupported/)
  assert.deepEqual(await rpc('wtCreate',{name:'custom-branch',snapshot:listed.snapshot,directory:custom}),{})
  const target=join(custom,'custom-branch')
  assert.equal(git('-C',target,'branch','--show-current'),'custom-branch')
  assert.equal(git('-C',main,'branch','--show-current'),'main')
  const after=await rpc('wtList',{directory:custom})
  assert.equal(after.trees.find(tree=>tree.branch==='custom-branch').path,target)
  assert.equal(after.createPrefix,`${custom}${sep}`)

  // Other actions carrying directory are rejected before any worktree logic.
  for(const [action,extra] of [
    ['status',{}],['diff',{}],['branches',{}],
    ['wtSwitch',{value:linked,snapshot:after.snapshot}],
    ['wtRemove',{value:linked,snapshot:after.snapshot}],
    ['wtTransfer',{value:linked,snapshot:after.snapshot}],
  ]){
    await assert.rejects(rpc(action,{directory:custom,...extra}),/Invalid or unsupported Git request/)
  }

  // Field validation: length 1024, string only, no NUL; an empty string keeps the default prefix.
  for(const directory of ['x'.repeat(1025),'C:\\bad\u0000path',7]){
    await assert.rejects(rpc('wtList',{directory}),/Invalid or unsupported Git request/)
  }
  assert.equal((await rpc('wtList',{directory:''})).createPrefix,`${main}.worktrees${sep}`)
  await assert.rejects(rpc('wtList',{directory:'relative/path'}),/绝对路径/)
  await assert.rejects(rpc('wtList',{directory:'/'}),/根目录/)
  await assert.rejects(rpc('wtCreate',{name:'under-file',snapshot:after.snapshot,directory:join(blocker,'nested')}),/父目录/)
  assert.equal(await readFile(blocker,'utf8'),'keep\n')
})
