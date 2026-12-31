import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {apply} from './index.js'

test('collaboration actions are owner-UI only and validated with their form fields',async()=>{
  const base=await realpath(tmpdir()),cwd=await mkdtemp(join(base,'branchlight-pr-rpc-'))
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false')
  await writeFile(join(cwd,'a.txt'),'base\n');git('add','-A');git('commit','-m','base')
  const session={id:'local'};let route,tool,dispose
  const ctx={sessions:{get:id=>id==='local'?session:null},tools:{register:value=>{tool=value}},effect:fn=>{dispose=fn()},
    workingDirectory:{get:()=>cwd,host:()=>null},sandboxPolicy:{resolve:()=>({mode:'danger-full-access',workspaceRoot:cwd})},
    webServer:{getOrigin:()=> 'http://127.0.0.1:49715'},connection:{fetch:{register:value=>{route=value}}}}
  apply(ctx)
  const rpc=async(action,extra={})=>{
    const request={action,workspace:cwd,repo:'.',...extra}
    const msg={type:'client-request',method:'branchlight-git/operate',rpcId:'test',payload:{sessionId:'local',request}}
    const res=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',headers:{host:'localhost','content-type':'application/json'},body:JSON.stringify(msg)}))
    const {result}=await res.json();if(!result.ok)throw Error(result.error.message);return result.value
  }
  try{
    await assert.rejects(rpc('prOverview'),/尚未配置远程仓库/,'overview reaches the collaboration adapter')
    await assert.rejects(rpc('prCreate',{title:'Title',body:'Description',base:'main',hash:'a'.repeat(40)}),/尚未配置远程仓库/,'PR form fields pass request validation')
    await assert.rejects(rpc('prDraft',{base:'main',language:'zh'}),/尚未配置远程仓库/)
    await assert.rejects(rpc('ciAnalyze',{value:'1',language:'zh'}),/尚未配置远程仓库/)
    const exec={signal:new AbortController().signal,agent:session}
    for(const action of ['prOverview','prCreate','prDraft','ciAnalyze'])await assert.rejects(tool.execute({action},exec),/Invalid or unsupported Git request/)
    dispose();await assert.rejects(rpc('prOverview'))
  }finally{
    assert(dirname(cwd)===base&&basename(cwd).startsWith('branchlight-pr-rpc-'))
    await rm(cwd,{recursive:true,force:true,maxRetries:5})
  }
})
