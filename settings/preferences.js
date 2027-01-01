// Keep this factory self-contained: the client build embeds it verbatim.
export function createPreferences(R, storage) {
  const key='branchlight-git:preferences:v1'
  const items=[]
  const add=(group,key,zh,en,defaultValue,options,help,maxLength,input)=>items.push({group,key,label:[zh,en],defaultValue,options,help,maxLength,...(input?{input:true}:{})})
  const numbers=(values,zh='',en='')=>values.map(n=>[n,n+zh,n+en])
  const auto=['auto','自动','Automatic']
  const tabs=[['status','状态','Status'],['branches','分支','Branches'],['worktrees','工作树','Worktrees'],['history','历史','History'],['compare','比较','Compare'],['ai','AI 改动','AI changes'],['stashTab','储藏','Stashes'],['pr','PR 与 CI','PR & CI']]
  add('display','startTab','打开 Git 时显示','Initial Git tab','status',tabs,['不改变对话入口。打开 PR 页会查询远程平台。','Does not replace Chat. Opening PR queries the remote service.'])
  add('display','rememberTab','记住每个会话上次的 Git 页面','Remember the last Git tab per session',false,null,['优先于默认页面；返回 PR 页时会查询远程平台。','Overrides the initial tab. Returning to PR queries the remote service.'])
  add('display','fileView','文件列表','File list','tree',[['tree','文件树','Tree'],['flat','平铺列表','Flat list']])
  add('display','treeDepth','默认展开目录层数','Expanded directory levels',-1,[[-1,'全部','All'],...numbers([0,1,2,3])])
  add('display','diffView','差异视图','Diff layout','split',[['split','左右对比','Side by side'],['unified','统一视图','Unified']])
  add('display','diffFont','差异字号','Diff font size',13,numbers([12,13,14,15,16,18],' px',' px'))
  add('display','wrap','差异自动换行','Wrap diff lines',false)
  add('display','ignoreWhitespace','默认忽略空白字符','Ignore whitespace by default',false,null,['过滤后仅供查看，关闭后可逐块操作。','Filtered diffs are read-only. Turn off for hunk actions.'])
  add('display','historyView','提交历史视图','History view','graph',[['graph','分支图','Graph'],['compact','紧凑列表','Compact list']])
  add('display','historyLimit','历史每页加载数量','Commits per page',150,numbers([30,50,100,150]))
  add('display','showCount','显示 Git 标签改动数量','Show change count on Git tab',true)
  add('display','tabLayout','标签顺序与显示','Tab order and visibility',Object.freeze(['status','branches','worktrees','history','pr','compare','ai','stashTab']),null,['状态页始终保留；隐藏默认页面后将打开状态页。','Status stays available. If the initial tab is hidden, Status opens instead.'])
  for(const [id,zh,en,on,seconds,choices] of [
    ['workbench','工作台自动刷新','Workbench auto-refresh',false,15,[5,10,15,30,60]],
    ['review','右侧审查面板自动刷新','Review panel auto-refresh',true,8,[5,8,15,30]],
    ['header','Git 标签改动检测','Git tab change detection',true,20,[10,20,30,60]],
  ]){
    add('refresh',id+'Refresh',zh,en,on,null,id==='header'?['隐藏数量时不轮询。关闭检测仍可在工作台手动刷新。','No polling when hidden. Manual refresh still works with detection off.']:undefined)
    add('refresh',id+'Seconds',zh+'间隔',en+' interval',seconds,numbers(choices,' 秒',' s'))
  }
  add('git','mergeMode','默认合并方式','Preferred merge strategy','ff-only',[['ff-only','仅快进','Fast-forward only'],['normal','普通合并','Normal merge'],['no-ff','总是创建合并提交','Always create a merge commit']])
  add('git','includeUntracked','储藏包含未跟踪文件','Include untracked files in stashes',false)
  add('git','remote','首选推送远程','Preferred push remote','auto',[auto,['origin','优先 origin','Prefer origin'],['upstream','优先当前分支的上游','Prefer tracking remote']])
  add('git','commitAction','首选提交操作','Preferred commit action','commit',[['commit','提交','Commit'],['commitPush','提交并推送','Commit and push']],['只突出显示按钮，仍须点击并确认。','Highlights the action only. Click and confirmation are still required.'])
  add('git','compareBase','默认比较分支','Preferred comparison base','auto',[auto,...['main','master','develop'].map(x=>[x,x,x])])
  const privacy=['保存在本地，确认生成时会发给模型。请勿填写密钥或令牌。','Saved locally and sent to the model on confirmation. Do not enter secrets or tokens.']
  add('git','commitTemplate','提交说明模板','Commit message template','',null,privacy,2000)
  add('ai','language','AI 输出语言','AI output language','auto',[['auto','跟随界面','Follow interface'],['zh','中文','Chinese'],['en','英文','English']])
  add('ai','draft','AI 生成提交说明','AI commit messages',true)
  add('ai','draftSource','提交差异来源','Commit diff source','auto',[['auto','优先暂存区','Prefer staged'],['staged','仅暂存区','Staged only']])
  add('ai','conventional','使用 Conventional Commits','Use Conventional Commits',true)
  add('ai','draftPrompt','提交说明提示词','Commit instructions','',null,privacy,2000)
  add('ai','prDraft','AI 生成 PR 标题与描述','AI PR titles and descriptions',true)
  add('ai','prDraftPrompt','PR 提示词','PR instructions','',null,privacy,2000)
  add('ai','prTemplate','PR 描述模板','PR description template','',null,privacy,2000)
  add('ai','ciAnalyze','AI 分析 CI 失败','AI CI failure analysis',true)
  add('ai','ciAnalyzePrompt','CI 分析提示词','CI analysis instructions','',null,privacy,2000)
  add('ai','reviewRules','自定义代码审查规则','Custom code review rules','',null,['例如：优先检查空值处理和日志是否泄露隐私。仅在确认 AI 审查后发送，同样不要填写密钥。','For example: focus on null handling and private data in logs. Sent only after review confirmation; do not enter secrets.'],2000)
  add('ai','excludePatterns','额外排除的敏感文件','Additional sensitive file exclusions','',null,['过滤提交和 PR 的差异与统计，以及 Git 审查、选段和冲突辅助涉及的文件；不过滤提交标题或 CI 日志。用换行或逗号分隔，例如 *.csv, private/*。内置过滤始终开启。','Filters commit and PR diffs and stats, and files in Git review, code selection and conflict help. Does not filter commit titles or CI logs. Separate by newline or comma, e.g. *.csv, private/*. Built-in filters always apply.'],1000)
  add('pr','prScope','PR 默认查看范围','Default PR view','branch',[['branch','当前分支','This branch'],['all','全部打开的 PR / MR','All open']])
  add('pr','prCreationMode','PR 默认创建方式','Default PR creation mode','ready',[['ready','正式创建','Ready for review'],['draft','草稿','Draft']])
  add('pr','prBase','PR 优先目标分支','Preferred PR base branch','auto',[auto,'main','master','develop'].map(v=>Array.isArray(v)?v:[v,v,v]),['平台提供该分支且它不是当前分支时优先选中，否则回退到平台默认分支。','Selects this base when the platform offers it and it is not the current branch; otherwise falls back to the platform default.'])
  add('pr','prBaseCustom','自定义 PR 目标分支','Custom PR base branch','',null,['填写完整分支名后优先于上方选择；留空则不使用。仅当平台提供该分支时生效。','Enter a full branch name to prefer over the selection above; leave blank to ignore. Used only when the platform offers it.'],120,true)
  add('pr','prRemote','PR 默认远程仓库','Default PR remote','auto',[auto,['origin','优先 origin','Prefer origin'],['upstream','优先当前分支的上游','Prefer tracking remote']],['仅在远程存在时优先生效；不会自动推送或创建 PR。','Used only when that remote exists. Never pushes or creates a PR automatically.'])
  add('pr','prExpandFailures','默认展开 CI 失败详情','Expand failed CI checks by default',true)
  add('worktree','wtNamePrefix','工作树名称前缀','Worktree name prefix','',null,['创建时自动加在输入名称之前。前缀须以小写字母开头，仅使用小写字母、数字和短横线，最长 24 个字符；前缀与名称合计最长 48 个字符。留空则不添加。','Prepended to the entered name when creating a worktree. Start with a lowercase letter and use only lowercase letters, digits and hyphens, up to 24 characters; prefix plus name must be at most 48 characters. Leave blank for no prefix.'],24,true)
  add('worktree','wtPromptSwitch','创建工作树后提示切换','Offer to switch after creating a worktree',true,null,['创建完成后显示切换提示，仍需要点击并确认，不会自动切换会话目录。','Shows a switch option after creation. It still requires a click and confirmation and never changes the session directory automatically.'])
  add('worktree','wtSizeWarningMb','工作树空间预警阈值','Worktree size warning threshold',2048,[[0,'关闭','Off'],[512,'512 MB','512 MB'],[1024,'1 GB','1 GB'],[2048,'2 GB','2 GB'],[5120,'5 GB','5 GB'],[10240,'10 GB','10 GB']],['扫描空间后，单个工作树的估算大小达到阈值时显示提醒；不会自动清理任何目录。','After scanning, flags each worktree whose estimated size reaches this threshold. Never cleans directories automatically.'])
  add('worktree','wtDefaultDir','默认工作树存放目录','Default worktree directory','',null,['留空使用主工作树旁的 <主树>.worktrees。可填写绝对路径，且不能是根目录或位于主工作树、其他已登记工作树内。父目录和目录本身（若已存在）必须是真实普通目录，不能是符号链接；需要完全访问权限，首次创建时才生成目录。','Leave blank for <main>.worktrees beside the main checkout. Use an absolute path that is not a root and is not inside the main tree or another registered worktree. The parent, and the directory itself if it already exists, must be a real regular directory and not a symlink. Requires full access; created only on first use.'],512,true)

  const defaults=Object.freeze(Object.fromEntries(items.map(i=>[i.key,i.defaultValue])))
  const listeners=new Set()
  const exportFormat='branchlight-git-preferences'
  function valid(item,v){
    if(item.key==='tabLayout'){
      if(!Array.isArray(v)||v.length!==tabs.length||!v.includes('status'))return false
      return tabs.every(([id])=>v.includes(id)||v.includes('-'+id))
    }
    if(item.key==='wtNamePrefix')return typeof v==='string'&&v.length<=24&&!v.includes('\0')&&(v===''||/^[a-z][a-z0-9-]*$/.test(v))
    if(item.options)return item.options.some(([x])=>x===v)
    if(item.maxLength)return typeof v==='string'&&v.length<=item.maxLength&&!v.includes('\0')
    return typeof v==='boolean'
  }
  function get(){
    const result={...defaults}
    try{
      const raw=JSON.parse((storage??localStorage).getItem(key))
      for(const item of items)if(valid(item,raw?.[item.key]))result[item.key]=raw[item.key]
    }catch{}
    return result
  }
  function notify(){const values=get();for(const fn of listeners)fn(values)}
  function save(patch){
    const values=get()
    for(const [name,value] of Object.entries(patch)){
      const item=items.find(i=>i.key===name)
      if(!item||!valid(item,value))throw Object.assign(Error('Invalid preference'),{code:'INVALID_PREFERENCE',key:name})
      values[name]=value
    }
    ;(storage??localStorage).setItem(key,JSON.stringify(values))
    notify()
  }
  function reset(group){save(Object.fromEntries(items.filter(i=>i.group===group).map(i=>[i.key,i.defaultValue])))}
  function exportData(){
    return JSON.stringify({format:exportFormat,version:1,exportedAt:new Date().toISOString(),preferences:get()},null,2)+'\n'
  }
  function parseImport(input){
    if(typeof input==='string'&&input.length>200000)throw Object.assign(Error('Preference file too large'),{code:'IMPORT_TOO_LARGE'})
    let doc=input
    try{if(typeof input==='string')doc=JSON.parse(input)}catch{throw Object.assign(Error('Invalid preference file'),{code:'IMPORT_INVALID'})}
    if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.format!==exportFormat)throw Object.assign(Error('Invalid preference file'),{code:'IMPORT_INVALID'})
    if(doc.version!==1)throw Object.assign(Error('Unsupported preference version'),{code:'IMPORT_VERSION',version:doc.version})
    if(!doc.preferences||typeof doc.preferences!=='object'||Array.isArray(doc.preferences))throw Object.assign(Error('Invalid preference file'),{code:'IMPORT_INVALID'})
    const values={...defaults},count=Object.keys(doc.preferences).length
    for(const [name,value] of Object.entries(doc.preferences)){
      const item=items.find(i=>i.key===name)
      if(!item||!valid(item,value))throw Object.assign(Error('Unknown or invalid preference'),{code:'IMPORT_PREFERENCE',key:name})
      values[name]=value
    }
    return {values,count}
  }
  function importData(input){
    const {values,count}=parseImport(input)
    ;(storage??localStorage).setItem(key,JSON.stringify(values))
    notify()
    return {count}
  }
  function resetAll(){
    const values={...defaults}
    ;(storage??localStorage).setItem(key,JSON.stringify(values))
    notify()
    return values
  }
  function onStorage(event){if(event.key===key||event.key===null)notify()}
  function useValues(){
    const [values,set]=R.useState(R.useMemo(get,[]))
    R.useEffect(()=>{
      if(!listeners.size)globalThis.window?.addEventListener?.('storage',onStorage)
      listeners.add(set)
      set(get())
      return ()=>{listeners.delete(set);if(!listeners.size)globalThis.window?.removeEventListener?.('storage',onStorage)}
    },[])
    return values
  }
  return {items,defaults,get,save,reset,resetAll,exportData,parseImport,importData,useValues,tabs}
}
