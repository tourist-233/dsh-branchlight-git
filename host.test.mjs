import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile,mkdir,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname,basename} from 'node:path'
import {execFileSync} from 'node:child_process'
import {apply} from './index.js'

test('Owner RPC, repository scope, agent boundary, staged AI draft and stale actions',async()=>{
  const base=await realpath(tmpdir()), cwd=await mkdtemp(join(base,'acgit-rpc-'))
  const signal=new AbortController().signal,session={id:'local'}
  let route,tool,dispose,prompt,policy='danger-full-access'
  const ctx={sessions:{get:id=>id==='local'?session:null},tools:{register:x=>tool=x},effect:f=>dispose=f(),
    workingDirectory:{get:()=>cwd,host:()=>null},sandboxPolicy:{resolve:()=>({mode:policy,workspaceRoot:cwd})},
    webServer:{getOrigin:()=> 'http://127.0.0.1:49715'},connection:{fetch:{register:r=>route=r}},
    agents:{get:()=>({model:{current:()=>({model:'test',provider:'offline'})}})},
    llm:{async *stream(options){prompt=options.messages[0].content[0].text;yield {type:'text-delta',text:'feat: add note'};yield {type:'finish',reason:{kind:'stop'}}}}}
  apply(ctx)
  const rpc=async(action,extra={})=>{
    const request={action,workspace:cwd,repo:'.',...extra}
    const msg={type:'client-request',method:'branchlight-git/operate',rpcId:'test',payload:{sessionId:session.id,request}}
    const res=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',headers:{host:'localhost','content-type':'application/json'},body:JSON.stringify(msg)}))
    const {result}=await res.json(); if(!result.ok)throw Error(result.error.message);return result.value
  }
  try{
    assert((await rpc('status')).empty);await rpc('init')
    await rpc('identitySave',{name:'Fixture',email:'test@example.invalid'})
    assert.equal((await rpc('identity')).localName,'Fixture')
    await writeFile(join(cwd,'one.txt'),'alpha\n')
    const snapshot=(await rpc('status')).snapshot
    await assert.rejects(rpc('stage',{path:'one.txt'}))
    await rpc('stage',{path:'one.txt',snapshot})
    await assert.rejects(rpc('commit',{value:'incorrect',snapshot}))
    await writeFile(join(cwd,'two.txt'),'not for model')
    const fresh=(await rpc('status')).snapshot
    assert.equal(await rpc('draft',{snapshot:fresh,language:'en'}),'feat: add note')
    assert(prompt.includes('alpha')&&!prompt.includes('not for model'))
    await rpc('commit',{snapshot:fresh,value:'first'})
    const head=(await rpc('status')).head
    await writeFile(join(cwd,'one.txt'),'beta unstaged\n')
    const unstaged=(await rpc('status'))
    assert.equal(unstaged.staged.length,0);assert(unstaged.modified.length)
    assert.equal(await rpc('draft',{snapshot:unstaged.snapshot,language:'en'}),'feat: add note')
    assert(prompt.includes('beta unstaged')&&!prompt.includes('not for model'))
    assert.equal((await rpc('commitFiles',{value:head}))[0].path,'one.txt')
    assert.equal((await rpc('fileHistory',{path:'one.txt'}))[0].subject,'first')
    await assert.rejects(rpc('stage',{workspace:'other'}))
    await assert.rejects(rpc('status',{repo:'../outside'}))
    assert.deepEqual((await rpc('repositories')).repos,['.'])
    const exec={signal,agent:session}
    assert.equal(JSON.parse(await tool.execute({action:'status'},exec)).head,head)
    assert.equal(JSON.parse(await tool.execute({action:'fileHistory',path:'one.txt'},exec))[0].hash,head)
    for(const action of ['stage','clone','draft','githubLogin','identitySave','edit','remoteSave','remoteInfo','checkDivergence','rebasePush'])await assert.rejects(tool.execute({action},exec))
    for(const action of ['checkDivergence','rebasePush'])await assert.rejects(rpc(action,{remote:'origin'}),/Refresh before writing/)
    const git=(...args)=>execFileSync('git',args,{cwd,timeout:10000,encoding:'utf8'}).trim()
    const info=()=>rpc('remoteInfo')
    assert.equal((await info()).exists,false)
    const address='https://example.invalid/demo/project.git'
    const config={snapshot:unstaged.snapshot,name:'origin',value:address}
    for(const value of ['--help','file:///test','https://test@example.invalid/demo.git','https://example.invalid/a?key=x','http://example.invalid/a','git@host:../other','https://example.invalid/demo.git\n']){
      await assert.rejects(rpc('remoteSave',{...config,value}))
    }
    await rpc('remoteSave',config)
    assert.equal((await info()).address,address)
    assert.equal(git('remote','get-url','origin'),address)
    assert(!JSON.stringify(await rpc('status')).includes(address))
    await assert.rejects(rpc('remoteSave',config),/刷新/)
    const save=async(value,name='origin',mode='both')=>rpc('remoteSave',{name,value,mode,snapshot:(await rpc('status')).snapshot})
    const ssh='git@example.invalid:demo/next.git'
    await save(ssh);assert.equal((await info()).address,ssh)
    git('remote','rename','origin','other')
    git('update-ref','refs/remotes/other/main',head)
    git('branch','--set-upstream-to=other/main','main')
    git('remote','set-url','--push','other','https://demo:private@example.invalid/test.git')
    const hidden=await info();assert(hidden.pushOnly);assert.equal(hidden.remote,'other');assert.equal(hidden.address,'')
    assert(!JSON.stringify(hidden).includes('private'))
    await save(address,'other','pushOnly')
    assert.equal(git('remote','get-url','other'),ssh)
    assert.equal(git('remote','get-url','--push','other'),address)
    git('remote','set-url','--add','--push','other',ssh)
    assert((await info()).multiple);await assert.rejects(save(address,'other','pushOnly'))
    policy='workspace-write'
    assert.equal((await rpc('status')).head,head)
    await rpc('stage',{path:'one.txt',snapshot:(await rpc('status')).snapshot})
    assert((await rpc('status')).staged.some(file=>file.path==='one.txt'))
    policy='read-only';await assert.rejects(rpc('status'),/只读|工作区内修改/)
    policy='danger-full-access'
    dispose();await assert.rejects(rpc('status'))
  }finally{
    assert(dirname(cwd)===base&&basename(cwd).startsWith('acgit-rpc-'))
    await rm(cwd,{recursive:true,force:true,maxRetries:5})
  }
})
