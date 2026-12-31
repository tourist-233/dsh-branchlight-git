import { spawn } from 'node:child_process'

// Only capture the two author fields, repository root and public account names.
// OAuth, sign-out and control panel commands never pipe output into the plugin.
export function command(exe, args, cwd, signal, { read = false, readErr = false, optional = false, login = false, input } = {}) {
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (/^(GIT_(DIR|COMMON_DIR|WORK_TREE|CONFIG.*|EXEC_PATH|TRACE.*|ASKPASS)|GCM_TRACE.*)$/i.test(key)) delete env[key]
  }
  env.GCM_INTERACTIVE = login ? 'Always' : 'Never'
  return new Promise((resolve, reject) => {
    const child = spawn(exe, args, {
      cwd, signal, env, windowsHide: true, timeout: login ? 300000 : 15000,
      stdio: [input === undefined ? 'ignore' : 'pipe', read ? 'pipe' : 'ignore', readErr ? 'pipe' : 'ignore'],
    })
    if (input !== undefined) {
      child.stdin?.on('error', () => {})
      child.stdin?.end(input)
    }
    let text = '', diagnostics = '', total = 0
    const collect = (stream, append) => stream?.setEncoding('utf8').on('data', chunk => {
      total += chunk.length
      if (total > 32768) { child.kill(); reject(Error()); return }
      append(chunk)
    })
    collect(child.stdout, chunk => { text += chunk })
    collect(child.stderr, chunk => { diagnostics += chunk })
    child.once('error', reject)
    child.once('close', code => {
      // GCM's GitHub provider writes account names to stderr. Only capture it
      // for this read-only list; login and logout streams stay discarded.
      if (code === 0) resolve((readErr ? text + '\n' + diagnostics : text).replace(/\r?\n$/, ''))
      else if (optional && code === 1) resolve('')
      else reject(Error())
    })
  })
}
export const validName = v => typeof v === 'string' && v.trim() && v.length <= 200 && !/[\x00-\x1f\x7f<>]/.test(v)
export const validEmail = v => validName(v) && /^[^\s@]+@[^\s@]+$/.test(v.trim())
