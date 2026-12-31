import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, realpath, mkdir, rm, writeFile, readFile, stat, symlink, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, basename, sep, parse as parsePath } from 'node:path'
import { worktrees } from './worktrees.js'

const full = { full: true, bound: () => 0, guard: () => {}, switchTo: async path => path }

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000,
    env: { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0' },
  }).trim()
}

async function fixture(t) {
  const parent = await realpath(tmpdir())
  const temp = await mkdtemp(join(parent, 'branchlight-wt-'))
  t.after(async () => {
    assert.equal(dirname(await realpath(temp)), parent)
    assert.ok(basename(temp).startsWith('branchlight-wt-'))
    await rm(temp, { recursive: true, force: true, maxRetries: 5 })
  })
  const main = join(temp, 'repo')
  await mkdir(main)
  git(main, 'init', '-q', '-b', 'main')
  git(main, 'config', 'user.name', 'Test User')
  git(main, 'config', 'user.email', 'test@example.invalid')
  git(main, 'config', 'commit.gpgsign', 'false')
  git(main, 'config', 'core.autocrlf', 'false')
  await writeFile(join(main, '.gitignore'), 'ignored.txt\nignored-dir/\n')
  await writeFile(join(main, 'a.txt'), 'base\n')
  git(main, 'add', '.gitignore', 'a.txt')
  git(main, 'commit', '-q', '-m', 'base')
  return { temp, main, head: git(main, 'rev-parse', 'HEAD') }
}

const call = (root, request, over = {}) => worktrees(root, request, { ...full, ...over })
const list = async (root, over = {}) => call(root, { action: 'wtList' }, over)

async function create(root, name) {
  const before = await list(root)
  const result = await call(root, { action: 'wtCreate', name, snapshot: before.snapshot })
  assert.deepEqual(result, {})
  const after = await list(root)
  return after.trees.find(tree => tree.branch === name)
}

const exists = path => stat(path).then(() => true, () => false)

test('lists the main tree and creates a branch at current HEAD without switching or overwriting', async t => {
  const { main, head } = await fixture(t)
  const initial = await list(main)
  assert.equal(initial.full, true)
  assert.equal(initial.createPrefix, `${main}.worktrees${sep}`)
  assert.equal(typeof initial.snapshot, 'string')
  assert.equal(initial.trees.length, 1)
  assert.deepEqual(initial.trees[0], {
    id: main, path: main, branch: 'main', head, main: true, current: true, locked: false, missing: false,
    dirty: false, bound: 0, canSwitch: false, canRemove: false, canTransfer: false,
    removeReason: '不能移除主工作树。', transferReason: '主工作树无需移交。', bytes: 0, partial: false, ahead: 0,
  })

  for (const name of ['', 'A', '1abc', 'a_b', 'a/b', 'a b', '-a', 'a'.repeat(49), null, undefined, 7, 'é', 'a\0b']) {
    await assert.rejects(call(main, { action: 'wtCreate', name, snapshot: initial.snapshot }), /分支名格式不正确/)
  }
  if (process.platform === 'win32') await assert.rejects(call(main, { action: 'wtCreate', name: 'con', snapshot: initial.snapshot }), /Windows/)

  // A pre-existing non-directory prefix is never removed or replaced.
  await writeFile(`${main}.worktrees`, 'not a directory')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'blocked-prefix', snapshot: initial.snapshot }), /专属目录/)
  assert.equal(await readFile(`${main}.worktrees`, 'utf8'), 'not a directory')
  await rm(`${main}.worktrees`)

  const created = await create(main, 'feature-one')
  assert.equal(created.path, `${main}.worktrees${sep}feature-one`)
  assert.equal(created.id, created.path)
  assert.equal(created.branch, 'feature-one')
  assert.equal(created.head, head)
  assert.equal(created.main, false)
  assert.equal(created.current, false)
  assert.equal(created.canSwitch, true)
  assert.equal(created.canRemove, true)
  assert.equal(created.removeReason, '')
  assert.equal(created.canTransfer, false)
  assert.equal(created.transferReason, '没有可移交的新提交。')
  assert.equal(created.ahead, 0)
  assert.equal(git(main, 'branch', '--show-current'), 'main')
  assert.equal(git(main, 'rev-parse', 'HEAD'), head)
  assert.equal(git(created.path, 'branch', '--show-current'), 'feature-one')

  // Existing branch, existing target and stale snapshots are never overwritten.
  git(main, 'branch', 'taken')
  const second = await list(main)
  await assert.rejects(call(main, { action: 'wtCreate', name: 'taken', snapshot: second.snapshot }), /分支已存在/)
  await mkdir(join(`${main}.worktrees`, 'blocked'))
  await assert.rejects(call(main, { action: 'wtCreate', name: 'blocked', snapshot: second.snapshot }), /目标目录已存在/)
  assert.equal(await exists(join(`${main}.worktrees`, 'blocked', 'a.txt')), false)
  assert.throws(() => git(main, 'rev-parse', '--verify', 'refs/heads/blocked'))
  await assert.rejects(call(main, { action: 'wtCreate', name: 'feature-one', snapshot: initial.snapshot }), /工作树状态发生变化/)
  await assert.rejects(call(main, { action: 'wtCreate', name: 'other', snapshot: initial.snapshot }), /工作树状态发生变化/)
  await assert.rejects(call(main, { action: 'wtCreate', name: 'guarded', snapshot: second.snapshot }, { guard: () => { throw Error('read only') } }), /read only/)
  await assert.rejects(call(main, { action: 'wtCreate', name: 'aborted', snapshot: second.snapshot }, { signal: AbortSignal.abort() }), { name: 'AbortError' })
  await assert.rejects(call(main, { action: 'wtCreate', name: 'x', snapshot: null }), /请刷新/)
  assert.equal(await exists(join(`${main}.worktrees`, 'guarded')), false)
  assert.equal(await exists(join(`${main}.worktrees`, 'aborted')), false)

  // Creating from a linked worktree uses that worktree's HEAD and leaves it checked out.
  const fromLinked = await create(created.path, 'from-linked')
  assert.equal(fromLinked.head, head)
  assert.equal(git(created.path, 'branch', '--show-current'), 'feature-one')
  assert.equal(git(fromLinked.path, 'branch', '--show-current'), 'from-linked')
})

test('reports dirty, ignored, locked, detached, missing, ahead and bound states', async t => {
  const { main, temp } = await fixture(t)
  const work = await create(main, 'work')
  const wt = work.path

  await writeFile(join(wt, 'a.txt'), 'changed\n')
  let tree = (await list(main)).trees.find(x => x.path === wt)
  assert.equal(tree.dirty, true)
  assert.equal(tree.canRemove, false)
  assert.match(tree.removeReason, /未提交/)
  assert.equal(tree.canTransfer, false)
  assert.match(tree.transferReason, /源工作树有未提交/)
  assert.equal(tree.canSwitch, true)
  git(wt, 'checkout', '--', 'a.txt')

  await writeFile(join(wt, 'untracked.txt'), 'u\n')
  tree = (await list(main)).trees.find(x => x.path === wt)
  assert.equal(tree.dirty, true)
  assert.equal(tree.canRemove, false)
  await rm(join(wt, 'untracked.txt'))

  await writeFile(join(wt, 'ignored.txt'), 'ignored\n')
  tree = (await list(main)).trees.find(x => x.path === wt)
  assert.equal(tree.dirty, false)
  assert.equal(tree.canRemove, false)
  assert.match(tree.removeReason, /忽略/)
  assert.equal(tree.canSwitch, true)

  await writeFile(join(wt, 'a.txt'), 'work one\n')
  git(wt, 'add', 'a.txt')
  git(wt, 'commit', '-q', '-m', 'one')
  git(wt, 'commit', '-q', '--allow-empty', '-m', 'two')
  tree = (await list(main)).trees.find(x => x.path === wt)
  assert.equal(tree.ahead, 2)
  assert.equal(tree.canTransfer, true, 'ignored files do not block transfer')
  assert.equal(tree.transferReason, '')
  assert.equal(tree.canRemove, false)
  await rm(join(wt, 'ignored.txt'))

  git(main, 'worktree', 'lock', '--reason', 'held', wt)
  tree = (await list(main)).trees.find(x => x.path === wt)
  assert.equal(tree.locked, true)
  assert.equal(tree.canRemove, false)
  assert.match(tree.removeReason, /锁定/)
  git(main, 'worktree', 'unlock', wt)

  const gitDir = git(wt, 'rev-parse', '--absolute-git-dir')
  await writeFile(join(gitDir, 'MERGE_HEAD'), `${git(main, 'rev-parse', 'HEAD')}\n`)
  tree = (await list(main)).trees.find(x => x.path === wt)
  assert.equal(tree.canRemove, false)
  assert.match(tree.removeReason, /未完成/)
  assert.equal(tree.canTransfer, false)
  assert.match(tree.transferReason, /源工作树有未完成/)
  await rm(join(gitDir, 'MERGE_HEAD'))

  const detached = join(`${main}.worktrees`, 'detached')
  git(main, 'worktree', 'add', '--detach', detached, 'HEAD')
  let all = await list(main)
  const det = all.trees.find(x => x.path === detached)
  assert.equal(det.branch, '')
  assert.equal(det.main, false)
  assert.equal(det.canSwitch, true)
  assert.equal(det.canRemove, false)
  assert.match(det.removeReason, /分离头指针/)

  const boundList = await list(main, { bound: path => path === wt ? 2 : 0 })
  assert.equal(boundList.trees.find(x => x.path === wt).bound, 2)
  assert.equal(boundList.trees.find(x => x.path === wt).canRemove, false)
  assert.match(boundList.trees.find(x => x.path === wt).removeReason, /绑定/)

  // A missing or tampered linked checkout is never operable.
  await rm(join(`${main}.worktrees`, 'work'), { recursive: true, force: true })
  all = await list(main)
  const gone = all.trees.find(x => x.path === wt)
  assert.equal(gone.missing, true)
  assert.equal(gone.canSwitch, false)
  assert.equal(gone.canRemove, false)
  assert.equal(gone.canTransfer, false)
  assert.match(gone.removeReason, /缺失/)
  await assert.rejects(call(main, { action: 'wtSwitch', value: wt, snapshot: all.snapshot }), /缺失/)
  assert.equal(await exists(wt), false)
})

test('switching calls switchTo with the verified target and rejects forgery or stale state', async t => {
  const { main, temp } = await fixture(t)
  const work = await create(main, 'switch-me')
  const other = await create(main, 'second')
  const before = await list(main)
  const calls = []
  const result = await call(main, { action: 'wtSwitch', value: work.id, snapshot: before.snapshot }, {
    switchTo: async path => { calls.push(path); return path },
  })
  assert.deepEqual(result, { workspace: work.path })
  assert.deepEqual(calls, [work.path])

  const currentMain = before.trees.find(x => x.main)
  await assert.rejects(call(main, { action: 'wtSwitch', value: currentMain.id, snapshot: before.snapshot }), /已处于当前/)
  await assert.rejects(call(main, { action: 'wtSwitch', value: main, snapshot: before.snapshot }), /已处于当前/)
  await assert.rejects(call(main, { action: 'wtSwitch', value: join(temp, 'other'), snapshot: before.snapshot }), /不存在/)
  await assert.rejects(call(main, { action: 'wtSwitch', value: '..', snapshot: before.snapshot }), /不存在/)
  await assert.rejects(call(main, { action: 'wtSwitch', value: work.id, snapshot: 'stale' }), /工作树状态发生变化/)
  await assert.rejects(call(main, { action: 'wtSwitch', value: work.id, snapshot: before.snapshot }, {
    guard: () => { throw Error('session busy') }, switchTo: async () => { throw Error('should not switch') },
  }), /session busy/)

  // Another commit in a different worktree invalidates the old snapshot.
  git(other.path, 'commit', '-q', '--allow-empty', '-m', 'advance')
  await assert.rejects(call(main, { action: 'wtSwitch', value: work.id, snapshot: before.snapshot }, {
    switchTo: async () => { throw Error('should not switch') },
  }), /工作树状态发生变化/)

  // Switching back to the main tree from a linked checkout is allowed.
  const linkedView = await list(work.path)
  const mainTree = linkedView.trees.find(x => x.main)
  const fromLinked = await call(work.path, { action: 'wtSwitch', value: mainTree.id, snapshot: linkedView.snapshot }, { switchTo: async p => p })
  assert.deepEqual(fromLinked, { workspace: main })
  assert.equal(linkedView.trees.find(x => x.current).path, work.path)
  assert.equal(mainTree.current, false)
})

test('removal refuses protected trees and keeps the branch when it succeeds', async t => {
  const { main, temp } = await fixture(t)
  const work = await create(main, 'remove-me')
  const wt = work.path

  const before = await list(main)
  const mainTree = before.trees.find(x => x.main)
  await assert.rejects(call(main, { action: 'wtRemove', value: mainTree.id, snapshot: before.snapshot }), /不能移除主工作树/)
  await assert.rejects(call(main, { action: 'wtRemove', value: join(temp, 'forged'), snapshot: before.snapshot }), /不存在/)

  // Current linked worktree cannot be removed from itself.
  const linked = await list(wt)
  await assert.rejects(call(wt, { action: 'wtRemove', value: work.id, snapshot: linked.snapshot }), /当前会话/)

  // Dirty tracked, untracked and ignored files each block removal.
  await writeFile(join(wt, 'a.txt'), 'dirty\n')
  let snap = (await list(main)).snapshot
  await assert.rejects(call(main, { action: 'wtRemove', value: work.id, snapshot: snap }), /未提交/)
  git(wt, 'checkout', '--', 'a.txt')
  await writeFile(join(wt, 'new.txt'), 'new\n')
  snap = (await list(main)).snapshot
  await assert.rejects(call(main, { action: 'wtRemove', value: work.id, snapshot: snap }), /未提交/)
  await rm(join(wt, 'new.txt'))
  await writeFile(join(wt, 'ignored.txt'), 'ignored\n')
  snap = (await list(main)).snapshot
  await assert.rejects(call(main, { action: 'wtRemove', value: work.id, snapshot: snap }), /忽略/)
  await rm(join(wt, 'ignored.txt'))

  // Stale snapshot, bound sessions and the pre-write guard(target) stop removal.
  const clean = await list(main)
  await writeFile(join(wt, 'a.txt'), 'changed\n')
  await assert.rejects(call(main, { action: 'wtRemove', value: work.id, snapshot: clean.snapshot }), /工作树状态发生变化/)
  git(wt, 'checkout', '--', 'a.txt')
  const boundView = await list(main, { bound: p => p === wt ? 1 : 0 })
  await assert.rejects(call(main, { action: 'wtRemove', value: work.id, snapshot: boundView.snapshot }, { bound: p => p === wt ? 1 : 0 }), /绑定/)
  const guarded = await list(main)
  const guardArgs = []
  await assert.rejects(call(main, { action: 'wtRemove', value: work.id, snapshot: guarded.snapshot }, {
    guard: (...args) => { guardArgs.push(args); if (args[0] === wt) throw Error('session is running') },
  }), /session is running/)
  assert.ok(guardArgs.some(args => args[0] === wt))
  assert.equal(await exists(wt), true)

  // Hidden index flags block removal even when status looks clean.
  await writeFile(join(wt, 'a.txt'), 'hidden change\n')
  await writeFile(join(wt, '.gitignore'), 'hidden change\n')
  git(wt, 'update-index', '--assume-unchanged', 'a.txt')
  git(wt, 'update-index', '--skip-worktree', '.gitignore')
  const hidden = await list(main)
  assert.equal(hidden.trees.find(x => x.path === wt).dirty, false)
  await assert.rejects(call(main, { action: 'wtRemove', value: work.id, snapshot: hidden.snapshot }), /隐藏的索引标记/)
  assert.equal(await exists(wt), true)
  git(wt, 'update-index', '--no-assume-unchanged', 'a.txt')
  git(wt, 'update-index', '--no-skip-worktree', '.gitignore')
  git(wt, 'checkout', '--', 'a.txt', '.gitignore')

  // Clean removal keeps the branch and its commits.
  const head = git(wt, 'rev-parse', 'HEAD')
  const final = await list(main)
  assert.deepEqual(await call(main, { action: 'wtRemove', value: work.id, snapshot: final.snapshot }), {})
  assert.equal(await exists(wt), false)
  assert.equal(git(main, 'rev-parse', 'refs/heads/remove-me'), head)
  const remaining = await list(main)
  assert.equal(remaining.trees.some(x => x.path === wt), false)
  assert.equal(remaining.trees.length, 1)
})

test('transfer fast-forwards the main branch, keeps the worktree and refuses non-fast-forward or dirty states', async t => {
  const { main } = await fixture(t)
  const work = await create(main, 'work')
  const wt = work.path
  await writeFile(join(wt, 'a.txt'), 'from work\n')
  git(wt, 'add', 'a.txt')
  git(wt, 'commit', '-q', '-m', 'work commit')
  const workHead = git(wt, 'rev-parse', 'HEAD')
  assert.equal(git(main, 'rev-parse', 'HEAD'), (await list(main)).trees.find(x => x.main).head)

  // Dirty source or main tree blocks transfer.
  await writeFile(join(wt, 'a.txt'), 'dirty\n')
  let view = await list(main)
  assert.equal(view.trees.find(x => x.path === wt).canTransfer, false)
  assert.match(view.trees.find(x => x.path === wt).transferReason, /源工作树/)
  await assert.rejects(call(main, { action: 'wtTransfer', value: work.id, snapshot: view.snapshot }), /源工作树/)
  git(wt, 'checkout', '--', 'a.txt')

  await writeFile(join(main, 'a.txt'), 'main dirty\n')
  view = await list(main)
  assert.equal(view.trees.find(x => x.path === wt).canTransfer, false)
  assert.match(view.trees.find(x => x.path === wt).transferReason, /主工作树/)
  await assert.rejects(call(main, { action: 'wtTransfer', value: work.id, snapshot: view.snapshot }), /主工作树/)
  assert.equal(git(main, 'rev-parse', 'HEAD'), view.trees.find(x => x.main).head)
  assert.equal(await readFile(join(main, 'a.txt'), 'utf8'), 'main dirty\n')
  git(main, 'checkout', '--', 'a.txt')

  // Stale snapshot and the pre-write guard(main, source) block transfer.
  const staleSnap = view.snapshot
  const fresh = await list(main)
  await writeFile(join(wt, 'a.txt'), 'dirty2\n')
  await assert.rejects(call(main, { action: 'wtTransfer', value: work.id, snapshot: staleSnap }), /工作树状态发生变化|源工作树/)
  git(wt, 'checkout', '--', 'a.txt')
  const guardArgs = []
  const ready = await list(main)
  assert.equal(ready.trees.find(x => x.path === wt).canTransfer, true)
  await assert.rejects(call(main, { action: 'wtTransfer', value: work.id, snapshot: ready.snapshot }, {
    guard: (...args) => { guardArgs.push(args); if (args.length === 2) throw Error('busy session') },
  }), /busy session/)
  assert.ok(guardArgs.some(args => args.length === 2 && args[0] === main && args[1] === wt))
  assert.equal(git(main, 'rev-parse', 'HEAD'), (await list(main)).trees.find(x => x.main).head)

  // Successful fast-forward: main advances, ignored files in main survive, worktree and branch remain.
  await writeFile(join(main, 'ignored.txt'), 'local secret\n')
  const go = await list(main)
  const target = go.trees.find(x => x.path === wt)
  assert.equal(target.dirty, false)
  assert.equal(target.canTransfer, true)
  assert.deepEqual(await call(main, { action: 'wtTransfer', value: work.id, snapshot: go.snapshot }), {})
  assert.equal(git(main, 'rev-parse', 'HEAD'), workHead)
  assert.equal(git(main, 'branch', '--show-current'), 'main')
  assert.equal(await readFile(join(main, 'a.txt'), 'utf8'), 'from work\n')
  assert.equal(await readFile(join(main, 'ignored.txt'), 'utf8'), 'local secret\n')
  assert.equal(await exists(wt), true)
  assert.equal(git(main, 'rev-parse', 'refs/heads/work'), workHead)
  assert.equal(git(wt, 'branch', '--show-current'), 'work')
  assert.equal(await exists(join(wt, 'ignored.txt')), false)
  const after = await list(main)
  assert.equal(after.trees.find(x => x.path === wt).ahead, 0)
  assert.equal(after.trees.find(x => x.path === wt).canTransfer, false)
  assert.match(after.trees.find(x => x.path === wt).transferReason, /没有可移交/)

  // Diverged main cannot be fast-forwarded, and detached main is refused.
  await writeFile(join(wt, 'b.txt'), 'b\n')
  git(wt, 'add', 'b.txt')
  git(wt, 'commit', '-q', '-m', 'diverge work')
  await writeFile(join(main, 'c.txt'), 'c\n')
  git(main, 'add', 'c.txt')
  git(main, 'commit', '-q', '-m', 'diverge main')
  const mainHead = git(main, 'rev-parse', 'HEAD')
  view = await list(main)
  assert.equal(view.trees.find(x => x.path === wt).canTransfer, false)
  assert.match(view.trees.find(x => x.path === wt).transferReason, /无法快进/)
  await assert.rejects(call(main, { action: 'wtTransfer', value: work.id, snapshot: view.snapshot }), /无法快进/)
  assert.equal(git(main, 'rev-parse', 'HEAD'), mainHead)

  git(main, 'checkout', '-q', '--detach', 'HEAD')
  view = await list(main)
  assert.equal(view.trees.find(x => x.main).branch, '')
  assert.equal(view.trees.find(x => x.path === wt).canTransfer, false)
  assert.match(view.trees.find(x => x.path === wt).transferReason, /不在分支/)
  await assert.rejects(call(main, { action: 'wtTransfer', value: work.id, snapshot: view.snapshot }), /不在分支/)
  git(main, 'checkout', '-q', 'main')
})

test('transfer protects ignored files on the main tree and allows ignored files in the source tree', async t => {
  const { main } = await fixture(t)
  const work = await create(main, 'ignored-src')
  const wt = work.path
  await writeFile(join(wt, 'ignored.txt'), 'from worktree\n')
  await writeFile(join(wt, 'a.txt'), 'work again\n')
  git(wt, 'add', 'a.txt')
  git(wt, 'commit', '-q', '-m', 'source commit')
  const sourceHead = git(wt, 'rev-parse', 'HEAD')
  await writeFile(join(main, 'ignored.txt'), 'keep me\n')
  // User merge options must not turn the fast-forward into a squash.
  git(main, 'config', 'branch.main.mergeOptions', '--squash')
  let view = await list(main)
  assert.equal(view.trees.find(x => x.path === wt).canTransfer, true)
  assert.deepEqual(await call(main, { action: 'wtTransfer', value: work.id, snapshot: view.snapshot }), {})
  assert.equal(git(main, 'rev-parse', 'HEAD'), sourceHead)
  assert.equal(git(main, 'status', '--porcelain'), '')
  assert.equal(await readFile(join(main, 'ignored.txt'), 'utf8'), 'keep me\n')
  assert.equal(await readFile(join(wt, 'ignored.txt'), 'utf8'), 'from worktree\n')
  assert.equal(await exists(join(main, 'ignored.txt')) && (await readFile(join(main, 'ignored.txt'), 'utf8')) === 'from worktree\n', false)

  // An incoming tracked file that collides with an ignored untracked file on main must not overwrite it.
  const second = await create(main, 'collide')
  await writeFile(join(second.path, 'ignored.txt'), 'incoming\n')
  git(second.path, 'add', '-f', 'ignored.txt')
  git(second.path, 'commit', '-q', '-m', 'track ignored file')
  const secondHead = git(second.path, 'rev-parse', 'HEAD')
  const before = git(main, 'rev-parse', 'HEAD')
  view = await list(main)
  assert.equal(view.trees.find(x => x.path === second.path).dirty, false)
  assert.equal(view.trees.find(x => x.path === second.path).canTransfer, true)
  await assert.rejects(call(main, { action: 'wtTransfer', value: second.id, snapshot: view.snapshot }))
  assert.equal(git(main, 'rev-parse', 'HEAD'), before)
  assert.equal(await readFile(join(main, 'ignored.txt'), 'utf8'), 'keep me\n')
  assert.equal(git(main, 'rev-parse', 'refs/heads/collide'), secondHead)
})

test('wtScan measures bounded sizes without changing snapshots and skips links and .git', async t => {
  const { main, temp } = await fixture(t)
  const work = await create(main, 'scan')
  const wt = work.path
  await writeFile(join(wt, 'extra.bin'), Buffer.alloc(200, 1))
  await writeFile(join(wt, 'ignored.txt'), '1234567')
  const outside = join(temp, 'outside')
  await mkdir(outside)
  await writeFile(join(outside, 'big.bin'), Buffer.alloc(4096, 2))
  await symlink(outside, join(wt, 'linked-outside'), 'junction')

  const plain = await list(main)
  const scanned = await call(main, { action: 'wtScan' })
  assert.equal(scanned.snapshot, plain.snapshot)
  assert.equal(scanned.full, true)
  for (const tree of plain.trees) {
    assert.equal(tree.bytes, 0)
    assert.equal(tree.partial, false)
  }
  const expected = (await stat(join(wt, 'a.txt'))).size + (await stat(join(wt, '.gitignore'))).size + 200 + 7
  const measured = scanned.trees.find(x => x.path === wt)
  assert.equal(measured.bytes, expected)
  assert.equal(measured.partial, false)
  const mainMeasured = scanned.trees.find(x => x.main)
  assert.equal(mainMeasured.partial, false)
  assert.ok(mainMeasured.bytes >= (await stat(join(main, 'a.txt'))).size)
  // The main tree's scan does not walk into the sibling .worktrees directory.
  assert.ok(mainMeasured.bytes < 4096)

  // Snapshots from wtScan still authorize writes.
  const created = await call(main, { action: 'wtCreate', name: 'after-scan', snapshot: scanned.snapshot })
  assert.deepEqual(created, {})

  // A deep tree past the bounded depth is reported as partial.
  const deep = join(`${main}.worktrees`, 'deep')
  git(main, 'worktree', 'add', '-b', 'deep', deep, 'HEAD')
  let dir = deep
  for (let i = 0; i < 66; i++) { dir = join(dir, 'd'); await mkdir(dir) }
  await writeFile(join(dir, 'too-deep.bin'), Buffer.alloc(100, 3))
  const again = await call(main, { action: 'wtScan' })
  const deepTree = again.trees.find(x => x.path === deep)
  assert.equal(deepTree.partial, true)
  assert.equal(deepTree.bytes, (await stat(join(deep, 'a.txt'))).size + (await stat(join(deep, '.gitignore'))).size)
})

test('read-only mode only lists registered trees without probing external directories', async t => {
  const { main } = await fixture(t)
  const work = await create(main, 'linked')
  const wt = work.path
  const readOnly = { full: false, bound: () => 0 }

  let view = await list(main, readOnly)
  assert.equal(view.full, false)
  assert.equal(view.trees.length, 2)
  const linked = view.trees.find(x => x.path === wt)
  assert.equal(linked.dirty, false)
  assert.equal(linked.canSwitch, false)
  assert.equal(linked.canRemove, false)
  assert.equal(linked.canTransfer, false)
  assert.match(linked.removeReason, /完全访问/)
  assert.match(linked.transferReason, /完全访问/)
  assert.equal(linked.bytes, 0)
  assert.equal(linked.partial, false)
  assert.equal(linked.main, false)
  assert.equal(linked.current, false)
  assert.equal(view.trees.find(x => x.main).current, true)

  // Listing a linked root works and marks it current.
  const linkedView = await list(wt, readOnly)
  assert.equal(linkedView.trees.find(x => x.path === wt).current, true)
  assert.equal(linkedView.trees.find(x => x.main).current, false)
  assert.equal(linkedView.trees.find(x => x.main).main, true)

  // Deleting the external directory must not be observed or probed in read-only mode.
  await rm(wt, { recursive: true, force: true })
  view = await list(main, readOnly)
  assert.equal(view.trees.length, 2)
  const state = view.trees.find(x => x.path === wt)
  assert.equal(state.missing, false)
  assert.equal(state.canRemove, false)

  for (const request of [
    { action: 'wtScan' },
    { action: 'wtCreate', name: 'blocked', snapshot: view.snapshot },
    { action: 'wtSwitch', value: view.trees[0].id, snapshot: view.snapshot },
    { action: 'wtRemove', value: view.trees[0].id, snapshot: view.snapshot },
    { action: 'wtTransfer', value: view.trees[0].id, snapshot: view.snapshot },
  ]) {
    await assert.rejects(call(main, request, { ...readOnly, signal: undefined }), /完全访问/)
  }
  assert.equal(await exists(join(`${main}.worktrees`, 'blocked')), false)
})

test('rejects forged or tampered worktree metadata and serializes writes per common dir', async t => {
  const { main, temp } = await fixture(t)
  const work = await create(main, 'tamper')
  const wt = work.path
  await rm(join(wt, '.git'))
  await writeFile(join(wt, '.git'), `gitdir: ${join(temp, 'elsewhere', '.git', 'worktrees', 'x')}\n`)
  let view = await list(main)
  let tree = view.trees.find(x => x.path === wt)
  assert.equal(tree.missing, true)
  assert.equal(tree.canSwitch, false)
  assert.equal(tree.canRemove, false)
  assert.equal(tree.canTransfer, false)
  await assert.rejects(call(main, { action: 'wtSwitch', value: wt, snapshot: view.snapshot }), /缺失|归属/)
  await assert.rejects(call(main, { action: 'wtRemove', value: wt, snapshot: view.snapshot }), /缺失|归属/)
  await assert.rejects(call(main, { action: 'wtTransfer', value: wt, snapshot: view.snapshot }), /缺失|归属/)
  assert.equal(await exists(wt), true)

  // Values from another repository or arbitrary paths are never accepted as ids.
  const second = join(temp, 'repo2')
  await mkdir(second)
  git(second, 'init', '-q', '-b', 'main')
  git(second, 'config', 'user.name', 'Test User')
  git(second, 'config', 'user.email', 'test@example.invalid')
  await writeFile(join(second, 'x.txt'), 'x\n')
  git(second, 'add', 'x.txt')
  git(second, 'commit', '-q', '-m', 'other')
  view = await list(main)
  for (const bad of [second, join(second, 'x.txt'), join(temp, 'repo.worktrees')]) {
    await assert.rejects(call(main, { action: 'wtRemove', value: bad, snapshot: view.snapshot }), /不存在/)
    await assert.rejects(call(main, { action: 'wtTransfer', value: bad, snapshot: view.snapshot }), /不存在/)
    await assert.rejects(call(main, { action: 'wtSwitch', value: bad, snapshot: view.snapshot }), /不存在/)
  }

  // Concurrent creates with one snapshot serialize: exactly one wins, the other is stale.
  const base = await list(main)
  const results = await Promise.allSettled([
    call(main, { action: 'wtCreate', name: 'race-a', snapshot: base.snapshot }),
    call(main, { action: 'wtCreate', name: 'race-b', snapshot: base.snapshot }),
  ])
  const fulfilled = results.filter(r => r.status === 'fulfilled')
  const rejected = results.filter(r => r.status === 'rejected')
  assert.equal(fulfilled.length, 1)
  assert.equal(rejected.length, 1)
  assert.match(rejected[0].reason.message, /工作树状态发生变化/)
  const after = await list(main)
  assert.equal(after.trees.filter(x => x.path.startsWith(`${main}.worktrees`)).length, 2)
  const dirs = (await readdir(`${main}.worktrees`)).sort()
  assert.equal(dirs.length, 2)
  assert.ok(dirs.includes('tamper'))
  assert.equal(dirs.filter(name => name.startsWith('race-')).length, 1)
})

test('custom absolute worktree directory is returned as createPrefix without probing and used for creation', async t => {
  const { main, temp, head } = await fixture(t)
  const custom = join(temp, 'custom-trees')
  const plain = await list(main)
  const customView = await call(main, { action: 'wtList', directory: custom })
  assert.equal(plain.createPrefix, `${main}.worktrees${sep}`)
  assert.equal(customView.createPrefix, `${custom}${sep}`)
  assert.equal(customView.snapshot, plain.snapshot, 'snapshot must not include directory or createPrefix')
  assert.equal(await exists(custom), false, 'listing does not create the custom directory')

  // An empty directory keeps the default sibling prefix; trailing separators normalize.
  assert.equal((await call(main, { action: 'wtList', directory: '' })).createPrefix, `${main}.worktrees${sep}`)
  assert.equal((await call(main, { action: 'wtList', directory: `${custom}${sep}` })).createPrefix, `${custom}${sep}`)

  // Listing never probes a custom directory, even when its parent is a file or access is read-only.
  const blocker = join(temp, 'not-a-directory')
  await writeFile(blocker, 'keep\n')
  const unprobed = join(blocker, 'nested')
  const readOnly = { full: false, bound: () => 0 }
  const readOnlyView = await call(main, { action: 'wtList', directory: unprobed }, readOnly)
  assert.equal(readOnlyView.full, false)
  assert.equal(readOnlyView.createPrefix, `${unprobed}${sep}`)
  const scanned = await call(main, { action: 'wtScan', directory: custom })
  assert.equal(scanned.createPrefix, `${custom}${sep}`)
  assert.equal(scanned.snapshot, plain.snapshot)
  assert.equal(scanned.full, true)
  assert.equal(await exists(custom), false, 'wtScan does not probe or create the custom directory')

  // wtCreate uses the requested directory, keeps the branch and the main checkout intact.
  assert.deepEqual(await call(main, { action: 'wtCreate', name: 'custom-one', snapshot: customView.snapshot, directory: custom }), {})
  const target = `${custom}${sep}custom-one`
  assert.equal(await exists(target), true)
  assert.equal(git(main, 'branch', '--show-current'), 'main')
  assert.equal(git(main, 'rev-parse', 'HEAD'), head)
  assert.equal(git(main, 'rev-parse', 'refs/heads/custom-one'), head)
  assert.equal(git(target, 'branch', '--show-current'), 'custom-one')
  const after = await call(main, { action: 'wtList', directory: custom })
  const created = after.trees.find(tree => tree.branch === 'custom-one')
  assert.equal(created.path, target)
  assert.equal(created.id, target)
  assert.equal(created.main, false)
  assert.equal(created.dirty, false)
  assert.equal(created.canSwitch, true)
  assert.equal(created.canRemove, true)
  assert.equal(after.createPrefix, `${custom}${sep}`)
  assert.equal(after.snapshot, (await list(main)).snapshot, 'snapshot stays independent of the directory')

  // A trailing separator on creation is resolved to the same directory.
  const secondBase = join(temp, 'custom-two')
  const secondView = await call(main, { action: 'wtList', directory: `${secondBase}${sep}` })
  assert.equal(secondView.createPrefix, `${secondBase}${sep}`)
  assert.deepEqual(await call(main, { action: 'wtCreate', name: 'custom-two', snapshot: secondView.snapshot, directory: `${secondBase}${sep}` }), {})
  assert.equal(await exists(join(secondBase, 'custom-two')), true)
  assert.equal(git(join(secondBase, 'custom-two'), 'branch', '--show-current'), 'custom-two')
})

test('custom worktree directory rejects invalid, overlapping, linked and occupied paths without overwriting', async t => {
  const { main, temp } = await fixture(t)
  const initial = await list(main)
  const custom = join(temp, 'custom-base')
  const safeSnapshot = initial.snapshot

  // Relative paths and filesystem roots are rejected for listing and creation.
  for (const directory of ['relative-trees', './relative', 'nested/../relative', '   ']) {
    await assert.rejects(call(main, { action: 'wtList', directory }), /绝对路径/)
    await assert.rejects(call(main, { action: 'wtCreate', name: 'bad-path', snapshot: safeSnapshot, directory }), /绝对路径/)
  }
  assert.equal(await exists(join(main, 'relative-trees')), false)
  assert.equal(await exists(join(process.cwd(), 'relative-trees')), false)
  const roots = process.platform === 'win32' ? [parsePath(temp).root, '/'] : ['/']
  for (const directory of roots) {
    await assert.rejects(call(main, { action: 'wtList', directory }), /根目录/)
    await assert.rejects(call(main, { action: 'wtCreate', name: 'bad-root', snapshot: safeSnapshot, directory }), /根目录/)
  }

  const linked = await create(main, 'linked')
  const before = await list(main)
  assert.equal(before.trees.some(tree => tree.path === linked.path), true)

  // The base may not equal or live inside the main, current or any registered worktree.
  const insideMain = join(main, 'inside-trees')
  for (const directory of [main, insideMain, linked.path, join(linked.path, 'inside-trees')]) {
    await assert.rejects(call(main, { action: 'wtCreate', name: 'inside', snapshot: before.snapshot, directory }), /不能等于或位于/)
  }
  if (process.platform === 'win32') {
    await assert.rejects(call(main, { action: 'wtCreate', name: 'inside', snapshot: before.snapshot, directory: insideMain.toUpperCase() }), /不能等于或位于/)
  }
  assert.equal(await exists(insideMain), false)
  assert.equal(await exists(join(linked.path, 'inside-trees')), false)

  // Parent must exist as a normal directory: files and symlinks are rejected.
  const parentFile = join(temp, 'parent-file')
  await writeFile(parentFile, 'unchanged\n')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'under-file', snapshot: before.snapshot, directory: join(parentFile, 'trees') }), /父目录/)
  assert.equal(await readFile(parentFile, 'utf8'), 'unchanged\n')

  const realParent = join(temp, 'real-parent')
  await mkdir(realParent)
  const linkParent = join(temp, 'link-parent')
  await symlink(realParent, linkParent, 'junction')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'under-link', snapshot: before.snapshot, directory: join(linkParent, 'trees') }), /父目录|符号链接/)
  assert.equal(await exists(join(realParent, 'trees')), false)

  // The base itself must be a real directory, never a file or symlink.
  const realBase = join(temp, 'real-base')
  await mkdir(realBase)
  const linkBase = join(temp, 'link-base')
  await symlink(realBase, linkBase, 'junction')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'under-base-link', snapshot: before.snapshot, directory: linkBase }), /专属目录|普通目录|符号链接/)
  assert.equal(await exists(join(realBase, 'under-base-link')), false)
  assert.deepEqual(await readdir(realBase), [])

  const baseFile = join(temp, 'base-file')
  await writeFile(baseFile, 'do not overwrite\n')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'file-base', snapshot: before.snapshot, directory: baseFile }), /专属目录|普通目录|符号链接/)
  assert.equal(await readFile(baseFile, 'utf8'), 'do not overwrite\n')

  // Existing target directories are never overwritten.
  const occupiedBase = join(temp, 'occupied-base')
  await mkdir(occupiedBase)
  const occupied = join(occupiedBase, 'taken')
  await mkdir(occupied)
  await writeFile(join(occupied, 'sentinel.txt'), 'keep\n')
  const occupiedView = await call(main, { action: 'wtList', directory: occupiedBase })
  await assert.rejects(call(main, { action: 'wtCreate', name: 'taken', snapshot: occupiedView.snapshot, directory: occupiedBase }), /目标目录已存在/)
  assert.equal(await readFile(join(occupied, 'sentinel.txt'), 'utf8'), 'keep\n')
  assert.throws(() => git(main, 'rev-parse', '--verify', 'refs/heads/taken'))

  // Existing branches fail before the custom directory is created or touched.
  git(main, 'branch', 'existing-branch')
  const branchView = await call(main, { action: 'wtList', directory: custom })
  await assert.rejects(call(main, { action: 'wtCreate', name: 'existing-branch', snapshot: branchView.snapshot, directory: custom }), /分支已存在/)
  assert.equal(await exists(custom), false)
  const keepBase = join(temp, 'keep-base')
  await mkdir(keepBase)
  await writeFile(join(keepBase, 'keep.txt'), 'keep\n')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'existing-branch', snapshot: branchView.snapshot, directory: keepBase }), /分支已存在/)
  assert.equal(await readFile(join(keepBase, 'keep.txt'), 'utf8'), 'keep\n')
  assert.deepEqual(await readdir(keepBase), ['keep.txt'])

  // Stale snapshots and guard failures happen before any custom directory is created.
  const staleBase = join(temp, 'stale-base')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'stale-one', snapshot: safeSnapshot, directory: staleBase }), /工作树状态发生变化/)
  assert.equal(await exists(staleBase), false)
  const guardBase = join(temp, 'guard-base')
  await assert.rejects(call(main, { action: 'wtCreate', name: 'guarded-one', snapshot: branchView.snapshot, directory: guardBase }, {
    guard: () => { throw Error('read only') },
  }), /read only/)
  assert.equal(await exists(guardBase), false)

  // The parent still exists and other pre-existing entries were not cleaned up.
  assert.equal(await exists(realParent), true)
  assert.equal(await exists(occupiedBase), true)
})
