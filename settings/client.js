// General settings can mount without a session or a repository.
export function createSettings(R, accounts) {
  const h=R.createElement
  const {accountKey,globalDefaultKey,globalSignatureKey,providers,providerHosts,readJSON,writeJSON,validProfile,readLocalAccounts}=accounts
  const labels={
    githubConnected:['GitHub 已连接','GitHub connected'],
    addAccount:['添加另一个 GitHub 账号','Add another GitHub account'],
    accounts:['账号管理','Accounts'],
    addGithub:['GitHub快捷登录','GitHub quick sign-in'],
    addPlatform:['手动配置凭证','Configure credentials manually'],
    noAccounts:['还没有账号，请选择下方的登录或配置方式。','No accounts yet. Choose a sign-in or configuration method below.'],
    addProfile:['保存账号配置','Save account profile'],
    profileProvider:['平台','Provider'],
    profileUsername:['账号用户名','Username'],
    profileEmail:['提交邮箱','Commit email'],
    profileHost:['服务域名','Host'],
    profileToken:['访问令牌（可选）','Access token (optional)'],
    tokenHint:['填写令牌时会存入本机 Git Credential Manager，不写入浏览器配置或仓库；不填写则使用凭据管理器中已有的凭据。','A token is stored in the local Git Credential Manager, never in browser storage or the repository. Leave blank to use existing credentials.'],
    profileHelp:['统一管理 GitHub 快捷登录和手动配置的多平台账号凭证。','Manage quick GitHub sign-ins and manually configured multi-platform credentials in one place.'],
    removeProfile:['移除配置','Remove profile'],
    profileAdded:['账号配置已保存','Account profile saved'],
    profileInvalid:['请填写有效的平台、用户名、提交邮箱和域名。','Enter a valid provider, username, commit email and host.'],
    systemGithub:['GitHub 系统登录','GitHub system sign-in'],
    github:['GitHub','GitHub'],
    gitee:['Gitee','Gitee'],
    gitlab:['GitLab','GitLab'],
    gitea:['Gitea','Gitea'],
    bitbucket:['Bitbucket','Bitbucket'],
    custom:['其他平台','Other'],
    generalSettings:['枝光 Git 通用设置','Branchlight Git settings'],
    sidebarTitle:['枝光 Git','Branchlight Git'],
    generalSubtitle:['本机账号凭据与默认身份设置；无需打开会话。','Local account credentials and default identity. No session is required.'],
    accountLoginMethods:['账号登录方式','Account sign-in methods'],
    defaultAccount:['新仓库默认身份','Default identity for new repositories'],
    defaultHelp:['选择一个已保存账号后点击「设为默认」，会立即写入本机 Git 全局署名；之后初始化新仓库时会自动使用它。已有仓库不会被覆盖。','Choose a saved account and click Set default to write the local global Git identity. New repositories initialized afterward use it; existing repositories are not overwritten.'],
    setDefault:['设为默认','Set default'],
    defaultSet:['已设为新仓库默认身份','Default identity selected'],
    noDefault:['还没有设置默认账号。先添加一个手动凭据，或填写下方默认 Git 署名。','No default account is set. Add a manual credential or fill in the default Git identity below.'],
    globalSignature:['默认 Git 署名','Default Git identity'],
    signatureName:['Git 提交姓名','Git commit name'],
    signatureEmail:['Git 提交邮箱','Git commit email'],
    saveSignature:['保存默认署名','Save default identity'],
    signatureSaved:['默认署名已保存；不会自动覆盖已有仓库。','Default identity saved. Existing repositories will not be changed automatically.'],
    signatureRequired:['请输入有效的提交姓名和邮箱。','Enter a valid commit name and email.'],
    defaultBranchName:['新仓库默认分支','Default branch for new repositories'],
    defaultBranchNameHelp:['只影响之后初始化的新仓库，不会修改现有仓库或当前分支。','Only affects repositories initialized later. Existing repositories and branches are unchanged.'],
    defaultBranchNamePlaceholder:['例如 main','e.g. main'],
    saveDefaultBranch:['保存默认分支','Save default branch'],
    defaultBranchSaved:['新仓库默认分支已保存。','Default branch saved for new repositories.'],
    environmentDiagnostics:['Git 环境诊断','Git environment diagnostics'],
    environmentDiagnosticsHelp:['只读取本机 Git 与凭据管理器版本，不会修改配置或打开登录流程。','Reads local Git and credential manager versions without changing configuration or starting sign-in.'],
    runDiagnostics:['重新检查','Run diagnostics'],
    gitVersion:['Git 版本','Git version'],
    gcmVersion:['Git Credential Manager','Git Credential Manager'],
    available:['可用','Available'],
    unavailable:['不可用','Unavailable'],
    unknownVersion:['未检测到','Not detected'],
    platform:['系统平台','Platform'],
    githubLogin:['浏览器登录 GitHub','Sign in via browser'],
    authHint:['通过 Git Credential Manager 管理本机账号。退出会影响其他仓库，不撤销网站授权。','Git Credential Manager accounts are shared across repositories. Signing out does not revoke website access.'],
    githubLogout:['退出本机账号','Sign out locally'],
    credentialManager:['Windows 凭据管理器','Windows Credential Manager'],
    gcm:['未检测到 Git Credential Manager','Git Credential Manager unavailable'],
  }
  const settingsCss=`.acgit .accountCard{padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--soft)}`

  function GeneralSettings({ctx,baseCss=''}){
    const t=ctx.locale.bind('branchlightGit')
    const signature=readJSON(globalSignatureKey,{name:'',email:''})
    const [state,set]=R.useReducer((a,b)=>({...a,...b}),{profiles:[],accounts:[],available:false,activeProfile:readJSON(globalDefaultKey,''),signatureName:signature?.name||'',signatureEmail:signature?.email||'',provider:'github',username:'',email:'',host:'github.com',token:'',adding:false,busy:false,error:'',notice:'',defaultBranch:'',environment:null})
    const task=async fn=>{
      if(state.busy)return
      set({busy:true,error:'',notice:''})
      try{await fn()}catch(error){set({error:error.message||String(error)})}
      finally{set({busy:false})}
    }
    const call=async request=>{
      const result=await ctx.connection.rpc.call('/api','branchlight-git/operate',{sessionId:null,request})
      if(!result.ok)throw Error(result.error.message)
      return result.value
    }
    const reload=async()=>{
      const {profiles}=readLocalAccounts()
      const [github,signature,branch,environment]=await Promise.all([call({action:'githubAccounts'}),call({action:'globalIdentity'}),call({action:'defaultBranch'}),call({action:'environmentInfo'})])
      const activeProfile=profiles.some(profile=>profile.id===state.activeProfile)?state.activeProfile:''
      set({profiles,accounts:github.accounts||[],available:github.available,activeProfile,signatureName:signature.name||'',signatureEmail:signature.email||'',defaultBranch:branch.value||'',environment})
    }
    R.useEffect(()=>{void task(reload)},[])
    const saveProfile=()=>task(async()=>{
      const provider=state.provider,username=state.username.trim(),email=state.email.trim(),host=state.host.trim().toLowerCase()
      if(!providers.includes(provider)||!validProfile({id:'check',provider,username,email,host}))throw Error(t('profileInvalid'))
      if(state.token)await call({action:'accountStore',provider,host,username,value:state.token})
      const profile={id:provider+':'+host+':'+username,provider,username,email,host}
      const profiles=[...state.profiles.filter(item=>item.id!==profile.id),profile]
      writeJSON(accountKey,profiles)
      set({profiles,username:'',email:'',token:'',notice:t('profileAdded')})
    })
    const chooseDefault=profile=>task(async()=>{
      const id=profile?.id||profile
      const selected=state.profiles.find(item=>item.id===id)
      if(!selected)throw Error(t('profileInvalid'))
      await call({action:'globalIdentitySave',name:selected.username,email:selected.email})
      writeJSON(globalDefaultKey,id)
      set({activeProfile:id,signatureName:selected.username,signatureEmail:selected.email,notice:t('defaultSet')})
    })
    const saveSignature=()=>task(async()=>{
      const name=state.signatureName.trim(),email=state.signatureEmail.trim()
      if(typeof name!=='string'||!name.trim()||name.length>200||/[\x00-\x1f\x7f<>]/.test(name)||typeof email!=='string'||!email.trim()||email.length>200||/[\x00-\x1f\x7f<>]/.test(email)||!/^\S+@\S+$/.test(email.trim()))throw Error(t('signatureRequired'))
      await call({action:'globalIdentitySave',name,email})
      writeJSON(globalSignatureKey,{name,email})
      writeJSON(globalDefaultKey,'')
      set({activeProfile:'',notice:t('signatureSaved'),error:''})
    })
    const saveDefaultBranch=()=>task(async()=>{
      const value=state.defaultBranch.trim()
      await call({action:'defaultBranchSave',value})
      set({defaultBranch:value,notice:t('defaultBranchSaved'),error:''})
    })
    const diagnose=()=>task(async()=>set({environment:await call({action:'environmentInfo'})}))
    const removeProfile=profile=>{
      const profiles=state.profiles.filter(item=>item.id!==profile.id)
      writeJSON(accountKey,profiles)
      const activeProfile=state.activeProfile===profile.id?'':state.activeProfile
      if(activeProfile!==state.activeProfile)writeJSON(globalDefaultKey,'')
      set({profiles,activeProfile})
    }
    const login=()=>task(async()=>{await call({action:'githubLogin'});await reload()})
    const logout=account=>task(async()=>{await call({action:'githubLogout',value:account});await reload()})
    const btn=(text,onClick,disabled=false,cls='')=>h('button',{type:'button',disabled:state.busy||disabled,onClick,className:cls},text)
    const field=(key,label)=>h('input',{value:state[key],placeholder:t(label),'aria-label':t(label),disabled:state.busy,onChange:event=>set({[key]:event.target.value,error:'',notice:''})})
    const defaults=state.profiles.map(profile=>h('div',{key:profile.id,className:'accountCard'},
      h('div',{className:'row'},
        h('strong',null,profile.username),
        h('span',{className:'accent'},t(profile.provider)),
        h('small',null,profile.host),
        profile.id===state.activeProfile&&h('span',{className:'ok'},'✓')),
      h('div',{className:'sub'},profile.email),
      h('div',{className:'row'},btn(profile.id===state.activeProfile?t('defaultSet'):t('setDefault'),()=>chooseDefault(profile),false,profile.id===state.activeProfile?'active':''),btn(t('removeProfile'),()=>removeProfile(profile),false,'bad')),
    ))
    return h('div',{className:'acgit',role:'region','aria-label':t('generalSettings')},h('style',null,baseCss+settingsCss),h('div',{className:'content'},
      h('header',null,h('h1',null,t('generalSettings')),h('p',{className:'sub'},t('generalSubtitle'))),
      state.error&&h('div',{className:'notice bad',role:'alert'},state.error),state.notice&&h('div',{className:'notice ok',role:'status'},state.notice),
       h('section',null,
         h('strong',null,t('defaultAccount')),
        h('p',{className:'sub'},t('defaultHelp')),
        !state.activeProfile&&h('p',{className:'sub'},t('noDefault')),
         ...defaults,
       ),
       h('section',null,h('strong',null,t('defaultBranchName')),h('p',{className:'sub'},t('defaultBranchNameHelp')),
         h('input',{value:state.defaultBranch,placeholder:t('defaultBranchNamePlaceholder'),'aria-label':t('defaultBranchName'),disabled:state.busy,onChange:e=>set({defaultBranch:e.target.value,error:'',notice:''})}),
         btn(t('saveDefaultBranch'),saveDefaultBranch,!state.defaultBranch.trim(),'active')),
       h('section',null,h('strong',null,t('globalSignature')),
        field('signatureName','signatureName'),field('signatureEmail','signatureEmail'),
        btn(t('saveSignature'),saveSignature,false,'active')),
       h('section',null,h('strong',null,t('accountLoginMethods')),h('p',{className:'sub'},t('profileHelp')),
        ...state.accounts.map(account=>h('div',{key:'github:'+account,className:'accountCard'},
          h('div',{className:'row'},h('strong',null,account),h('span',{className:'accent'},t('systemGithub')),h('span',{className:'ok'},'✓ '+t('githubConnected'))),
          btn(t('githubLogout'),()=>logout(account),false,'bad'))),
        !state.available&&h('p',{className:'sub'},t('gcm')),
        h('div',{className:'row'},btn(t('addGithub'),login,!state.available,'active'),btn(t('addPlatform'),()=>set({adding:!state.adding,error:'',notice:''}),false,state.adding?'active':''))),
        state.adding&&h('section',null,h('strong',null,t('addProfile')),
        h('div',{className:'row'},h('select',{value:state.provider,disabled:state.busy,'aria-label':t('profileProvider'),onChange:event=>{
          const provider=event.target.value,previous=providerHosts[state.provider]||'',next=providerHosts[provider]||''
          set({provider,host:!state.host||state.host===previous?next:state.host,error:'',notice:''})
        }},...providers.map(provider=>h('option',{key:provider,value:provider},t(provider))))),
        field('username','profileUsername'),field('email','profileEmail'),field('host','profileHost'),
        h('input',{type:'password',value:state.token,placeholder:t('profileToken'),'aria-label':t('profileToken'),disabled:state.busy,autoComplete:'new-password',onChange:event=>set({token:event.target.value,error:'',notice:''})}),
        h('p',{className:'sub'},t('tokenHint')),
         h('div',{className:'row'},btn(t('addProfile'),saveProfile,!state.username.trim()||!state.email.trim()||!state.host.trim(),'active'),btn(t('cancel'),()=>set({adding:false,username:'',email:'',token:'',error:'',notice:''})))),
       h('section',null,h('div',{className:'row'},h('strong',{className:'grow'},t('environmentDiagnostics')),btn(t('runDiagnostics'),diagnose,false,'active')),
         h('p',{className:'sub'},t('environmentDiagnosticsHelp')),
         state.environment&&h('div',{className:'accountCard'},
           h('div',{className:'row'},h('strong',null,t('gitVersion')),h('span',{className:state.environment.git.available?'ok':'bad'},state.environment.git.available?t('available'):t('unavailable')),h('code',null,state.environment.git.version||t('unknownVersion'))),
           h('div',{className:'row'},h('strong',null,t('gcmVersion')),h('span',{className:state.environment.credentialManager.available?'ok':'bad'},state.environment.credentialManager.available?t('available'):t('unavailable')),h('code',null,state.environment.credentialManager.version||t('unknownVersion'))),
           h('div',{className:'row'},h('strong',null,t('platform')),h('code',null,state.environment.platform))))
     ))
  }

  function register(ctx,id,GitIcon,baseCss){
    const t=ctx.locale.bind('branchlightGit')
    ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:id,locale:'branchlightGit'},()=>h(GeneralSettings,{ctx,baseCss})))
    ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id,order:11,label:()=>t('sidebarTitle'),locale:'branchlightGit'},GitIcon))
  }
  return {labels,GeneralSettings,register}
}
