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

test('PR and worktree preferences validate, and batch six exports, imports atomically and resets all',()=>{
  const store=new Map([['branchlight-git:accounts:v1','[{"secret":"keep"}]']])
  const storage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,value)}
  const prefs=createPreferences({},storage)
  for(const key of ['prScope','prCreationMode','prBase','prBaseCustom','prRemote','prExpandFailures','wtNamePrefix','wtPromptSwitch','wtSizeWarningMb','wtDefaultDir'])assert.ok(prefs.items.some(item=>item.key===key),key)
  assert.equal(prefs.items.find(item=>item.key==='prBaseCustom').input,true)
  assert.equal(prefs.get().wtSizeWarningMb,2048)
  prefs.save({prScope:'all',prCreationMode:'draft',prBase:'develop',prBaseCustom:'release/next',prRemote:'origin',prExpandFailures:false})
  prefs.save({wtNamePrefix:'wip-',wtPromptSwitch:false,wtSizeWarningMb:512,wtDefaultDir:'D:/worktrees'})
  for(const patch of [{prScope:'bogus'},{wtSizeWarningMb:123},{wtNamePrefix:'a'.repeat(25)},{wtNamePrefix:'Bad-'},{wtNamePrefix:'1bad-'},{wtNamePrefix:'bad_'},{wtDefaultDir:1},{prExpandFailures:'yes'}]){
    assert.throws(()=>prefs.save(patch),error=>error.code==='INVALID_PREFERENCE'&&!!error.key)
  }

  const doc=JSON.parse(prefs.exportData())
  assert.equal(doc.format,'branchlight-git-preferences');assert.equal(doc.version,1)
  assert.equal(doc.preferences.prBaseCustom,'release/next');assert.equal(doc.preferences.wtNamePrefix,'wip-')
  assert(!JSON.stringify(doc).includes('secret'))
  prefs.save({prScope:'branch',wtNamePrefix:'x-'})
  const partial={format:doc.format,version:1,preferences:{prScope:'all',wtNamePrefix:'dev-'}}
  assert.deepEqual(prefs.importData(JSON.stringify(partial)),{count:2})
  assert.equal(prefs.get().prScope,'all');assert.equal(prefs.get().wtNamePrefix,'dev-')
  assert.equal(prefs.get().prBaseCustom,'');assert.equal(prefs.get().wtSizeWarningMb,2048)
  assert.equal(store.get('branchlight-git:accounts:v1'),'[{"secret":"keep"}]')

  const before=store.get('branchlight-git:preferences:v1')
  for(const bad of [
    '{', '{"format":"other","version":1,"preferences":{}}',
    JSON.stringify({format:doc.format,version:2,preferences:{}}),
    JSON.stringify({format:doc.format,version:1,preferences:{unknownKey:true}}),
    JSON.stringify({format:doc.format,version:1,preferences:{prScope:'all',wtSizeWarningMb:-1}}),
    JSON.stringify({format:doc.format,version:1,preferences:{tabLayout:['-status']}}),
    'x'.repeat(200001),
  ])assert.throws(()=>prefs.importData(bad))
  assert.equal(store.get('branchlight-git:preferences:v1'),before,'failed import never writes partially')

  prefs.resetAll();assert.deepEqual(prefs.get(),prefs.defaults)
  assert.equal(store.get('branchlight-git:accounts:v1'),'[{"secret":"keep"}]')
})

test('custom review rules are a bounded AI preference with local export and reset support',()=>{
  const values=new Map()
  const prefs=createPreferences({},{getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)})
  assert.equal(prefs.items.find(item=>item.key==='reviewRules').group,'ai')
  prefs.save({reviewRules:'检查空值\nReview error paths'})
  assert.throws(()=>prefs.save({reviewRules:'a'.repeat(2001)}),error=>error.code==='INVALID_PREFERENCE'&&error.key==='reviewRules')
  const exported=prefs.exportData()
  prefs.reset('ai');assert.equal(prefs.get().reviewRules,'')
  prefs.importData(exported);assert.equal(prefs.get().reviewRules,'检查空值\nReview error paths')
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
