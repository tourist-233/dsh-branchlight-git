import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bundle } from './build-client.mjs'
import { createSettings } from './settings/client.js'
import { createAccountStore } from './settings/accounts.js'
import { settings, settingsActions } from './settings/host.js'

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
