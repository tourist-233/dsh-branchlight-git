import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {apply} from './index.js'

test('owner RPC exposes read-only last-turn changes and read tool stays read-only',async()=>{
  const base=await realpath(tmpdir()),cwd=await mkdtemp(join(base,'branchlight-phase1-'))
  const signal=new AbortController().signal
  const events=[
    {type:'turn/start',seq:0,time:1000,data:{turn:2}},
    {type:'tool/call',seq:1,time:1100,data:{turn:2,step:1,callId:'w1',name:'write',arguments:JSON.stringify({file_path:'src/app.js',content:'after\n'})}},
    {type:'tool/result',seq:2,time:1200,data:{turn:2,step:1,message:{role:'tool',source:{kind:'tool',callId:'w1'},content:[],isError:false},meta:{diffs:[{path:'src/app.js',oldText:'before\n',newText:'after\n'}]}}},
    {type:'workspace/changes',seq:3,time:1900,data:{turn:2}},
    {type:'turn/end',seq:4,time:2000,data:{turn:2,reason:{kind:'completed'}}},
  ]
  const session={id:'local',readEvents:async()=>events}
  let route,tool,dispose
  const ctx={
    sessions:{get:id=>id==='local'?session:null},tools:{register:value=>{tool=value}},effect:fn=>{dispose=fn()},
    workingDirectory:{get:()=>cwd,host:()=>null},sandboxPolicy:{resolve:()=>({mode:'danger-full-access',workspaceRoot:cwd})},
    webServer:{getOrigin:()=> 'http://127.0.0.1:49715'},connection:{fetch:{register:value=>{route=value}}},
    get(name){
      if(name==='workspaceChanges')return {
        summary:(id,seq)=>{assert.equal(id,'local');assert.equal(seq,3);return {turn:2,cwd,files:[{path:'src/app.js',display:'src/app.js',added:1,deleted:1}],total:1,added:1,deleted:1}},
        diff:async(id,seq,index,signal)=>({kind:'text',path:'src/app.js',display:'src/app.js',before:true,after:true,coarse:false,hunks:[{oldStart:1,oldLines:1,newStart:1,newLines:1,lines:['-before','+after']}]}),
      }
      return undefined
    },
  }
  apply(ctx)
  const rpc=async(action,extra={})=>{
    const request={action,workspace:cwd,repo:'.',...extra}
    const msg={type:'client-request',method:'branchlight-git/operate',rpcId:'test',payload:{sessionId:'local',request}}
    const res=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',headers:{host:'localhost','content-type':'application/json'},body:JSON.stringify(msg)}))
    const {result}=await res.json();if(!result.ok)throw Error(result.error.message);return result.value
  }
  try{
    const summary=await rpc('lastTurnChanges')
    assert.equal(summary.source,'workspace');assert.equal(summary.turn,2);assert.equal(summary.total,1)
    assert.deepEqual(summary.files.map(file=>file.path),['src/app.js'])
    const diff=await rpc('lastTurnDiff',{offset:0,path:'src/app.js'})
    assert.equal(diff.source,'workspace');assert.deepEqual(diff.diff.hunks[0].lines,['-before','+after'])
    const exec={signal,agent:session}
    assert.equal(JSON.parse(await tool.execute({action:'lastTurnChanges'},exec)).turn,2)
    assert.equal(JSON.parse(await tool.execute({action:'lastTurnDiff',offset:0,path:'src/app.js'},exec)).diff.hunks[0].lines[1],'+after')
    for(const action of ['discardHunk','stageHunk'])await assert.rejects(tool.execute({action},exec),/Invalid or unsupported Git request/)
    dispose();await assert.rejects(rpc('lastTurnChanges'))
  }finally{
    assert(dirname(cwd)===base&&basename(cwd).startsWith('branchlight-phase1-'))
    await rm(cwd,{recursive:true,force:true,maxRetries:5})
  }
})
