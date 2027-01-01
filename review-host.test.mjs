import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { execFileSync } from 'node:child_process'
import { apply } from './index.js'

async function fixture(t){
  const base=await realpath(tmpdir()),cwd=await mkdtemp(join(base,'branchlight-review-'))
  t.after(async()=>{
    assert.equal(dirname(cwd),base);assert.match(basename(cwd),/^branchlight-review-/)
    await rm(cwd,{recursive:true,force:true,maxRetries:5})
  })
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'}})
  git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');git('config','core.autocrlf','false')
  const write=(path,text)=>writeFile(join(cwd,path),text)
  await write('app.js','// context\nconst count = 1\n// tail\n')
  await write('notes.txt','base\n');git('add','--','app.js','notes.txt');git('commit','-m','base')
  const session={id:'local'},other={id:'other'}
  const agent={session,status:'idle',inbox:{nextStep:[],nextTurn:[]},model:{current:()=>({model:'test',provider:'offline'})}}
  let route,tool
  const models=[],sent=[]
  const finding={path:'app.js',side:'new',line:2,severity:'warning',title:'Check count',body:'Confirm the new count is intended.'}
  const ctx={sessions:{get:id=>id===session.id?session:id===other.id?other:null},tools:{register:x=>tool=x},effect:f=>f(),
    workingDirectory:{get:()=>cwd,host:()=>null},sandboxPolicy:{resolve:()=>({mode:'workspace-write',workspaceRoot:cwd})},
    webServer:{getOrigin:()=> 'http://127.0.0.1:49715'},connection:{fetch:{register:r=>route=r}},
    agents:{get:id=>id===session.id?agent:undefined},
    get sessionController(){throw Error('Service not injected')},
    get:key=>key==='sessionController'?{async prompt(request,signal){signal.throwIfAborted();sent.push(request);return {accepted:true}}}:undefined,
    llm:{async *stream(options){
      models.push(options)
      const result=options.purpose==='branchlight-git-conflict'?{summary:'Both branches update the count',suggestion:'const count = 3'}:{summary:'One observation',findings:[finding]}
      yield {type:'text-delta',text:JSON.stringify(result)};yield {type:'finish',reason:{kind:'stop'}}
    }}}
  apply(ctx)
  const rpc=async(action,extra={},sessionId=session.id)=>{
    const msg={type:'client-request',method:'branchlight-git/operate',rpcId:'test',payload:{sessionId,request:{action,workspace:cwd,repo:'.',...extra}}}
    const response=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',headers:{host:'localhost','content-type':'application/json'},body:JSON.stringify(msg)}))
    const {result}=await response.json();if(!result.ok)throw Error(result.error.message);return result.value
  }
  return {cwd,git,write,session,agent,tool,rpc,finding,models,sent}
}

test('review uses staged patch and extra exclusions; fix is bound to the issued finding and exact line',async t=>{
  const {git,write,session,agent,tool,rpc,finding,models,sent}=await fixture(t)
  await write('app.js','// context\nconst count = 2  \n// tail\n')
  await write('notes.txt','omit this excluded sentence\n')
  git('add','--','app.js','notes.txt')
  await write('app.js','// context\nconst count = 3\n// working only\n')
  const {snapshot}=await rpc('status')
  const before=git('status','--porcelain=v1')
  const settings={language:'en',rules:'Check arithmetic first.',excludePatterns:'notes.txt'}
  assert.deepEqual(await rpc('codeReview',{snapshot,...settings}),{staged:true,summary:'One observation',findings:[finding]})
  const modelInput=JSON.stringify(models[0].messages)
  assert.match(modelInput,/const count = 2/);assert.match(modelInput,/Check arithmetic first/)
  assert.doesNotMatch(modelInput,/omit this excluded sentence|working only|const count = 3/)
  const selection={snapshot,path:'app.js',mode:'selection',side:'new',line:1,endLine:2,staged:true,value:'// context\nconst count = 2  '}
  await assert.rejects(rpc('reviewSend',{...selection,value:selection.value.trimEnd()}),/状态|changed/i)
  await assert.rejects(rpc('reviewSend',{...selection,excludePatterns:'*.js'}))
  agent.status='running'
  await assert.rejects(rpc('reviewSend',selection),/busy/i)
  agent.status='idle'
  assert.equal(sent.length,0)
  assert.deepEqual(await rpc('reviewSend',selection),{sent:true})
  assert.equal(sent[0].sessionId,session.id);assert.equal(sent[0].mode,'queue')
  assert.equal(JSON.parse(sent[0].content[0].text.split('\n').at(-1)).code,selection.value)
  const fix={...selection,mode:'fix',line:2,endLine:2,value:'const count = 2  ',name:finding.title,body:finding.body}
  await assert.rejects(rpc('reviewSend',{...fix,body:'This was not issued by review'}),/finding is stale/i)
  await assert.rejects(rpc('reviewSend',fix,'other'),/finding is stale/i)
  assert.deepEqual(await rpc('reviewSend',fix),{sent:true})
  assert.deepEqual(JSON.parse(sent[1].content[0].text.split('\n').at(-1)).finding,{title:finding.title,body:finding.body})
  assert.equal(git('status','--porcelain=v1'),before)
  for(const action of ['codeReview','reviewSend','conflictHelp','reviewPatch','conflictText']){
    await assert.rejects(tool.execute({action},{signal:new AbortController().signal,agent:{session}}))
  }
  await write('app.js','// a newer working copy\n')
  await assert.rejects(rpc('reviewSend',selection),/changed/i)
  await assert.rejects(rpc('codeReview',{snapshot}),/changed/i)
  assert.equal(sent.length,2);assert.equal(models.length,1)
})

test('selection retains the real path and blank context even with custom Git diff configuration',async t=>{
  const {cwd,git,write,rpc,sent}=await fixture(t)
  await mkdir(join(cwd,'b'))
  await write('b/example.js','\nconst value = 1\n')
  git('add','--','b/example.js');git('commit','-m','fixture subfolder')
  git('config','diff.noprefix','true');git('config','diff.suppressBlankEmpty','true')
  await write('b/example.js','\nconst value = 2\n')
  const {snapshot}=await rpc('status')
  const raw=await rpc('diff',{path:'b/example.js'})
  assert.match(raw,/^\+\+\+ b\/b\/example\.js$/m)
  assert.deepEqual(await rpc('reviewSend',{snapshot,mode:'selection',path:'b/example.js',side:'new',line:1,endLine:2,value:'\nconst value = 2'}),{sent:true})
  assert.equal(sent.length,1)
})

test('conflict model gets filtered text only after confirmation; normal session gets path only',async t=>{
  const {cwd,git,write,rpc,models,sent}=await fixture(t)
  git('switch','-c','topic');await write('app.js','// context\nconst count = 2\n// tail\n');git('commit','-am','topic')
  git('switch','main');await write('app.js','// context\nconst count = 3\n// tail\n');git('commit','-am','main')
  assert.throws(()=>git('merge','topic'))
  const {snapshot,conflict}=await rpc('status')
  assert.deepEqual(conflict.map(entry=>entry.path),['app.js'])
  const original=await readFile(join(cwd,'app.js'),'utf8'),index=git('ls-files','-u')
  await assert.rejects(rpc('conflictHelp',{snapshot,path:'notes.txt'}))
  await assert.rejects(rpc('conflictHelp',{snapshot,path:'app.js',excludePatterns:'app.js'}))
  assert.equal(models.length,0)
  const result=await rpc('conflictHelp',{snapshot,path:'app.js'})
  assert.equal(result.suggestion,'const count = 3')
  assert.match(JSON.stringify(models[0].messages),/<<<<<<< HEAD/)
  assert.equal(sent.length,0)
  assert.deepEqual(await rpc('reviewSend',{snapshot,path:'app.js',mode:'conflict'}),{sent:true})
  assert.deepEqual(JSON.parse(sent[0].content[0].text.split('\n').at(-1)),{repo:'.',path:'app.js'})
  assert.equal(await readFile(join(cwd,'app.js'),'utf8'),original)
  assert.equal(git('ls-files','-u'),index)
})
