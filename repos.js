import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {lstat, readdir, realpath, readFile} from 'node:fs/promises'
import {basename, dirname, isAbsolute, join, relative, resolve, sep} from 'node:path'

const exec = promisify(execFile)
const invalid = () => Error('请选择工作区内的仓库目录，不支持链接或越界路径。')

function segments(name) {
  if (typeof name !== 'string' || !name || name.length > 4096) throw invalid()
  if (name === '.') return []
  const parts = name.split(process.platform === 'win32' ? /[\\/]/ : /\//)
  for (const part of parts) {
    if (!part || /[\x00-\x1f\x7f<>:"|?*\\]|[ .]$/.test(part) ||
        /^(?:\.git$|(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$))/i.test(part)) throw invalid()
  }
  return parts
}

// Walk each component: a final realpath check alone misses links back into the workspace.
async function directory(root, parts) {
  let dir = root
  for (const part of parts) {
    if (!part || part === '.' || part === '..') throw invalid()
    dir = join(dir, part)
    const stat = await lstat(dir)
    if (!stat.isDirectory() || stat.isSymbolicLink() || relative(dir, await realpath(dir))) throw invalid()
  }
  return dir
}

async function workspace(cwd) {
  if ((await lstat(cwd)).isSymbolicLink()) throw invalid()
  return realpath(cwd)
}

async function git(cwd, args, signal, cloning = false) {
  signal?.throwIfAborted()
  const env = {...process.env, GIT_ALLOW_PROTOCOL:'https', GIT_TERMINAL_PROMPT:'0', GCM_INTERACTIVE:'Never'}
  for (const key of Object.keys(env)) {
    if (/^GIT_(DIR|COMMON_DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|NAMESPACE)$/i.test(key)) delete env[key]
  }
  try {
    const {stdout} = await exec('git', args, {cwd, env, signal, windowsHide:true,
      timeout:cloning ? 180000 : 10000, maxBuffer:1024*1024})
    return stdout.replace(/\r?\n$/, '')
  } catch (err) {
    signal?.throwIfAborted()
    if (err.code === 'ENOENT') throw Error('找不到系统 Git。')
    // Git's original error can contain remote URLs rewritten by system config.
    throw Error(cloning ? '克隆失败，请检查仓库地址、网络、系统 Git 凭据和目标目录。' : '所选目录不是有效的 Git 仓库。')
  }
}

// Only a real linked checkout at the session root may use external metadata.
// A gitfile alone is not authority: the primary repo must point back to it.
export async function verifyLinkedRoot(dir, signal) {
  signal?.throwIfAborted()
  const marker = join(dir,'.git')
  async function pointer(file) {
    const stat = await lstat(file)
    if (!stat.isFile() || stat.size > 32768 || relative(file,await realpath(file))) throw invalid()
    const text = (await readFile(file,'utf8')).replace(/\r?\n$/,'')
    if (!text || /[\r\n\0]/.test(text)) throw invalid()
    return text
  }
  const line = await pointer(marker)
  if (!line.startsWith('gitdir: ')) throw invalid()
  const admin = resolve(dir,line.slice(8)), group = dirname(admin), common = dirname(group)
  if (basename(group)!=='worktrees' || basename(common)!=='.git' || relative(dir,await realpath(dir))) throw invalid()
  const main = dirname(common)
  await directory(main,['.git','worktrees',basename(admin)])
  if (relative(common,resolve(admin,await pointer(join(admin,'commondir')))) ||
      relative(marker,resolve(admin,await pointer(join(admin,'gitdir'))))) throw invalid()
  const paths = (await git(dir,['rev-parse','--path-format=absolute','--show-toplevel','--absolute-git-dir','--git-common-dir'],signal)).split(/\r?\n/)
  if (paths.length!==3 || [dir,admin,common].some((path,i)=>relative(path,paths[i]))) throw invalid()
  return main
}

async function checked(root, name, signal, allowLinked = false) {
  const dir = await directory(root, segments(name))
  const marker = await lstat(join(dir, '.git'))
  if (marker.isSymbolicLink() || !(marker.isDirectory() || marker.isFile())) throw invalid()
  // A gitfile may identify a submodule or a linked worktree. Keep both Git
  // metadata locations within the workspace, even when the worktree is inside.
  const paths = (await git(dir, ['rev-parse','--path-format=absolute','--show-toplevel','--absolute-git-dir','--git-common-dir'], signal)).split(/\r?\n/)
  if (paths.length !== 3 || relative(dir, paths[0])) throw invalid()
  for (const path of new Set(paths.slice(1))) {
    const rel = relative(root, resolve(dir, path))
    if (!rel || isAbsolute(rel) || rel.startsWith('..'+sep) || rel === '..') {
      if (!allowLinked || name!=='.' || !marker.isFile()) throw invalid()
      await verifyLinkedRoot(dir,signal)
      return dir
    }
    await directory(root, rel.split(sep))
  }
  return dir
}

export async function resolveRepo(cwd, repo, allowLinked = false, signal) {
  return checked(await workspace(cwd), repo, signal, allowLinked)
}

export async function repositories(cwd, signal, allowLinked = false) {
  signal?.throwIfAborted()
  const root = await workspace(cwd)
  const children = (await readdir(root, {withFileTypes:true}))
    .filter(d=>d.isDirectory() && !d.isSymbolicLink() && d.name.toLowerCase() !== '.git')
    .map(d=>d.name).sort()
  const result = []
  for (const name of ['.', ...children]) {
    signal?.throwIfAborted()
    try {
      await checked(root, name, signal, allowLinked)
      result.push(name)
    } catch {
      signal?.throwIfAborted()
      // A plain directory, inaccessible entry or invalid repository is not selectable.
    }
  }
  return result
}

function httpsUrl(input) {
  const error = Error('仅支持不含凭据、查询参数或片段的 HTTPS 仓库地址。')
  if (typeof input !== 'string' || input.length > 4096 || !/^https:\/\/[^/@%?#]+\/.+/i.test(input) ||
      /[\s\x00-\x1f\x7f\\?#]/.test(input)) throw error
  let url
  try {
    url = new URL(input)
    if (/[\x00-\x1f\x7f\\]/.test(decodeURIComponent(url.pathname))) throw error
  } catch { throw error }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.pathname === '/') throw error
  return url.href
}

export async function clone(cwd, url, name = '.', signal) {
  signal?.throwIfAborted()
  const remote = httpsUrl(url)
  const root = await workspace(cwd)
  const parts = segments(name === '' ? '.' : name)
  if (parts.length > 1 || parts[0]?.startsWith('-')) throw invalid()
  const target = parts[0] ?? '.'
  if (target === '.') {
    if ((await readdir(root)).length) throw Error('工作区不为空，请指定新的子目录。')
  } else {
    const exists = await lstat(join(root,target)).catch(err=>{
      if (err.code !== 'ENOENT') throw err
      return null
    })
    if (exists) throw Error('目标目录已存在，请指定新的子目录。')
  }
  // Keep system credential helpers, but disallow protocol fallback and redirects.
  await git(root, ['-c','http.followRedirects=false','clone','--no-recurse-submodules','--',remote,target], signal, true)
  await checked(root,target,signal)
  return target
}
