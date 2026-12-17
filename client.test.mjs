import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

test('Branchlight registers sidebar, main panel and conversation tabs',()=>{
  let loaded
  vm.runInNewContext(readFileSync(new URL('./client.js',import.meta.url),'utf8'),{
    window:{__ModuleLoader__:{load(definition){loaded=definition}}},
  },{filename:'client.js'})
  assert.equal(loaded.id,'dsh-branchlight-git')
  const plugin=loaded.factory(id=>{
    assert.equal(id,'react')
    return {createElement(){},Fragment:Symbol('Fragment')}
  })
  assert.deepEqual([...plugin.inject].sort(),['connection','layout','locale','slots'])
  const registrations=[]
  plugin.apply({
    effect(fn){return fn()},
    locale:{register(){return ()=>{}},bind(){return key=>key}},
    slots:{
      inject(slot,fn){fn()},
      register(options,component){registrations.push({options,component});return ()=>{}},
    },
  })
  assert.deepEqual(registrations.map(entry=>entry.options.name).sort(),['conversation.view','main','sidebar.panellist'])
  const view=registrations.find(entry=>entry.options.name==='conversation.view')
  assert.equal(view.options.id,'branchlight-git')
  assert.equal(view.options.order,40)
  assert.equal(view.options.label(),'title')
  assert.equal(typeof view.component,'function')
  const main=registrations.find(entry=>entry.options.name==='main')
  assert.equal(main.options.key,'branchlight-git')
})
