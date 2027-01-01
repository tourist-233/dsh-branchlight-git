import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

// A small synchronous hook runner catches render-time errors without a browser.
function harness({rejectPush=false,rejectMore=false,slowOlder=false,slowReview=false,wtFull=true,wtReject={},wtRejectDirectory={},prefs={},storage=new Map(),historyInitial=null,historyExtra=[],prBaseBranches=['develop','release'],prDefaultBranch='main',wtKeepNewTree=true,diffs={},codeReviewResult=null,conflictHelpResult=null,reviewSendResult=null,rejectReviewSend=false,reviewStaged=undefined}={}){
  let hooks=[],cursor=0,pendingEffect=[],tree,rendering=false
  const calls=[],opened=[],tabDefs=[],localeMaps={}
  let wtRev=1
  const wtState={workspace:'C:/sample',full:wtFull,snapshot:'wt-snapshot-1',createPrefix:'C:/sample.worktrees/',scanned:0,removedBranches:[],scanBytes:null,
    trees:[
      {id:'C:/sample',path:'C:/sample',branch:'main',head:'a'.repeat(40),main:true,current:true,locked:false,missing:false,dirty:false,bound:1,canSwitch:false,canRemove:false,canTransfer:false,removeReason:'当前仓库不可移除',transferReason:'当前仓库无需移交',bytes:0,partial:false,ahead:0},
      {id:'C:/sample.worktrees/feature',path:'C:/sample.worktrees/feature',branch:'feature',head:'c'.repeat(40),main:false,current:false,locked:false,missing:false,dirty:false,bound:1,canSwitch:true,canRemove:true,canTransfer:true,removeReason:'',transferReason:'',bytes:0,partial:false,ahead:2},
      {id:'C:/sample.worktrees/locked',path:'C:/sample.worktrees/locked',branch:'locked-branch',head:'d'.repeat(40),main:false,current:false,locked:true,missing:false,dirty:true,bound:2,canSwitch:false,canRemove:false,canTransfer:false,removeReason:'工作树已锁定',transferReason:'工作树有未提交改动',bytes:0,partial:false,ahead:0},
    ]}
  const wtResult=()=>({trees:wtState.trees.map(item=>({...item})),snapshot:wtState.snapshot,full:wtState.full,createPrefix:wtState.createPrefix})
  const bumpWt=()=>{wtState.snapshot='wt-snapshot-'+(++wtRev)}
  const prefixFor=directory=>{
    const value=typeof directory==='string'?directory.trim():''
    if(!value)return 'C:/sample.worktrees/'
    if(/[\\/]$/.test(value))return value
    return value.includes('\\')?value+'\\':value+'/'
  }
  const intervals=new Map()
  const windowListeners=new Map()
  const fireWindow=(type,event)=>{for(const fn of [...(windowListeners.get(type)||[])]){try{fn(event)}catch{}}}
  if(Object.keys(prefs).length)storage.set('branchlight-git:preferences:v1',JSON.stringify(prefs))
  storage.set('branchlight-git:accounts:v1',JSON.stringify([{id:'gitee:gitee.com:alice',provider:'gitee',username:'alice',email:'alice@example.invalid',host:'gitee.com'}]))
  storage.set('branchlight-git:remote-accounts:C:/sample',JSON.stringify({gitee:'gitee:gitee.com:alice'}))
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
  let renderTarget
  function schedule(){if(rendering)return;rendering=true;try{render()}finally{rendering=false}}
  function render(){
    cursor=0;pendingEffect=[]
    tree=renderTarget()
    const effects=pendingEffect;pendingEffect=[]
    for(const {h,fn} of effects){if(h.cleanup)h.cleanup();const cleanup=fn();if(typeof cleanup==='function')h.cleanup=cleanup}
  }
  const status={root:'C:/sample',branch:'main',head:'a'.repeat(40),parent:'b'.repeat(40),upstream:'origin/main',ahead:1,behind:0,
    staged:[{code:'M',path:'src/app.js'}],modified:[{code:'M',path:'src/lib/tool.js'}],untracked:[{code:'?',path:'README.md'}],conflict:[],remotes:['origin','gitee'],stashes:[],merging:false,lastMessage:'initial',snapshot:'test'}
  const fileHistory=[{hash:'c'.repeat(40),time:Date.now()-5000,author:'Tester',subject:'Update app file'}]
  const commitRows=[{hash:'a'.repeat(40),parents:['b'.repeat(40)],time:Date.now()-1000,author:'Tester',subject:'Current commit',labels:['main'],files:[{code:'M',path:'src/app.js'}]},{hash:'b'.repeat(40),parents:['c'.repeat(40)],time:Date.now()-5000,author:'Tester',subject:'Older commit',labels:[],files:[{code:'M',path:'src/lib/tool.js'}]},{hash:'c'.repeat(40),parents:[],time:Date.now()-10000,author:'Tester',subject:'First commit',labels:[],files:[]}]
  const patch='diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1 +1 @@\n-old\n+new\n'
  let remotes=[
    {name:'origin',address:'https://github.com/alice/project.git',pushAddress:'',pushOnly:false,multiple:false,provider:'github'},
    {name:'gitee',address:'https://gitee.com/alice/project.git',pushAddress:'',pushOnly:false,multiple:false,provider:'gitee'},
  ]
  const ctx={
    locale:{bind:()=> (key,params)=>params?key+JSON.stringify(params):key,register:()=>()=>{},getLocale:()=>({active:'zh'})},
    connection:{rpc:{async call(url,route,payload){
      assert.equal(route,'branchlight-git/operate')
      const action=payload.request.action
      calls.push({...payload.request})
      const allowed=new Set(['action','repo','workspace','path','value','hash','mode','snapshot','name','email','language','remote','username','provider','host','title','body','base','branch','staged','includeUntracked','limit','offset','hunk','turn','ignoreWhitespace','directory','rules','side','line','endLine'])
      for(const key of ['prompt','template','conventional','stagedOnly','excludePatterns'])allowed.add(key)
      if(Object.keys(payload.request).some(key=>!allowed.has(key)))return {ok:false,error:{message:'Invalid or unsupported Git request'}}
      if(payload.request.directory!==undefined&&!['wtList','wtScan','wtCreate'].includes(action))return {ok:false,error:{message:'Invalid or unsupported Git request'}}
      if(payload.request.side!==undefined&&!['old','new'].includes(payload.request.side))return {ok:false,error:{message:'Invalid or unsupported Git request'}}
      if(['line','endLine'].some(key=>payload.request[key]!==undefined&&(!Number.isInteger(payload.request[key])||payload.request[key]<1)))return {ok:false,error:{message:'Invalid or unsupported Git request'}}
      if(action==='codeReview'){
        const base=typeof codeReviewResult==='function'?codeReviewResult(payload.request):codeReviewResult
        const value=base||{summary:'Review summary',findings:[{path:'src/app.js',line:1,side:'new',severity:'warning',title:'Guard input',body:'Validate the value'},{path:'src/lib/tool.js',line:1,side:'new',severity:'info',title:'Naming',body:'Rename variable'}]}
        return {ok:true,value:{staged:reviewStaged!==undefined?reviewStaged:status.staged.length>0,...value}}
      }
      if(action==='reviewSend'){
        if(rejectReviewSend)return {ok:false,error:{message:'会话正在运行，暂时无法发送。'}}
        const value=typeof reviewSendResult==='function'?reviewSendResult(payload.request):(reviewSendResult||{sent:true})
        return {ok:true,value}
      }
      if(action==='conflictHelp'){
        const value=typeof conflictHelpResult==='function'?conflictHelpResult(payload.request):(conflictHelpResult||{summary:'Conflict summary',suggestion:'Keep both sides carefully'})
        return {ok:true,value}
      }
      if(action==='draft')return {ok:true,value:'Generated commit'}
      if(action==='credentialManager')return {ok:true,value:{ok:true}}
      if(action==='repositories')return {ok:true,value:{workspace:wtState.workspace,repos:['.']}}
      if(action==='status')return {ok:true,value:{...status,root:wtState.workspace,empty:payload.request.repo==='.'?status.empty:false}}
      if(action==='history'&&payload.request.mode==='graph'){
        const initial=typeof historyInitial==='number'?commitRows.slice(0,historyInitial):(historyInitial??commitRows)
        if(payload.request.offset&&rejectMore)return {ok:false,error:{message:'historyChanged'}}
        return {ok:true,value:{rows:payload.request.offset?[initial.at(-1),...historyExtra]:initial,more:!payload.request.offset}}
      }
      if(action==='stage'&&payload.request.path==='src')return {ok:true,value:'staged directory'}
      if(action==='diff'){
        if(slowReview&&payload.request.path==='src/lib/tool.js'){await new Promise(resolve=>setTimeout(resolve,40));return {ok:true,value:patch.replace('+new','+late')}}
        if(slowReview&&payload.request.path==='src/app.js')return {ok:true,value:patch.replace('+new','+fast')}
        const custom=diffs[payload.request.path+(payload.request.staged?':staged':'')]??diffs[payload.request.path]
        return {ok:true,value:custom??patch}
      }
      if(action==='fileHistory')return {ok:true,value:fileHistory}
      if(action==='commitInfo'){
        if(slowOlder&&payload.request.value==='b'.repeat(40))await new Promise(resolve=>setTimeout(resolve,40))
        return {ok:true,value:'commit '+payload.request.value.slice(0,7)+'\nAuthor: Tester\n\n'+(commitRows.find(item=>item.hash===payload.request.value)?.subject||'Update app file')}
      }
      if(action==='commitFiles')return {ok:true,value:commitRows.find(item=>item.hash===payload.request.value)?.files||[{code:'M',path:'src/app.js'}]}
      if(action==='identity')return {ok:true,value:{name:'Tester',email:'tester@example.invalid',localName:'Tester',localEmail:'tester@example.invalid'}}
      if(action==='globalIdentity')return {ok:true,value:{name:'Global Tester',email:'global@example.invalid'}}
      if(action==='globalIdentitySave')return {ok:true,value:{name:payload.request.name,email:payload.request.email}}
      if(action==='defaultBranch')return {ok:true,value:{value:'main'}}
      if(action==='defaultBranchSave')return {ok:true,value:{value:payload.request.value}}
      if(action==='environmentInfo')return {ok:true,value:{git:{available:true,version:'git version 2.45.0'},credentialManager:{available:true,version:'GCM 2.6.0'},platform:'win32'}}
      if(action==='githubAccounts')return {ok:true,value:{available:true,accounts:['alice']}}
      if(action==='remoteInfo')return {ok:true,value:{remote:'origin',ref:'refs/heads/main',exists:true,address:remotes[0].address,pushOnly:false,multiple:false}}
      if(action==='remoteList')return {ok:true,value:remotes}
      if(action==='branches')return {ok:true,value:['refs/heads/main','refs/heads/feature','refs/remotes/origin/main','refs/tags/v1']}
      if(action==='branchDiff'){
        if(payload.request.path)return {ok:true,value:'diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1 +1 @@\n-old\n+feature change\n'}
        return {ok:true,value:{base:payload.request.value,baseHash:'f'.repeat(40),head:'a'.repeat(40),branch:'main',mergeBase:'e'.repeat(40),ahead:2,behind:1,files:[{code:'M',path:'src/app.js'}]}}
      }
      if(action==='lastTurnChanges')return {ok:true,value:{available:true,state:'ready',turn:7,status:'completed',startedAt:Date.now()-3000,endedAt:Date.now()-1000,source:'workspace',files:[{path:'src/app.js',display:'src/app.js',added:2,deleted:1}],total:1,added:2,deleted:1,capped:false,edits:[]}}
      if(action==='lastTurnDiff'){
        if(payload.request.path!=='src/app.js')return {ok:false,error:{message:'该文件没有可用的上一轮修改内容。'}}
        return {ok:true,value:{source:'workspace',turn:7,path:'src/app.js',diff:{kind:'text',path:'src/app.js',display:'src/app.js',before:true,after:true,coarse:false,hunks:[{oldStart:1,oldLines:1,newStart:1,newLines:1,lines:['-old','+new']}]}}}
      }
      if(action==='prOverview')return {ok:true,value:{provider:'github',platform:'GitHub',host:'github.com',owner:'alice',repo:'project',path:'alice/project',repoUrl:'https://github.com/alice/project',remote:payload.request.remote,branch:status.branch,head:'a'.repeat(40),defaultBranch:prDefaultBranch,baseBranches:prBaseBranches,mode:payload.request.mode||'branch',term:'Pull Request',checksSupported:true,prs:[{number:12,title:'Add tooling',state:'open',draft:false,author:'alice',url:'https://github.com/alice/project/pull/12',head:{ref:'main',sha:'a'.repeat(40)},base:{ref:'develop'},mergeStatus:'clean',checksSupported:true,checksState:'failure',checksError:'',checksNote:'',checks:[{id:'11',name:'tests',state:'failure',description:'Tests failed',url:'https://github.com/alice/project/actions/runs/1'},{id:'status:build',name:'build',state:'success',description:'passed',url:''}]},{number:13,title:'Stable release',state:'open',draft:false,author:'alice',url:'https://github.com/alice/project/pull/13',head:{ref:'release',sha:'b'.repeat(40)},base:{ref:'main'},mergeStatus:'clean',checksSupported:true,checksState:'success',checksError:'',checksNote:'',checks:[{id:'21',name:'lint',state:'success',description:'passed',url:''}]}]}}
      if(action==='prDraft')return {ok:true,value:{title:'Generated PR title',body:'Generated description'}}
      if(action==='prCreate')return {ok:true,value:{provider:'github',platform:'GitHub',term:'Pull Request',number:42,url:'https://github.com/alice/project/pull/42',title:payload.request.title,state:'open',draft:payload.request.mode==='draft'}}
      if(action==='ciAnalyze')return {ok:true,value:{provider:'github',platform:'GitHub',prNumber:Number(payload.request.value),checks:['tests'],excerptChars:120,analysis:'Likely cause: assertion mismatch.'}}
      if(['stageHunk','discardHunk','stage','unstage'].includes(action))return {ok:true,value:true}
      if(action==='accountStore')return {ok:true,value:{ok:true}}
      if(action==='identitySave')return {ok:true,value:{name:payload.request.name,email:payload.request.email,localName:payload.request.name,localEmail:payload.request.email}}
      if(action==='create'){
        if(payload.request.mode!=='stay')status.branch=payload.request.value
        return {ok:true,value:''}
      }
      if(action==='remoteSave'){
        remotes=[...remotes.filter(item=>item.name!==payload.request.name),{name:payload.request.name,address:payload.request.value,pushAddress:'',pushOnly:payload.request.mode==='pushOnly',multiple:false,provider:payload.request.name==='gitee'?'gitee':'custom'}]
        return {ok:true,value:true}
      }
      if(action==='checkDivergence')return {ok:true,value:{ahead:2,behind:3,hash:'d'.repeat(40)}}
      if(action==='push'&&rejectPush)return {ok:false,error:{message:'rejected (non-fast-forward)'}}
      if(['push','pushTag','commitPush','rebasePush'].includes(action))return {ok:true,value:true}
      if(action.startsWith('wt')&&payload.request.directory&&wtRejectDirectory[payload.request.directory])return {ok:false,error:{message:wtRejectDirectory[payload.request.directory]}}
      if(action.startsWith('wt')&&wtReject[action])return {ok:false,error:{message:wtReject[action]}}
      if(action==='wtList'){wtState.createPrefix=prefixFor(payload.request.directory);return {ok:true,value:wtResult()}}
      if(action==='wtScan'){
        wtState.createPrefix=prefixFor(payload.request.directory)
        wtState.scanned++
        const value=wtResult()
        value.trees=value.trees.map(item=>({...item,bytes:item.main?0:(wtState.scanBytes&&typeof wtState.scanBytes[item.branch]==='number'?wtState.scanBytes[item.branch]:(item.locked?1234:item.path.length*100)),partial:!!item.locked}))
        return {ok:true,value}
      }
      if(action==='wtCreate'){
        const name=payload.request.name
        if(typeof name!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(name))return {ok:false,error:{message:'invalid branch name'}}
        if(wtKeepNewTree){
          const path=prefixFor(payload.request.directory)+name
          wtState.trees.push({id:path,path,branch:name,head:status.head,main:false,current:false,locked:false,missing:false,dirty:false,bound:0,canSwitch:true,canRemove:true,canTransfer:false,removeReason:'',transferReason:'没有领先主树的提交',bytes:0,partial:false,ahead:0})
          bumpWt()
        }
        return {ok:true,value:{}}
      }
      if(action==='wtSwitch'){
        const chosen=wtState.trees.find(item=>item.id===payload.request.value)
        if(!chosen)return {ok:false,error:{message:'unknown worktree'}}
        if(chosen.locked||chosen.missing)return {ok:false,error:{message:'worktree unavailable'}}
        for(const item of wtState.trees){
          item.current=item.id===chosen.id
          item.canSwitch=wtState.full&&!item.current&&!item.missing
          item.bound=item.id===chosen.id?(item.bound||0)+1:item.bound
        }
        wtState.workspace=chosen.path
        Object.assign(status,{root:chosen.path,branch:chosen.branch,head:chosen.head})
        bumpWt()
        return {ok:true,value:{workspace:chosen.path}}
      }
      if(action==='wtTransfer'){
        const chosen=wtState.trees.find(item=>item.id===payload.request.value)
        if(!chosen)return {ok:false,error:{message:'unknown worktree'}}
        const main=wtState.trees.find(item=>item.main)
        if(main)main.head=chosen.head
        Object.assign(chosen,{ahead:0,canTransfer:false,transferReason:'已与主树同步'})
        bumpWt()
        return {ok:true,value:{}}
      }
      if(action==='wtRemove'){
        const index=wtState.trees.findIndex(item=>item.id===payload.request.value)
        if(index<0)return {ok:false,error:{message:'unknown worktree'}}
        const [chosen]=wtState.trees.splice(index,1)
        wtState.removedBranches.push(chosen.branch)
        bumpWt()
        return {ok:true,value:{}}
      }
      throw Error('Unexpected action '+action)
    }}},
    layout:{selectPanel(){}},
  }
  let loaded
  let useSessions
  const localStorage={getItem:key=>storage.has(key)?storage.get(key):null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)}
  const document={visibilityState:'visible',addEventListener(){},removeEventListener(){}}
  const vmWindow={__ModuleLoader__:{load(definition){loaded=definition}},
    addEventListener(type,fn){if(!windowListeners.has(type))windowListeners.set(type,new Set());windowListeners.get(type).add(fn)},
    removeEventListener(type,fn){windowListeners.get(type)?.delete(fn)}}
  vm.runInNewContext(readFileSync(new URL('./client.js',import.meta.url),'utf8'),{window:vmWindow,queueMicrotask,AbortController,setTimeout,clearTimeout,setInterval(fn,ms){intervals.set(fn,ms);return fn},clearInterval:fn=>intervals.delete(fn),localStorage,document}, {filename:'client.js'})
  plugin=loaded.factory(()=>React)
  renderTarget=()=>plugin.Panel({ctx,sessionId:'local-session',GitIcon:()=>null})
  const registrations=[]
  plugin.apply({
    effect(fn){return fn()},
    locale:{register(namespace,lang,map){if(map)localeMaps[lang]=map;return ()=>{}},bind:()=>(key,params)=>params?key+JSON.stringify(params):key,getLocale:()=>({active:'zh'})},
    connection:ctx.connection,
    sidebarRightTabs:{register(definition){tabDefs.push(definition);return ()=>{}}},
    sidebarRight:{openTab(kind){opened.push(kind)}},
    slots:{inject(slot,register){register()},register(options,component){registrations.push({options,component});return ()=>{}}},
  })
  const main=registrations.find(entry=>entry.options.name==='main')
  const conversation=registrations.find(entry=>entry.options.name==='conversation.view')
  return {render,get tree(){return tree},React,status,fileHistory,calls,opened,tabDefs,registrations,ctx,localeMaps,wtState,wtReject,wtRejectDirectory,storage,intervals,GeneralSettings:main.component,Conversation:conversation.component,
    setPrefs(patch){
      const key='branchlight-git:preferences:v1'
      let current={}
      try{current=JSON.parse(storage.get(key))||{}}catch{}
      storage.set(key,JSON.stringify({...current,...patch}))
      fireWindow('storage',{key})
    },
    renderNode(fn){renderTarget=fn;render()},
    renderMain(){renderTarget=()=>main.component({});render()},renderConversation(sessionId='local-session',pendingInteraction){
      renderTarget=()=>conversation.component({sessionId,useSessionStatus:select=>select(new Map([[sessionId,{pendingInteraction}]]))});render()}}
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
const buttonContaining=(tree,label)=>{let found;walk(tree,node=>{if(!found&&node.type==='button'&&textOf(node).includes(label))found=node});return found}
const field=(tree,placeholder)=>{let found;walk(tree,node=>{if(!found&&node.type==='input'&&node.props.placeholder===placeholder)found=node});return found}
const inputByLabel=(tree,label)=>{let found;walk(tree,node=>{if(!found&&node.type==='input'&&node.props['aria-label']===label)found=node});return found}
const selectByLabel=(tree,label)=>{let found;walk(tree,node=>{if(!found&&node.type==='select'&&node.props['aria-label']===label)found=node});return found}
const ariaButton=(tree,label)=>{let found;walk(tree,node=>{if(!found&&node.type==='button'&&node.props?.['aria-label']===label)found=node});return found}
const cardOf=(tree,id)=>{let found;walk(tree,node=>{if(!found&&node.props?.['data-wt-id']===id)found=node});return found}
const tick=()=>new Promise(resolve=>setTimeout(resolve,15))
function attr(tree,key,value){let found;walk(tree,node=>{if(node.props?.[key]===value)found=node});return found}
const checkboxFor=(tree,label)=>{let found;walk(tree,node=>{if(found)return;if(node.type==='label'&&textOf(node).includes(label)){walk(node.props?.children,child=>{if(!found&&child.type==='input'&&child.props?.type==='checkbox')found=child})}});return found}
const detailsBySummary=(tree,text)=>{let found;walk(tree,node=>{if(!found&&node.type==='details'&&textOf(node).includes(text))found=node});return found}
const byProps=(tree,predicate)=>{let found;walk(tree,node=>{if(!found&&predicate(node))found=node});return found}
const allByProps=(tree,predicate)=>{const list=[];walk(tree,node=>{if(predicate(node))list.push(node)});return list}
const confirmButton=(tree,action)=>byProps(tree,node=>node.type==='button'&&node.props?.['data-confirm-action']===action)

test('search and edit typed preferences without searching saved text or dispatching Git writes',async()=>{
  const h=harness({prefs:{commitTemplate:'private-example'}});h.renderMain();await tick()
  const search=value=>attr(h.tree,'data-settings-search','true').props.onChange({target:{value}})
  const pref=name=>attr(h.tree,'data-preference',name)
  search('private-example');assert(!pref('commitTemplate'))
  search('gitee');assert(attr(h.tree,'data-category','accounts'));assert(attr(h.tree,'data-section','addProfile'))
  search('历史每页');assert(pref('historyLimit'));assert(!pref('draft'))
  pref('historyLimit').props.onChange({target:{value:'30'}})
  attr(h.tree,'data-settings-category','refresh').props.onClick()
  pref('workbenchRefresh').props.onChange({target:{checked:true}})
  attr(h.tree,'data-settings-category','accounts').props.onClick()
  await button(h.tree,'credentialManager').props.onClick()
  assert.equal(h.calls.at(-1).action,'credentialManager')
  const panel=harness({storage:h.storage});panel.render();await tick()
  assert.deepEqual([...panel.intervals.values()],[15000])
  await button(panel.tree,'history').props.onClick()
  assert.equal(panel.calls.at(-1).limit,30)
})

test('tab order, hidden startup fallback and confirmed reset are scoped to preferences',async()=>{
  const h=harness({prefs:{draftPrompt:'Custom',startTab:'pr'}});h.renderMain();await tick()
  const el=(key,value)=>attr(h.tree,'data-'+key,value)
  el('settings-category','display').props.onClick()
  assert(el('tab-visible','status').props.disabled)
  el('tab-visible','pr').props.onChange({target:{checked:false}})
  ariaButton(h.tree,'tabUp · 分支').props.onClick()
  el('settings-category','ai').props.onClick()
  el('settings-reset','ai').props.onClick()
  assert.equal(el('preference','draftPrompt').props.value,'Custom')
  el('settings-reset-confirm','ai').props.onClick()
  assert.equal(el('preference','draftPrompt').props.value,'')
  const panel=harness({storage:h.storage});panel.render();await tick()
  assert(button(panel.tree,'app.js'));assert(!button(panel.tree,'pr'));assert(!panel.calls.some(c=>c.action==='prOverview'))
  let nav;walk(panel.tree,n=>{if(n.type==='nav')nav=n});assert.equal(textOf(nav.props.children[0]),'branches')
})

test('initial tab, pagination preferences, filtered diff and session tab memory',async()=>{
  const h=harness({prefs:{rememberTab:true,startTab:'history',historyLimit:50,ignoreWhitespace:true,diffView:'unified',workbenchRefresh:true,workbenchSeconds:60}})
  h.render();await tick();assert.equal(h.calls.at(-1).limit,50)
  assert.deepEqual([...h.intervals.values()],[60000])
  await button(h.tree,'status').props.onClick();await button(h.tree,'app.js').props.onClick()
  assert.equal(h.calls.at(-1).ignoreWhitespace,true)
  assert(!button(h.tree,'unstageHunk'));assert(!textOf(h.tree).includes('leftSide'))
  const again=harness({storage:h.storage});again.render();await tick()
  assert(button(again.tree,'app.js'));assert(!again.calls.some(c=>c.action==='history'))
})

test('templates never overwrite manual messages and AI options travel only after confirmation',async()=>{
  const prefs={commitTemplate:'Summary:',draftPrompt:'Use short verbs',language:'en',conventional:false,draftSource:'staged',excludePatterns:'private/*',commitAction:'commitPush'}
  const h=harness({prefs});h.render();await tick()
  assert.equal(button(h.tree,'commitPush').props.className,'submit')
  button(h.tree,'useTemplate').props.onClick();assert(button(h.tree,'useTemplate').props.disabled);assert.equal(button(h.tree,'useTemplate').props.title,'templateNeedsEmpty')
  assert.equal(attr(h.tree,'aria-label','commitMessageLabel').props.value,'Summary:')
  button(h.tree,'draft').props.onClick();assert(textOf(h.tree).includes(prefs.draftPrompt));assert(textOf(h.tree).includes('draftReplaces'));assert(!h.calls.some(c=>c.action==='draft'))
  await button(h.tree,'confirm · draft').props.onClick()
  const request=h.calls.at(-1);assert.equal(request.action,'draft');assert.equal(request.prompt,prefs.draftPrompt)
  assert.equal(request.template,prefs.commitTemplate);assert.equal(request.language,'en');assert.equal(request.stagedOnly,true);assert.equal(request.conventional,false);assert.equal(request.excludePatterns,'private/*')
  button(h.tree,'draft').props.onClick();h.storage.set('branchlight-git:preferences:v1',JSON.stringify({...prefs,draft:false}))
  await button(h.tree,'confirm · draft').props.onClick();assert.equal(h.calls.filter(c=>c.action==='draft').length,1);assert(textOf(h.tree).includes('aiChanged'))
  const off=harness({prefs:{draft:false,prDraft:false,ciAnalyze:false}});off.render();await tick();assert(button(off.tree,'draft').props.disabled&&button(off.tree,'draft').props.title==='aiOff')
  await button(off.tree,'pr').props.onClick();assert(button(off.tree,'prAiDraft').props.disabled&&button(off.tree,'prAiDraft').props.title==='aiOff');assert(button(off.tree,'prAiAnalyze').props.disabled&&button(off.tree,'prAiAnalyze').props.title==='aiOff')
})

test('auto-refresh merges history using the latest loaded pages instead of a stale render',async()=>{
  const extra={hash:'d'.repeat(40),parents:['c'.repeat(40)],time:Date.now()-15000,author:'Tester',subject:'Paged commit',labels:[],files:[]}
  const h=harness({prefs:{workbenchRefresh:true,workbenchSeconds:5},historyInitial:2,historyExtra:[extra]})
  h.render();await tick();await button(h.tree,'history').props.onClick();await tick()
  assert(textOf(h.tree).includes('records (2+'))
  await button(h.tree,'more').props.onClick();await tick()
  assert(textOf(h.tree).includes('Paged commit'))
  const run=[...h.intervals.keys()][0]
  run();await tick();await tick()
  assert(h.calls.some(c=>c.action==='history'&&!c.offset&&c.limit===150))
  assert(textOf(h.tree).includes('Paged commit'),'history auto-refresh keeps already loaded pages')
})

test('diff typography, wrapping and whitespace preferences also apply outside the main status view',async()=>{
  const h=harness({prefs:{ignoreWhitespace:true,diffFont:16,wrap:true}})
  const review=h.registrations.find(e=>e.options.name==='sidebar.right.pane.tab')
  h.renderNode(()=>review.component({sessionId:'local-session',useTabInfo:()=>({tab:{actions:{close(){}}}})}));await tick()
  const reviewRoot=attr(h.tree,'data-branchlight-review','')
  assert.equal(reviewRoot.props.style['--diff-size'],'16px');assert.equal(reviewRoot.props['data-wrap'],'yes')
  await button(h.tree,'src/lib/tool.js').props.onClick();await tick()
  assert(h.calls.some(c=>c.action==='diff'&&c.path==='src/lib/tool.js'&&c.ignoreWhitespace===true))
  const ai=harness({prefs:{diffFont:16,wrap:true}});ai.render();await tick()
  await button(ai.tree,'ai').props.onClick();await tick()
  await buttonContaining(ai.tree,'src/app.js').props.onClick();await tick()
  // Inspect attributes and shared CSS rather than relying on a browser layout engine.
  const root=ai.tree
  assert.equal(root.props.style['--diff-size'],'16px');assert.equal(root.props['data-wrap'],'yes')
  const css=textOf(ai.tree)
  assert(css.includes('font-size:var(--diff-size,12px)'))
  assert(css.includes('.aiLine,.aiSnippet pre'))
})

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
  assert(textOf(h.tree).includes('First commit'),'file history opens commit details')
  assert.equal(h.status.staged.length,1,'viewing file history does not stage or alter files')
})

test('status redesign summarizes sync and change counts while preserving review and commit actions',async()=>{
  const h=harness();h.render();await tick()
  assert(textOf(h.tree).includes('syncAhead'),'status explains the local-ahead state')
  assert(textOf(h.tree).includes('staged'),'status summary includes staged files')
  assert(textOf(h.tree).includes('modified'),'status summary includes unstaged files')
  assert(button(h.tree,'fetch')&&button(h.tree,'pull')&&button(h.tree,'push'),'all sync actions remain available')
  assert(button(h.tree,'commit · 1'))
  assert(textOf(h.tree).includes('commitTarget')&&textOf(h.tree).includes('src/app.js'),'commit panel lists exactly the staged target')
  assert(textOf(h.tree).includes('commitBlockedMessage'),'commit panel explains why an empty message blocks submission')
  button(h.tree,'1staged').props.onClick()
  assert(button(h.tree,'app.js')&&!button(h.tree,'tool.js'))
  assert(button(h.tree,'unstageAll').props.disabled)
  field(h.tree,'filter').props.onChange({target:{value:'tool'}})
  assert(!button(h.tree,'tool.js')&&!button(h.tree,'app.js'))
  button(h.tree,'allFiles').props.onClick()
  assert(button(h.tree,'tool.js')&&!button(h.tree,'app.js'))
  button(h.tree,'resetFilters').props.onClick()
  assert(!button(h.tree,'stageAll').props.disabled)
  Object.assign(h.status,{ahead:0,behind:0,staged:[],modified:[],untracked:[]})
  await button(h.tree,'status').props.onClick();await tick()
  assert(textOf(h.tree).includes('cleanHint'),'clean state is an intentional, concise health state')
  assert(button(h.tree,'history'),'clean state still links to commit history')
  assert(textOf(h.tree).includes('lastCommitTools')&&button(h.tree,'undoCommit'),'clean state preserves amend and undo tools')
  assert(!button(h.tree,'commit · 0')&&!textOf(h.tree).includes('commitBlockedStage'))
  Object.assign(h.status,{branch:'(detached)',upstream:''})
  await button(h.tree,'status').props.onClick()
  assert(textOf(h.tree).includes('detachedSync')&&button(h.tree,'push').props.disabled)
})

test('commit composer shows only staged targets and explains blocked, merge and amend states',async()=>{
  const h=harness();h.render();await tick()
  let targetList,description
  walk(h.tree,node=>{
    if(node.props?.className==='commitTargetList')targetList=node
    if(node.type==='textarea'&&node.props['aria-label']==='commitMessageLabel')description=node
  })
  assert(targetList&&description)
  assert(textOf(targetList).includes('src/app.js'))
  assert(!textOf(targetList).includes('src/lib/tool.js')&&!textOf(targetList).includes('README.md'))
  assert(button(h.tree,'commit · 1').props.disabled)
  description.props.onChange({target:{value:'feat: composer review'}})
  assert(!button(h.tree,'commit · 1').props.disabled)
  Object.assign(h.status,{staged:[],modified:[{code:'M',path:'src/a.js'}]})
  await button(h.tree,'status').props.onClick();await tick()
  assert(textOf(h.tree).includes('commitBlockedStage'))
  assert(textOf(h.tree).includes('unstagedDraftNote'))
  assert(button(h.tree,'commit · 0').props.disabled)
  const toggleAmend=checked=>{
    let label
    walk(h.tree,node=>{if(node.type==='label'&&textOf(node)==='amend')label=node})
    label.props.children[0].props.onChange({target:{checked}})
  }
  toggleAmend(true)
  assert(button(h.tree,'push').props.disabled)
  assert(textOf(h.tree).includes('amendOnly'))
  assert(button(h.tree,'draft').props.disabled&&button(h.tree,'undoCommit').props.disabled)
  assert(!button(h.tree,'amend').props.disabled)
  button(h.tree,'amend').props.onClick()
  assert(button(h.tree,'confirm · amend')&&textOf(h.tree).includes('rewrite'))
  button(h.tree,'cancel').props.onClick()
  toggleAmend(false)
  Object.assign(h.status,{merging:true,conflict:[{code:'UU',path:'src/a.js'}]})
  await button(h.tree,'status').props.onClick();await tick()
  assert(textOf(h.tree).includes('commitBlockedConflict'))
  assert(button(h.tree,'mergeCommit').props.disabled)
  Object.assign(h.status,{conflict:[],modified:[],staged:[{code:'M',path:'src/a.js'}]})
  await button(h.tree,'status').props.onClick();await tick()
  assert(textOf(h.tree).includes('commitBlockedMerge'))
  assert(!button(h.tree,'mergeCommit').props.disabled)
  assert(button(h.tree,'commitPush').props.disabled)
})

test('commit browser keeps the history list visible while switching the selected commit',async()=>{
  const h=harness();h.render();await tick()
  await button(h.tree,'history').props.onClick();await tick()
  assert(buttonContaining(h.tree,'Current commit'),'history list shows commit records')
  const logGridAtStart=(()=>{let found;walk(h.tree,node=>{if(node.props?.className==='logGrid')found=node});return found})()
  const footAtStart=(()=>{let found;walk(logGridAtStart,node=>{if(node.props?.className==='logFoot')found=node});return found})()
  assert(button(footAtStart,'more'),'pagination control is inside the history list')
  await button(footAtStart,'more').props.onClick();await tick()
  assert(textOf(h.tree).includes('end'),'load more completes and reports the history end')
  await buttonContaining(h.tree,'Current commit').props.onClick();await tick()
  assert(buttonContaining(h.tree,'Older commit'),'selected commit detail opens beside the history list')
  assert(button(h.tree,'src/app.js'),'selected commit file list remains available')
  let workspace,logGrid,aside
  walk(h.tree,node=>{
    if(node.props?.className==='historyWorkspace')workspace=node
    if(node.props?.className==='logGrid')logGrid=node
    if(node.props?.className==='commitDetailPane')aside=node
  })
  assert.equal(workspace.props.children.length,2,'history workspace has exactly list and detail columns')
  assert.equal(workspace.props.children[0],logGrid)
  assert.equal(workspace.props.children[1],aside)
  let logFoot
  walk(logGrid,node=>{if(node.props?.className==='logFoot')logFoot=node})
  assert(logFoot,'load-more controls belong inside the history list column')
  assert(buttonContaining(h.tree,'viewCommitDetails'))
  assert(buttonContaining(h.tree,'Current commit').props['aria-current'],'selected commit is announced accessibly')
  await buttonContaining(h.tree,'Older commit').props.onClick();await tick()
  assert(buttonContaining(h.tree,'Current commit'),'switching details leaves the list mounted')
  assert(button(h.tree,'src/lib/tool.js'),'newly selected commit files render')
  const older=h.calls.filter(call=>call.action==='commitInfo').at(-1)
  assert.equal(older.value,'b'.repeat(40))
  field(h.tree,'search').props.onChange({target:{value:'Current commit'}})
  assert(textOf(h.tree).includes('Older commit')&&textOf(h.tree).includes('selectedHiddenByFilter'),'searching does not remove selected details')
  assert(button(h.tree,'clearSearch'),'filtered selection can be brought back into the list')
  button(h.tree,'clearSearch').props.onClick()
  assert(buttonContaining(h.tree,'Older commit'))
})

test('history pagination failures use the workbench error channel',async()=>{
  const h=harness({rejectMore:true});h.render();await tick()
  await button(h.tree,'history').props.onClick();await tick()
  let foot;walk(h.tree,node=>{if(node.props?.className==='logFoot')foot=node})
  await button(foot,'more').props.onClick();await tick()
  assert(textOf(h.tree).includes('historyChanged'))
  assert(h.calls.some(call=>call.action==='history'&&call.offset===2))
})

test('rapid history selection keeps the last selected commit',async()=>{
  const h=harness({slowOlder:true});h.render();await tick()
  await button(h.tree,'history').props.onClick();await tick()
  buttonContaining(h.tree,'Current commit').props.onClick()
  await tick()
  buttonContaining(h.tree,'Older commit').props.onClick()
  buttonContaining(h.tree,'First commit').props.onClick()
  await new Promise(resolve=>setTimeout(resolve,55));await tick()
  assert(buttonContaining(h.tree,'First commit').props['aria-current'])
  assert(textOf(h.tree).includes('First commit'))
})

test('multi-provider account profiles, remote management, bound account push and tag push',async()=>{
  const h=harness();h.render();await tick()
  await button(h.tree,'remoteManage').props.onClick();await tick()
  assert(textOf(h.tree).includes('remoteManage'),'session page retains current repository remote management')
  assert(!textOf(h.tree).includes('signatureName'),'session remote page has no Git signature fields')
  const profileChoice=button(h.tree,'useProfile')
  assert.equal(profileChoice,undefined,'session page does not contain global credential configuration')
  assert(!inputByLabel(h.tree,'remoteAddress'),'remote editor is closed until a remote is edited')
  const editRemoteButton=button(h.tree,'editRemote')
  assert(editRemoteButton,'remote edit action is available')
  await editRemoteButton.props.onClick();await tick()
  assert.equal(inputByLabel(h.tree,'remoteAddress').props.value,'https://github.com/alice/project.git','clicking edit opens the remote editor with its address')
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

test('non-fast-forward retry selects the rejected target instead of origin',async()=>{
  const h=harness({rejectPush:true})
  Object.assign(h.status,{staged:[],modified:[],untracked:[]})
  h.render();await tick()
  await button(h.tree,'push').props.onClick()
  button(h.tree,'gitee · gitee').props.onClick()
  await button(h.tree,'confirm · push').props.onClick()
  assert.match(textOf(h.tree),/gitee\/main · rejectedHint/)
  await button(h.tree,'push').props.onClick()
  assert(button(h.tree,'✓ gitee · gitee'))
  const checking=button(h.tree,'checkDivergence').props.onClick()
  assert(button(h.tree,'checkingDivergence').props.disabled)
  await checking
  assert.match(textOf(h.tree),/main → gitee\/main/)
})

test('divergence preview requires a second confirmation and keeps the selected remote and account',async()=>{
  const h=harness();h.render();await tick()
  await button(h.tree,'push').props.onClick()
  assert.equal(button(h.tree,'checkDivergence').props.disabled,true)
  button(h.tree,'cancel').props.onClick()
  Object.assign(h.status,{staged:[],modified:[],untracked:[]})
  await button(h.tree,'status').props.onClick()
  for(const cancel of [true,false]){
    await button(h.tree,'push').props.onClick()
    button(h.tree,'gitee · gitee').props.onClick()
    const check=button(h.tree,'checkDivergence')
    assert.equal(check.props.disabled,false)
    await check.props.onClick()
    assert.match(textOf(h.tree),/localOnly · 2/)
    assert.match(textOf(h.tree),/remoteOnlyCommits · 3/)
    assert.match(textOf(h.tree),/gitee\/main/)
    assert(!h.calls.some(item=>['push','rebasePush'].includes(item.action)))
    if(cancel)button(h.tree,'cancel').props.onClick()
    else await button(h.tree,'confirm · rebasePush').props.onClick()
  }
  const requests=h.calls.filter(item=>['checkDivergence','rebasePush'].includes(item.action))
  assert.deepEqual(requests.map(item=>item.action),['checkDivergence','checkDivergence','rebasePush'])
  assert(requests.every(item=>item.remote==='gitee'&&item.username==='alice'&&item.snapshot==='test'))
  assert.equal(requests.at(-1).hash,'d'.repeat(40))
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

test('sidebar is a general no-session settings page and conversation entry stays session-scoped',async()=>{
  const h=harness()
  const main=h.registrations.find(entry=>entry.options.name==='main')
  const panel=h.registrations.find(entry=>entry.options.name==='sidebar.panellist')
  const conversation=h.registrations.find(entry=>entry.options.name==='conversation.view')
  assert.equal(panel.options.label(),'sidebarTitle')
  assert.equal(conversation.options.label(),'sessionTitle')
  h.renderMain();await tick()
  assert(textOf(h.tree).includes('generalSubtitle'),'sidebar shows general settings rather than a repository workspace')
  assert(textOf(h.tree).includes('defaultAccount'),'sidebar includes global default identity settings')
  assert(textOf(h.tree).includes('globalSignature'),'sidebar includes default Git signature fields')
  assert(h.calls.some(call=>call.action==='githubAccounts'),'general settings can inspect machine accounts without an active chat session')
  assert(h.calls.some(call=>call.action==='defaultBranch')&&h.calls.some(call=>call.action==='environmentInfo'),'general settings loads branch defaults and diagnostics')
  assert(!h.calls.some(call=>['repositories','status','remoteList','identity','identitySave'].includes(call.action)),'general settings does not bind to a chat repository')
  assert(textOf(h.tree).includes('defaultBranchName')&&textOf(h.tree).includes('environmentDiagnostics'),'general settings exposes branch defaults and environment diagnostics')
  h.renderConversation('chat-a');await tick()
  assert(textOf(h.tree).includes('sessionTitle'),`conversation tab identifies the current session workbench: ${textOf(h.tree).slice(-250)}`)
  assert(!button(h.tree,'chat'),'conversation Git tab does not show a return-to-chat button')
  assert(h.calls.some(call=>call.action==='repositories'),'conversation workbench resolves its session workspace')
})

test('Git conversation view marks its root for scoped composer hiding',async()=>{
  const h=harness();h.renderConversation('git-session');await tick()
  let root
  walk(h.tree,node=>{if(!root&&node.props?.['data-branchlight-git-view']==='')root=node})
  assert(root,'Git view exposes a scoped root marker')
  const rule='[data-conversation-scroll]:has([data-branchlight-git-view]) > [data-composer-seat]:not(:has([data-approval-key],[data-plan-review-key],[data-question-key],[data-cua-first-use])){display:none!important}'
  assert(textOf(h.tree).includes(rule))
  for(const tab of ['branches','history','stashTab','status']){
    await button(h.tree,tab).props.onClick()
    assert(textOf(h.tree).includes(rule),tab)
  }
  h.renderConversation('git-session',{})
  assert(!textOf(h.tree).includes(rule),'leave pending interactions visible')
  h.renderConversation('git-session')
  assert(textOf(h.tree).includes(rule),'hide the composer again once the interaction ends')
  const settings=harness();settings.renderMain();await tick()
  assert(!textOf(settings.tree).includes(rule))
})

test('general settings exposes login methods, adds platform credentials and saves a default without session RPC',async()=>{
  const h=harness();h.renderMain();await tick()
  assert(button(h.tree,'addGithub')&&button(h.tree,'addPlatform'),'global page exposes both login modes directly')
  await button(h.tree,'addPlatform').props.onClick();await tick()
  selectByLabel(h.tree,'profileProvider').props.onChange({target:{value:'gitee'}})
  field(h.tree,'profileUsername').props.onChange({target:{value:'alice'}})
  field(h.tree,'profileEmail').props.onChange({target:{value:'alice@example.invalid'}})
  field(h.tree,'profileToken').props.onChange({target:{value:'secret-token'}})
  await button(h.tree,'addProfile').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='accountStore'&&call.host==='gitee.com'&&call.username==='alice'),'global flow stores token for selected platform')
  await field(h.tree,'signatureName').props.onChange({target:{value:'Default Alice'}})
  await field(h.tree,'signatureEmail').props.onChange({target:{value:'default@example.invalid'}})
  await button(h.tree,'saveSignature').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='globalIdentitySave'&&call.name==='Default Alice'&&call.email==='default@example.invalid'),`global signature is persisted through the no-session API: ${JSON.stringify(h.calls)} error=${textOf(h.tree).slice(-300)} inputs=${JSON.stringify([inputByLabel(h.tree,'signatureName')?.props,inputByLabel(h.tree,'signatureEmail')?.props])}`)
  await button(h.tree,'setDefault').props.onClick();await tick()
   const stateCalls=h.calls.filter(call=>!['githubAccounts','globalIdentity','globalIdentitySave','accountStore','githubLogin','githubLogout','defaultBranch','environmentInfo'].includes(call.action))
  assert.equal(stateCalls.length,0,'global account settings never call session Git APIs')
  h.renderConversation('fresh-session');await tick()
  assert(!h.calls.some(call=>call.action==='identitySave'),'opening a new session workbench does not write global defaults into an existing repository identity')
})

test('general default identity is not auto-applied over an existing repository identity',async()=>{
  const h=harness();h.renderMain();await tick()
  const choose=button(h.tree,'setDefault')
  assert(choose,'global account can be made the default for new repositories')
  await choose.props.onClick();await tick()
  assert(h.tree.props['aria-label']==='generalSettings')
  h.renderConversation('existing-session');await tick()
  assert(!h.calls.some(call=>call.action==='identitySave'),'opening an existing conversation does not overwrite repository identity with the global default')
})

test('header and review polling are independent; manual review still opens when disabled',async()=>{
  for(const prefs of [{showCount:false},{headerRefresh:false},{headerSeconds:60}]){
    const h=harness({prefs}),counter=h.registrations.find(e=>e.options.id==='branchlight-git-changes')
    h.renderNode(()=>counter.component({sessionId:'s'}));await tick()
    assert.deepEqual([...h.intervals.values()],prefs.headerSeconds?[60000]:[])
    if(!prefs.headerSeconds)assert.equal(h.calls.length,0)
  }
  for(const reviewRefresh of [true,false]){
    const h=harness({prefs:{reviewRefresh,reviewSeconds:30}}),review=h.registrations.find(e=>e.options.name==='sidebar.right.pane.tab')
    h.renderNode(()=>review.component({sessionId:'s',useTabInfo:()=>({tab:{actions:{}}})}));await tick()
    assert.deepEqual([...h.intervals.values()],reviewRefresh?[30000]:[])
    assert(button(h.tree,'src/app.js'))
  }
})

test('merge, stash and push preferences change defaults but do not execute actions',async()=>{
  const h=harness({prefs:{mergeMode:'no-ff',includeUntracked:true,remote:'upstream'}})
  h.status.upstream='gitee/main';h.render();await tick()
  await button(h.tree,'push').props.onClick();assert(buttonContaining(h.tree,'✓ gitee'))
  button(h.tree,'cancel').props.onClick();await button(h.tree,'branches').props.onClick()
  button(h.tree,'feature').props.onClick();assert.equal(button(h.tree,'no-ff').props.className,'active')
  buttonContaining(h.tree,'← back').props.onClick();await button(h.tree,'stashTab').props.onClick()
  button(h.tree,'saveStash').props.onClick();assert(textOf(h.tree).includes('include'))
  assert(!h.calls.some(c=>['push','merge','stash'].includes(c.action)))
})

test('Git tab shows the active session change count and refreshes its label',async()=>{
  const h=harness()
  const counter=h.registrations.find(entry=>entry.options.id==='branchlight-git-changes')
  assert(counter,'header utility polls change counts while chat is active')
  h.renderNode(()=>counter.component({sessionId:'local-session'}));await tick()
  assert(h.calls.some(call=>call.action==='status'),'counts come from the selected session repository')
  assert(h.registrations.some(entry=>entry.options.name==='conversation.view'&&String(entry.options.id).includes('-refresh-')),'label refresh uses a removable public registration')
  const view=h.registrations.find(entry=>entry.options.name==='conversation.view')
  assert.equal(view.options.label(),'sessionTabCount{"count":3}')
})

test('status diff offers discard hunk only for an unstaged tracked file and asks for confirmation',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'app.js').props.onClick();await tick()
  assert(button(h.tree,'unstageHunk'),'staged hunk can be unstaged')
  assert(!button(h.tree,'discardHunk'),'staged changes cannot be discarded from the unstaged hunk button')
  await button(h.tree,'tool.js').props.onClick();await tick()
  const discard=button(h.tree,'discardHunk')
  assert(discard,'unstaged modified file exposes discard hunk')
  await discard.props.onClick()
  assert(textOf(h.tree).includes('discardHunkWarning'))
  assert(textOf(h.tree).includes('-old')&&textOf(h.tree).includes('+new'),'confirmation shows the hunk content being discarded')
  assert(!h.calls.some(call=>call.action==='discardHunk'),'discard is not sent before confirmation')
  await button(h.tree,'confirm · discardHunk').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='discardHunk'&&call.path==='src/lib/tool.js'&&call.hunk===0&&String(call.value).startsWith('@@ ')&&call.snapshot==='test'))
  assert(!textOf(h.tree).includes('Invalid or unsupported Git request'))
})

test('compare tab compares the current branch with a selectable base and displays one file diff',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'compare').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='branchDiff'&&call.value==='refs/remotes/origin/main'),'upstream is the preferred initial base when available')
  assert(textOf(h.tree).includes('compareAhead')&&textOf(h.tree).includes('compareBehind'))
  const select=selectByLabel(h.tree,'compareBase')
  assert(select,'base branch selector is available')
  assert(!Array.from(select.props.children).some(option=>option.props.value==='refs/heads/main'),'current branch is not offered as its own comparison base')
  await select.props.onChange({target:{value:'refs/heads/feature'}});await tick()
  assert(h.calls.some(call=>call.action==='branchDiff'&&call.value==='refs/heads/feature'),'user can choose another branch')
  await buttonContaining(h.tree,'src/app.js').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='branchDiff'&&call.path==='src/app.js'&&call.value==='refs/heads/feature'))
  assert(textOf(h.tree).includes('feature change')&&!button(h.tree,'stageHunk'),'branch comparison is read-only')
})

test('AI turn tab lists previous-turn changes and opens the recorded diff',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'ai').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='lastTurnChanges'))
  assert(textOf(h.tree).includes('aiWorkspaceSource')&&textOf(h.tree).includes('aiStatusCompleted'))
  await buttonContaining(h.tree,'src/app.js').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='lastTurnDiff'&&call.path==='src/app.js'&&call.offset===0))
  assert(textOf(h.tree).includes('-old')&&textOf(h.tree).includes('+new'))
})

test('right-side review registers beside chat, reviews files and can stage a file',async()=>{
  const h=harness()
  assert.deepEqual(h.tabDefs.map(def=>[def.id,def.kind]),[['dsh-branchlight-git/review','branchlight-git-review']])
  const buttonEntry=h.registrations.find(entry=>entry.options.id==='branchlight-git-review')
  h.renderNode(()=>buttonEntry.component({}))
  let trigger
  walk(h.tree,node=>{if(!trigger&&node.type==='button'&&node.props?.title==='reviewTitle')trigger=node})
  assert(trigger,'review trigger exposes its name on hover through the native title tooltip')
  assert.equal(textOf(trigger),'','review trigger is icon-only without visible text')
  assert.equal(trigger.props['aria-label'],'reviewTitle')
  assert.equal(trigger.props.className,'branchlight-review-trigger')
  assert.equal(trigger.props.children.type,'svg','review trigger contains only the icon')
  const styleText=textOf(h.tree)
  assert(styleText.includes('width:28px;height:28px'),'icon-only trigger matches native header target size')
  assert(styleText.includes('.branchlight-review-trigger:hover{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}'),'hover uses the host native interactive background token')
  await trigger.props.onClick()
  assert.deepEqual(h.opened,['branchlight-git-review'])
  let closed=false
  const review=h.registrations.find(entry=>entry.options.name==='sidebar.right.pane.tab')
  h.renderNode(()=>review.component({sessionId:'local-session',useTabInfo:()=>({tab:{actions:{close(){closed=true}}}})}));await tick()
  assert(h.calls.some(call=>call.action==='repositories')&&h.calls.some(call=>call.action==='status'))
  assert(textOf(h.tree).includes('reviewTitle')&&textOf(h.tree).includes('src/lib/tool.js'))
  await button(h.tree,'src/lib/tool.js').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='diff'&&call.path==='src/lib/tool.js'&&call.staged===false))
  assert(textOf(h.tree).includes('old')&&textOf(h.tree).includes('new'))
  await button(h.tree,'stage').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='stage'&&call.path==='src/lib/tool.js'&&call.snapshot==='test'))
  await button(h.tree,'close').props.onClick()
  assert.equal(closed,true)
})

test('right-side review ignores a stale diff response after another file is selected',async()=>{
  const h=harness({slowReview:true})
  const review=h.registrations.find(entry=>entry.options.name==='sidebar.right.pane.tab')
  h.renderNode(()=>review.component({sessionId:'local-session',useTabInfo:()=>({tab:{actions:{close(){}}}})}));await tick()
  const slow=button(h.tree,'src/lib/tool.js').props.onClick()
  const fast=button(h.tree,'src/app.js').props.onClick()
  await fast;await tick()
  assert(textOf(h.tree).includes('+fast'),'newest selection renders its diff')
  await slow;await tick()
  assert(textOf(h.tree).includes('+fast')&&!textOf(h.tree).includes('+late'),'late response for the previous file is discarded')
  let current
  walk(h.tree,node=>{if(!current&&node.type==='button'&&String(node.props?.className).includes('selected'))current=node})
  assert.equal(textOf(current),'src/app.js','selection highlight stays on the file whose diff is shown')
})

test('PR tab lists pull requests and CI checks, then analyzes a failed check after confirmation',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'pr').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='prOverview'&&call.remote==='origin'&&call.mode==='branch'))
  const text=textOf(h.tree)
  assert(text.includes('prHeadline')&&text.includes('#12 Add tooling')&&text.includes('tests')&&text.includes('prChecksFailure'))
  await button(h.tree,'prAllOpen').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='prOverview'&&call.mode==='all'),'mode switch reloads open PRs')
  await button(h.tree,'prAiAnalyze').props.onClick()
  assert(textOf(h.tree).includes('prCiPrivacy'))
  assert(!h.calls.some(call=>call.action==='ciAnalyze'),'failure analysis waits for explicit confirmation')
  await button(h.tree,'confirm · ciAnalyze').props.onClick();await tick()
  const analysis=h.calls.find(call=>call.action==='ciAnalyze')
  assert.equal(analysis.value,'12');assert.equal(analysis.name,'tests');assert(analysis.language)
  assert(textOf(h.tree).includes('Likely cause: assertion mismatch.')&&textOf(h.tree).includes('prAnalysisFor #12'))
})

test('PR and CI receive their own confirmed prompts, not unrelated settings',async()=>{
  const h=harness({prefs:{language:'en',prDraftPrompt:'Outline',prTemplate:'## Changes',ciAnalyzePrompt:'Identify causes',excludePatterns:'private/*'}})
  h.render();await tick();await button(h.tree,'pr').props.onClick()
  button(h.tree,'useTemplate').props.onClick();assert(button(h.tree,'useTemplate').props.disabled)
  for(const [label,action] of [['prAiDraft','prDraft'],['prAiAnalyze','ciAnalyze']]){
    button(h.tree,label).props.onClick();await button(h.tree,'confirm · '+action).props.onClick()
    const req=h.calls.find(c=>c.action===action);assert.equal(req.language,'en')
    assert.equal(req.prompt,action==='prDraft'?'Outline':'Identify causes')
    assert.equal(req.template,action==='prDraft'?'## Changes':undefined)
    assert.equal(req.excludePatterns,action==='prDraft'?'private/*':undefined)
  }
})

test('AI drafts PR fields without creating a PR and creation requires confirmation',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'pr').props.onClick();await tick()
  assert(button(h.tree,'prCreate').props.disabled,'empty title keeps creation disabled')
  await button(h.tree,'prAiDraft').props.onClick()
  assert(textOf(h.tree).includes('prAiDraftPrivacy'))
  assert(!h.calls.some(call=>call.action==='prDraft'),'AI draft waits for confirmation')
  await button(h.tree,'confirm · prDraft').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='prDraft'&&call.base==='develop'))
  assert.equal(inputByLabel(h.tree,'prTitleField').props.value,'Generated PR title')
  assert(!h.calls.some(call=>call.action==='prCreate'),'AI draft never creates the PR')
  const beforeOverview=h.calls.filter(call=>call.action==='prOverview').length
  await button(h.tree,'prCreate').props.onClick()
  assert(textOf(h.tree).includes('prCreateConfirmHint'))
  assert(!h.calls.some(call=>call.action==='prCreate'),'PR creation waits for confirmation')
  await button(h.tree,'confirm · prCreate').props.onClick();await tick()
  const created=h.calls.find(call=>call.action==='prCreate')
  assert.equal(created.title,'Generated PR title');assert.equal(created.body,'Generated description')
  assert.equal(created.base,'develop');assert.equal(created.mode,'ready');assert.equal(created.hash,'a'.repeat(40))
  assert(textOf(h.tree).includes('prCreated'))
  assert(h.calls.filter(call=>call.action==='prOverview').length>beforeOverview,'PR list refreshes after creation')
})

test('worktrees tab lists worktrees with state badges, protection reasons and full-access gating',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='wtList'),'entering the tab loads the worktree list')
  const main=cardOf(h.tree,'C:/sample'),feature=cardOf(h.tree,'C:/sample.worktrees/feature'),locked=cardOf(h.tree,'C:/sample.worktrees/locked')
  assert(main&&feature&&locked,'all worktree cards render')
  assert(textOf(main).includes('wtCurrent')&&textOf(main).includes('wtBound{"count":1}'),'current repository and local session binding are shown')
  assert(textOf(feature).includes('C:/sample.worktrees/feature')&&textOf(feature).includes('wtBound{"count":1}'))
  assert(textOf(locked).includes('wtLocked')&&textOf(locked).includes('wtDirty')&&textOf(locked).includes('wtBound{"count":2}'),'locked, dirty and multi-session bindings are visible')
  assert(!textOf(feature).includes('wtPartial')&&!textOf(locked).includes('wtPartial'),'wtList results without a scan are not misreported as partial')
  assert(textOf(locked).includes('wtBlocked工作树已锁定')&&textOf(locked).includes('wtBlocked工作树有未提交改动'),'protection reasons from wtList are shown')
  assert(textOf(feature).includes('wtAhead{"count":2}'),'ahead count is shown')
  assert.equal(ariaButton(h.tree,'wtSwitch · feature').props.disabled,false)
  assert.equal(ariaButton(h.tree,'wtTransfer · feature').props.disabled,false)
  assert.equal(ariaButton(h.tree,'wtRemove · feature').props.disabled,false)
  assert.equal(ariaButton(h.tree,'wtSwitch · main').props.disabled,true,'current worktree cannot be re-switched')
  assert.equal(ariaButton(h.tree,'wtSwitch · locked-branch').props.disabled,true,'locked worktree cannot be switched')
  assert.equal(ariaButton(h.tree,'wtTransfer · locked-branch').props.disabled,true,'blocked transfer is disabled')
  assert.equal(ariaButton(h.tree,'wtRemove · locked-branch').props.disabled,true,'blocked removal is disabled')
  await button(h.tree,'wtScan').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='wtScan')&&h.wtState.scanned===1,'scan workspace calls wtScan for full access')
  const scannedLocked=cardOf(h.tree,'C:/sample.worktrees/locked')
  assert(textOf(scannedLocked).includes('wtPartial')&&/1[,.]21 KiB/.test(textOf(scannedLocked)),'scan results show measured size and partial measurement')
  assert(textOf(cardOf(h.tree,'C:/sample')).includes('0 B')&&textOf(h.tree).includes('wtSize'))
  assert(!textOf(cardOf(h.tree,'C:/sample.worktrees/feature')).includes('wtPartial'),'complete scan results carry no partial badge')

  const limited=harness({wtFull:false});limited.renderConversation('local-session');await tick()
  await button(limited.tree,'worktrees').props.onClick();await tick()
  assert(textOf(limited.tree).includes('wtListOnly'),'limited access explains list-only mode')
  for(const label of ['wtSwitch · feature','wtTransfer · feature','wtRemove · feature']){
    const node=ariaButton(limited.tree,label)
    assert(node&&node.props.disabled,label+' is disabled without full access')
  }
  assert(button(limited.tree,'wtCreate').props.disabled)
  assert.equal(inputByLabel(limited.tree,'wtName').props.disabled,true)
  assert.equal(button(limited.tree,'wtScan').props.disabled,true,'scanning is not offered without full access')
  assert(!limited.calls.some(call=>['wtCreate','wtSwitch','wtRemove','wtTransfer','wtScan'].includes(call.action)))
})

test('creating a worktree validates the lowercase name, previews the derived path and confirms with the wtList snapshot',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  assert.equal(button(h.tree,'wtCreate').props.disabled,true)
  const nameInput=()=>inputByLabel(h.tree,'wtName')
  nameInput().props.onChange({target:{value:'Feature_1'}})
  assert(textOf(h.tree).includes('wtNameInvalid')&&button(h.tree,'wtCreate').props.disabled)
  nameInput().props.onChange({target:{value:'a'.repeat(49)}})
  assert(textOf(h.tree).includes('wtNameInvalid'),'names longer than 48 characters are rejected')
  nameInput().props.onChange({target:{value:'feature-login'}})
  assert(!textOf(h.tree).includes('wtNameInvalid'))
  assert(textOf(h.tree).includes('C:/sample.worktrees/feature-login'),'derived path preview combines createPrefix and name')
  assert(textOf(h.tree).includes('wtCreateHint'))
  await button(h.tree,'wtCreate').props.onClick()
  assert(textOf(h.tree).includes('wtCreateHint'),'confirmation explains HEAD-based creation without switching')
  assert(!h.calls.some(call=>call.action==='wtCreate'),'creation waits for confirmation')
  const before=h.calls.length
  await button(h.tree,'confirm · wtCreate').props.onClick();await tick()
  const created=h.calls.find(call=>call.action==='wtCreate')
  assert.equal(created.name,'feature-login');assert.equal(created.snapshot,'wt-snapshot-1','snapshot comes from wtList, not git status')
  assert.notEqual(created.snapshot,h.status.snapshot)
  assert(h.calls.slice(before).some(call=>call.action==='wtList'),'worktree list reloads after creation')
  assert(cardOf(h.tree,'C:/sample.worktrees/feature-login'),'new worktree appears after reload')
  assert(textOf(h.tree).includes('wtCreateDone'))
  assert.equal(inputByLabel(h.tree,'wtName').props.value,'','name resets after successful creation')
})

test('switching worktrees is idle-only, confirms the session directory change, then reselects root and resets state',async()=>{
  const h=harness();h.renderConversation('local-session',{});await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  assert(textOf(h.tree).includes('wtSwitchIdle'))
  assert.equal(ariaButton(h.tree,'wtSwitch · feature').props.disabled,true,'switching is disabled while an interaction is pending')
  h.renderConversation('local-session');await tick()
  const switchButton=ariaButton(h.tree,'wtSwitch · feature')
  assert.equal(switchButton.props.disabled,false,'switching becomes available once the session is idle')
  await switchButton.props.onClick()
  assert(textOf(h.tree).includes('wtSwitchHint')&&textOf(h.tree).includes('main → feature'),'confirmation shows the target and the directory-change hint')
  assert(!h.calls.some(call=>call.action==='wtSwitch'),'switching waits for confirmation')
  await button(h.tree,'cancel').props.onClick();await tick()
  assert(!h.calls.some(call=>call.action==='wtSwitch'),'cancel keeps the current worktree')
  await ariaButton(h.tree,'wtSwitch · feature').props.onClick()
  const before=h.calls.length
  await button(h.tree,'confirm · wtSwitch').props.onClick();await tick()
  const switched=h.calls.slice(before).find(call=>call.action==='wtSwitch')
  assert(switched,'switch is sent only after confirmation')
  assert.equal(switched.value,'C:/sample.worktrees/feature');assert.equal(switched.snapshot,'wt-snapshot-1')
  const tail=h.calls.slice(before)
  const repos=tail.find(call=>call.action==='repositories'),statusCall=tail.find(call=>call.action==='status')
  assert(repos&&statusCall,'repositories and status are refetched after switching')
  assert(tail.indexOf(switched)<tail.indexOf(repos)&&tail.indexOf(repos)<tail.indexOf(statusCall),'repositories resolves before status after switching')
  assert.equal(statusCall.repo,'.','root repository is selected in the switched workspace')
  assert.equal(statusCall.workspace,'C:/sample.worktrees/feature')
  assert(textOf(h.tree).includes('wtSwitchDone'),'switch completion is reported')
  assert.equal(h.wtState.workspace,'C:/sample.worktrees/feature')
  assert.equal(h.status.branch,'feature')
  assert(!button(h.tree,'wtScan'),'workbench returns to the status view after resetting state')
  assert.equal(button(h.tree,'status').props['aria-current'],'page')
  assert(textOf(h.tree).includes('feature'),'header shows the new branch')
  await button(h.tree,'worktrees').props.onClick();await tick()
  assert(textOf(cardOf(h.tree,'C:/sample')).includes('wtMain'))
  await ariaButton(h.tree,'wtTransfer · feature').props.onClick()
  assert(textOf(h.tree).includes('feature → main')&&textOf(h.tree).includes('wtDestination · aaaaaaaa · C:/sample'))
})

test('transferring committed work fast-forwards the main tree after confirmation and surfaces host refusals',async()=>{
  const h=harness({wtReject:{wtTransfer:'主树有未提交改动，无法快进'}});h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  await ariaButton(h.tree,'wtTransfer · feature').props.onClick()
  const confirm=textOf(h.tree)
  assert(confirm.includes('wtTransferHint')&&confirm.includes('feature → main'),'confirmation shows the source, main target and fast-forward-only hint')
  assert(!h.calls.some(call=>call.action==='wtTransfer'))
  await button(h.tree,'confirm · wtTransfer').props.onClick();await tick()
  const failed=h.calls.filter(call=>call.action==='wtTransfer').at(-1)
  assert.equal(failed.value,'C:/sample.worktrees/feature');assert.equal(failed.snapshot,'wt-snapshot-1')
  assert.equal(h.calls.at(-1).action,'wtList','reload the worktree snapshot after refusal')
  assert(textOf(h.tree).includes('主树有未提交改动，无法快进'),'host refusal is shown to the user')
  assert(!button(h.tree,'confirm · wtTransfer'),'confirmation closes after the refused request')
  assert(cardOf(h.tree,'C:/sample.worktrees/feature'),'worktree list stays visible after failure')
  delete h.wtReject.wtTransfer
  await ariaButton(h.tree,'wtTransfer · feature').props.onClick()
  const before=h.calls.length
  await button(h.tree,'confirm · wtTransfer').props.onClick();await tick()
  assert(h.calls.slice(before).some(call=>call.action==='wtList'),'worktree list reloads after transfer')
  assert(textOf(h.tree).includes('wtTransferDone'))
  const feature=cardOf(h.tree,'C:/sample.worktrees/feature')
  assert(textOf(feature).includes('已与主树同步'),'updated transfer availability is rendered')
  assert.equal(ariaButton(h.tree,'wtTransfer · feature').props.disabled,true)
})

test('removing a worktree requires typing the branch name and keeps the branch',async()=>{
  const h=harness();h.wtState.trees.push({id:'C:/sample.worktrees/detached',path:'C:/sample.worktrees/detached',branch:'',head:'e'.repeat(40),main:false,current:false,locked:false,missing:false,dirty:false,bound:0,canSwitch:true,canRemove:true,canTransfer:false,removeReason:'',transferReason:'',bytes:0,partial:false,ahead:0})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  const hint=h.localeMaps.zh.wtRemoveHint
  assert(hint.includes('保留分支')&&hint.includes('本机已加载的会话')&&hint.includes('已关闭会话和终端'),'removal hint keeps the branch and limits the bound count to loaded sessions')
  const detached=cardOf(h.tree,'C:/sample.worktrees/detached')
  assert(detached&&textOf(detached).includes('wtDetached'),'detached HEAD worktrees render with a readable fallback name')
  await ariaButton(h.tree,'wtRemove · feature').props.onClick()
  const confirm=textOf(h.tree)
  assert(confirm.includes('wtRemoveHint')&&confirm.includes('wtRemoveKeeps'),'removal confirmation explains branch retention')
  assert.equal(button(h.tree,'confirm · wtRemove').props.disabled,true,'confirmation requires typing the branch name')
  field(h.tree,'type').props.onChange({target:{value:'featurex'}})
  assert.equal(button(h.tree,'confirm · wtRemove').props.disabled,true,'a wrong branch name keeps confirmation blocked')
  field(h.tree,'type').props.onChange({target:{value:'feature'}})
  assert.equal(button(h.tree,'confirm · wtRemove').props.disabled,false)
  assert(!h.calls.some(call=>call.action==='wtRemove'))
  await button(h.tree,'confirm · wtRemove').props.onClick();await tick()
  const removed=h.calls.find(call=>call.action==='wtRemove')
  assert.equal(removed.value,'C:/sample.worktrees/feature');assert.equal(removed.snapshot,'wt-snapshot-1')
  assert.deepEqual(h.wtState.removedBranches,['feature'],'only the worktree removal is requested; the branch stays')
  assert(!cardOf(h.tree,'C:/sample.worktrees/feature'))
  assert(textOf(h.tree).includes('wtRemoveDone'))
  assert(h.calls.some(call=>call.action==='wtList'&&call.snapshot===undefined))
  await ariaButton(h.tree,'wtRemove · wtDetached').props.onClick()
  assert(textOf(h.tree).includes('eeeeeeee'),'detached worktrees use the short HEAD as the typed confirmation token')
  field(h.tree,'type').props.onChange({target:{value:'eeeeeeee'}})
  assert.equal(button(h.tree,'confirm · wtRemove').props.disabled,false)
  await button(h.tree,'cancel').props.onClick();await tick()
})

test('PR preferences set default scope, remote, base priority, draft mode and CI folding',async()=>{
  const h=harness({prefs:{prScope:'all',prCreationMode:'draft',prBase:'master',prBaseCustom:'release/next',prRemote:'upstream',prExpandFailures:false},prBaseBranches:['develop','master','release','release/next'],prDefaultBranch:'main'})
  Object.assign(h.status,{upstream:'gitee/main'})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'pr').props.onClick();await tick()
  const overviews=()=>h.calls.filter(call=>call.action==='prOverview')
  assert.deepEqual(overviews().map(call=>[call.remote,call.mode]),[['gitee','all']],'entering PR uses the upstream-matching remote and the prScope default')
  assert.equal(button(h.tree,'prAllOpen').props.className,'active')
  assert.equal(button(h.tree,'prThisBranch').props.className,'')
  const baseSelect=selectByLabel(h.tree,'prTarget')
  assert.equal(baseSelect.props.value,'release/next','an offered custom base wins over prBase')
  const offered=Array.from(baseSelect.props.children).map(option=>option.props.value)
  assert(!offered.includes('main'),'the current branch is never offered as a PR base')
  assert(offered.includes('develop')&&offered.includes('master')&&offered.includes('release')&&offered.includes('release/next'))
  assert.equal(checkboxFor(h.tree,'prDraftMode').props.checked,true,'draft creation is checked when prCreationMode is draft')
  const failed=detailsBySummary(h.tree,'prChecksCount{"count":2}')
  const succeeded=detailsBySummary(h.tree,'prChecksCount{"count":1}')
  assert(failed&&succeeded)
  assert.equal(failed.props.open,false,'prExpandFailures=false keeps failed CI collapsed')
  assert.equal(succeeded.props.open,false,'successful CI stays collapsed')
  const failedKey=failed.props.key
  h.setPrefs({prExpandFailures:true})
  const reopened=detailsBySummary(h.tree,'prChecksCount{"count":2}')
  assert.equal(reopened.props.open,true,'failed CI expands when prExpandFailures becomes true')
  assert.notEqual(reopened.props.key,failedKey,'the details key includes the preference so it remounts')
  assert.equal(detailsBySummary(h.tree,'prChecksCount{"count":1}').props.open,false)
  h.setPrefs({prExpandFailures:false})
  assert.equal(detailsBySummary(h.tree,'prChecksCount{"count":2}').props.open,false)
  h.setPrefs({prScope:'branch',prCreationMode:'ready',prBase:'master',prBaseCustom:'  '})
  await tick()
  assert.deepEqual([overviews().at(-1).remote,overviews().at(-1).mode],['gitee','branch'],'preference changes reload the list with the new scope')
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'master','blank custom base falls back to an offered prBase')
  assert.equal(checkboxFor(h.tree,'prDraftMode').props.checked,false)
  h.setPrefs({prScope:'all',prBase:'develop',prBaseCustom:'  release  '})
  await tick()
  assert.equal(overviews().at(-1).mode,'all')
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'release','whitespace around a custom base is trimmed')
})

test('PR remote and base preferences fall back to existing resolution when unavailable',async()=>{
  const h=harness({prefs:{prRemote:'origin',prBase:'auto'}})
  Object.assign(h.status,{upstream:'gitee/main'})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'pr').props.onClick();await tick()
  const lastOverview=()=>h.calls.filter(call=>call.action==='prOverview').at(-1)
  assert.equal(lastOverview().remote,'origin','origin preference wins when origin exists')
  h.setPrefs({prRemote:'upstream'});await tick()
  assert.equal(lastOverview().remote,'gitee','upstream preference matches the current branch upstream remote')
  Object.assign(h.status,{upstream:'other/main'})
  await button(h.tree,'refresh').props.onClick();await tick()
  assert.equal(lastOverview().remote,'origin','an unmatched upstream preference falls back to origin')
  Object.assign(h.status,{upstream:'upstream/main',remotes:['gitee','upstream']})
  await button(h.tree,'refresh').props.onClick();await tick()
  assert.equal(lastOverview().remote,'upstream')
  h.setPrefs({prRemote:'origin'});await tick()
  assert.equal(lastOverview().remote,'upstream','a missing origin falls back to the upstream match')
  Object.assign(h.status,{upstream:'',remotes:['gitee']})
  await button(h.tree,'refresh').props.onClick();await tick()
  assert.equal(lastOverview().remote,'gitee','without upstream or origin the first remote is used')
  const platform=harness({prefs:{prBase:'auto'},prBaseBranches:['develop','main'],prDefaultBranch:'main'})
  Object.assign(platform.status,{branch:'feature',upstream:'origin/feature'})
  platform.renderConversation('local-session');await tick()
  await button(platform.tree,'pr').props.onClick();await tick()
  const platformSelect=selectByLabel(platform.tree,'prTarget')
  assert.equal(platformSelect.props.value,'main','the platform default branch wins over the first offered branch')
  assert(!Array.from(platformSelect.props.children).map(option=>option.props.value).includes('feature'),'the current branch is excluded from the platform default too')
  const first=harness({prBaseBranches:['develop','release'],prDefaultBranch:'main'})
  first.renderConversation('local-session');await tick()
  await button(first.tree,'pr').props.onClick();await tick()
  assert.equal(selectByLabel(first.tree,'prTarget').props.value,'develop','with no match the first offered base is used')
})

test('PR user selections survive refresh and reset to preference defaults after remote change or creation',async()=>{
  const h=harness({prefs:{prScope:'branch',prCreationMode:'ready',prBase:'auto'},prBaseBranches:['develop','master','release'],prDefaultBranch:'main'})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'pr').props.onClick();await tick()
  const overviews=()=>h.calls.filter(call=>call.action==='prOverview')
  assert.deepEqual([overviews()[0].remote,overviews()[0].mode],['origin','branch'])
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'develop')
  assert.equal(checkboxFor(h.tree,'prDraftMode').props.checked,false)
  await button(h.tree,'prAllOpen').props.onClick();await tick()
  assert.equal(overviews().at(-1).mode,'all','scope switch reloads with the user selection')
  inputByLabel(h.tree,'prTitleField').props.onChange({target:{value:'Switch me'}})
  selectByLabel(h.tree,'prRemote').props.onChange({target:{value:'gitee'}});await tick()
  assert.equal(overviews().at(-1).remote,'gitee','remote switch reloads with the selected remote')
  assert.equal(inputByLabel(h.tree,'prTitleField').props.value,'','remote switch resets the title')
  selectByLabel(h.tree,'prTarget').props.onChange({target:{value:'release'}})
  checkboxFor(h.tree,'prDraftMode').props.onChange({target:{checked:true}})
  inputByLabel(h.tree,'prTitleField').props.onChange({target:{value:'Keep me'}})
  await button(h.tree,'refresh').props.onClick();await tick()
  assert.equal(overviews().at(-1).remote,'gitee','manual remote survives a list refresh')
  assert.equal(overviews().at(-1).mode,'all','manual scope survives a list refresh')
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'release','manual base survives a list refresh')
  assert.equal(checkboxFor(h.tree,'prDraftMode').props.checked,true,'manual draft choice survives a list refresh')
  assert.equal(inputByLabel(h.tree,'prTitleField').props.value,'Keep me')
  await button(h.tree,'prThisBranch').props.onClick();await tick()
  assert.equal(overviews().at(-1).mode,'branch')
  h.setPrefs({prScope:'all'});await tick()
  assert.equal(overviews().at(-1).mode,'all','changing prScope applies the new default over the manual choice')
  assert.equal(overviews().at(-1).remote,'gitee','changing prScope keeps the manual remote')
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'release','changing prScope keeps the manual base')
  assert.equal(checkboxFor(h.tree,'prDraftMode').props.checked,true,'changing prScope keeps the manual draft choice')
  h.setPrefs({prRemote:'origin'});await tick()
  assert.equal(overviews().at(-1).remote,'origin','changing prRemote applies the new default remote')
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'develop','an effective remote change resets the form to preference defaults')
  assert.equal(checkboxFor(h.tree,'prDraftMode').props.checked,false)
  assert.equal(inputByLabel(h.tree,'prTitleField').props.value,'')
  h.setPrefs({prBase:'master'});await tick()
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'master','changing prBase applies the new default target')
  selectByLabel(h.tree,'prTarget').props.onChange({target:{value:'develop'}})
  checkboxFor(h.tree,'prDraftMode').props.onChange({target:{checked:true}})
  inputByLabel(h.tree,'prTitleField').props.onChange({target:{value:'Ready PR'}})
  await button(h.tree,'prCreate').props.onClick()
  assert(textOf(h.tree).includes('prCreateConfirmHint'))
  assert(!h.calls.some(call=>call.action==='prCreate'),'creation still needs confirmation')
  await button(h.tree,'confirm · prCreate').props.onClick();await tick()
  const created=h.calls.find(call=>call.action==='prCreate')
  assert.equal(created.base,'develop','creation uses the manually selected base')
  assert.equal(created.mode,'draft','creation uses the manually checked draft mode')
  assert.equal(selectByLabel(h.tree,'prTarget').props.value,'master','successful creation returns the base to the preference default')
  assert.equal(checkboxFor(h.tree,'prDraftMode').props.checked,false,'successful creation returns the draft checkbox to the preference default')
  assert.equal(inputByLabel(h.tree,'prTitleField').props.value,'')
  const draft=harness({prefs:{prCreationMode:'draft'}})
  draft.renderConversation('local-session');await tick()
  await button(draft.tree,'pr').props.onClick();await tick()
  assert.equal(checkboxFor(draft.tree,'prDraftMode').props.checked,true)
  checkboxFor(draft.tree,'prDraftMode').props.onChange({target:{checked:false}})
  assert.equal(checkboxFor(draft.tree,'prDraftMode').props.checked,false)
  draft.setPrefs({prCreationMode:'ready'});await tick()
  assert.equal(checkboxFor(draft.tree,'prDraftMode').props.checked,false)
  draft.setPrefs({prCreationMode:'draft'});await tick()
  assert.equal(checkboxFor(draft.tree,'prDraftMode').props.checked,true,'changing prCreationMode updates the draft checkbox default')
})

test('PR preference changes wait for an open confirmation before reloading with the new default',async()=>{
  const h=harness({prefs:{prScope:'branch',prRemote:'auto'}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'pr').props.onClick();await tick()
  inputByLabel(h.tree,'prTitleField').props.onChange({target:{value:'Prepared title'}})
  await button(h.tree,'prCreate').props.onClick()
  assert(textOf(h.tree).includes('prCreateConfirmHint'))
  const overviews=()=>h.calls.filter(call=>call.action==='prOverview')
  const before=overviews().length
  h.setPrefs({prScope:'all'});await tick()
  assert.equal(overviews().length,before,'no reload interrupts an open confirmation')
  assert(textOf(h.tree).includes('prCreateConfirmHint'),'the confirmation remains available')
  await button(h.tree,'cancel').props.onClick();await tick();await tick()
  assert.equal(overviews().at(-1).mode,'all','the deferred preference change reloads after closing the confirmation')
  assert.equal(inputByLabel(h.tree,'prTitleField').props.value,'Prepared title','a scope change keeps the draft while updating the list mode')
})

test('worktree name prefix combines with the suffix for validation, preview and creation',async()=>{
  const h=harness({prefs:{wtNamePrefix:'wip-'}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  const nameInput=()=>inputByLabel(h.tree,'wtName')
  assert.equal(nameInput().props.maxLength,44,'input maxLength leaves room for the prefix')
  assert(attr(h.tree,'data-wt-prefix','wip-'),'the current prefix is shown beside the input')
  nameInput().props.onChange({target:{value:'Feature_1'}})
  assert(textOf(h.tree).includes('wtNameInvalid')&&button(h.tree,'wtCreate').props.disabled)
  nameInput().props.onChange({target:{value:'a'.repeat(45)}})
  assert(textOf(h.tree).includes('wtNameInvalid'),'prefix plus suffix above 48 characters is rejected')
  nameInput().props.onChange({target:{value:'a'.repeat(44)}})
  assert(!textOf(h.tree).includes('wtNameInvalid'),'a combined length of 48 is accepted')
  nameInput().props.onChange({target:{value:' feature-login '}})
  const preview=textOf(h.tree)
  assert(preview.includes('wip-feature-login')&&preview.includes('C:/sample.worktrees/wip-feature-login'),'preview shows the final branch name and path')
  await button(h.tree,'wtCreate').props.onClick()
  const confirmText=textOf(h.tree)
  assert(confirmText.includes('wtFinalName · wip-feature-login'),'confirmation shows the final branch name')
  assert(confirmText.includes('C:/sample.worktrees/wip-feature-login'),'confirmation shows the final path')
  assert(!h.calls.some(call=>call.action==='wtCreate'),'creation waits for confirmation')
  await button(h.tree,'confirm · wtCreate').props.onClick();await tick()
  const created=h.calls.find(call=>call.action==='wtCreate')
  assert.equal(created.name,'wip-feature-login','wtCreate uses the final branch name')
  assert(!('directory' in created),'an empty default directory keeps the old request shape')
  assert.equal(inputByLabel(h.tree,'wtName').props.value,'','only the suffix input is cleared after success')
  assert(attr(h.tree,'data-wt-prefix','wip-'),'the prefix preference stays visible')
  assert(cardOf(h.tree,'C:/sample.worktrees/wip-feature-login'),'the new worktree appears with the final name')
  button(h.tree,'wtPromptDismiss').props.onClick()
  const normalized=harness({prefs:{wtNamePrefix:'Bad-'}})
  normalized.renderConversation('local-session');await tick()
  await button(normalized.tree,'worktrees').props.onClick();await tick()
  assert(attr(normalized.tree,'data-wt-prefix',''),'an invalid stored prefix falls back to no prefix')
  inputByLabel(normalized.tree,'wtName').props.onChange({target:{value:'feature-login'}})
  assert(!button(normalized.tree,'wtCreate').props.disabled&&!textOf(normalized.tree).includes('wtPrefixInvalid'),'valid names are not blocked by an ignored invalid prefix')
})

test('creating a worktree shows a non-blocking switch prompt that requires the usual confirmation',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  inputByLabel(h.tree,'wtName').props.onChange({target:{value:'feature-login'}})
  await button(h.tree,'wtCreate').props.onClick()
  await button(h.tree,'confirm · wtCreate').props.onClick();await tick()
  assert(h.wtState.trees.some(tree=>tree.id==='C:/sample.worktrees/feature-login'))
  assert(cardOf(h.tree,'C:/sample.worktrees/feature-login'))
  const prompt=attr(h.tree,'data-wt-prompt','feature-login')
  assert(prompt,'the worktrees page shows the switch prompt')
  assert(textOf(prompt).includes('wtPromptSwitch{"branch":"feature-login"}'),'the prompt names the created branch')
  const promptAction=button(prompt,'wtPromptAction'),dismiss=button(prompt,'wtPromptDismiss')
  assert(promptAction&&dismiss,'the prompt has switch and not-now buttons')
  assert(!h.calls.some(call=>call.action==='wtSwitch'),'creation never switches automatically')
  assert.equal(h.wtState.workspace,'C:/sample','the session directory is unchanged before confirmation')
  await promptAction.props.onClick()
  const confirmText=textOf(h.tree)
  assert(confirmText.includes('wtSwitchHint')&&confirmText.includes('main → feature-login'),'clicking switch opens the existing secondary confirmation')
  assert(!h.calls.some(call=>call.action==='wtSwitch'),'the prompt still requires confirmation')
  const snapshot=h.wtState.snapshot
  assert.notEqual(snapshot,'wt-snapshot-1','the refreshed list advanced the snapshot')
  await button(h.tree,'confirm · wtSwitch').props.onClick();await tick()
  const switched=h.calls.find(call=>call.action==='wtSwitch')
  assert(switched,'the switch is sent only after confirmation')
  assert.equal(switched.value,'C:/sample.worktrees/feature-login')
  assert.equal(switched.snapshot,snapshot,'the switch uses the refreshed wtList snapshot')
  assert(!('directory' in switched),'switching never sends a directory')
  assert.equal(h.wtState.workspace,'C:/sample.worktrees/feature-login')
})

test('worktree switch prompt is cleared by dismiss or refresh and hidden when disabled or stale',async()=>{
  const create=async h=>{
    h.renderConversation('local-session');await tick()
    await button(h.tree,'worktrees').props.onClick();await tick()
    inputByLabel(h.tree,'wtName').props.onChange({target:{value:'prompted'}})
    await button(h.tree,'wtCreate').props.onClick()
    await button(h.tree,'confirm · wtCreate').props.onClick();await tick()
  }
  const dismiss=harness();await create(dismiss)
  assert(attr(dismiss.tree,'data-wt-prompt','prompted'))
  button(attr(dismiss.tree,'data-wt-prompt','prompted'),'wtPromptDismiss').props.onClick()
  assert(!attr(dismiss.tree,'data-wt-prompt','prompted'),'not now dismisses the prompt')
  assert(!dismiss.calls.some(call=>call.action==='wtSwitch'))
  const refresh=harness();await create(refresh)
  assert(attr(refresh.tree,'data-wt-prompt','prompted'))
  await buttonContaining(refresh.tree,'wtReload').props.onClick();await tick()
  assert(!attr(refresh.tree,'data-wt-prompt','prompted'),'refreshing the worktree list clears the prompt')
  assert(refresh.calls.filter(call=>call.action==='wtList').length>=3,'refresh reloads wtList again')
  const off=harness({prefs:{wtPromptSwitch:false}});await create(off)
  assert(!attr(off.tree,'data-wt-prompt','prompted'),'wtPromptSwitch=false shows no prompt')
  assert(!off.calls.some(call=>call.action==='wtSwitch'))
  const hidden=harness();await create(hidden)
  hidden.setPrefs({wtPromptSwitch:false})
  assert(!attr(hidden.tree,'data-wt-prompt','prompted'),'turning the preference off hides the prompt')
  const missing=harness({wtKeepNewTree:false});await create(missing)
  assert(!attr(missing.tree,'data-wt-prompt','prompted'),'no prompt appears when the refreshed list has no new tree')
  assert(!missing.calls.some(call=>call.action==='wtSwitch'))
})

test('worktree size warnings flag scanned trees over the threshold and can be disabled',async()=>{
  const mb=1024*1024
  const h=harness({prefs:{wtSizeWarningMb:512}})
  h.wtState.scanBytes={feature:512*mb,'locked-branch':1024*mb,'missing-branch':5*1024*mb}
  h.wtState.trees.push({id:'C:/sample.worktrees/missing',path:'C:/sample.worktrees/missing',branch:'missing-branch',head:'f'.repeat(40),main:false,current:false,locked:false,missing:true,dirty:false,bound:0,canSwitch:false,canRemove:false,canTransfer:false,removeReason:'',transferReason:'',bytes:0,partial:false,ahead:0})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  assert(!textOf(h.tree).includes('wtSizeOver'),'no badge before scanning')
  assert(!textOf(h.tree).includes('wtSizeSummary'),'no summary before scanning')
  await button(h.tree,'wtScan').props.onClick();await tick()
  assert(!('directory' in h.calls.filter(call=>call.action==='wtScan').at(-1)),'empty default directory is omitted from wtScan')
  const feature=cardOf(h.tree,'C:/sample.worktrees/feature')
  const locked=cardOf(h.tree,'C:/sample.worktrees/locked')
  const missing=cardOf(h.tree,'C:/sample.worktrees/missing')
  assert(textOf(feature).includes('wtSizeOver'),'a tree at exactly the threshold is flagged')
  assert(textOf(locked).includes('wtSizeOver'))
  assert(!textOf(missing).includes('wtSizeOver'),'missing trees are never flagged')
  assert(textOf(h.tree).includes('wtSizeSummary{"count":2}'),'the top summary counts non-missing trees at or above the threshold')
  h.setPrefs({wtSizeWarningMb:0})
  assert(!textOf(h.tree).includes('wtSizeOver'),'threshold 0 disables badges')
  assert(!textOf(h.tree).includes('wtSizeSummary'),'threshold 0 disables the summary')
  const below=harness({prefs:{wtSizeWarningMb:2048}})
  below.wtState.scanBytes={feature:2*mb,'locked-branch':1024*mb}
  below.renderConversation('local-session');await tick()
  await button(below.tree,'worktrees').props.onClick();await tick()
  await button(below.tree,'wtScan').props.onClick();await tick()
  assert(!textOf(below.tree).includes('wtSizeOver')&&!textOf(below.tree).includes('wtSizeSummary'),'trees below the threshold are not flagged')
})

test('default worktree directory is sent only to list, scan and create and is frozen into confirmation',async()=>{
  const h=harness({prefs:{wtDefaultDir:'  D:/worktrees  '}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  const lists=()=>h.calls.filter(call=>call.action==='wtList')
  assert.equal(lists().at(-1).directory,'D:/worktrees','wtList sends the trimmed default directory')
  assert.equal(h.wtState.createPrefix,'D:/worktrees/')
  inputByLabel(h.tree,'wtName').props.onChange({target:{value:'feature-one'}})
  assert(textOf(h.tree).includes('D:/worktrees/feature-one'),'preview uses the createPrefix returned for the directory')
  await button(h.tree,'wtCreate').props.onClick()
  assert(textOf(h.tree).includes('D:/worktrees/feature-one'),'confirmation shows the frozen path')
  const listCount=lists().length
  h.setPrefs({wtDefaultDir:'E:/trees'})
  await tick()
  assert(textOf(h.tree).includes('D:/worktrees/feature-one'),'changing the preference keeps the open confirmation path')
  assert.equal(lists().length,listCount,'no automatic reload happens while a confirmation is open')
  await button(h.tree,'confirm · wtCreate').props.onClick();await tick()
  const created=h.calls.find(call=>call.action==='wtCreate')
  assert.equal(created.name,'feature-one')
  assert.equal(created.directory,'D:/worktrees','wtCreate sends the directory frozen at confirmation time')
  assert.equal(created.snapshot,'wt-snapshot-1')
  const afterList=lists().at(-1)
  assert.equal(afterList.directory,'E:/trees','refreshing after creation uses the current preference')
  assert.equal(h.wtState.createPrefix,'E:/trees/')
  assert(cardOf(h.tree,'D:/worktrees/feature-one'),'the tree was created in the frozen directory')
  assert(attr(h.tree,'data-wt-prompt','feature-one'))
  button(h.tree,'wtPromptDismiss').props.onClick()
  await button(h.tree,'wtScan').props.onClick();await tick()
  assert.equal(h.calls.filter(call=>call.action==='wtScan').at(-1).directory,'E:/trees','wtScan sends the current default directory')
  await ariaButton(h.tree,'wtTransfer · feature').props.onClick()
  await button(h.tree,'confirm · wtTransfer').props.onClick();await tick()
  const transfer=h.calls.find(call=>call.action==='wtTransfer')
  assert(transfer&&!('directory' in transfer),'transfer never sends a directory')
  await ariaButton(h.tree,'wtRemove · feature').props.onClick()
  field(h.tree,'type').props.onChange({target:{value:'feature'}})
  await button(h.tree,'confirm · wtRemove').props.onClick();await tick()
  const removed=h.calls.find(call=>call.action==='wtRemove')
  assert(removed&&!('directory' in removed),'removal never sends a directory')
})

test('changing the default worktree directory reloads preview only while idle on the worktrees page',async()=>{
  const h=harness();h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  const lists=()=>h.calls.filter(call=>call.action==='wtList')
  const before=lists().length
  assert(!('directory' in lists().at(-1)),'blank default directory is omitted')
  h.setPrefs({wtDefaultDir:'D:/wt'});await tick()
  assert.equal(lists().length,before+1,'changing wtDefaultDir reloads wtList on the worktrees page')
  assert.equal(lists().at(-1).directory,'D:/wt')
  inputByLabel(h.tree,'wtName').props.onChange({target:{value:'preview-one'}})
  assert(textOf(h.tree).includes('D:/wt/preview-one'),'the preview picks up the new directory prefix')
  h.setPrefs({wtDefaultDir:''});await tick()
  assert(!('directory' in lists().at(-1)),'clearing the preference omits directory again')
  assert(textOf(h.tree).includes('C:/sample.worktrees/preview-one'))
  const away=harness();away.renderConversation('local-session');await tick()
  away.setPrefs({wtDefaultDir:'D:/other'})
  assert.equal(away.calls.filter(call=>call.action==='wtList').length,0,'no reload happens outside the worktrees page')
  const stale=harness();stale.renderConversation('local-session');await tick()
  await button(stale.tree,'worktrees').props.onClick();await tick()
  inputByLabel(stale.tree,'wtName').props.onChange({target:{value:'after-cancel'}})
  await button(stale.tree,'wtCreate').props.onClick()
  stale.setPrefs({wtDefaultDir:'F:/later'})
  await tick()
  assert(textOf(stale.tree).includes('C:/sample.worktrees/after-cancel'),'an open confirmation keeps its frozen path')
  await button(stale.tree,'cancel').props.onClick();await tick()
  assert.equal(stale.calls.filter(call=>call.action==='wtList').at(-1).directory,'F:/later','returning from an open confirmation reloads with the current preference')
  assert(textOf(stale.tree).includes('F:/later/after-cancel'),'the preview catches up after cancel')
})

test('invalid default worktree directory falls back to listed trees with a warning and disables creation',async()=>{
  const h=harness({prefs:{wtDefaultDir:'relative\\\\trees'}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  const lists=()=>h.calls.filter(call=>call.action==='wtList')
  assert(!('directory' in lists().at(-1)),'invalid directory is not sent for listing')
  assert(cardOf(h.tree,'C:/sample'),'existing trees remain visible')
  assert(attr(h.tree,'data-wt-dir-invalid',''),'the worktrees page explains the invalid directory')
  inputByLabel(h.tree,'wtName').props.onChange({target:{value:'feature-one'}})
  assert(button(h.tree,'wtCreate').props.disabled,'creation is disabled until the directory is fixed')
  h.setPrefs({wtDefaultDir:'D:/valid-trees'});await tick()
  assert.equal(lists().at(-1).directory,'D:/valid-trees','fixing the directory reloads the list with it')
  assert(!attr(h.tree,'data-wt-dir-invalid',''))
  assert(!button(h.tree,'wtCreate').props.disabled,'creation becomes available for a valid directory')
})

test('a directory rejected by the host is attempted once and recovers when the preference changes',async()=>{
  const bad='D:/bad/../..'
  const h=harness({wtRejectDirectory:{[bad]:'工作树存放目录不能是根目录。'},prefs:{}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'worktrees').props.onClick();await tick()
  h.setPrefs({wtDefaultDir:bad});await tick();await tick();await tick()
  const attempts=()=>h.calls.filter(call=>call.action==='wtList'&&call.directory===bad)
  assert.equal(attempts().length,1,'a rejected directory does not retry on every busy transition')
  assert(textOf(h.tree).includes('wtDirInvalid'),'the host directory error is mapped to the localized warning')
  h.setPrefs({wtDefaultDir:'D:/good'});await tick();await tick()
  assert.equal(h.calls.filter(call=>call.action==='wtList'&&call.directory==='D:/good').length,1)
  assert(cardOf(h.tree,'C:/sample'))
  assert(!textOf(h.tree).includes('wtDirInvalid'))
})

test('worktree labels ship in both Chinese and English',()=>{
  const h=harness()
  for(const lang of ['zh','en']){
    const map=h.localeMaps[lang]
    assert(map,'locale map registered for '+lang)
    for(const key of ['worktrees','wtTitle','wtHint','wtListOnly','wtScan','wtScanNote','wtReload','wtNone','wtCurrent','wtBound','wtLocked','wtMissing','wtDirty','wtPartial','wtDetached','wtAhead','wtBlocked','wtFullRequired','wtCreateTitle','wtName','wtNamePlaceholder','wtNameRule','wtNameInvalid','wtPrefixInvalid','wtDirInvalid','wtDirMissingParent','wtDirSymlink','wtDirOverlap','wtDirUnavailable','wtDirCreateFailed','wtCreatePath','wtCreateHint','wtCreate','wtCreateDone','wtSwitch','wtSwitchDone','wtSwitchHint','wtSwitchIdle','wtNoSwitchReason','wtTransfer','wtTransferDone','wtTransferHint','wtRemove','wtRemoveDone','wtRemoveHint','wtRemoveKeeps','wtPrefix','wtFinalName','wtPromptTitle','wtPromptSwitch','wtPromptAction','wtPromptDismiss','wtSizeOver','wtSizeSummary']){
      assert(typeof map[key]==='string'&&map[key].length>0,lang+' '+key)
    }
  }
  assert.equal(h.localeMaps.zh.worktrees,'工作树');assert.equal(h.localeMaps.en.worktrees,'Worktrees')
  assert(h.localeMaps.zh.wtSwitchHint.includes('目标工作树的根目录')&&h.localeMaps.zh.wtSwitchHint.includes('子仓库'))
  assert(h.localeMaps.en.wtSwitchHint.includes('target worktree root')&&h.localeMaps.en.wtSwitchHint.includes('sub-repository'))
  assert(h.localeMaps.zh.wtRemoveHint.includes('已关闭会话和终端')&&h.localeMaps.en.wtRemoveHint.includes('closed sessions and terminals'))
  assert(h.localeMaps.zh.wtRemoveHint.includes('保留分支')&&h.localeMaps.en.wtRemoveHint.includes('keeps the branch'))
  assert(h.localeMaps.zh.wtScanNote.includes('已登记')&&h.localeMaps.zh.wtScanNote.includes('符号链接')&&h.localeMaps.zh.wtScanNote.includes('不会发现未登记目录'))
  assert(h.localeMaps.en.wtScanNote.includes('registered')&&h.localeMaps.en.wtScanNote.includes('symlinks')&&h.localeMaps.en.wtScanNote.includes('does not discover unregistered'))
  assert(h.localeMaps.zh.wtBound.includes('{count}')&&h.localeMaps.en.wtBound.includes('{count}'))
  assert(h.localeMaps.zh.wtPromptSwitch.includes('{branch}')&&h.localeMaps.en.wtPromptSwitch.includes('{branch}'))
  assert(h.localeMaps.zh.wtSizeSummary.includes('{count}')&&h.localeMaps.en.wtSizeSummary.includes('{count}'))
})

test('AI code review button is visible in status and diff, confirms scope and rules, and lists findings',async()=>{
  const h=harness({prefs:{language:'en',reviewRules:'Focus on null checks',excludePatterns:'private/*'}})
  h.renderConversation('local-session');await tick()
  assert(button(h.tree,'aiReview'),'AI review is reachable from status')
  assert(!h.calls.some(call=>call.action==='codeReview'),'nothing is sent before the user asks')
  await button(h.tree,'aiReview').props.onClick()
  let text=textOf(h.tree)
  assert(text.includes('aiReviewPrivacy')&&text.includes('Focus on null checks')&&text.includes('reviewSnapshot')&&text.includes('aiReviewStaged')&&text.includes('src/app.js'),'confirmation shows scope, rules, snapshot and impact')
  assert(!h.calls.some(call=>call.action==='codeReview'),'review waits for confirmation')
  await button(h.tree,'cancel').props.onClick()
  assert(!h.calls.some(call=>call.action==='codeReview'))
  await button(h.tree,'aiReview').props.onClick()
  assert.equal(textOf(confirmButton(h.tree,'codeReview')),'confirm · aiReviewStart')
  await confirmButton(h.tree,'codeReview').props.onClick();await tick()
  const request=h.calls.find(call=>call.action==='codeReview')
  assert.equal(request.snapshot,'test');assert.equal(request.language,'en');assert.equal(request.rules,'Focus on null checks');assert.equal(request.excludePatterns,'private/*');assert.equal(request.staged,undefined)
  const panel=byProps(h.tree,node=>node.props?.className==='aiReviewPanel')
  assert(panel&&panel.props['data-review-snapshot']==='test')
  assert(textOf(panel).includes('Review summary')&&textOf(panel).includes('Guard input')&&textOf(panel).includes('Validate the value')&&textOf(panel).includes('Naming'))
  assert(textOf(panel).includes('aiReviewFindings · 2'))
  assert(!h.calls.some(call=>['stage','unstage','commit','commitPush','stageHunk','discardHunk'].includes(call.action)),'review never writes Git state')
  await button(h.tree,'app.js').props.onClick();await tick()
  assert(button(h.tree,'aiReview'),'AI review is also reachable from the diff toolbar')
  const work=harness({codeReviewResult:{summary:'No staged findings',findings:[]}})
  work.status.staged=[]
  work.renderConversation('local-session');await tick()
  await button(work.tree,'aiReview').props.onClick()
  assert(textOf(work.tree).includes('aiReviewWorktree')&&textOf(work.tree).includes('aiReviewNoRules'))
  await confirmButton(work.tree,'codeReview').props.onClick();await tick()
  const workReq=work.calls.find(call=>call.action==='codeReview')
  assert.equal(workReq.rules,'');assert.equal(workReq.language,'zh')
  const workPanel=byProps(work.tree,node=>node.props?.className==='aiReviewPanel')
  assert(textOf(workPanel).includes('aiReviewWorktree')&&textOf(workPanel).includes('aiReviewNoFindings'))
})

test('review finding markers follow exact side and line in split and unified diff, and stale snapshots leave no markers',async()=>{
  const findings=[
    {path:'src/app.js',line:1,side:'new',severity:'warning',title:'Guard input',body:'Validate the value'},
    {path:'src/app.js',line:1,side:'old',severity:'error',title:'Old side issue',body:'Remove dead code'},
    {path:'src/lib/tool.js',line:1,side:'new',severity:'info',title:'Naming',body:'Rename variable'},
  ]
  const h=harness({codeReviewResult:{summary:'Review summary',findings}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'aiReview').props.onClick();await confirmButton(h.tree,'codeReview').props.onClick();await tick()
  assert.equal(allByProps(h.tree,node=>node.props?.['data-review-marker']!==undefined).length,0,'no markers before a diff is open')
  await button(h.tree,'locateFinding').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='diff'&&call.path==='src/app.js'&&call.staged===true),'finding navigation opens the reviewed staged diff')
  assert(textOf(h.tree).includes('leftSide')&&textOf(h.tree).includes('rightSide'),'split layout remains active')
  let markers=allByProps(h.tree,node=>node.props?.['data-review-marker']!==undefined)
  assert.equal(markers.length,2,'both old-side and new-side findings mark their pane')
  assert(markers.some(m=>m.props['data-anchor']==='new:1'&&textOf(m).includes('Guard input')))
  assert(markers.some(m=>m.props['data-anchor']==='old:1'&&textOf(m).includes('Old side issue')))
  assert(!markers.some(m=>textOf(m).includes('Naming')),'findings from other files are not placed on this diff')
  await button(h.tree,'unified').props.onClick()
  markers=allByProps(h.tree,node=>node.props?.['data-review-marker']!==undefined)
  assert.equal(markers.length,2,'unified layout keeps both old and new markers')
  assert(markers.some(m=>m.props['data-anchor']==='new:1'&&textOf(m).includes('Guard input')))
  assert(markers.some(m=>m.props['data-anchor']==='old:1'&&textOf(m).includes('Old side issue')))
  await button(h.tree,'ignoreWhitespace').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='diff'&&call.ignoreWhitespace===true))
  assert.equal(allByProps(h.tree,node=>node.props?.['data-review-marker']!==undefined).length,0,'whitespace-filtered diff shows no misaligned markers')
  assert(!button(h.tree,'selectCode'),'selection is disabled while whitespace is ignored')
  const filteredPanel=byProps(h.tree,node=>node.props?.className==='aiReviewPanel')
  let fixButtons=[];walk(filteredPanel,node=>{if(node.type==='button'&&textOf(node)==='requestFix')fixButtons.push(node)})
  assert(fixButtons[0].props.disabled,'fix for the filtered file is disabled until the normal diff is shown')
  assert.equal(fixButtons[2].props.disabled,false,'other tracked files remain available')
  await button(h.tree,'ignoreWhitespace').props.onClick();await tick()
  assert.equal(allByProps(h.tree,node=>node.props?.['data-review-marker']!==undefined).length,2)
  h.status.snapshot='next'
  await buttonContaining(h.tree,'↻').props.onClick();await tick()
  await button(h.tree,'app.js').props.onClick();await tick()
  assert.equal(allByProps(h.tree,node=>node.props?.['data-review-marker']!==undefined).length,0,'stale findings leave no inline markers')
  const stalePanel=byProps(h.tree,node=>node.props?.className==='aiReviewPanel')
  assert(textOf(stalePanel).includes('aiReviewStaleHint')&&textOf(stalePanel).includes('aiReviewStale'))
  let staleButtons=[];walk(stalePanel,node=>{if(node.type==='button')staleButtons.push(node)})
  assert(staleButtons.find(b=>textOf(b)==='locateFinding').props.disabled&&staleButtons.find(b=>textOf(b)==='requestFix').props.disabled,'stale findings cannot navigate or request fixes')
})

test('inline diff comments stay local, work in split and unified layouts, and expire with the snapshot',async()=>{
  const multi='diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1,3 +1,4 @@\n lineOne\n-oldTwo\n+newTwo\n+newThree\n lineFour\n'
  const h=harness({diffs:{'src/app.js':multi}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'app.js').props.onClick();await tick()
  assert(allByProps(h.tree,node=>node.props?.['data-comment-action']).length>=4,'split diff exposes comment actions on editable line sides')
  const addComment=async(anchor,text)=>{
    const trigger=byProps(h.tree,node=>node.props?.['data-comment-action']===anchor)
    assert(trigger,'comment action '+anchor)
    trigger.props.onClick({stopPropagation(){}})
    const editor=byProps(h.tree,node=>node.props?.['aria-label']==='commentText')
    assert(editor)
    editor.props.onChange({target:{value:text}})
    await button(h.tree,'saveComment').props.onClick()
  }
  await addComment('new:2','Please rename this variable')
  assert(textOf(h.tree).includes('Please rename this variable'))
  assert.equal(byProps(h.tree,node=>node.props?.['data-comment-id']==='1'&&node.props?.['data-anchor']==='new:2').props.className,'inlineComment')
  await addComment('old:2','Keep the old behaviour documented')
  assert(byProps(h.tree,node=>node.props?.['data-comment-id']==='2'&&node.props?.['data-anchor']==='old:2'))
  assert.equal(h.calls.filter(call=>!['repositories','status','diff'].includes(call.action)).length,0,'local comments never dispatch RPCs')
  await button(h.tree,'unified').props.onClick()
  assert(byProps(h.tree,node=>node.props?.['data-comment-id']==='1'&&node.props?.['data-anchor']==='new:2'),'new-side comment survives switching to unified')
  assert(byProps(h.tree,node=>node.props?.['data-comment-id']==='2'&&node.props?.['data-anchor']==='old:2'),'old-side comment survives switching to unified')
  await addComment('new:4','Context note')
  assert(byProps(h.tree,node=>node.props?.['data-comment-id']==='3'&&node.props?.['data-anchor']==='new:4'))
  await button(h.tree,'sideBySide').props.onClick()
  assert(byProps(h.tree,node=>node.props?.['data-comment-id']==='3'&&node.props?.['data-anchor']==='new:4'),'unified context comment anchors to the new-side line in split')
  const remove=byProps(h.tree,node=>node.type==='button'&&node.props?.['aria-label']==='deleteComment · list 3')
  remove.props.onClick()
  assert.equal(allByProps(h.tree,node=>node.props?.['data-comment-id']).length,2)
  h.status.snapshot='next'
  await buttonContaining(h.tree,'↻').props.onClick();await tick()
  await button(h.tree,'app.js').props.onClick();await tick()
  assert.equal(allByProps(h.tree,node=>node.props?.['data-comment-id']).length,0,'stale-snapshot comments leave no inline markers')
  const list=byProps(h.tree,node=>node.props?.className==='commentList')
  assert(list&&textOf(list).includes('commentsStaleTag')&&textOf(list).includes('Please rename this variable'),'stale comments remain listed and labelled instead of being misplaced')
  assert(!h.calls.some(call=>['stage','unstage','commit','commitPush'].includes(call.action)))
})

test('selection send shows exact text and range before confirmation, supports inputs and drag, and sends verified reviewSend fields',async()=>{
  const multi='diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1,3 +1,4 @@\n lineOne\n-oldTwo\n+newTwo\n+newThree\n lineFour\n'
  const h=harness({prefs:{excludePatterns:'private/*'},diffs:{'src/app.js':multi}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'app.js').props.onClick();await tick()
  await button(h.tree,'selectCode').props.onClick()
  byProps(h.tree,node=>node.props?.['aria-label']==='selectionStart').props.onChange({target:{value:'1'}})
  byProps(h.tree,node=>node.props?.['aria-label']==='selectionEnd').props.onChange({target:{value:'3'}})
  assert.equal(textOf(byProps(h.tree,node=>node.props?.['data-selection-preview']!==undefined)),'lineOne\nnewTwo\nnewThree','accessible start/end lines preview the exact text')
  assert(!button(h.tree,'sendSelection').props.disabled)
  await button(h.tree,'sendSelection').props.onClick()
  assert(textOf(h.tree).includes('reviewSendPrivacy'))
  assert.equal(textOf(byProps(h.tree,node=>node.props?.['data-send-preview']!==undefined)),'lineOne\nnewTwo\nnewThree')
  assert(textOf(h.tree).includes('src/app.js'))
  assert(!h.calls.some(call=>call.action==='reviewSend'),'selection send waits for confirmation')
  assert.equal(textOf(confirmButton(h.tree,'reviewSend')),'confirm · reviewSendSelection')
  await confirmButton(h.tree,'reviewSend').props.onClick();await tick()
  let request=h.calls.find(call=>call.action==='reviewSend')
  assert.deepEqual({mode:request.mode,path:request.path,side:request.side,line:request.line,endLine:request.endLine,staged:request.staged,snapshot:request.snapshot,value:request.value,excludePatterns:request.excludePatterns},{mode:'selection',path:'src/app.js',side:'new',line:1,endLine:3,staged:true,snapshot:'test',value:'lineOne\nnewTwo\nnewThree',excludePatterns:'private/*'})
  assert(textOf(h.tree).includes('reviewSent'))
  await button(h.tree,'selectCode').props.onClick()
  await byProps(h.tree,node=>node.props?.['aria-label']==='selectionSide').props.onChange({target:{value:'old'}})
  await byProps(h.tree,node=>node.props?.['aria-label']==='selectionStart').props.onChange({target:{value:'2'}})
  await byProps(h.tree,node=>node.props?.['aria-label']==='selectionEnd').props.onChange({target:{value:'1'}})
  assert.equal(textOf(byProps(h.tree,node=>node.props?.['data-selection-preview']!==undefined)),'lineOne\noldTwo')
  await button(h.tree,'sendSelection').props.onClick()
  await confirmButton(h.tree,'reviewSend').props.onClick();await tick()
  request=h.calls.filter(call=>call.action==='reviewSend').at(-1)
  assert.equal(request.side,'old');assert.equal(request.line,1);assert.equal(request.endLine,2);assert.equal(request.value,'lineOne\noldTwo');assert.equal(request.staged,true)
  const lineRow=(side,line)=>byProps(h.tree,node=>node.props?.['data-side']===side&&node.props?.['data-line']===line&&typeof node.props?.onMouseDown==='function')
  lineRow('new',2).props.onMouseDown({button:0,target:{closest:()=>null}})
  lineRow('new',3).props.onMouseEnter()
  lineRow('new',4).props.onMouseUp()
  assert.equal(byProps(h.tree,node=>node.props?.['aria-label']==='selectionStart').props.value,'2')
  assert.equal(byProps(h.tree,node=>node.props?.['aria-label']==='selectionEnd').props.value,'4')
  assert.equal(textOf(byProps(h.tree,node=>node.props?.['data-selection-preview']!==undefined)),'newTwo\nnewThree\nlineFour')
  await button(h.tree,'sendSelection').props.onClick()
  await confirmButton(h.tree,'reviewSend').props.onClick();await tick()
  request=h.calls.filter(call=>call.action==='reviewSend').at(-1)
  assert.equal(request.side,'new');assert.equal(request.line,2);assert.equal(request.endLine,4);assert.equal(request.value,'newTwo\nnewThree\nlineFour')
  assert.equal(request.staged,true)
  assert.equal(h.calls.filter(c=>c.action==='reviewSend').length,3)
  await button(h.tree,'selectCode').props.onClick()
  byProps(h.tree,node=>node.props?.['aria-label']==='selectionStart').props.onChange({target:{value:'1'}})
  byProps(h.tree,node=>node.props?.['aria-label']==='selectionEnd').props.onChange({target:{value:'9'}})
  assert(textOf(h.tree).includes('selectionMissing')&&button(h.tree,'sendSelection').props.disabled,'ranges with lines missing from the diff cannot be sent')
  assert(!h.calls.some(call=>['stage','unstage','commit','commitPush','stageHunk','discardHunk'].includes(call.action)),'sending code never edits, stages or commits')
})

test('selection is unavailable for untracked diffs and busy-session refusals surface without a false success',async()=>{
  const multi='diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1,3 +1,4 @@\n lineOne\n-oldTwo\n+newTwo\n+newThree\n lineFour\n'
  const untracked=harness({diffs:{'src/app.js':multi}})
  untracked.status.staged=[];untracked.status.modified=[];untracked.status.untracked=[{code:'?',path:'src/app.js'}]
  untracked.renderConversation('local-session');await tick()
  await button(untracked.tree,'app.js').props.onClick();await tick()
  assert(!button(untracked.tree,'selectCode'),'untracked working files do not offer selection send')
  assert(allByProps(untracked.tree,node=>node.props?.['data-comment-action']).length>0,'local comments still work on untracked diffs')
  const busy=harness({rejectReviewSend:true,diffs:{'src/app.js':multi}})
  busy.renderConversation('local-session');await tick()
  await button(busy.tree,'app.js').props.onClick();await tick()
  await button(busy.tree,'selectCode').props.onClick()
  byProps(busy.tree,node=>node.props?.['aria-label']==='selectionStart').props.onChange({target:{value:'1'}})
  byProps(busy.tree,node=>node.props?.['aria-label']==='selectionEnd').props.onChange({target:{value:'1'}})
  await button(busy.tree,'sendSelection').props.onClick()
  await confirmButton(busy.tree,'reviewSend').props.onClick();await tick()
  assert(textOf(busy.tree).includes('会话正在运行，暂时无法发送。'))
  assert(!textOf(busy.tree).includes('reviewSent'))
})

test('fix request verifies the exact source line, confirms body and scope, and sends fix mode fields',async()=>{
  const multi='diff --git a/src/app.js b/src/app.js\n--- a/src/app.js\n+++ b/src/app.js\n@@ -1,3 +1,4 @@\n lineOne\n-oldTwo\n+newTwo\n+newThree\n lineFour\n'
  const h=harness({prefs:{excludePatterns:'private/*'},diffs:{'src/app.js':multi},codeReviewResult:{staged:true,summary:'S',findings:[{path:'src/app.js',line:2,side:'new',severity:'warning',title:'Guard input',body:'Validate the value'}]}})
  h.renderConversation('local-session');await tick()
  await button(h.tree,'aiReview').props.onClick();await confirmButton(h.tree,'codeReview').props.onClick();await tick()
  await button(h.tree,'requestFix').props.onClick();await tick()
  assert(h.calls.some(call=>call.action==='diff'&&call.path==='src/app.js'&&call.staged===true&&!call.ignoreWhitespace),'fix confirmation fetches the normal tracked diff to verify the source line')
  let text=textOf(h.tree)
  assert(text.includes('Guard input')&&text.includes('Validate the value')&&text.includes('src/app.js')&&text.includes('reviewSendPrivacy'))
  assert.equal(textOf(byProps(h.tree,node=>node.props?.['data-send-preview']!==undefined)),'newTwo')
  assert(!h.calls.some(call=>call.action==='reviewSend'),'fix is not sent before confirmation')
  assert.equal(textOf(confirmButton(h.tree,'reviewSend')),'confirm · reviewSendFix')
  await confirmButton(h.tree,'reviewSend').props.onClick();await tick()
  const request=h.calls.find(call=>call.action==='reviewSend')
  assert.deepEqual({mode:request.mode,path:request.path,side:request.side,line:request.line,endLine:request.endLine,staged:request.staged,snapshot:request.snapshot,body:request.body,name:request.name,value:request.value,excludePatterns:request.excludePatterns},{mode:'fix',path:'src/app.js',side:'new',line:2,endLine:2,staged:true,snapshot:'test',body:'Validate the value',name:'Guard input',value:'newTwo',excludePatterns:'private/*'})
  assert(textOf(h.tree).includes('reviewSent'))
  assert(!h.calls.some(call=>['stage','unstage','commit','commitPush','stageHunk','discardHunk'].includes(call.action)),'requesting a fix never edits, stages or commits')
  const worktree=harness({diffs:{'src/lib/tool.js':multi},reviewStaged:false,codeReviewResult:{staged:false,summary:'Worktree',findings:[{path:'src/lib/tool.js',line:3,side:'new',severity:'info',title:'Unused branch',body:'Remove the dead branch'}]}})
  worktree.status.staged=[]
  worktree.renderConversation('local-session');await tick()
  await button(worktree.tree,'aiReview').props.onClick();await confirmButton(worktree.tree,'codeReview').props.onClick();await tick()
  await button(worktree.tree,'requestFix').props.onClick();await tick()
  await confirmButton(worktree.tree,'reviewSend').props.onClick();await tick()
  const workReq=worktree.calls.find(call=>call.action==='reviewSend')
  assert.equal(workReq.mode,'fix');assert.equal(workReq.staged,false);assert.equal(workReq.path,'src/lib/tool.js');assert.equal(workReq.line,3);assert.equal(workReq.endLine,3);assert.equal(workReq.value,'newThree')
})

test('conflict files show AI suggestions and can separately ask the current session for help without sending the full conflict',async()=>{
  const h=harness({prefs:{language:'en',reviewRules:'Prefer minimal merges',excludePatterns:'private/*'},conflictHelpResult:{summary:'Conflict summary',suggestion:'Keep both sides carefully'}})
  h.status.conflict=[{code:'UU',path:'src/conflict.js'}]
  h.renderConversation('local-session');await tick()
  await button(h.tree,'conflict.js').props.onClick();await tick()
  assert(textOf(h.tree).includes('conflictSuggestion')&&textOf(h.tree).includes('conflictNone'),'conflict diff shows the AI suggestion area')
  assert(button(h.tree,'conflictAsk'),'asking the session is available separately')
  await button(h.tree,'conflictAi').props.onClick()
  let text=textOf(h.tree)
  assert(text.includes('conflictAiPrivacy')&&text.includes('src/conflict.js')&&text.includes('reviewSnapshot')&&!text.includes('Prefer minimal merges'),'conflict help does not send or display custom code-review rules')
  assert(!h.calls.some(call=>call.action==='conflictHelp'),'conflict help waits for confirmation')
  assert.equal(textOf(confirmButton(h.tree,'conflictHelp')),'confirm · conflictAi')
  await confirmButton(h.tree,'conflictHelp').props.onClick();await tick()
  const help=h.calls.find(call=>call.action==='conflictHelp')
  assert.deepEqual({action:help.action,snapshot:help.snapshot,path:help.path,language:help.language,rules:help.rules,excludePatterns:help.excludePatterns},{action:'conflictHelp',snapshot:'test',path:'src/conflict.js',language:'en',rules:undefined,excludePatterns:'private/*'})
  text=textOf(h.tree)
  assert(text.includes('Conflict summary')&&text.includes('Keep both sides carefully'))
  assert(textOf(byProps(h.tree,node=>node.props?.['data-conflict-suggestion']!==undefined)).includes('Keep both sides carefully'))
  await button(h.tree,'conflictAsk').props.onClick()
  text=textOf(h.tree)
  assert(text.includes('conflictAskPrivacy')&&text.includes('src/conflict.js'),'conflict ask confirmation explains it only sends the path and request')
  assert(h.localeMaps.zh.conflictAskPrivacy.includes('自行读取冲突原文件')&&h.localeMaps.en.conflictAskPrivacy.includes('read the original conflicted file'),'conflict ask explains the session may still read the original file under its permissions')
  assert(h.localeMaps.zh.conflictAiPrivacy.includes('经过筛选')&&h.localeMaps.en.conflictAiPrivacy.includes('filtered, bounded'),'standalone conflict suggestion explains its filtered input')
  assert(!h.calls.some(call=>call.action==='reviewSend'),'conflict assistance waits for its own confirmation')
  assert.equal(textOf(confirmButton(h.tree,'reviewSend')),'confirm · reviewSendConflict')
  await confirmButton(h.tree,'reviewSend').props.onClick();await tick()
  const request=h.calls.find(call=>call.action==='reviewSend')
  assert.deepEqual({action:request.action,snapshot:request.snapshot,path:request.path,mode:request.mode,excludePatterns:request.excludePatterns,side:request.side,line:request.line,endLine:request.endLine,staged:request.staged,value:request.value,body:request.body},{action:'reviewSend',snapshot:'test',path:'src/conflict.js',mode:'conflict',excludePatterns:'private/*',side:undefined,line:undefined,endLine:undefined,staged:undefined,value:undefined,body:undefined})
  assert(textOf(h.tree).includes('reviewSent'))
  assert.equal(h.calls.filter(call=>call.action==='conflictHelp').length,1)
  assert(!h.calls.some(call=>['stage','unstage','commit','commitPush','stageHunk','discardHunk'].includes(call.action)),'conflict help never edits, stages or commits')
})
