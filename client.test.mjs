import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

function loadPlugin(){
  let loaded
  vm.runInNewContext(readFileSync(new URL('./client.js',import.meta.url),'utf8'),{
    window:{__ModuleLoader__:{load(definition){loaded=definition}}},
  },{filename:'client.js'})
  const plugin=loaded.factory(id=>{
    assert.equal(id,'react')
    return {createElement(){},Fragment:Symbol('Fragment')}
  })
  return {loaded,plugin}
}

test('Branchlight registers sidebar, main panel and conversation tabs',()=>{
  const {loaded,plugin}=loadPlugin()
  assert.equal(loaded.id,'dsh-branchlight-git')
  assert.deepEqual([...plugin.inject].sort(),['connection','layout','locale','sidebarRight','sidebarRightTabs','slots'])
  assert.equal(plugin.changedCount({staged:[{path:'a'}],modified:[{path:'a'},{path:'b'}],untracked:[{path:'c'}],conflict:[]}),3)
  const patch=plugin.parsePatch('diff --git a/note.txt b/note.txt\n--- a/note.txt\n+++ b/note.txt\n@@ -1,2 +1,2 @@\n keep\n-old\n+new\n@@ -8,2 +8,2 @@\n next\n-before\n+after\n')
  assert.equal(patch.hunks.length,2)
  assert.deepEqual(Array.from(patch.hunks[0].rows,row=>[row.kind,row.content]),[['ctx','keep'],['del','old'],['add','new']])
  assert.deepEqual(Array.from(patch.hunks[1].rows,row=>[row.kind,row.code]),[['ctx','next'],['del','before'],['add','after']])
  assert.deepEqual(Array.from(patch.hunks[0].left,row=>[row.kind,row.oldLine??row.newLine]),[['ctx',1],['del',2]])
  assert.deepEqual(Array.from(patch.hunks[0].right,row=>[row.kind,row.newLine??row.oldLine]),[['ctx',1],['add',2]])
  const replacement=plugin.parsePatch('@@ -1,2 +1,1 @@\n-a\n-b\n+c\n').hunks[0]
  assert.equal(replacement.left.length,replacement.right.length)
  assert.equal(replacement.left[1].kind,'del');assert.equal(replacement.right[1].kind,'blank')
  const tree=plugin.buildFileTree([{path:'src/sub/b.js',code:'A'},{path:'src/a.js',code:'M'},{path:'README.md',code:'?'}])
  assert.equal(tree.files[0].name,'README.md')
  assert.equal(tree.dirs.get('src').files[0].name,'a.js')
  assert.equal(tree.dirs.get('src').dirs.get('sub').files[0].name,'b.js')
  const first={hash:'a'},older={hash:'b'},newer={hash:'c'}
  const merged=plugin.mergeHistory([first,older],[newer,first])
  assert.equal(merged.changed,false);assert.deepEqual(Array.from(merged.rows,row=>row.hash),['c','a','b'])
  const reset=plugin.mergeHistory([first,older],[{hash:'x'}])
  assert.equal(reset.changed,true);assert.deepEqual(Array.from(reset.rows,row=>row.hash),['a','b'])
  const many=Array.from({length:501},(_,i)=>({path:`src/new-${i}.js`,code:'?'}))
  const limited=plugin.buildFileTree(many,100)
  assert.equal(limited.dirs.get('src').count,501,'tree keeps the full subtree count for the batch-action guard')
  assert.equal(limited.dirs.get('src').visibleCount,100,'tree limits rendered entries without losing total counts')
  assert.equal(limited.dirs.get('src').files.length,100,'only the visible file page is rendered')
  const registrations=[]
  const locales=[]
  let reviewType
  plugin.apply({
    effect(fn){return fn()},
    locale:{register(namespace,language,messages){locales.push({namespace,language,messages});return ()=>{}},bind(){return key=>key}},
    slots:{
      inject(slot,fn){fn()},
      register(options,component){registrations.push({options,component});return ()=>{}},
    },
    sidebarRightTabs:{register(definition){reviewType=definition;return ()=>{}}},
    sidebarRight:{openTab(){}},
  })
  assert.deepEqual(registrations.map(entry=>entry.options.name).sort(),['conversation.session.header.utilities','conversation.session.header.utilities','conversation.view','main','sidebar.panellist','sidebar.right.pane.tab'])
  const view=registrations.find(entry=>entry.options.name==='conversation.view')
  assert.match(view.options.id,/^branchlight-git-[a-z0-9]+-[a-z0-9]+$/)
  assert.equal(view.options.order,40)
  assert.equal(view.options.label(),'sessionTitle')
  assert.equal(locales.find(item=>item.language==='zh').messages.sessionTitle,'Git')
  assert.equal(typeof view.component,'function')
  const main=registrations.find(entry=>entry.options.name==='main')
  assert.equal(main.options.key,'branchlight-git')
  const sidebar=registrations.find(entry=>entry.options.name==='sidebar.panellist')
  assert.equal(sidebar.options.id,'branchlight-git')
  assert.equal(sidebar.options.label(),'sidebarTitle')
  assert.equal(reviewType.id,'dsh-branchlight-git/review')
  assert.equal(reviewType.kind,'branchlight-git-review')
  assert.equal(reviewType.guide[0].order,50)
  const review=registrations.find(entry=>entry.options.name==='sidebar.right.pane.tab')
  assert.equal(review.options.key,reviewType.id)
  assert.equal(typeof plugin.ReviewPanel,'function')
})

test('Git View never reclaims a saved selection after the page reloads',()=>{
  const viewId=()=>{
    const {plugin}=loadPlugin(),registrations=[]
    plugin.apply({
      effect(fn){return fn()},
      locale:{register(){return ()=>{};},bind(){return key=>key}},
      slots:{inject(slot,fn){fn()},register(options,component){registrations.push({options,component});return ()=>{};}},
      sidebarRightTabs:{register(){return ()=>{}}},
      sidebarRight:{openTab(){}},
    })
    return registrations.find(entry=>entry.options.name==='conversation.view').options.id
  }
  const previousBoot=viewId(),currentBoot=viewId()
  assert.notEqual(previousBoot,currentBoot,'each page load registers a fresh View id')
  // Mirrors the installed host's resolveActiveView fallback rule.
  const tabs=[{id:'chat'},{id:currentBoot}]
  const resolveActiveView=(tabs,selectedId)=>tabs.find(view=>view.id===selectedId)??tabs.find(view=>view.id==='chat')
  assert.equal(resolveActiveView(tabs,previousBoot).id,'chat','a saved Git selection falls back to Chat after reopening')
  assert.equal(resolveActiveView(tabs,currentBoot).id,currentBoot,'clicking Git in the current page load still opens Git')
})
