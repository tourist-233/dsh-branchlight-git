import {test} from 'node:test'
import assert from 'node:assert/strict'
import {draft,excerpt} from './draft.js'

const session = {id:'test', deriveMessages(){throw Error('must not read history')}}
const patch = 'diff --git a/foo.js b/foo.js\nindex 1..2\n--- a/foo.js\n+++ b/foo.js\n@@ -1 +1 @@\n-before\n+after\n'
const delta = text => ({type:'text-delta',text})
const finish = kind => ({type:'finish',reason:{kind}})
function mock(chunks) {
  const calls = []
  return {
    calls,
    agents:{get(id){assert.equal(id,session.id);return {model:{current:()=>({provider:'fake',model:'selected'})}}}},
    llm:{async *stream(options){calls.push(options);yield* chunks}}
  }
}

test('only selected model and one bounded, filtered staged diff; no tools or history', async()=>{
  const ctx = mock([{type:'reasoning-delta',text:'hidden'},delta('fix: '),delta('修复展示'),
    {type:'block-end',block:{type:'text',text:'fix: 修复展示'}},finish('stop')])
  const data = patch + '+password="EXCLUDED"\n+https://me:EXCLUDED@example.test\n+me@example.test\n' +
    'diff --git a/.env.local b/.env.local\n@@ test\n+EXCLUDED\n' +
    'diff --git a/x b/x\n@@ test\n+-----BEGIN PRIVATE KEY-----\n+EXCLUDED\n' + patch.repeat(500)
  assert.equal(await draft(ctx,session,data,'zh-CN'),'fix: 修复展示')
  assert.equal(ctx.calls.length,1)
  const [call]=ctx.calls
  assert.equal(call.provider,'fake');assert.equal(call.model,'selected');assert.equal(call.tools,undefined)
  assert.equal(call.messages.length,1);assert.match(call.system,/Chinese/)
  const sent=JSON.parse(call.messages[0].content[0].text)
  assert(sent.length<=12000);assert.match(sent,/after/);assert.doesNotMatch(sent,/EXCLUDED|me@example|\.env/)
})

test('delta-only response, no language interpolation, plain first line', async()=>{
  const ctx=mock([delta('```text\n`fix: repair list`\n```'),finish('stop')])
  assert.equal(await draft(ctx,session,patch,'UNTRUSTED'),'fix: repair list')
  assert.doesNotMatch(ctx.calls[0].system,/UNTRUSTED/)
})

test('empty or sensitive-only patch, abort and missing model never dispatch',async()=>{
  const ctx=mock([])
  for (const data of ['', 'diff --git a/.env b/.env\n@@\n+FOO=bar', 'Binary files a and b differ']) await assert.rejects(draft(ctx,session,data,'en'))
  await assert.rejects(draft(ctx,session,patch,'en',AbortSignal.abort()),{name:'AbortError'})
  ctx.agents.get=()=>undefined
  await assert.rejects(draft(ctx,session,patch,'en'),/Select a model/)
  assert.equal(ctx.calls.length,0)
})

test('reject incomplete, tool, aborted, empty, and error responses',async()=>{
  for (const chunks of [[finish('stop')],[delta('unfinished')],...['max-tokens','aborted','error','tool-calls'].map(k=>[delta('unfinished'),finish(k)])]) {
    await assert.rejects(draft(mock(chunks),session,patch,'en'),/No usable/)
  }
})

test('ordinary long paths and identifiers are not mistaken for secrets',()=>{
  const file='src/main/java/com/meprojector/client/ProjectorTerminalScreen.java'
  const safe=`diff --git a/${file} b/${file}\nindex 1..2 100644\n--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n-old\n+new\n+final String projectPatternListHandlerName = "value";\n`
  assert.match(excerpt(safe),/\+new/);assert.match(excerpt(safe),/projectPatternListHandlerName/)
  assert.doesNotMatch(excerpt(safe+'diff --git a/password.txt b/password.txt\n@@ -1 +1 @@\n+private\n'),/private/)
  assert.doesNotMatch(excerpt(safe+'diff --git a/app.js b/app.js\n@@ -1 +1 @@\n+const key = "aB3dE5fG7hI9jK1lM3nO5pQ7rS9tU1vW";\n'),/aB3dE5fG7hI9jK1lM3nO5pQ7rS9tU1vW/)
})
