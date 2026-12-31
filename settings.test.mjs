import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bundle } from './build-client.mjs'
import { createSettings } from './settings/client.js'
import { createAccountStore } from './settings/accounts.js'
import { createPreferences } from './settings/preferences.js'
import { settings, settingsActions } from './settings/host.js'

test('preferences validate storage and writes, notify mounted consumers and reset one group',()=>{
  let raw='{"historyLimit":-1,"showCount":"no","token":"private"}',seen,cleanup
  const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}}
  const prefs=createPreferences({useMemo:fn=>fn(),useState:v=>[v,next=>{seen=next}],useEffect:fn=>{cleanup=fn()}},storage)
  assert.deepEqual(prefs.useValues(),prefs.defaults)
  assert.equal(new Set(prefs.items.map(i=>i.key)).size,prefs.items.length)
  for(const item of prefs.items){assert(item.label[0]&&item.label[1]);prefs.save({[item.key]:item.defaultValue})}
  prefs.save({historyLimit:30,conventional:false});assert.equal(seen.historyLimit,30);assert(!raw.includes('private'))
  for(const patch of [{token:'secret'},{historyLimit:'30'},{draftPrompt:'a'.repeat(2001)},{showCount:0},{tabLayout:['-status']}])assert.throws(()=>prefs.save(patch))
  prefs.reset('display');assert.equal(seen.historyLimit,150);assert.equal(seen.conventional,false)
  cleanup();prefs.save({historyLimit:50});assert.equal(seen.historyLimit,150)
  raw='bad JSON';assert.deepEqual(prefs.get(),prefs.defaults)
  storage.setItem=()=>{throw Error('quota')};assert.throws(()=>prefs.save({showCount:false}),/quota/)
})

test('shipped DSH client matches the settings and workbench sources',async()=>{
  const entry=await readFile(new URL('./client.js',import.meta.url),'utf8')
  assert.ok(entry.replace(/\r\n/g,'\n')===bundle(),'Rebuild with node build-client.mjs')
})

test('general settings register independently of session and repository services',()=>{
  const panel=createSettings({createElement(){}},createAccountStore())
  const slots=[]
  panel.register({locale:{bind:()=>key=>panel.labels[key][0]},slots:{
    inject:(_,fn)=>fn(),register:slot=>slots.push(slot),
  }},'branchlight-git',()=>{},'')
  assert.deepEqual(slots.map(slot=>slot.name),['main','sidebar.panellist'])
  assert.equal(slots[0].key,slots[1].id)
  assert.equal(slots[1].label(),'枝光 Git')
  for(const pair of Object.values(panel.labels))assert.ok(pair.length===2&&pair.every(Boolean))
})

test('general settings cannot dispatch repository operations',async()=>{
  for(const action of ['identity','identitySave','commit','wtSwitch']){
    assert.ok(!settingsActions.includes(action))
    await assert.rejects(settings({action}),/不支持/)
  }
  for(const action of settingsActions)await assert.rejects(settings({action},AbortSignal.abort()),/取消/)
})
