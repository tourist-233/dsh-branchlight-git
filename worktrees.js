// Worktree operations: registered trees only, real-path ownership checks, no
// force flags or branch deletion. Writes are serialized per common Git dir and
// interlocked with git.js writes through withGitLocks.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { lstat, mkdir, readdir, realpath } from 'node:fs/promises'
import { dirname, isAbsolute, join, parse, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { verifyLinkedRoot } from './repos.js'
import { withGitLocks } from './git.js'

const exec = promisify(execFile)
const queues = new Map()
const stale = '工作树状态发生变化，请刷新后重新确认。'
const needFull = '当前权限只能查看工作树列表，工作树操作需要完全访问权限。'
const nameRule = '分支名格式不正确：需以小写字母开头，仅含小写字母、数字和短横线，且不超过 48 个字符。'
const removeBlocked = '当前工作树不可移除。'
const transferBlocked = '当前工作树不可移交。'
const directoryInvalid = '工作树存放目录无效。'
const directoryAbsolute = '工作树存放目录必须是绝对路径。'
const directoryRoot = '工作树存放目录不能是根目录。'
const directoryOverlap = '工作树存放目录不能等于或位于主工作树或已登记的工作树内。'
const directoryParent = '工作树存放目录的父目录必须存在且为普通目录。'
const directoryParentLink = '工作树存放目录的父目录不能是符号链接，且实际路径必须与请求路径一致。'
const directoryBase = '工作树专属目录不可用：必须是普通目录且不能是符号链接。'
const directoryBaseLink = '工作树专属目录不可用：实际路径必须与请求路径一致。'
const directoryCreate = '无法创建工作树专属目录。'
const actions = new Set(['wtList', 'wtScan', 'wtCreate', 'wtSwitch', 'wtRemove', 'wtTransfer'])
const writes = new Set(['wtCreate', 'wtSwitch', 'wtRemove', 'wtTransfer'])
const directoryActions = new Set(['wtList', 'wtScan', 'wtCreate'])
const markers = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'BISECT_START', 'rebase-merge', 'rebase-apply', 'sequencer']
const MAX_ENTRIES = 50000
const MAX_DEPTH = 64
const MAX_DIRECTORY = 1024
const check = (ok, message) => { if (!ok) throw Error(message) }
const isHash = x => typeof x === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(x)
const norm = p => process.platform === 'win32' ? p.toLowerCase() : p
const same = (a, b) => norm(a) === norm(b)
const sanitize = text => String(text || '').replace(/(https?:\/\/)[^/\s]+@/gi, '$1***@')
const validName = name => typeof name === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(name)
const reserved = name => process.platform === 'win32' && /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(name)
const contains = (parent, child) => {
  const p = norm(resolve(parent))
  const c = norm(resolve(child))
  return c === p || c.startsWith(p.endsWith(sep) ? p : p + sep)
}

// Resolve the requested base without touching the filesystem: listing must not
// probe a custom directory, and creation validates it separately under lock.
function baseDirectory(mainRoot, requested) {
  if (requested === undefined || requested === '') return `${mainRoot}.worktrees`
  check(typeof requested === 'string' && requested.length <= MAX_DIRECTORY && !requested.includes('\0'), directoryInvalid)
  check(isAbsolute(requested), directoryAbsolute)
  const normalized = resolve(requested)
  check(!same(normalized, parse(normalized).root), directoryRoot)
  return normalized
}

async function info(path) {
  try { return await lstat(path) } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null
    throw e
  }
}

function gitEnv() {
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (/^GIT_(DIR|COMMON_DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|NAMESPACE|CONFIG.*|EXEC_PATH|TRACE.*|ASKPASS)$/i.test(key)) delete env[key]
  }
  Object.assign(env, { LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never', GIT_OPTIONAL_LOCKS: '0', GIT_MERGE_AUTOEDIT: 'no' })
  return env
}

async function gitRaw(cwd, args, signal, timeout = 30000) {
  signal?.throwIfAborted()
  try {
    const result = await exec('git', ['--literal-pathspecs', '-c', 'core.quotepath=false', ...args], {
      cwd, env: gitEnv(), signal, windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024,
    })
    return { out: result.stdout, err: '', code: 0 }
  } catch (e) {
    signal?.throwIfAborted()
    if (e.code === 'ENOENT') throw Error('找不到系统 Git。')
    if (e.killed) throw Error('Git 命令执行超时。')
    if (typeof e.code === 'number') return { out: e.stdout || '', err: String(e.stderr || e.stdout || e.message || ''), code: e.code }
    throw Error(sanitize(e.message || 'Git 命令执行失败。').trim().slice(0, 2000))
  }
}

async function git(cwd, args, signal, timeout) {
  const r = await gitRaw(cwd, args, signal, timeout)
  if (r.code !== 0) throw Error(sanitize(r.err).trim().slice(0, 2000) || 'Git 命令执行失败。')
  return r.out
}

const failure = (r, fallback) => sanitize(r.err).trim().slice(0, 2000) || fallback

function enqueue(key, task) {
  const prev = queues.get(key) || Promise.resolve()
  const run = prev.then(task, task)
  const tail = run.then(() => {}, () => {})
  queues.set(key, tail)
  tail.then(() => { if (queues.get(key) === tail) queues.delete(key) })
  return run
}

function parseWorktrees(raw) {
  const list = []
  let cur = null
  for (const line of raw.split('\0')) {
    if (!line) continue
    if (line.startsWith('worktree ')) {
      cur = { rawPath: line.slice(9), head: '', branch: '', detached: false, locked: false, bare: false }
      list.push(cur)
    } else if (!cur) continue
    else if (line.startsWith('HEAD ')) cur.head = line.slice(5).trim()
    else if (line.startsWith('branch ')) cur.branch = line.slice(7).replace(/^refs\/heads\//, '')
    else if (line === 'detached') cur.detached = true
    else if (line === 'locked' || line.startsWith('locked ')) cur.locked = true
    else if (line === 'bare') cur.bare = true
  }
  return list
}

async function context(root, signal, full) {
  let cwd
  try { cwd = await realpath(root) } catch { throw Error('工作区目录不存在或不可访问。') }
  const probe = await gitRaw(cwd, ['rev-parse', '--path-format=absolute', '--show-toplevel', '--absolute-git-dir', '--git-common-dir'], signal)
  if (probe.code !== 0) throw Error('请打开有效的 Git 工作树根目录。')
  const [top, , common] = probe.out.split(/\r?\n/)
  check(top && common, '请打开有效的 Git 工作树根目录。')
  check(same(await realpath(top), cwd), '请打开仓库根目录。')
  const commonRaw = resolve(cwd, common)
  const commonDir = full ? await realpath(commonRaw) : commonRaw
  const parsed = parseWorktrees(await git(cwd, ['worktree', 'list', '--porcelain', '-z'], signal))
  check(parsed.length && !parsed[0].bare, '仅支持非裸仓库的工作树。')
  for (const entry of parsed) entry.rawPath = resolve(cwd, entry.rawPath)
  const topRaw = resolve(cwd, top)
  const firstRaw = parsed[0].rawPath
  let mainRoot
  if (full) {
    try { mainRoot = await realpath(firstRaw) } catch { throw Error('主工作树目录缺失或无效。') }
    const mainCommon = await gitRaw(mainRoot, ['rev-parse', '--path-format=absolute', '--git-common-dir'], signal)
    check(mainCommon.code === 0 && same(await realpath(mainCommon.out.trim()), commonDir), '主工作树归属校验失败。')
    const mainTop = await gitRaw(mainRoot, ['rev-parse', '--show-toplevel'], signal)
    check(mainTop.code === 0 && same(await realpath(mainTop.out.trim()), mainRoot), '主工作树归属校验失败。')
  } else {
    // Read-only listing must not probe directories outside the current workspace.
    mainRoot = same(firstRaw, topRaw) ? cwd : firstRaw
  }
  return { cwd, topRaw, mainRoot, commonDir, parsed, full }
}

async function pendingOperations(gitDir, signal) {
  for (const marker of markers) {
    signal?.throwIfAborted()
    if (await info(join(gitDir, marker))) return true
  }
  return false
}

async function removableCheck(path, signal) {
  const raw = await git(path, ['status', '--porcelain=v2', '--branch', '--no-renames', '--ignored', '--ignore-submodules=none', '-z', '-uall'], signal)
  let dirty = false, ignored = false
  for (const row of raw.split('\0')) {
    if (!row || row.startsWith('# ')) continue
    if (row.startsWith('! ')) ignored = true
    else dirty = true
  }
  check(!dirty, '工作树有未提交的改动或未跟踪文件。')
  check(!ignored, '工作树包含被忽略的文件。')
  const listed = await git(path, ['ls-files', '-v', '-z'], signal)
  for (const row of listed.split('\0')) {
    if (!row) continue
    // -v marks assume-unchanged with lowercase tags and skip-worktree with S.
    check(!(row[0] === 'S' || (row[0] >= 'a' && row[0] <= 'z')), '工作树包含隐藏的索引标记（skip-worktree 或 assume-unchanged），不能移除。')
  }
}

async function measure(root, signal) {
  let bytes = 0, partial = false, entries = 0
  const stack = [{ dir: root, depth: 0 }]
  outer: while (stack.length) {
    signal?.throwIfAborted()
    const { dir, depth } = stack.pop()
    let list
    try { list = await readdir(dir, { withFileTypes: true }) } catch { partial = true; continue }
    for (const item of list) {
      if (++entries > MAX_ENTRIES) { partial = true; break outer }
      if (item.name.toLowerCase() === '.git' || item.isSymbolicLink()) continue
      const path = join(dir, item.name)
      if (item.isDirectory()) {
        if (depth + 1 > MAX_DEPTH) { partial = true; continue }
        stack.push({ dir: path, depth: depth + 1 })
      } else if (item.isFile()) {
        try { const stat = await lstat(path); if (stat.isFile()) bytes += stat.size; else partial = true } catch { partial = true }
      } else {
        try {
          const stat = await lstat(path)
          if (stat.isSymbolicLink()) continue
          if (stat.isDirectory()) {
            if (depth + 1 > MAX_DEPTH) { partial = true; continue }
            stack.push({ dir: path, depth: depth + 1 })
          } else if (stat.isFile()) bytes += stat.size
        } catch { partial = true }
      }
    }
  }
  return { bytes, partial }
}

async function buildList(ctx, directory, full, scan, bound, signal) {
  const { cwd, mainRoot, parsed } = ctx
  const mainHeadMeta = isHash(parsed[0].head) ? parsed[0].head : ''
  const entries = []

  for (const side of parsed) {
    signal?.throwIfAborted()
    const raw = side.rawPath
    if (!full) {
      const isCurrent = same(raw, ctx.topRaw)
      const isMain = same(raw, mainRoot)
      entries.push({ side, path: isCurrent ? cwd : raw, valid: isCurrent, current: isCurrent, main: isMain, missing: false })
      continue
    }
    const stat = await info(raw)
    if (!stat || !stat.isDirectory()) {
      entries.push({ side, path: raw, valid: false, current: false, main: same(raw, mainRoot), missing: true })
      continue
    }
    let canonical
    try { canonical = await realpath(raw) } catch { entries.push({ side, path: raw, valid: false, current: false, main: same(raw, mainRoot), missing: true }); continue }
    const isMain = same(canonical, mainRoot)
    const isCurrent = same(canonical, cwd)
    let owned = isMain
    if (!isMain) {
      try {
        const main = await verifyLinkedRoot(canonical, signal)
        owned = same(await realpath(main), mainRoot)
      } catch { signal?.throwIfAborted(); owned = false }
    }
    entries.push({ side, path: canonical, valid: owned, current: isCurrent, main: isMain, missing: !owned })
  }

  for (const tree of entries) {
    signal?.throwIfAborted()
    const side = tree.side
    const state = { branch: side.branch || '', head: isHash(side.head) ? side.head : '', dirty: false, ignored: false, inProgress: false }
    tree.state = state
    if (!(full ? tree.valid : tree.current)) continue
    try {
      const rawStatus = await git(tree.path, ['status', '--porcelain=v2', '--branch', '--no-renames', '--ignored=matching', '--ignore-submodules=none', '-z', '-uall'], signal)
      for (const row of rawStatus.split('\0')) {
        if (!row || row.startsWith('# ')) continue
        if (row.startsWith('! ')) state.ignored = true
        else state.dirty = true
      }
      if (full) {
        const gitDir = (await git(tree.path, ['rev-parse', '--absolute-git-dir'], signal)).trim()
        state.inProgress = await pendingOperations(gitDir, signal)
      }
    } catch (e) {
      signal?.throwIfAborted()
      if (!full) throw e
      tree.valid = false
      tree.missing = true
    }
  }

  const mainTree = entries.find(t => t.main)
  const mainState = mainTree?.state
  const mainHead = mainState?.head || mainHeadMeta

  for (const tree of entries) {
    signal?.throwIfAborted()
    const { side, state } = tree
    tree.ahead = 0
    if (tree.main || !isHash(state.head) || !isHash(mainHead)) continue
    if (full && !tree.valid) continue
    const r = await gitRaw(cwd, ['rev-list', '--count', `${mainHead}..${state.head}`], signal)
    if (r.code === 0) {
      const count = Number(r.out.trim())
      if (Number.isSafeInteger(count) && count >= 0) tree.ahead = count
    }
  }

  for (const tree of entries) {
    signal?.throwIfAborted()
    tree.ff = false
    if (!full || tree.main || !tree.valid || !tree.state || tree.ahead <= 0 || !isHash(tree.state.head) || !isHash(mainHead)) continue
    if (!mainTree || !mainTree.valid || !mainState || !mainState.head) continue
    const r = await gitRaw(cwd, ['merge-base', '--is-ancestor', mainState.head, tree.state.head], signal)
    tree.ff = r.code === 0
  }

  for (const tree of entries) {
    signal?.throwIfAborted()
    tree.bytes = 0
    tree.partial = false
    if (scan && full && tree.valid) {
      const scanned = await measure(tree.path, signal)
      tree.bytes = scanned.bytes
      tree.partial = scanned.partial
    }
  }

  const mainUsable = mainTree && (full ? mainTree.valid : true) && mainState
  const trees = entries.map(tree => {
    const { side, state } = tree
    const missing = full ? !!tree.missing : false
    const boundCount = Math.max(0, Math.floor(Number(bound(tree.path)) || 0))
    const canSwitch = full && !tree.current && !missing
    let removeReason = ''
    if (!full) removeReason = needFull
    else if (tree.main) removeReason = '不能移除主工作树。'
    else if (tree.current) removeReason = '不能移除当前会话所在的工作树。'
    else if (missing) removeReason = '工作树目录缺失或无效。'
    else if (side.locked) removeReason = '工作树已锁定，不能移除。'
    else if (boundCount > 0) removeReason = '仍有会话绑定到此工作树。'
    else if (!state.branch) removeReason = '分离头指针的工作树不能移除。'
    else if (!isHash(state.head)) removeReason = '工作树没有有效提交，不能移除。'
    else if (state.inProgress) removeReason = '工作树有未完成的 Git 操作。'
    else if (state.dirty) removeReason = '工作树有未提交的改动或未跟踪文件。'
    else if (state.ignored) removeReason = '工作树包含被忽略的文件。'
    let transferReason = ''
    if (!full) transferReason = needFull
    else if (tree.main) transferReason = '主工作树无需移交。'
    else if (missing) transferReason = '工作树目录缺失或无效。'
    else if (state.dirty) transferReason = '源工作树有未提交的改动。'
    else if (state.inProgress) transferReason = '源工作树有未完成的 Git 操作。'
    else if (!mainUsable || mainTree.missing) transferReason = '主工作树不可用。'
    else if (mainState.dirty) transferReason = '主工作树有未提交的改动。'
    else if (mainState.inProgress) transferReason = '主工作树有未完成的 Git 操作。'
    else if (!mainState.branch) transferReason = '主工作树不在分支上，无法快进。'
    else if (mainState.branch.includes('=') || /[\r\n\0]/.test(mainState.branch)) transferReason = '主工作树分支名不受支持。'
    else if (!isHash(mainState.head) || !isHash(state.head)) transferReason = '缺少可移交的提交。'
    else if (tree.ahead <= 0) transferReason = '没有可移交的新提交。'
    else if (!tree.ff) transferReason = '主工作树分支无法快进到该工作树。'
    return {
      id: tree.path, path: tree.path, branch: state.branch, head: state.head,
      main: !!tree.main, current: !!tree.current, locked: !!side.locked, missing,
      dirty: !!state.dirty, bound: boundCount, canSwitch,
      canRemove: removeReason === '', canTransfer: transferReason === '',
      removeReason, transferReason, bytes: tree.bytes, partial: tree.partial, ahead: tree.ahead,
    }
  })

  // Scan sizes are deliberately excluded so wtList and wtScan share a snapshot.
  const snapshot = createHash('sha256').update(JSON.stringify([
    ctx.commonDir, full,
    trees.map(tree => ({
      id: tree.id, path: tree.path, branch: tree.branch, head: tree.head, main: tree.main, current: tree.current,
      locked: tree.locked, missing: tree.missing, dirty: tree.dirty, ignored: !!entries.find(t => t.path === tree.id)?.state?.ignored,
      inProgress: !!entries.find(t => t.path === tree.id)?.state?.inProgress, bound: tree.bound, ahead: tree.ahead,
      canSwitch: tree.canSwitch, canRemove: tree.canRemove, canTransfer: tree.canTransfer,
    })),
  ])).digest('hex')

  return { trees, snapshot, full, createPrefix: `${directory}${sep}` }
}

// Checks the base directory without modifying it. Returns true when the base
// already exists, false when a single non-recursive mkdir is still needed.
async function inspectBase(ctx, fresh, base, signal) {
  signal?.throwIfAborted()
  const trees = new Set()
  for (const path of [ctx.mainRoot, ctx.cwd, ctx.topRaw]) if (path) trees.add(path)
  for (const entry of ctx.parsed || []) if (entry.rawPath) trees.add(entry.rawPath)
  for (const tree of fresh.trees || []) if (tree.path) trees.add(tree.path)
  for (const path of trees) check(!contains(path, base), directoryOverlap)

  const parent = dirname(base)
  const parentStat = await info(parent)
  check(parentStat && parentStat.isDirectory() && !parentStat.isSymbolicLink(), directoryParent)
  let parentReal
  try { parentReal = await realpath(parent) } catch { signal?.throwIfAborted(); throw Error(directoryParent) }
  check(same(parentReal, parent), directoryParentLink)

  const existing = await info(base)
  if (!existing) return false
  check(existing.isDirectory() && !existing.isSymbolicLink(), directoryBase)
  let baseReal
  try { baseReal = await realpath(base) } catch { signal?.throwIfAborted(); throw Error(directoryBase) }
  check(same(baseReal, base), directoryBaseLink)
  return true
}

async function createBase(base, signal) {
  try { await mkdir(base) } catch (e) { if (e.code !== 'EEXIST') throw Error(directoryCreate) }
  const stat = await info(base)
  check(stat && stat.isDirectory() && !stat.isSymbolicLink(), directoryBase)
  let baseReal
  try { baseReal = await realpath(base) } catch { signal?.throwIfAborted(); throw Error(directoryBase) }
  check(same(baseReal, base), directoryBaseLink)
  signal?.throwIfAborted()
}

async function assertOwned(ctx, tree, signal) {
  let actual
  try { actual = await realpath(tree.path) } catch { throw Error('工作树目录缺失或无效。') }
  check(same(actual, tree.path), '工作树路径已发生变化，请刷新后重试。')
  if (tree.main) {
    const r = await gitRaw(tree.path, ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'], signal)
    if (r.code !== 0) throw Error('主工作树归属校验失败。')
    const [top, common] = r.out.split(/\r?\n/)
    check(top && common && same(await realpath(top), ctx.mainRoot) && same(await realpath(common), ctx.commonDir), '主工作树归属校验失败。')
  } else {
    let main
    try { main = await verifyLinkedRoot(tree.path, signal) } catch { signal?.throwIfAborted(); throw Error('工作树归属校验失败。') }
    check(same(await realpath(main), ctx.mainRoot), '工作树归属校验失败。')
  }
}

export async function worktrees(root, request, options = {}) {
  const { signal, full = false, bound = () => 0, switchTo, guard = () => {} } = options
  signal?.throwIfAborted()
  const { action, snapshot, value, name } = request || {}
  const requestedDirectory = request?.directory
  check(typeof action === 'string' && actions.has(action), 'Invalid or unsupported worktree request')
  if (requestedDirectory !== undefined && !directoryActions.has(action)) throw Error('Invalid or unsupported Git request')
  const isFull = full === true
  check(isFull || action === 'wtList', needFull)
  const read = !writes.has(action)

  if (read) {
    const initial = await context(root, signal, isFull)
    const directory = baseDirectory(initial.mainRoot, requestedDirectory)
    return enqueue(initial.commonDir, async () => {
      signal?.throwIfAborted()
      const ctx = await context(root, signal, isFull)
      check(same(ctx.commonDir, initial.commonDir), stale)
      const current = baseDirectory(ctx.mainRoot, requestedDirectory)
      check(same(current, directory), stale)
      return buildList(ctx, current, isFull, action === 'wtScan', bound, signal)
    })
  }

  guard()
  check(typeof snapshot === 'string' && snapshot.length > 0 && snapshot.length <= 256, '请刷新工作树列表后再操作。')
  if (action === 'wtCreate') {
    check(validName(name), nameRule)
    check(!reserved(name), '该分支名在 Windows 上不可用作目录名。')
  } else {
    check(typeof value === 'string' && value.length > 0 && value.length <= 4096 && !value.includes('\0'), 'Invalid worktree')
  }

  const initial = await context(root, signal, true)
  const worktreeDir = baseDirectory(initial.mainRoot, requestedDirectory)
  const lockPaths = [initial.cwd, initial.mainRoot]
  if (action === 'wtCreate') lockPaths.push(`${worktreeDir}${sep}${name}`)
  else lockPaths.push(value)

  return enqueue(initial.commonDir, () => withGitLocks([...new Set(lockPaths)], async () => {
    signal?.throwIfAborted()
    guard()
    const ctx = await context(root, signal, true)
    check(same(ctx.commonDir, initial.commonDir), stale)
    const directory = baseDirectory(ctx.mainRoot, requestedDirectory)
    check(same(directory, worktreeDir), stale)
    const fresh = await buildList(ctx, directory, true, false, bound, signal)
    check(fresh.snapshot === snapshot, stale)

    if (action === 'wtCreate') {
      const baseExists = await inspectBase(ctx, fresh, directory, signal)
      const target = `${directory}${sep}${name}`
      check(!(await info(target)), '目标目录已存在，不能覆盖。')
      const ref = `refs/heads/${name}`
      const format = await gitRaw(ctx.mainRoot, ['check-ref-format', ref], signal)
      check(format.code === 0, nameRule)
      const branch = await gitRaw(ctx.mainRoot, ['show-ref', '--verify', '--quiet', ref], signal)
      check(branch.code !== 0, '分支已存在，不能覆盖。')
      const currentTree = fresh.trees.find(t => t.current)
      check(currentTree && isHash(currentTree.head), '当前仓库还没有可用的提交。')
      const head = await gitRaw(ctx.cwd, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], signal)
      check(head.code === 0 && isHash(head.out.trim()) && head.out.trim() === currentTree.head, stale)
      if (!baseExists) {
        guard()
        await createBase(directory, signal)
        check(await inspectBase(ctx, fresh, directory, signal), directoryBase)
      }
      check(!(await info(target)), '目标目录已存在，不能覆盖。')
      guard()
      signal?.throwIfAborted()
      check(await inspectBase(ctx, fresh, directory, signal), directoryBase)
      guard()
      signal?.throwIfAborted()
      const added = await gitRaw(ctx.cwd, ['worktree', 'add', '-b', name, target, currentTree.head], signal, 120000)
      check(added.code === 0, failure(added, '创建工作树失败。'))
      return {}
    }

    const tree = fresh.trees.find(t => t.id === value)
    check(tree, '工作树不存在或已变化，请刷新后重试。')

    if (action === 'wtSwitch') {
      check(tree.canSwitch, tree.current ? '已处于当前工作树。' : tree.missing ? '工作树目录缺失或无效。' : '当前工作树不可切换。')
      check(typeof switchTo === 'function', '工作树切换不可用。')
      await assertOwned(ctx, tree, signal)
      guard()
      signal?.throwIfAborted()
      return { workspace: await switchTo(tree.path) }
    }

    if (action === 'wtRemove') {
      check(tree.canRemove, tree.removeReason || removeBlocked)
      await assertOwned(ctx, tree, signal)
      await removableCheck(tree.path, signal)
      guard(tree.path)
      signal?.throwIfAborted()
      const removed = await gitRaw(ctx.mainRoot, ['worktree', 'remove', tree.path], signal, 120000)
      check(removed.code === 0, failure(removed, '移除工作树失败。'))
      return {}
    }

    // wtTransfer
    check(tree.canTransfer, tree.transferReason || transferBlocked)
    const main = fresh.trees.find(t => t.main)
    check(main && !main.missing && main.path, '主工作树不可用。')
    await assertOwned(ctx, tree, signal)
    await assertOwned(ctx, main, signal)
    check(isHash(tree.head), '缺少可移交的提交。')
    const branch = main.branch
    check(typeof branch === 'string' && branch && !branch.includes('=') && !/[\r\n\0]/.test(branch), '主工作树分支名不受支持。')
    guard(main.path, tree.path)
    signal?.throwIfAborted()
    // Clear branch.<name>.mergeOptions so user config cannot inject squash/no-ff.
    const merged = await gitRaw(ctx.mainRoot, ['-c', `branch.${branch}.mergeOptions=`, 'merge', '--ff-only', '--no-overwrite-ignore', '--no-edit', '--no-autostash', tree.head], signal, 120000)
    check(merged.code === 0, failure(merged, '移交失败。'))
    const after = await gitRaw(ctx.mainRoot, ['rev-parse', '--verify', 'HEAD^{commit}'], signal)
    check(after.code === 0 && after.out.trim() === tree.head, '移交后主工作树状态与预期不符，请检查。')
    return {}
  }))
}
