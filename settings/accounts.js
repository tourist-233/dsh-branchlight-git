// Public account metadata only. Credentials belong to Git Credential Manager.
export function createAccountStore(){
  const accountKey='branchlight-git:accounts:v1'
  const globalDefaultKey='branchlight-git:default-account:v1'
  const globalSignatureKey='branchlight-git:signature:v1'
  const providers=['github','gitee','gitlab','gitea','bitbucket','custom']
  const providerHosts={github:'github.com',gitee:'gitee.com',gitlab:'gitlab.com',gitea:'gitea.com',bitbucket:'bitbucket.org',custom:''}
  const activeKey=root=>'branchlight-git:active-account:'+root
  const remoteAccountsKey=root=>'branchlight-git:remote-accounts:'+root
  function readJSON(key,fallback){try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback}catch{return fallback}}
  function writeJSON(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
  function validProfile(profile){
    return profile&&typeof profile==='object'&&typeof profile.id==='string'&&providers.includes(profile.provider)&&typeof profile.username==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(profile.username)&&typeof profile.email==='string'&&/^[^\s@]+@[^\s@]+$/.test(profile.email)&&typeof profile.host==='string'&&/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(profile.host)&&!profile.host.includes('..')
  }
  function readLocalAccounts(root){
    const profiles=readJSON(accountKey,[])
    const valid=Array.isArray(profiles)?profiles.filter(profile=>validProfile(profile)):[]
    const savedActive=root?readJSON(activeKey(root),''):''
    const activeProfile=valid.some(profile=>profile.id===savedActive)?savedActive:''
    const savedRemotes=root?readJSON(remoteAccountsKey(root),{}):{}
    const remoteAccounts={}
    if(savedRemotes&&typeof savedRemotes==='object'&&!Array.isArray(savedRemotes)){
      for(const [remote,id] of Object.entries(savedRemotes))if(valid.some(profile=>profile.id===id))remoteAccounts[remote]=id
    }
    return {profiles:valid,activeProfile,remoteAccounts}
  }
  function defaultProfile(){
    const id=readJSON(globalDefaultKey,'')
    return readLocalAccounts().profiles.find(profile=>profile.id===id)
  }
  return {accountKey,globalDefaultKey,globalSignatureKey,providers,providerHosts,activeKey,remoteAccountsKey,readJSON,writeJSON,validProfile,readLocalAccounts,defaultProfile}
}
