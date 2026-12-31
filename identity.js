import { realpath } from 'node:fs/promises'
import { relative } from 'node:path'
import { command,validName,validEmail } from './settings/command.js'
import { settings,settingsActions } from './settings/host.js'

async function signature(root, request, signal) {
  const git = (args, options) => command('git', args, root, signal, options)
  const get = (key, local = false) => git(['config', ...(local ? ['--local'] : []), '--get', key], {read:true, optional:true})
  const top = await git(['rev-parse','--show-toplevel'], {read:true})
  if (!top || relative(await realpath(root), await realpath(top))) throw Error()
  if (request.action === 'identitySave') {
    await git(['config','--local','user.name',request.name.trim()])
    await git(['config','--local','user.email',request.email.trim()])
  }
  const [name,email,localName,localEmail] = await Promise.all([
    get('user.name'), get('user.email'), get('user.name',true), get('user.email',true),
  ])
  return {name,email,localName,localEmail}
}

export async function identity(root, request, signal) {
  const { action, name, email } = request
  if (signal?.aborted) throw Error('操作已取消。')
  // Preserve the original direct-call API for consumers of identity().
  if (settingsActions.includes(action)) return settings(request,signal)
  if (action === 'identity' || action === 'identitySave') {
    if (action === 'identitySave' && (!validName(name) || !validEmail(email))) throw Error('请填写有效的 Git 姓名与邮箱。')
    try { return await signature(root, request, signal) }
    catch { throw Error('无法读写仓库署名，请在仓库根目录刷新并检查本地配置。') }
  }
  throw Error('不支持的账号操作。')
}
