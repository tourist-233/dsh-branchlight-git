import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lastTurnChanges,lastTurnDiff} from './lastturn.js'

const events=[
  {type:'turn/start',seq:0,time:1000,data:{turn:4}},
  {type:'tool/call',seq:1,time:1100,data:{turn:4,step:1,callId:'w1',name:'write',arguments:JSON.stringify({file_path:'src/app.js',content:'after\n'})}},
  {type:'tool/result',seq:2,time:1200,data:{turn:4,step:1,message:{role:'tool',source:{kind:'tool',callId:'w1'},content:[],isError:false},meta:{operation:'update',path:'src/app.js',diffs:[{path:'src/app.js',oldText:'before\n',newText:'after\n'}]}}},
  {type:'workspace/changes',seq:3,time:1900,data:{turn:4}},
  {type:'turn/end',seq:4,time:2000,data:{turn:4,reason:{kind:'completed'}}},
]

function context({live=true,workspace=true,end=true}={}){
  const logs=[...events]
  if(!end)logs.splice(4,1)
  const summary={turn:4,cwd:'C:/repo',files:[{path:'src/app.js',display:'src/app.js',added:1,deleted:1}],total:1,added:1,deleted:1}
  return {
    sessions:{get:()=>live?{readEvents:async()=>logs}:undefined},
    get(name){
      if(name==='sessionQuery')return {readSession:async()=>({events:logs})}
      if(name==='workspaceChanges'&&workspace)return {
        summary:(sessionId,seq)=>{assert.equal(sessionId,'s1');assert.equal(seq,3);return summary},
        diff:async(sessionId,seq,index,signal)=>{assert.equal(index,0);assert.equal(sessionId,'s1');return {kind:'text',path:'src/app.js',display:'src/app.js',before:true,after:true,coarse:false,hunks:[{oldStart:1,oldLines:1,newStart:1,newLines:1,lines:['-before','+after']}]}},
      }
      return undefined
    },
  }
}

test('lastTurnChanges uses the turn workspace snapshot and keeps tool status visible',async()=>{
  const result=await lastTurnChanges(context(),'s1',{},new AbortController().signal)
  assert.equal(result.available,true);assert.equal(result.state,'ready')
  assert.equal(result.turn,4);assert.equal(result.status,'completed')
  assert.equal(result.source,'workspace');assert.equal(result.total,1)
  assert.deepEqual(result.files.map(file=>[file.path,file.added,file.deleted]),[['src/app.js',1,1]])
  assert.deepEqual(result.edits.map(edit=>[edit.tool,edit.status]),[['write','completed']])
  const diff=await lastTurnDiff(context(),'s1',{offset:0,path:'src/app.js'},new AbortController().signal)
  assert.equal(diff.source,'workspace');assert.deepEqual(diff.diff.hunks[0].lines,['-before','+after'])
  await assert.rejects(lastTurnDiff(context(),'s1',{offset:0,path:'other.js'}),/已变化/)
  await assert.rejects(lastTurnDiff(context(),'s1',{turn:3,offset:0,path:'src/app.js'}),/已变化/)
})

test('falls back to durable tool edit records and cold session storage',async()=>{
  const ctx=context({live:false,workspace:false})
  const result=await lastTurnChanges(ctx,'s1',{},new AbortController().signal)
  assert.equal(result.source,'tools');assert.equal(result.state,'ready');assert.equal(result.added,null)
  assert.deepEqual(result.files.map(file=>file.path),['src/app.js'])
  const diff=await lastTurnDiff(ctx,'s1',{path:'src/app.js'},new AbortController().signal)
  assert.equal(diff.source,'tools')
  assert.equal(diff.diffs[0].oldText,'before\n');assert.equal(diff.diffs[0].newText,'after\n')
  await assert.rejects(lastTurnDiff(ctx,'s1',{path:'missing.js'}),/没有可用/)
})

test('reports running, no-turn and unavailable snapshots without substituting Git changes',async()=>{
  const running=await lastTurnChanges(context({end:false}),'s1',{},new AbortController().signal)
  assert.equal(running.status,'running')
  const noTurn=await lastTurnChanges({sessions:{get:()=>({readEvents:async()=>[]})}},'s1',{},new AbortController().signal)
  assert.equal(noTurn.state,'no-turn');assert.equal(noTurn.turn,null)
  await assert.rejects(lastTurnChanges({sessions:{get:()=>undefined}},'s1',{},new AbortController().signal),/无法读取/)
  const workspace=context()
  workspace.get=name=>name==='workspaceChanges'?{summary:()=>undefined,diff:async()=>undefined}:undefined
  // The session log remains readable even when the live workspace snapshot is gone.
  const fallback=await lastTurnChanges(workspace,'s1',{},new AbortController().signal)
  assert.equal(fallback.source,'tools')
})

test('an interrupted edit without a result is not shown as a successful file change',async()=>{
  const logs=[
    {type:'turn/start',seq:0,time:1000,data:{turn:1}},
    {type:'tool/call',seq:1,time:1100,data:{turn:1,step:1,callId:'e1',name:'edit',arguments:JSON.stringify({file_path:'a.txt',old_string:'a',new_string:'b'})}},
    {type:'turn/end',seq:2,time:2000,data:{turn:1,reason:{kind:'aborted'}}},
  ]
  const ctx={sessions:{get:()=>({readEvents:async()=>logs})}}
  const result=await lastTurnChanges(ctx,'s1',{},new AbortController().signal)
  assert.equal(result.status,'aborted');assert.equal(result.state,'unavailable');assert.equal(result.source,'none')
  assert.equal(result.edits[0].status,'interrupted')
})

test('workspace summary appended after turn/end is still used for aborted turns',async()=>{
  const logs=[
    {type:'turn/start',seq:0,time:1000,data:{turn:5}},
    {type:'tool/call',seq:1,time:1100,data:{turn:5,step:1,callId:'e1',name:'edit',arguments:JSON.stringify({file_path:'src/app.js',old_string:'a',new_string:'b'})}},
    {type:'tool/result',seq:2,time:1200,data:{turn:5,step:1,message:{role:'tool',source:{kind:'tool',callId:'e1'},content:[],isError:false},meta:{diffs:[{path:'src/app.js',oldText:'a',newText:'b'}]}}},
    {type:'turn/end',seq:3,time:2000,data:{turn:5,reason:{kind:'aborted'}}},
    {type:'workspace/changes',seq:4,time:2100,data:{turn:5}},
  ]
  const ctx={
    sessions:{get:()=>({readEvents:async()=>logs})},
    get(name){
      if(name==='workspaceChanges')return {
        summary:()=>({turn:5,cwd:'C:/repo',files:[{path:'src/app.js',display:'src/app.js',added:1,deleted:1},{path:'built.bin',display:'built.bin',added:0,deleted:0,binary:true}],total:2,added:1,deleted:1}),
        diff:async()=>({kind:'text',path:'src/app.js',display:'src/app.js',before:true,after:true,coarse:false,hunks:[]}),
      }
      return undefined
    },
  }
  const summary=await lastTurnChanges(ctx,'s1',{},new AbortController().signal)
  assert.equal(summary.status,'aborted');assert.equal(summary.source,'workspace');assert.equal(summary.total,2)
  assert.deepEqual(summary.files.map(file=>file.path),['src/app.js','built.bin'])
})

test('tool failure reasons are preserved and fallback diff size is bounded',async()=>{
  const logs=[
    {type:'turn/start',seq:0,time:1000,data:{turn:6}},
    {type:'tool/call',seq:1,time:1100,data:{turn:6,step:1,callId:'e1',name:'write',arguments:JSON.stringify({file_path:'a.txt',content:'x'.repeat(20000)})}},
    {type:'tool/result',seq:2,time:1200,data:{turn:6,step:1,message:{role:'tool',source:{kind:'tool',callId:'e1'},content:[],isError:true},error:{name:'FsError',code:'ENOSPC',reason:'disk full'}}},
    {type:'turn/end',seq:3,time:2000,data:{turn:6,reason:{kind:'completed'}}},
  ]
  const failed=await lastTurnChanges({sessions:{get:()=>({readEvents:async()=>logs})}},'s1',{},new AbortController().signal)
  assert.equal(failed.edits[0].status,'failed');assert.equal(failed.edits[0].error,'disk full')
  const many=[
    {type:'turn/start',seq:0,time:1000,data:{turn:7}},
    ...Array.from({length:25},(_,i)=>[
      {type:'tool/call',seq:1+i*2,time:1100+i,data:{turn:7,step:1,callId:'e'+i,name:'edit',arguments:JSON.stringify({file_path:'a.txt',old_string:'old'+i,new_string:'new'+i})}},
      {type:'tool/result',seq:2+i*2,time:1200+i,data:{turn:7,step:1,message:{role:'tool',source:{kind:'tool',callId:'e'+i},content:[],isError:false},meta:{diffs:[{path:'a.txt',oldText:'old'+i,newText:'new'+i}]}}},
    ]).flat(),
    {type:'turn/end',seq:60,time:2000,data:{turn:7,reason:{kind:'completed'}}},
  ]
  const ctx={sessions:{get:()=>({readEvents:async()=>many})}}
  const diff=await lastTurnDiff(ctx,'s1',{turn:7,path:'a.txt'},new AbortController().signal)
  assert.equal(diff.source,'tools');assert.equal(diff.diffs.length,20);assert.equal(diff.truncated,true)
})
