import { operate } from './git.js'
import { repositories, resolveRepo, clone } from './repos.js'
import { identity } from './identity.js'
import { settingsActions, settings } from './settings/host.js'
import { draft } from './draft.js'
import { lastTurnChanges, lastTurnDiff } from './lastturn.js'
import { collab, COLLAB_ACTIONS } from './collab.js'
import { worktrees } from './worktrees.js'
import { reviewActions, runReview } from './review-host.js'
import { realpath, lstat } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

export const inject = ['connection', 'webServer', 'sessions', 'workingDirectory', 'sandboxPolicy', 'tools','agents','llm']

const endpoint = 'branchlight-git/operate'
const treeReads = ['wtList','wtScan']
const treeWrites = ['wtCreate','wtSwitch','wtRemove','wtTransfer']
const directoryActions = ['wtList','wtScan','wtCreate']
const reads = ['repositories','status','diff','branches','history','fileHistory','show','commitFiles','commitInfo','remoteList','branchDiff','lastTurnChanges','lastTurnDiff',...treeReads]
const sessionAccount = ['identity','identitySave']
const writes = ['stage','unstage','commit','switch','create','fetch','pull','push','checkDivergence','rebasePush','stash','pop','tag','pushTag','merge',
  'amend','reset','undoCommit','commitPush','stageHunk','discardHunk','revertCommit','rename','deleteBranch','deleteRemote','deleteTag','abortMerge','apply','drop','clear',
  'restore','revert','revertAll','deleteUntracked','ignore','remoteSave','remoteRemove']
const strings = ['action','repo','path','value','hash','mode','snapshot','name','email','language','workspace','remote','username','provider','host','title','body','base','branch','prompt','template','excludePatterns','directory','side','rules']
const stringLimits = { body:65536, prompt:2000, template:2000, excludePatterns:1000, directory:1024, side:3, rules:2000 }
const aiFields = ['prompt','template','excludePatterns','conventional','stagedOnly','rules','side','line','endLine']
const aiActions = {
  draft: ['prompt','template','excludePatterns','conventional','stagedOnly'],
  prDraft: ['prompt','template','excludePatterns'],
  ciAnalyze: ['prompt'],
  codeReview: ['rules','excludePatterns'],
  conflictHelp: ['excludePatterns'],
  reviewSend: ['side','line','endLine','excludePatterns'],
}
const fields = [...strings,'staged','includeUntracked','limit','offset','hunk','turn','ignoreWhitespace','conventional','stagedOnly','line','endLine']

async function editFile(root,path) {
  if (process.platform!=='win32' || !path || path.includes(':') || path.includes('\\') || path.split('/').some(s=>!s || s==='..' || s.toLowerCase()==='.git')) throw Error('Invalid file')
  const file=resolve(root,path)
  if (relative(root,await realpath(file))!==path.split('/').join(sep) || !(await lstat(file)).isFile()) throw Error('Only existing regular files can be opened')
  return new Promise((ok,fail)=>{
    const app=spawn(join(process.env.SystemRoot,'System32','notepad.exe'),[file],{stdio:'ignore',windowsHide:false})
    app.once('error',fail)
    app.once('spawn',()=>{app.unref();ok(true)})
  })
}

function treeContext(ctx,session,cwd,signal,full,action) {
  // A session rooted below a checkout also keeps that checkout in use.
  const occupants = path => ctx.sessions.list().filter(other=>{
    if (ctx.workingDirectory.host(other)) return false
    const rel=relative(path,ctx.workingDirectory.get(other))
    return !isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+sep)
  })
  function guard(...paths) {
    signal.throwIfAborted()
    const policy=ctx.sandboxPolicy.resolve({session})
    if (ctx.sessions.get(session.id)!==session || ctx.workingDirectory.host(session) ||
        ctx.workingDirectory.get(session)!==cwd || policy.workspaceRoot!==cwd ||
        policy.mode!==(full?'danger-full-access':'workspace-write')) throw Error('会话目录或权限已更改，请重新打开工作台。')
    for (const path of paths) {
      const active=occupants(path)
      if (action==='wtRemove' && active.length) throw Error('仍有会话使用此工作树，请先切走。')
      if (action==='wtTransfer' && active.some(s=>ctx.agents.get(s.id)?.status==='running'))
        throw Error('移交涉及的工作树中仍有会话正在运行，请稍后重试。')
    }
  }
  function switchTo(path) {
    guard()
    const agent=ctx.agents.get(session.id)
    if (!agent || agent.session!==session || session.header?.origin==='subagent') throw Error('请先打开对应的本地会话。')
    // Reserve the idle interval rather than just sampling status before an await.
    try {
      return agent.runMaintenance(stop=>ctx.workingDirectory.set(agent,path,AbortSignal.any([signal,stop])))
    } catch { throw Error('会话正在运行或维护中，请等本轮结束后再切换。') }
  }
  return {signal,full,guard,bound:path=>occupants(path).length,switchTo}
}

async function run(ctx, sessionId, request, signal, fromUI) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).some(key => !fields.includes(key)) ||
       !(reads.includes(request.action) || (fromUI && ([...writes,...treeWrites,...sessionAccount,...settingsActions,'clone','init','draft','edit','remoteInfo',...COLLAB_ACTIONS,...reviewActions].includes(request.action)))) ||
      [request.staged,request.includeUntracked,request.ignoreWhitespace,request.conventional,request.stagedOnly].some(v=>v!==undefined && typeof v!=='boolean') ||
       [request.offset,request.limit,request.hunk,request.turn,request.line,request.endLine].some(v=>v!==undefined && (!Number.isSafeInteger(v)||v<0||v>1000000)) ||
      strings.some(k=>request[k] !== undefined && (typeof request[k] !== 'string' || request[k].length > (stringLimits[k]??32768) || request[k].includes('\0'))) ||
      (request.directory !== undefined && !directoryActions.includes(request.action)) ||
      aiFields.some(k=>request[k] !== undefined && !(aiActions[request.action]?.includes(k)??false))) {
    throw Error('Invalid or unsupported Git request')
  }
  if (fromUI && settingsActions.includes(request.action)) return settings(request,signal)
  const session = typeof sessionId === 'string' && ctx.sessions.get(sessionId)
  if (!session) throw Error('请先打开一个本地会话，再刷新 Git 面板。')
  if (ctx.workingDirectory.host(session)) throw Error('Git 面板不支持远程工作目录。')
  // Native Git still runs with the user's permissions, so gate it to writable workspaces.
  const policy = ctx.sandboxPolicy.resolve({ session })
  const cwd = ctx.workingDirectory.get(session)
  if (!['workspace-write','danger-full-access'].includes(policy.mode))
    throw Error('当前会话只允许读取。请切换到「工作区内修改」或更高权限后再使用 Git 面板。')
  if (policy.workspaceRoot !== cwd)
    throw Error('当前会话的工作区范围与 Git 面板不一致，请重新打开会话后重试。')
  signal.throwIfAborted()
  const {action,repo='.'}=request
  if(action==='lastTurnChanges')return lastTurnChanges(ctx,sessionId,request,signal)
  if(action==='lastTurnDiff')return lastTurnDiff(ctx,sessionId,request,signal)
  const full = policy.mode==='danger-full-access'
  if (action==='repositories') return {workspace:cwd,repos:await repositories(cwd,signal,full)}
  if (fromUI && request.workspace!==cwd) throw Error('工作目录已更改，请重新打开工作台。')
  if (action==='clone') return clone(cwd,request.value,request.name,signal)
  if (action==='init' && repo!=='.') throw Error('Initialize the workspace root only')
  if (action==='init') return operate(cwd,request,signal)
  const plain=repo==='.' && ['status','init'].includes(action) && !(await lstat(join(cwd,'.git')).catch(e=>{if(e.code!=='ENOENT')throw e;return null}))
  const root=plain ? await realpath(cwd) : await resolveRepo(cwd,repo,full,signal)
  if (treeReads.includes(action) || treeWrites.includes(action)) {
    if (!full && action!=='wtList') throw Error('跨工作树操作需要完全访问权限。')
    if (treeWrites.includes(action) && !request.snapshot) throw Error('请先刷新工作树列表。')
    return worktrees(root,request,treeContext(ctx,session,cwd,signal,full,action))
  }
  if (sessionAccount.includes(action)) return identity(root,request,signal)
  if (action==='edit') return editFile(root,request.path)
  if (reviewActions.includes(action)) return runReview(ctx,{root,session,request,signal,guard(){
    signal.throwIfAborted()
    const current=ctx.sandboxPolicy.resolve({session})
    if(ctx.sessions.get(session.id)!==session||ctx.workingDirectory.host(session)||ctx.workingDirectory.get(session)!==cwd||current.workspaceRoot!==cwd||current.mode!==policy.mode)
      throw Error('会话目录或权限已更改，请刷新后重新确认。')
  }})
  if (COLLAB_ACTIONS.includes(action)) return collab(ctx,{root,request,session,signal})
  if (action==='draft') {
    // Lock the diff source to the state the user confirmed. If staging changed
    // after confirmation, fail instead of silently switching staged/unstaged.
    const current=await operate(root,{action:'status'},signal)
    if (!current.snapshot || current.snapshot!==request.snapshot) throw Error('暂存状态已变更，请刷新。')
    const hasStaged=current.staged.length>0
    if (request.staged!==undefined) {
      // A source shown in the confirmation must still be the actual source.
      if (request.staged===true ? !hasStaged : (hasStaged || request.stagedOnly===true)) throw Error('暂存状态已变更，请刷新。')
    }
    const useStaged=request.staged!==undefined ? request.staged : (request.stagedOnly===true || hasStaged)
    const patch=useStaged
      ? await operate(root,{action:'stagedPatch'},signal)
      : await operate(root,{action:'worktreePatch'},signal)
    const after=await operate(root,{action:'status'},signal)
    if (!after.snapshot || after.snapshot!==current.snapshot) throw Error('暂存状态已变更，请刷新。')
    return draft(ctx,session,patch,request.language,signal,{
      prompt:request.prompt,
      conventional:request.conventional,
      template:request.template,
      excludePatterns:request.excludePatterns,
    })
  }
  if (writes.includes(action) && !request.snapshot) throw Error('Refresh before writing')
  return operate(root, request, signal)
}

export function apply(ctx) {
  const lifetime = new AbortController()
  ctx.effect(() => () => lifetime.abort())
  // Connection authenticates exact routes as owner-only before dispatch. Use
  // its existing RPC envelope without replacing the shared Gateway interceptor.
  ctx.connection.fetch.register({
    path: `/api/${endpoint}`, methods: ['POST'], requestBody: 'buffered',
    async fetch(req) {
      if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return new Response(null, { status: 415 })
      }
      const msg = await req.json().catch(() => null)
      if (msg?.type !== 'client-request' || msg.method !== endpoint || typeof msg.rpcId !== 'string') {
        return new Response(null, { status: 400 })
      }
      const reply = result => Response.json({ type: 'server-response', rpcId: msg.rpcId, result }, {
        headers: { 'Cache-Control': 'no-store' },
      })
      try {
        // The bridge uses a synthetic URL. Check the actual listener and admitted Host.
        const listener = new URL(ctx.webServer.getOrigin())
        const local = ['127.0.0.1', 'localhost', '[::1]']
        const host = req.headers.get('host')
        if (!local.includes(listener.hostname) || !host || !local.includes(new URL(`http://${host}`).hostname)) {
          throw Error('仅支持本机 Git 面板。')
        }
        const { sessionId, request } = msg.payload ?? {}
        const signal = AbortSignal.any([req.signal, lifetime.signal])
        const value = await run(ctx, sessionId, request, signal, true)
        return reply({ ok: true, value })
      } catch (err) {
        return reply({ ok: false, error: { code: 'branchlight-git/error', message: err.message || String(err), details: {} } })
      }
    },
  })
  ctx.tools.register({
    name: 'branchlight_git_read',
    description: 'Inspect Git in the current local session repository. Requires full file access.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['action'],
      properties: {
        action: { type: 'string', enum: reads },
        repo: { type: 'string', description: 'Workspace-relative repository root, default dot.' },
        offset: {type:'integer',minimum:0,description:'History offset.'},
        limit: {type:'integer',minimum:1,maximum:150,description:'History page size.'},
        path: { type: 'string', description: 'For diff or fileHistory: repository-relative file from status.' },
        staged: { type: 'boolean', description: 'For diff: inspect staged changes.' },
        value: { type: 'string', description: 'For show: full commit hash from history. For branchDiff: full branch ref, e.g. refs/heads/main.' },
        directory: { type: 'string', maxLength: 1024, description: 'For wtList or wtScan: absolute directory for created worktrees; must not be a root or inside a worktree.' },
      },
    },
    async execute(args, exec) {
      const signal = AbortSignal.any([exec.signal, lifetime.signal])
      const result = await run(ctx, exec.agent?.id, args, signal, false)
      if (typeof result === 'string') return result.length > 32000 ? result.slice(0, 32000) + '\n[truncated]' : result
      // Keep branch and file lists parseable, even in large repositories.
      let remaining = 30000
      const preview = items => {
        let count = 0
        for (const item of items) {
          const size = JSON.stringify(item).length + 1
          if (size > remaining) break
          remaining -= size
          count++
        }
        return count === items.length ? items : [...items.slice(0, count), { omitted: items.length - count }]
      }
      return JSON.stringify(result, (_, value) => Array.isArray(value) ? preview(value) : value)
    },
    output: {
      schema: { type: 'string' },
      render: (_, text) => [{ type: 'text', text }],
    },
  })
}
