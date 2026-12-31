// Keep this factory self-contained: the client build embeds it verbatim.
export function createPreferences(R, storage) {
  const key='branchlight-git:preferences:v1'
  const items=[]
  const add=(group,key,zh,en,defaultValue,options,help,maxLength)=>items.push({group,key,label:[zh,en],defaultValue,options,help,maxLength})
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
  add('ai','excludePatterns','额外排除的敏感文件','Additional sensitive file exclusions','',null,['仅过滤提交和 PR 差异及统计，不过滤提交标题或 CI 日志。用换行或逗号分隔，例如 *.csv, private/*。内置过滤始终开启。','Filters commit and PR diffs and stats, not commit titles or CI logs. Separate by newline or comma, e.g. *.csv, private/*. Built-in filters always apply.'],1000)

  const defaults=Object.freeze(Object.fromEntries(items.map(i=>[i.key,i.defaultValue])))
  const listeners=new Set()
  function valid(item,v){
    if(item.key==='tabLayout'){
      if(!Array.isArray(v)||v.length!==tabs.length||!v.includes('status'))return false
      return tabs.every(([id])=>v.includes(id)||v.includes('-'+id))
    }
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
      if(!item||!valid(item,value))throw Error('Invalid preference')
      values[name]=value
    }
    ;(storage??localStorage).setItem(key,JSON.stringify(values))
    notify()
  }
  function reset(group){save(Object.fromEntries(items.filter(i=>i.group===group).map(i=>[i.key,i.defaultValue])))}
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
  return {items,defaults,get,save,reset,useValues,tabs}
}
