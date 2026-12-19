import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

// A small synchronous hook runner catches render-time errors without a browser.
function harness(){
  let hooks=[],cursor=0,pendingEffect=[],tree,rendering=false
  const calls=[]
  const storage=new Map()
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
    staged:[{code:'M',path:'src/app.js'}],modified:[{code:'M',path:'src/lib/tool.js'}],untracked:[{code:'?',path:'README.md'}],conflict:[],remotes:['origin','gitee'],stashes:[],merging:false,lastMessage:'initial',snapshot:'test'}
  const fileHistory=[{hash:'c'.repeat(40),time:Date.now()-5000,author:'Tester',subject:'Update app file'}]
  const patch='diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1 +1 @@\n-old\n+new\n'
  let remotes=[
    {name:'origin',address:'https://github.com/alice/project.git',pushAddress:'',pushOnly:false,multiple:false,provider:'github'},
    {name:'gitee',address:'https://gitee.com/alice/project.git',pushAddress:'',pushOnly:false,multiple:false,provider:'gitee'},
  ]
  const ctx={
    locale:{bind:()=>key=>key,register:()=>()=>{},getLocale:()=>({active:'zh'})},
    connection:{rpc:{async call(url,route,payload){
      assert.equal(route,'branchlight-git/operate')
      const action=payload.request.action
      calls.push({...payload.request})
      if(action==='repositories')return {ok:true,value:{workspace:'C:/sample',repos:['.']}}
      if(action==='status')return {ok:true,value:status}
      if(action==='stage'&&payload.request.path==='src')return {ok:true,value:'staged directory'}
      if(action==='diff')return {ok:true,value:patch}
      if(action==='fileHistory')return {ok:true,value:fileHistory}
      if(action==='commitInfo')return {ok:true,value:'commit ccccccc\nAuthor: Tester\n\nUpdate app file'}
      if(action==='commitFiles')return {ok:true,value:[{code:'M',path:'src/app.js'}]}
      if(action==='identity')return {ok:true,value:{name:'Tester',email:'tester@example.invalid'}}
      if(action==='githubAccounts')return {ok:true,value:{available:true,accounts:['alice']}}
      if(action==='remoteInfo')return {ok:true,value:{remote:'origin',ref:'refs/heads/main',exists:true,address:remotes[0].address,pushOnly:false,multiple:false}}
      if(action==='remoteList')return {ok:true,value:remotes}
      if(action==='branches')return {ok:true,value:['refs/heads/main','refs/tags/v1']}
      if(action==='accountStore')return {ok:true,value:{ok:true}}
      if(action==='create'){
        if(payload.request.mode!=='stay')status.branch=payload.request.value
        return {ok:true,value:''}
      }
      if(action==='remoteSave'){
        remotes=[...remotes.filter(item=>item.name!==payload.request.name),{name:payload.request.name,address:payload.request.value,pushAddress:'',pushOnly:payload.request.mode==='pushOnly',multiple:false,provider:payload.request.name==='gitee'?'gitee':'custom'}]
        return {ok:true,value:true}
      }
      if(['push','pushTag','commitPush'].includes(action))return {ok:true,value:true}
      throw Error('Unexpected action '+action)
    }}},
    layout:{selectPanel(){}},
  }
  let loaded
  const localStorage={getItem:key=>storage.has(key)?storage.get(key):null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)}
  vm.runInNewContext(readFileSync(new URL('./client.js',import.meta.url),'utf8'),{window:{__ModuleLoader__:{load(definition){loaded=definition}}},queueMicrotask,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,localStorage}, {filename:'client.js'})
  plugin=loaded.factory(()=>React)
  return {render,get tree(){return tree},React,status,fileHistory,calls}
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
const field=(tree,placeholder)=>{let found;walk(tree,node=>{if(!found&&node.type==='input'&&node.props.placeholder===placeholder)found=node});return found}
const inputByLabel=(tree,label)=>{let found;walk(tree,node=>{if(!found&&node.type==='input'&&node.props['aria-label']===label)found=node});return found}
const selectByLabel=(tree,label)=>{let found;walk(tree,node=>{if(!found&&node.type==='select'&&node.props['aria-label']===label)found=node});return found}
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

test('multi-provider account profiles, remote management, bound account push and tag push',async()=>{
  const h=harness();h.render();await tick()
  await button(h.tree,'identity').props.onClick();await tick()
  assert(textOf(h.tree).includes('accounts')&&textOf(h.tree).includes('remoteManage'),'account and remote management panels render')
  assert(button(h.tree,'addGithub')&&button(h.tree,'addPlatform'),'both account methods are visible by default at the bottom of the account section')
  assert(!button(h.tree,'＋'),'the plus button is removed from account management')
  assert(!field(h.tree,'profileUsername'),'multi-platform form stays hidden until selected')
  assert(!inputByLabel(h.tree,'remoteAddress'),'remote editor is closed until a remote is edited')
  const editRemoteButton=button(h.tree,'editRemote')
  assert(editRemoteButton,'remote edit action is available')
  await editRemoteButton.props.onClick();await tick()
  assert.equal(inputByLabel(h.tree,'remoteAddress').props.value,'https://github.com/alice/project.git','clicking edit opens the remote editor with its address')
  await button(h.tree,'addPlatform').props.onClick();await tick()
  selectByLabel(h.tree,'profileProvider').props.onChange({target:{value:'gitee'}})
  assert.equal(field(h.tree,'profileHost').props.value,'gitee.com')
  field(h.tree,'profileUsername').props.onChange({target:{value:'alice'}})
  field(h.tree,'profileEmail').props.onChange({target:{value:'alice@example.invalid'}})
  field(h.tree,'profileToken').props.onChange({target:{value:'secret-token'}})
  await button(h.tree,'addProfile').props.onClick();await tick()
  assert(textOf(h.tree).includes('alice@example.invalid'),'profile is added to the list')
  const stored=h.calls.find(call=>call.action==='accountStore')
  assert.equal(stored.provider,'gitee');assert.equal(stored.host,'gitee.com');assert.equal(stored.value,'secret-token')
  assert(!JSON.stringify(h.tree).includes('secret-token'),'token is not kept in component state')
  selectByLabel(h.tree,'bindAccount · gitee').props.onChange({target:{value:'gitee:gitee.com:alice'}})
  assert.equal(selectByLabel(h.tree,'bindAccount · gitee').props.value,'gitee:gitee.com:alice','account binding is persisted')
  field(h.tree,'remoteName').props.onChange({target:{value:'upstream'}})
  field(h.tree,'newRemoteUrl').props.onChange({target:{value:'https://gitee.com/alice/upstream.git'}})
  await button(h.tree,'addRemote').props.onClick();await tick()
  assert(textOf(h.tree).includes('https://gitee.com/alice/upstream.git'),'new remote appears in confirmation')
  await button(h.tree,'confirm · remoteSave').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='remoteSave'&&call.mode==='add'&&call.name==='upstream'))
  await button(h.tree,'← back').props.onClick();await tick()
  await button(h.tree,'status').props.onClick();await tick()
  await button(h.tree,'push').props.onClick();await tick()
  await button(h.tree,'gitee · gitee').props.onClick();await tick()
  await button(h.tree,'confirm · push').props.onClick();await tick()
  let pushed=h.calls.filter(call=>call.action==='push').at(-1)
  assert.equal(pushed.remote,'gitee');assert.equal(pushed.username,'alice','bound account username is sent to the credential helper')
  await button(h.tree,'branches').props.onClick();await tick()
  await button(h.tree,'v1').props.onClick();await tick()
  await button(h.tree,'pushTag').props.onClick();await tick()
  await button(h.tree,'gitee · gitee').props.onClick();await tick()
  await button(h.tree,'confirm · pushTag').props.onClick();await tick()
  const tagged=h.calls.filter(call=>call.action==='pushTag').at(-1)
  assert.deepEqual({value:tagged.value,remote:tagged.remote,username:tagged.username},{value:'v1',remote:'gitee',username:'alice'})
})

test('creating a branch shows a readable completion notice without raw command output',async()=>{
  const h=harness();h.render();await tick()
  await button(h.tree,'branches').props.onClick();await tick()
  field(h.tree,'name').props.onChange({target:{value:'feature'}})
  await button(h.tree,'create').props.onClick();await tick()
  assert(textOf(h.tree).includes('main → feature'),'review shows the new branch name')
  await button(h.tree,'confirm · create').props.onClick();await tick()
  const notice=textOf(h.tree)
  assert(notice.includes('create · done'),'completion notice uses readable action and status labels')
  assert(h.calls.some(call=>call.action==='create'&&call.value==='feature'))
})
