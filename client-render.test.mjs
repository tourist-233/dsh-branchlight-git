import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

// A small synchronous hook runner catches render-time errors without a browser.
function harness(){
  let hooks=[],cursor=0,pendingEffect=[],tree,rendering=false
  const equal=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((value,i)=>Object.is(value,b[i]))
  const hook=init=>{if(cursor>=hooks.length)hooks.push(init);return hooks[cursor++]}
  const effect=(fn,deps)=>{const h=hook({});if(!h.deps||!equal(h.deps,deps)){h.deps=deps;pendingEffect.push({h,fn})}}
  const React={
    Fragment:Symbol('Fragment'),
    createElement(type,props,...children){
      const p={...(props||{})}
      if(children.length===1)p.children=children[0]
      else if(children.length)p.children=children
      if(p.ref){const node={scrollTop:0,scrollIntoView(){},contains(){return false}};if(typeof p.ref==='function')p.ref(node);else p.ref.current=node}
      if(typeof type==='function')return type(p)
      return {type,props:p}
    },
    useRef(init){return hook({current:init})},
    useReducer(reducer,init){const h=hook({value:init});return [h.value,action=>{h.value=reducer(h.value,action);schedule()}]},
    useState(init){return React.useReducer((_,next)=>typeof next==='function'?next(_):next,init)},
    useMemo(fn,deps){const h=hook({});if(!h.deps||!equal(h.deps,deps)){h.value=fn();h.deps=deps}return h.value},
    useEffect(fn,deps){effect(fn,deps)},useLayoutEffect(fn,deps){effect(fn,deps)},
  }
  let plugin
  const adapters={locale:{},connection:{},layout:{}}
  function schedule(){if(rendering)return;rendering=true;render();rendering=false}
  function render(){
    cursor=0;pendingEffect=[]
    tree=plugin.Panel({ctx,sessionId:'local-session',GitIcon:()=>null})
    const effects=pendingEffect;pendingEffect=[]
    for(const {h,fn} of effects){if(h.cleanup)h.cleanup();const cleanup=fn();if(typeof cleanup==='function')h.cleanup=cleanup}
  }
  const status={root:'C:/sample',branch:'main',head:'a'.repeat(40),parent:'b'.repeat(40),upstream:'origin/main',ahead:1,behind:0,
    staged:[{code:'M',path:'src/app.js'}],modified:[{code:'M',path:'src/lib/tool.js'}],untracked:[{code:'?',path:'README.md'}],conflict:[],remotes:['origin'],stashes:[],merging:false,lastMessage:'initial',snapshot:'test'}
  const fileHistory=[{hash:'c'.repeat(40),time:Date.now()-5000,author:'Tester',subject:'Update app file'}]
  const patch='diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1 +1 @@\n-old\n+new\n'
  const ctx={
    locale:{bind:()=>key=>key,register:()=>()=>{},getLocale:()=>({active:'zh'})},
    connection:{rpc:{async call(url,route,payload){
      assert.equal(route,'branchlight-git/operate')
      const action=payload.request.action
      if(action==='repositories')return {ok:true,value:{workspace:'C:/sample',repos:['.']}}
      if(action==='status')return {ok:true,value:status}
      if(action==='stage'&&payload.request.path==='src')return {ok:true,value:'staged directory'}
       if(action==='diff')return {ok:true,value:patch}
       if(action==='fileHistory')return {ok:true,value:fileHistory}
       if(action==='commitInfo')return {ok:true,value:'commit ccccccc\nAuthor: Tester\n\nUpdate app file'}
       if(action==='commitFiles')return {ok:true,value:[{code:'M',path:'src/app.js'}]}
      throw Error('Unexpected action '+action)
    }}},
    layout:{selectPanel(){}},
  }
  let loaded
  vm.runInNewContext(readFileSync(new URL('./client.js',import.meta.url),'utf8'),{window:{__ModuleLoader__:{load(definition){loaded=definition}}},queueMicrotask,AbortController,setTimeout,clearTimeout,setInterval,clearInterval}, {filename:'client.js'})
  plugin=loaded.factory(()=>React)
  return {render,get tree(){return tree},React,status,fileHistory}
}

function walk(node,visit){
  if(node==null||typeof node==='boolean')return
  if(Array.isArray(node)){for(const item of node)walk(item,visit);return}
  if(typeof node!=='object')return
  visit(node);walk(node.props?.children,visit)
}
function textOf(node){
  if(node==null||typeof node==='boolean')return ''
  if(typeof node==='string'||typeof node==='number')return String(node)
  if(Array.isArray(node))return node.map(textOf).join('')
  return textOf(node.props?.children)
}
const button=(tree,label)=>{let found;walk(tree,node=>{if(!found&&node.type==='button'&&textOf(node)===label)found=node});return found}
const tick=()=>new Promise(resolve=>setTimeout(resolve,15))

test('workbench renders status, side-by-side diff and file history without a hook error',async()=>{
  const h=harness();h.render()
  await tick()
  assert(button(h.tree,'app.js'),'tree file row renders after opening the repository')
  let stageFolder
  walk(h.tree,node=>{if(!stageFolder&&node.type==='button'&&typeof node.props.onClick==='function'&&node.props.title==='stageDir · src')stageFolder=node})
  assert(stageFolder,'directory-level staging is available')
  await stageFolder.props.onClick({preventDefault(){},stopPropagation(){}});await tick()
  assert(textOf(h.tree).includes('autoRefresh'),'auto-refresh control is present')
  await button(h.tree,'app.js').props.onClick();await tick()
  assert(textOf(h.tree).includes('leftSide')&&textOf(h.tree).includes('rightSide'),'both sides render')
  let numbered=false,added=false
  walk(h.tree,node=>{if(String(node.props?.className).includes('numberedLine'))numbered=true;if(String(node.props?.className).includes('add'))added=true})
  assert(numbered&&added,'aligned numbered rows render')
  await button(h.tree,'lineHistory').props.onClick();await tick()
  assert(textOf(h.tree).includes('Update app file'),'file history rows render')
  let historyButton
  walk(h.tree,node=>{if(!historyButton&&node.type==='button'&&textOf(node).includes('Update app file'))historyButton=node})
  assert(historyButton,'file history commit is selectable')
  await historyButton.props.onClick();await tick()
  assert(textOf(h.tree).includes('Update app file'),'file history opens commit details')
  assert.equal(h.status.staged.length,1,'viewing file history does not stage or alter files')
})
