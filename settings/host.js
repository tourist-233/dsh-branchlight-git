import { join } from 'node:path'
import { command,validName,validEmail } from './command.js'

export const settingsActions = ['githubAccounts','githubLogin','githubLogout','credentialManager','accountStore','globalIdentity','globalIdentitySave','environmentInfo','defaultBranch','defaultBranchSave']
const handle = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i

export async function settings(request,signal) {
  const {action,value}=request
  if (signal?.aborted) throw Error('操作已取消。')
  const system = join(process.env.SystemRoot || 'C:\\Windows','System32')
  if(action==='environmentInfo'){
    const run=(exe,args,optional=false)=>command(exe,args,system,signal,{read:true,optional})
    const version=await run('git',['--version']).catch(()=> '')
    const gcm=await run('git',['credential-manager','--version'],true).catch(()=> '')
    return {git:{available:!!version,version:version||''},credentialManager:{available:!!gcm,version:gcm||''},platform:process.platform}
  }
  if(action==='defaultBranch'||action==='defaultBranchSave'){
    const get=()=>command('git',['config','--global','--get','init.defaultBranch'],system,signal,{read:true,optional:true})
    if(action==='defaultBranchSave'){
      if(typeof value!=='string'||value.length>200||!value.trim()||value!==value.trim()||/\s|[\x00-\x1f\x7f~^:?*\\[\]]/.test(value))throw Error('请输入有效的默认分支名称。')
      try{await command('git',['check-ref-format','--branch',value],system,signal,{read:true})}catch{throw Error('请输入有效的默认分支名称。')}
      await command('git',['config','--global','init.defaultBranch',value],system,signal)
    }
    return {value:await get()}
  }
  if(action==='globalIdentity'||action==='globalIdentitySave'){
    const globalName=request.name,globalEmail=request.email
    if(action==='globalIdentitySave'&&(!validName(globalName)||!validEmail(globalEmail)))throw Error('请填写有效的 Git 姓名与邮箱。')
    const global=async key=>command('git',['config','--global','--get',key],system,signal,{read:true,optional:true})
    if(action==='globalIdentitySave'){
      try{
        await command('git',['config','--global','user.name',globalName.trim()],system,signal)
        await command('git',['config','--global','user.email',globalEmail.trim()],system,signal)
      }catch{throw Error('无法保存全局 Git 署名，请检查本机 Git 配置权限。')}
    }
    try{return {name:await global('user.name'),email:await global('user.email')}}
    catch{throw Error('无法读取本机全局 Git 署名。')}
  }
  if (action === 'accountStore') {
    const { provider = 'custom', host, username } = request
    const validHost = typeof host === 'string' && host.length <= 253 && !host.includes('..') && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(host)
    if (!['github','gitee','gitlab','gitea','bitbucket','custom'].includes(provider) || !validHost || !handle.test(username || '') ||
        typeof value !== 'string' || !value || value.length > 4096 || /[\r\n\0]/.test(value)) throw Error('请填写有效的账号信息和访问令牌。')
    try {
      await command('git', ['credential-manager','store'], system, signal, { input: `protocol=https\nhost=${host}\nusername=${username}\npassword=${value}\n\n` })
    } catch { throw Error('无法将访问令牌保存到 Git Credential Manager，请检查本机凭据管理器。') }
    return { ok: true }
  }

  // Do not let a repository's local configuration customize the login provider.
  const gcm = (args, options) => command('git', ['credential-manager','github',...args], system, signal, options)
  const accounts = async () => {
    const names = (await gcm(['list','--no-ui'], {read:true, readErr:true})).split(/\r?\n/)
    return [...new Set(names.filter(x => handle.test(x)))]
  }
  if (action === 'githubAccounts') {
    try { return {available:true, accounts:await accounts()} }
    catch { return {available:false, accounts:[]} }
  }
  if (action === 'githubLogout') {
    if (typeof value !== 'string' || !handle.test(value)) throw Error('无效的 GitHub 账号。')
    try {
      if (!(await accounts()).includes(value)) throw Error()
      await gcm(['logout',value,'--no-ui'])
    } catch { throw Error('未能移除本机 GitHub 账号，请刷新账号列表。') }
  } else if (action === 'githubLogin') {
    try { await gcm(['login','--browser'], {login:true}) }
    catch { throw Error('GitHub 浏览器登录未完成，请检查 Git Credential Manager 或重试。') }
  } else if (action === 'credentialManager') {
    try { await command(join(system,'control.exe'), ['/name','Microsoft.CredentialManager'], system, signal) }
    catch { throw Error('无法打开 Windows 凭据管理器。') }
  } else throw Error('不支持的账号操作。')
  return {ok:true}
}
