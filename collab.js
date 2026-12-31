// Remote collaboration adapters. Tokens are read from Git Credential Manager,
// used only for the platform request, and never returned to the client or model.
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { excerpt, sanitizeEvidence, sanitizeStat, generatePrDraft, analyzeCiFailure, parseExcludePatterns } from './draft.js'

const exec = promisify(execFile)
const API_TIMEOUT = 25000
const MAX_JSON_BYTES = 4 * 1024 * 1024
const PROVIDERS = { github: 'GitHub', gitlab: 'GitLab', gitee: 'Gitee' }
const validRemoteName = name => typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)
const validUsername = name => typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(name)
const isHash = x => typeof x === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(x)
const lines = text => String(text || '').split(/\r?\n/).filter(Boolean)
const cleanText = (value, max = 300) => typeof value === 'string'
  ? value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
  : ''
const safeUrl = value => {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : ''
  } catch { return '' }
}
const redactMessage = value => cleanText(String(value || '')
  .replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|glpat-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9_-]{16,})\b/g, '[token]')
  .replace(/\b(?:access_token|token|password|secret)=[^&\s]+/gi, '[redacted]')
  .replace(/Authorization:\s*\S+\s+\S+/gi, 'Authorization: [redacted]')
  .replace(/\b[a-f0-9]{32,}\b/gi, '[redacted]'), 320)

function cleanGitEnv() {
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (/^(GIT_(DIR|COMMON_DIR|WORK_TREE|CONFIG.*|EXEC_PATH|TRACE.*|ASKPASS)|GCM_TRACE.*)$/i.test(key)) delete env[key]
  }
  env.LC_ALL = 'C'
  env.GIT_TERMINAL_PROMPT = '0'
  env.GCM_INTERACTIVE = 'Never'
  env.GIT_OPTIONAL_LOCKS = '0'
  return env
}

async function git(root, args, signal) {
  try {
    const result = await exec('git', ['--literal-pathspecs', '-c', 'core.quotepath=false', ...args], {
      cwd: root, env: cleanGitEnv(), signal, windowsHide: true, timeout: 30000, maxBuffer: 4 * 1024 * 1024,
    })
    return result.stdout
  } catch (error) {
    const detail = error.stderr || error.stdout || error.message || 'Git command failed'
    throw Error(String(detail).replace(/(https?:\/\/)[^/\s]+@/gi, '$1***@').slice(0, 1000))
  }
}

export function parseRemoteUrl(address) {
  if (typeof address !== 'string' || !address || address.length > 2048 || /[\s\x00-\x1f\x7f\\?#%]/.test(address)) {
    throw Error('远程仓库地址格式不受支持。')
  }
  let host, path
  const scp = /^git@([a-z0-9][a-z0-9.-]*):([^/:].*)$/i.exec(address)
  if (scp) {
    host = scp[1].toLowerCase()
    path = scp[2]
  } else {
    let url
    try { url = new URL(address) } catch { throw Error('远程仓库地址格式不受支持。') }
    if (!['https:', 'ssh:'].includes(url.protocol)) throw Error('远程仓库地址仅支持 HTTPS 或 SSH。')
    if (url.password || (url.username && !(url.protocol === 'ssh:' && url.username === 'git'))) throw Error('远程仓库地址不能包含凭据。')
    if (url.port && !((url.protocol === 'https:' && url.port === '443') || (url.protocol === 'ssh:' && url.port === '22'))) throw Error('暂不支持带自定义端口的远程地址。')
    host = url.hostname.toLowerCase()
    path = url.pathname.slice(1)
  }
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(host)) throw Error('远程仓库地址格式不受支持。')
  path = path.replace(/\/+$/, '').replace(/\.git$/i, '')
  const parts = path.split('/').filter(Boolean)
  if (parts.length < 2 || parts.some(part => part === '.' || part === '..' || !/^[\p{L}\p{N}._~-]+$/u.test(part))) throw Error('无法识别远程仓库路径。')
  let provider
  if (host === 'github.com') provider = 'github'
  else if (host === 'gitee.com') provider = 'gitee'
  else if (host === 'gitlab.com') provider = 'gitlab'
  else throw Error('目前仅支持 github.com、gitlab.com 和 gitee.com 远程仓库。')
  if ((provider === 'github' || provider === 'gitee') && parts.length !== 2) throw Error('远程仓库路径应包含所有者和仓库名。')
  const repoPath = parts.join('/'), webBase = `https://${host}`
  return {
    provider, host, owner: parts[0], repo: parts.at(-1), path: repoPath, webBase,
    apiBase: provider === 'github' ? 'https://api.github.com' : provider === 'gitee' ? 'https://gitee.com/api/v5' : `https://${host}/api/v4`,
    repoUrl: `${webBase}/${repoPath}`, term: provider === 'gitlab' ? 'Merge Request' : 'Pull Request',
  }
}

export function parseCredentialOutput(output, requestedUsername = '', expectedHost) {
  const fields = {}
  for (const line of String(output || '').split(/\r?\n/)) {
    if (!line) break
    const index = line.indexOf('=')
    if (index > 0) fields[line.slice(0, index)] = line.slice(index + 1)
  }
  const username = fields.username || requestedUsername || ''
  const password = fields.password || ''
  if (expectedHost && ((fields.host && fields.host.toLowerCase() !== expectedHost.toLowerCase()) || (fields.protocol && fields.protocol !== 'https'))) {
    throw Error('凭据管理器返回了其他主机或协议的凭据。')
  }
  if (!password || password.length > 8192 || /[\r\n\0]/.test(password)) {
    throw Error('未找到有效的平台访问令牌，请在左侧「枝光 Git → 通用设置」中配置该平台凭据。')
  }
  return { username, password }
}

async function defaultCredential(provider, host, username, signal) {
  if (username !== undefined && !validUsername(username)) throw Error('无效的账号用户名。')
  signal?.throwIfAborted()
  return new Promise((resolve, reject) => {
    let done = false, text = '', total = 0
    const finish = (error, value) => {
      if (done) return
      done = true
      clearTimeout(timer)
      error ? reject(Error('无法读取平台访问令牌，请在左侧「枝光 Git → 通用设置」中配置该平台凭据。')) : resolve(value)
    }
    const child = spawn('git', ['credential', 'fill'], {
      cwd: process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'System32') : tmpdir(),
      env: cleanGitEnv(), windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], signal,
    })
    const timer = setTimeout(() => { try { child.kill() } catch {} finish(Error()) }, 15000)
    child.once('error', finish)
    child.stdin?.on('error', () => {})
    child.stdout?.setEncoding('utf8').on('data', chunk => {
      total += chunk.length
      if (total > 32768) { try { child.kill() } catch {} finish(Error()) }
      else text += chunk
    })
    child.once('close', code => {
      if (code !== 0) return finish(Error())
      try { finish(null, parseCredentialOutput(text, username, host)) } catch (error) { finish(error) }
    })
    child.stdin?.end(`protocol=https\nhost=${host}\n${username ? `username=${username}\n` : ''}\n`)
  })
}

async function readText(response, limit) {
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader()
    const chunks = []
    let total = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (total + value.byteLength > limit) {
          chunks.push(value.subarray(0, Math.max(0, limit - total)))
          total = limit
          try { await reader.cancel() } catch {}
          break
        }
        chunks.push(value)
        total += value.byteLength
      }
    } finally { reader.releaseLock?.() }
    const buffer = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength }
    return new TextDecoder().decode(buffer)
  }
  return String(await response.text()).slice(0, limit)
}

function createClient(platform, token, fetchImpl, signal) {
  const auth = style => platform.provider === 'gitlab'
    ? style === 'private' ? { 'PRIVATE-TOKEN': token } : { Authorization: `Bearer ${token}` }
    : platform.provider === 'gitee'
      ? style === 'token' ? { Authorization: `token ${token}` } : { Authorization: `Bearer ${token}` }
      : { Authorization: `Bearer ${token}` }
  async function request(path, options = {}) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) throw Error('无效的远程平台请求路径。')
    const url = new URL(platform.apiBase + path)
    if (url.origin !== new URL(platform.apiBase).origin) throw Error('无效的远程平台请求路径。')
    if (options.query) for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
    }
    const body = options.body === undefined ? undefined : JSON.stringify(options.body)
    const headers = {
      Accept: options.accept || 'application/json',
      'User-Agent': 'dsh-branchlight-git',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    }
    const styles = platform.provider === 'gitlab' ? ['bearer', 'private'] : platform.provider === 'gitee' ? ['token', 'bearer'] : ['bearer']
    let response
    for (let i = 0; i < styles.length; i++) {
      const timeout = AbortSignal.timeout(API_TIMEOUT)
      const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
      try {
        response = await fetchImpl(url.toString(), { method: options.method || 'GET', headers: { ...headers, ...auth(styles[i]) }, body, redirect: 'error', signal: combined })
      } catch {
        if (signal?.aborted) throw Error('操作已取消。')
        if (timeout.aborted) throw Error('远程平台请求超时，请稍后重试。')
        throw Error('无法连接到远程平台，请检查网络或代理设置。')
      }
      if (response.status === 401 && i < styles.length - 1) {
        try { await response.body?.cancel?.() } catch {}
      } else break
    }
    if (!response.ok) {
      let message = ''
      try {
        const raw = await readText(response, 8192)
        const data = raw ? JSON.parse(raw) : null
        message = data?.message || data?.error?.message || data?.error_description || (typeof data?.error === 'string' ? data.error : '') || ''
      } catch {}
      message = redactMessage(message)
      if (response.status === 401) throw Error('远程平台认证失败，请检查访问令牌是否有效或权限不足。')
      if (response.status === 403) throw Error('远程平台拒绝访问，请检查令牌权限或稍后重试。' + (message ? ` ${message}` : ''))
      if (response.status === 404) throw Error('远程平台未找到对应资源，请检查远程地址、仓库或权限。')
      if (response.status === 429) throw Error('远程平台请求过于频繁，请稍后重试。')
      throw Error(`远程平台请求失败（HTTP ${response.status}）` + (message ? `：${message}` : ''))
    }
    if (options.raw) return readText(response, options.maxBytes || 64000)
    if (response.status === 204) return null
    const text = await readText(response, MAX_JSON_BYTES)
    if (!text.trim()) return null
    try { return JSON.parse(text) } catch { throw Error('远程平台返回了无法解析的数据。') }
  }
  return { request, platform }
}

async function resolveRemote(root, request, signal) {
  const branch = (await git(root, ['symbolic-ref', '--quiet', '--short', 'HEAD'], signal).catch(() => '')).trim()
  if (!branch) throw Error('当前处于分离 HEAD 状态，请先切换到本地分支。')
  const head = (await git(root, ['rev-parse', 'HEAD'], signal)).trim()
  if (!isHash(head)) throw Error('当前分支还没有可用的提交。')
  const remotes = lines(await git(root, ['remote'], signal)).filter(validRemoteName)
  if (!remotes.length) throw Error('尚未配置远程仓库，请先在「远程仓库管理」中添加远程。')
  let remote = request.remote
  if (remote !== undefined) {
    if (!validRemoteName(remote) || !remotes.includes(remote)) throw Error('请选择有效的远程仓库。')
  } else {
    let upstream = ''
    try { upstream = (await git(root, ['config', '--get', `branch.${branch}.remote`], signal)).trim() } catch {}
    if (upstream && upstream !== '.' && remotes.includes(upstream)) remote = upstream
    else if (remotes.includes('origin')) remote = 'origin'
    else if (remotes.length === 1) remote = remotes[0]
    else throw Error('请选择要协作的远程仓库。')
  }
  const urls = lines(await git(root, ['remote', 'get-url', '--all', '--', remote], signal))
  if (urls.length !== 1) throw Error('此远程配置了多个地址，暂不支持远程协作。')
  const platform = parseRemoteUrl(urls[0])
  return { branch, head, remote, ...platform }
}

async function baseBranches(root, remote, branch, signal) {
  const raw = await git(root, ['for-each-ref', '--format=%(refname)', 'refs/heads', `refs/remotes/${remote}`], signal)
  const names = new Set()
  for (const ref of lines(raw)) {
    if (ref === `refs/remotes/${remote}/HEAD`) continue
    const name = ref.startsWith('refs/heads/') ? ref.slice(11) : ref.startsWith(`refs/remotes/${remote}/`) ? ref.slice(13 + remote.length + 1) : ''
    if (name && name !== branch) names.add(name)
  }
  return [...names].sort((a, b) => a.localeCompare(b))
}

function validBranchName(value) {
  return typeof value === 'string' && value.length >= 1 && value.length <= 200 && /^[\p{L}\p{N}._\/-]+$/u.test(value)
    && !value.startsWith('-') && !value.startsWith('/') && !value.endsWith('/') && !value.includes('..') && !value.endsWith('.lock')
}

async function baseCommit(root, remote, base, branch, signal) {
  if (!validBranchName(base)) throw Error('请选择有效的目标分支。')
  if (base === branch) throw Error('目标分支不能与当前分支相同。')
  for (const ref of [`refs/remotes/${remote}/${base}`, `refs/heads/${base}`]) {
    try {
      const hash = (await git(root, ['rev-parse', '--verify', `${ref}^{commit}`], signal)).trim()
      if (isHash(hash)) return hash
    } catch {}
  }
  throw Error(`找不到目标分支「${base}」，请先在本地创建该分支或获取远程分支。`)
}

function overallChecks(checks, pipeline) {
  if (!checks.length) return pipeline || 'unknown'
  if (checks.some(check => check.state === 'failure') || pipeline === 'failure') return 'failure'
  if (checks.some(check => check.state === 'pending') || pipeline === 'pending') return 'pending'
  if (checks.some(check => check.state === 'cancelled') || pipeline === 'cancelled') return 'cancelled'
  if (checks.every(check => ['success', 'neutral', 'skipped'].includes(check.state)) && (!pipeline || ['success', 'neutral', 'skipped'].includes(pipeline))) return 'success'
  return 'unknown'
}

function githubCheckState(run) {
  if (run.status !== 'completed') return 'pending'
  switch (run.conclusion) {
    case 'success': return 'success'
    case 'neutral': case 'skipped': return run.conclusion
    case 'cancelled': return 'cancelled'
    case 'failure': case 'timed_out': case 'action_required': case 'startup_failure': return 'failure'
    default: return 'unknown'
  }
}

function githubStatusState(state) {
  if (state === 'success') return 'success'
  if (state === 'pending') return 'pending'
  if (state === 'failure' || state === 'error') return 'failure'
  return 'unknown'
}

async function githubChecks(client, parsed, sha, signal) {
  const checks = [], rawRuns = []
  let error = '', incomplete = false
  if (!isHash(sha)) return { checks, rawRuns, error: '缺少提交哈希，无法读取 CI 状态。', state: 'unknown' }
  try {
    const data = await client.request(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/commits/${sha}/check-runs`, { query: { per_page: 50 } })
    for (const run of Array.isArray(data?.check_runs) ? data.check_runs : []) {
      rawRuns.push(run)
      checks.push({
        id: String(run.id ?? ''), name: cleanText(run.name, 160) || 'check', state: githubCheckState(run),
        description: cleanText(run.output?.title || run.conclusion || run.status, 200), url: safeUrl(run.html_url || run.details_url),
      })
    }
    if (Number.isFinite(Number(data?.total_count)) && Number(data.total_count) > rawRuns.length) incomplete = true
  } catch (e) { error = redactMessage(e.message) }
  try {
    const data = await client.request(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/commits/${sha}/status`, { query: { per_page: 100 } })
    for (const status of Array.isArray(data?.statuses) ? data.statuses : []) {
      checks.push({
        id: 'status:' + cleanText(status.context, 120), name: cleanText(status.context, 160) || 'status', state: githubStatusState(status.state),
        description: cleanText(status.description, 200), url: safeUrl(status.target_url),
      })
    }
  } catch (e) { if (!error) error = redactMessage(e.message) }
  const derived = checks.length ? overallChecks(checks) : error ? 'unknown' : 'none'
  return { checks, rawRuns, error: checks.length ? '' : error, state: incomplete && (derived === 'success' || derived === 'none') ? 'unknown' : derived, incomplete }
}

function gitlabJobState(status) {
  switch (status) {
    case 'success': return 'success'
    case 'failed': return 'failure'
    case 'canceled': return 'cancelled'
    case 'skipped': return 'skipped'
    case 'manual': return 'neutral'
    case 'created': case 'pending': case 'running': case 'waiting_for_resource': case 'preparing': case 'scheduled': return 'pending'
    default: return 'unknown'
  }
}

async function gitlabChecks(client, parsed, number, headPipeline, signal) {
  const project = encodeURIComponent(parsed.path)
  let pipeline = headPipeline && typeof headPipeline === 'object' ? headPipeline : null
  try {
    if (!pipeline) {
      const list = await client.request(`/projects/${project}/merge_requests/${number}/pipelines`, { query: { per_page: 1 } })
      if (Array.isArray(list) && list[0]) pipeline = { id: list[0].id, status: list[0].status, web_url: list[0].web_url }
    }
    if (!pipeline) return { checks: [], jobs: [], pipeline: null, error: '', state: 'none' }
    const jobs = await client.request(`/projects/${project}/pipelines/${encodeURIComponent(pipeline.id)}/jobs`, { query: { per_page: 100, include_retried: false } })
    let rawJobs = Array.isArray(jobs) ? [...jobs] : []
    let checks = rawJobs.map(job => ({
      id: String(job.id ?? ''), name: cleanText(job.name, 160) || 'job', stage: cleanText(job.stage, 100),
      state: gitlabJobState(job.status), description: cleanText(job.status, 80), allowFailure: !!job.allow_failure, url: safeUrl(job.web_url),
    }))
    if (pipeline.status === 'failed' && !checks.some(check => check.state === 'failure')) {
      try {
        const failedJobs = await client.request(`/projects/${project}/pipelines/${encodeURIComponent(pipeline.id)}/jobs?scope%5B%5D=failed&per_page=100&include_retried=false`)
        for (const job of Array.isArray(failedJobs) ? failedJobs : []) {
          const id = String(job.id ?? '')
          if (rawJobs.some(item => String(item.id) === id)) continue
          rawJobs.push(job)
          checks.push({ id, name: cleanText(job.name, 160) || 'job', stage: cleanText(job.stage, 100), state: gitlabJobState(job.status), description: cleanText(job.status, 80), allowFailure: !!job.allow_failure, url: safeUrl(job.web_url) })
        }
      } catch {}
    }
    if (!checks.length && pipeline.status) {
      checks.push({ id: 'pipeline:' + pipeline.id, name: 'Pipeline', stage: '', state: gitlabJobState(pipeline.status), description: cleanText(pipeline.status, 80), url: safeUrl(pipeline.web_url) })
    }
    return { checks, jobs: rawJobs, pipeline, error: '', state: overallChecks(checks, pipeline.status ? gitlabJobState(pipeline.status) : undefined) }
  } catch (e) {
    return { checks: [], jobs: [], pipeline, error: redactMessage(e.message), state: 'unknown' }
  }
}

function normalizeCheckList(checks, state) {
  return { checks, checksState: state || overallChecks(checks), checksError: '' }
}

async function repoInfo(client, parsed) {
  if (parsed.provider === 'gitlab') {
    const info = await client.request(`/projects/${encodeURIComponent(parsed.path)}`)
    return { defaultBranch: cleanText(info?.default_branch, 200), webUrl: safeUrl(info?.web_url) || parsed.repoUrl }
  }
  const info = await client.request(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`)
  return { defaultBranch: cleanText(info?.default_branch, 200), webUrl: safeUrl(info?.html_url) || parsed.repoUrl }
}

async function listPulls(client, parsed, branch, mode) {
  if (parsed.provider === 'github') {
    const query = { state: mode === 'all' ? 'open' : 'all', sort: 'updated', direction: 'desc', per_page: 11 }
    if (mode !== 'all') query.head = `${parsed.owner}:${branch}`
    const raw = await client.request(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/pulls`, { query })
    const rawList = Array.isArray(raw) ? raw : []
    return { items: rawList.slice(0, 10).map(pr => ({
      number: Number(pr.number), title: cleanText(pr.title, 500), state: pr.merged_at ? 'merged' : cleanText(pr.state, 20),
      draft: !!pr.draft, author: cleanText(pr.user?.login, 100), url: safeUrl(pr.html_url),
      head: { ref: cleanText(pr.head?.ref, 200), sha: isHash(pr.head?.sha) ? pr.head.sha : '' },
      base: { ref: cleanText(pr.base?.ref, 200) }, mergeStatus: cleanText(pr.mergeable_state, 80),
      createdAt: cleanText(pr.created_at, 40), updatedAt: cleanText(pr.updated_at, 40),
    })), limited: rawList.length > 10 }
  }
  if (parsed.provider === 'gitlab') {
    const query = { state: mode === 'all' ? 'opened' : 'all', scope: 'all', order_by: 'updated_at', sort: 'desc', per_page: 11 }
    if (mode !== 'all') query.source_branch = branch
    const raw = await client.request(`/projects/${encodeURIComponent(parsed.path)}/merge_requests`, { query })
    const rawList = Array.isArray(raw) ? raw : []
    return { items: rawList.slice(0, 10).map(mr => ({
      number: Number(mr.iid), title: cleanText(mr.title, 500), state: mr.state === 'merged' ? 'merged' : mr.state === 'opened' ? 'open' : cleanText(mr.state, 20),
      draft: !!(mr.draft || mr.work_in_progress), author: cleanText(mr.author?.username, 100), url: safeUrl(mr.web_url),
      head: { ref: cleanText(mr.source_branch, 200), sha: isHash(mr.sha) ? mr.sha : '' },
      base: { ref: cleanText(mr.target_branch, 200) }, mergeStatus: cleanText(mr.detailed_merge_status || mr.merge_status, 80),
      createdAt: cleanText(mr.created_at, 40), updatedAt: cleanText(mr.updated_at, 40),
      headPipeline: mr.head_pipeline && typeof mr.head_pipeline === 'object' ? mr.head_pipeline : null,
    })), limited: rawList.length > 10 }
  }
  const raw = await client.request(`/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/pulls`, {
    query: { state: mode === 'all' ? 'open' : 'all', sort: 'updated', direction: 'desc', per_page: mode === 'all' ? 25 : 51, page: 1 },
  })
  const list = (Array.isArray(raw) ? raw : []).filter(pr => mode === 'all' || cleanText(pr.source_branch || pr.head?.ref, 200) === branch)
  return { items: list.slice(0, 10).map(pr => ({
    number: Number(pr.number), title: cleanText(pr.title, 500), state: pr.merged_at || pr.state === 'merged' ? 'merged' : pr.state === 'open' ? 'open' : cleanText(pr.state, 20),
    draft: !!pr.draft, author: cleanText(pr.user?.login || pr.author?.username, 100), url: safeUrl(pr.html_url),
    head: { ref: cleanText(pr.source_branch || pr.head?.ref, 200), sha: isHash(pr.sha || pr.head?.sha) ? pr.sha || pr.head.sha : '' },
    base: { ref: cleanText(pr.target_branch || pr.base?.ref, 200) }, mergeStatus: cleanText(pr.merge_status || pr.mergeable, 80),
    createdAt: cleanText(pr.created_at, 40), updatedAt: cleanText(pr.updated_at, 40),
  })), limited: list.length > 10 }
}

async function prOverview(ctx, resolved, request, credential, fetchImpl, signal) {
  const username = request.username
  if (username !== undefined && !validUsername(username)) throw Error('无效的账号用户名。')
  const { password: token } = await credential(resolved.provider, resolved.host, username, signal)
  const client = createClient(resolved, token, fetchImpl, signal)
  const info = await repoInfo(client, resolved)
  const mode = request.mode === 'all' ? 'all' : 'branch'
  const listed = await listPulls(client, resolved, resolved.branch, mode)
  const rawPrs = listed.items
  const checksSupported = resolved.provider !== 'gitee'
  const prs = await Promise.all(rawPrs.map(async pr => {
    const base = { ...pr, provider: resolved.provider, platform: PROVIDERS[resolved.provider], checksSupported, checks: [], checksState: 'unknown', checksError: '', checksNote: '' }
    if (!checksSupported) {
      base.checksNote = 'Gitee API v5 暂不提供 CI 检查状态。'
    } else if (resolved.provider === 'github') {
      const result = await githubChecks(client, resolved, pr.head.sha, signal)
      base.checks = result.checks; base.checksState = result.state; base.checksError = result.error
    } else {
      const result = await gitlabChecks(client, resolved, pr.number, pr.headPipeline, signal)
      base.checks = result.checks; base.checksState = result.state; base.checksError = result.error
    }
    const { headPipeline: _headPipeline, ...visible } = base
    return visible
  }))
  return {
    provider: resolved.provider, platform: PROVIDERS[resolved.provider], host: resolved.host, owner: resolved.owner, repo: resolved.repo,
    path: resolved.path, repoUrl: info.webUrl || resolved.repoUrl, remote: resolved.remote, branch: resolved.branch, head: resolved.head,
    defaultBranch: info.defaultBranch, baseBranches: await baseBranches(resolved.root || '', resolved.remote, resolved.branch, signal).catch(() => []),
    mode, prs, prsLimited: listed.limited, checksSupported, term: resolved.term,
  }
}

function validateTitleBody(request) {
  if (typeof request.title !== 'string' || !request.title.trim() || request.title.length > 1000 || /[\x00-\x1f\x7f]/.test(request.title)) throw Error('请输入有效的标题。')
  const title = request.title.replace(/\s+/g, ' ').trim()
  if (!title || title.length > 256) throw Error('请输入有效的标题。')
  const body = request.body === undefined ? '' : request.body
  if (typeof body !== 'string' || body.length > 65536 || body.includes('\0')) throw Error('描述内容过长或格式无效。')
  return { title, body: body.trim() }
}

async function remoteBranchSha(client, resolved, branch) {
  let sha = ''
  if (resolved.provider === 'github') {
    const ref = branch.split('/').map(encodeURIComponent).join('/')
    const data = await client.request(`/repos/${encodeURIComponent(resolved.owner)}/${encodeURIComponent(resolved.repo)}/git/ref/heads/${ref}`)
    sha = data?.object?.sha
  } else if (resolved.provider === 'gitlab') {
    const data = await client.request(`/projects/${encodeURIComponent(resolved.path)}/repository/branches/${encodeURIComponent(branch)}`)
    sha = data?.commit?.id
  } else {
    const data = await client.request(`/repos/${encodeURIComponent(resolved.owner)}/${encodeURIComponent(resolved.repo)}/branches/${encodeURIComponent(branch)}`)
    sha = data?.commit?.sha
  }
  return isHash(sha) ? sha : ''
}

function assertCreated(result, provider, term) {
  const number = Number(result?.number ?? result?.iid)
  const url = safeUrl(result?.html_url || result?.web_url)
  if (!Number.isSafeInteger(number) || number <= 0 || !url) {
    throw Error(`平台返回的 ${term} 信息不完整，请先到平台确认是否已创建，避免重复提交。`)
  }
  return { provider, term, number, url }
}

async function createPull(ctx, resolved, request, credential, fetchImpl, signal) {
  if (typeof request.branch !== 'string' || request.branch !== resolved.branch) throw Error('当前分支已变化，请刷新后再创建。')
  if (!isHash(request.hash) || request.hash !== resolved.head) throw Error('当前提交已变化，请刷新后再创建。')
  const { title, body } = validateTitleBody(request)
  const base = request.base
  if (!validBranchName(base)) throw Error('请选择有效的目标分支。')
  if (base === resolved.branch) throw Error('目标分支不能与当前分支相同。')
  const draft = request.mode === 'draft'
  const { password: token } = await credential(resolved.provider, resolved.host, request.username, signal)
  const latest = await resolveRemote(resolved.root, request, signal)
  if (latest.branch !== resolved.branch || latest.head !== resolved.head || latest.remote !== resolved.remote || latest.host !== resolved.host || latest.path !== resolved.path) {
    throw Error('当前分支、提交或远程仓库已变化，请刷新后再创建。')
  }
  if (typeof request.value === 'string' && request.value.replace(/\/+$/, '').replace(/\.git$/i, '') !== resolved.repoUrl.replace(/\/+$/, '')) {
    throw Error('远程仓库地址已变化，请刷新后再创建。')
  }
  const client = createClient(resolved, token, fetchImpl, signal)
  const remoteHead = await remoteBranchSha(client, resolved, resolved.branch).catch(() => '')
  if (remoteHead !== resolved.head) throw Error('远程分支不存在或与当前提交不一致，请先推送当前分支并刷新后再创建。')
  let result
  if (resolved.provider === 'github') {
    result = await client.request(`/repos/${encodeURIComponent(resolved.owner)}/${encodeURIComponent(resolved.repo)}/pulls`, {
      method: 'POST', body: { title, head: resolved.branch, base, body, draft },
    })
    const created = assertCreated(result, 'github', 'Pull Request')
    return { ...created, platform: 'GitHub', title: cleanText(result.title, 500), state: 'open', draft }
  }
  if (resolved.provider === 'gitlab') {
    const mrTitle = draft && !/^(?:Draft|WIP):/i.test(title) ? `Draft: ${title}` : title
    if (mrTitle.length > 256) throw Error('草稿标题过长，请缩短标题。')
    result = await client.request(`/projects/${encodeURIComponent(resolved.path)}/merge_requests`, {
      method: 'POST', body: { source_branch: resolved.branch, target_branch: base, title: mrTitle, description: body },
    })
    const created = assertCreated(result, 'gitlab', 'Merge Request')
    return { ...created, platform: 'GitLab', title: cleanText(result.title, 500), state: 'open', draft }
  }
  result = await client.request(`/repos/${encodeURIComponent(resolved.owner)}/${encodeURIComponent(resolved.repo)}/pulls`, {
    method: 'POST', body: { title, head: resolved.branch, base, body, draft },
  })
  const created = assertCreated(result, 'gitee', 'Pull Request')
  return { ...created, platform: 'Gitee', title: cleanText(result.title, 500), state: 'open', draft }
}

async function draftPull(ctx, session, root, resolved, request, signal) {
  const excludePatterns = request.excludePatterns
  parseExcludePatterns(excludePatterns)
  const base = request.base
  const common = await baseCommit(root, resolved.remote, base, resolved.branch, signal)
  let commits = []
  try {
    commits = lines(await git(root, ['log', '--no-color', '--format=%s', '--max-count=30', `${common}..${resolved.head}`, '--'], signal))
      .map(line => sanitizeEvidence(line, 300)).filter(Boolean)
  } catch {}
  let stat = '', diff = ''
  try { stat = sanitizeStat(await git(root, ['diff', '--no-color', '--no-ext-diff', '--no-textconv', '--stat', common, resolved.head, '--'], signal), 4000, excludePatterns) } catch {}
  try { diff = excerpt(await git(root, ['diff', '--no-color', '--no-ext-diff', '--no-textconv', '--unified=3', common, resolved.head, '--'], signal), excludePatterns) } catch {}
  if (!commits.length && !stat && !diff) throw Error('当前分支相对目标分支没有可描述的改动。')
  return generatePrDraft(ctx, session, {
    platform: PROVIDERS[resolved.provider], repository: resolved.path, base, head: resolved.branch, commits, stat, diff,
  }, request.language, signal, { prompt: request.prompt, template: request.template })
}

async function analyzeFailure(ctx, session, resolved, request, credential, fetchImpl, signal) {
  if (resolved.provider === 'gitee') throw Error('Gitee API v5 暂不提供 CI 检查日志，无法自动分析构建失败。')
  const number = typeof request.value === 'string' && /^[1-9]\d{0,9}$/.test(request.value) ? Number(request.value) : NaN
  if (!Number.isSafeInteger(number)) throw Error('请选择有效的 PR 编号。')
  const { password: token } = await credential(resolved.provider, resolved.host, request.username, signal)
  const client = createClient(resolved, token, fetchImpl, signal)
  let evidence = '', failed = [], title = ''
  if (resolved.provider === 'github') {
    const pr = await client.request(`/repos/${encodeURIComponent(resolved.owner)}/${encodeURIComponent(resolved.repo)}/pulls/${number}`)
    title = cleanText(pr?.title, 300)
    const result = await githubChecks(client, resolved, pr?.head?.sha, signal)
    failed = result.checks.filter(check => check.state === 'failure')
    if (!failed.length) throw Error('这个 PR 没有失败的 CI 检查可供分析。')
    const parts = []
    for (const check of failed.slice(0, 5)) {
      const linesText = [`[check] ${check.name} · ${check.state}`, check.description ? `description: ${check.description}` : '', check.url ? `url: ${check.url}` : '']
      const run = result.rawRuns.find(item => String(item.id) === check.id)
      if (run) {
        const output = run.output || {}
        if (output.title) linesText.push(`output.title: ${String(output.title).slice(0, 400)}`)
        if (output.summary) linesText.push(`output.summary:\n${String(output.summary).slice(0, 4000)}`)
        if (output.text) linesText.push(`output.text:\n${String(output.text).slice(0, 8000)}`)
        try {
          const notes = await client.request(`/repos/${encodeURIComponent(resolved.owner)}/${encodeURIComponent(resolved.repo)}/check-runs/${encodeURIComponent(run.id)}/annotations`, { query: { per_page: 30 } })
          for (const note of Array.isArray(notes) ? notes.slice(0, 30) : []) {
            linesText.push(`annotation ${cleanText(note.path, 200) || '-'}:${Number(note.start_line) || 0} ${cleanText(note.title, 200)} ${cleanText(note.message, 1200)}`)
          }
        } catch {}
      }
      parts.push(linesText.filter(Boolean).join('\n'))
    }
    evidence = sanitizeEvidence(parts.join('\n\n'), 24000)
  } else {
    const pr = await client.request(`/projects/${encodeURIComponent(resolved.path)}/merge_requests/${number}`)
    title = cleanText(pr?.title, 300)
    const result = await gitlabChecks(client, resolved, number, pr?.head_pipeline, signal)
    failed = result.checks.filter(check => check.state === 'failure')
    if (!failed.length) throw Error('这个 MR 没有失败的 CI 检查可供分析。')
    const parts = [`[pipeline] ${cleanText(result.pipeline?.status, 80) || 'unknown'} ${safeUrl(result.pipeline?.web_url)}`]
    for (const check of failed.slice(0, 3)) {
      const job = result.jobs.find(item => String(item.id) === check.id)
      parts.push(`[job] ${check.name} · ${check.description}${check.stage ? ` · stage ${check.stage}` : ''}${check.allowFailure ? ' · allow_failure' : ''}`)
      if (job?.id !== undefined) {
        try {
          const trace = await client.request(`/projects/${encodeURIComponent(resolved.path)}/jobs/${encodeURIComponent(job.id)}/trace`, { raw: true, maxBytes: 32000, accept: 'text/plain' })
          if (trace) parts.push(String(trace))
        } catch {}
      }
    }
    evidence = sanitizeEvidence(parts.join('\n'), 24000)
  }
  const analysis = await analyzeCiFailure(ctx, session, {
    platform: PROVIDERS[resolved.provider], repository: resolved.path, prNumber: number, prTitle: title,
    failedChecks: failed.map(check => ({ name: check.name, state: check.state, url: safeUrl(check.url).split(/[?#]/)[0] })),
    evidence,
  }, request.language, signal, { prompt: request.prompt })
  return { provider: resolved.provider, platform: PROVIDERS[resolved.provider], prNumber: number, checks: failed.map(check => check.name), excerptChars: evidence.length, analysis }
}

export const COLLAB_ACTIONS = ['prOverview', 'prCreate', 'prDraft', 'ciAnalyze']

export async function collab(ctx, { root, request, session, signal, credential = defaultCredential, fetchImpl = globalThis.fetch }) {
  const resolved = await resolveRemote(root, request, signal)
  resolved.root = root
  if (resolved.provider === 'gitee' && request.action === 'ciAnalyze') throw Error('Gitee API v5 暂不提供 CI 检查日志，无法自动分析构建失败。')
  if (typeof fetchImpl !== 'function' && request.action !== 'prDraft') throw Error('当前环境不支持远程平台请求。')
  switch (request.action) {
    case 'prOverview': return prOverview(ctx, resolved, request, credential, fetchImpl, signal)
    case 'prCreate': return createPull(ctx, resolved, request, credential, fetchImpl, signal)
    case 'prDraft': return draftPull(ctx, session, root, resolved, request, signal)
    case 'ciAnalyze': return analyzeFailure(ctx, session, resolved, request, credential, fetchImpl, signal)
    default: throw Error('不支持的远程协作操作。')
  }
}
