// Read-only projection of the most recent assistant turn. Workspace net changes
// come from DSH's live workspaceChanges service; the durable event log provides
// a per-tool fallback when that in-memory snapshot is unavailable.
const EDIT_TOOLS = new Set(['write', 'edit', 'apply_patch', 'str_replace_editor'])
const MAX_TEXT = 16000

const trimText = value => {
  if (typeof value !== 'string') return null
  return value.length > MAX_TEXT ? { text: value.slice(0, MAX_TEXT), truncated: true } : { text: value, truncated: false }
}

async function readEvents(ctx, sessionId, signal) {
  signal?.throwIfAborted?.()
  const live = ctx.sessions?.get?.(sessionId)
  if (live && typeof live.readEvents === 'function') {
    try {
      const events = await live.readEvents()
      signal?.throwIfAborted?.()
      if (Array.isArray(events)) return events
    } catch (error) {
      if (signal?.aborted) throw error
    }
  }
  const query = typeof ctx.get === 'function' ? ctx.get('sessionQuery') : undefined
  if (query && typeof query.readSession === 'function') {
    try {
      const stored = await query.readSession(sessionId)
      if (Array.isArray(stored?.events)) return stored.events
    } catch (error) {
      if (signal?.aborted) throw error
    }
  }
  throw Error('无法读取此会话的修改记录。')
}

function turnStatus(reason) {
  if (!reason) return 'unknown'
  switch (reason.kind) {
    case 'completed': return 'completed'
    case 'error': return 'error'
    case 'max-tokens': return 'max-tokens'
    case 'blocked': return 'blocked'
    case 'interrupted': return 'interrupted'
    case 'forked': return 'forked'
    case 'aborted': return 'aborted'
    default: return 'unknown'
  }
}

function parseArgs(raw) {
  if (raw && typeof raw === 'object') return raw
  if (typeof raw !== 'string' || !raw) return {}
  try {
    const value = JSON.parse(raw)
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

function resultMeta(event) {
  const data = event?.data ?? {}
  return data.meta ?? data.message?.meta ?? null
}

function resultCallId(event) {
  const data = event?.data ?? {}
  return data.message?.source?.callId ?? data.message?.toolCallId ?? data.callId
}

function resultFailed(event) {
  const data = event?.data ?? {}
  return !!(data.error || data.message?.isError === true)
}

function collectEdits(range, startedAt, endedAt) {
  const calls = new Map()
  const results = new Map()
  for (const entry of range) {
    if (entry.type === 'tool/call') {
      calls.set(entry.data.callId, entry)
    } else if (entry.type === 'tool/result') {
      const id = resultCallId(entry)
      if (id !== undefined) results.set(id, entry)
    }
  }
  const edits = []
  for (const [callId, call] of calls) {
    if (!EDIT_TOOLS.has(call.data.name)) continue
    const name = call.data.name
    const args = parseArgs(call.data.arguments)
    const result = results.get(callId)
    const meta = result ? resultMeta(result) : null
    const failed = result ? resultFailed(result) : false
    const status = !result ? (endedAt ? 'interrupted' : 'running') : failed ? 'failed' : meta?.stopped === true ? 'partial' : 'completed'
    const diffs = []
    if (Array.isArray(meta?.diffs)) {
      for (const diff of meta.diffs) {
        if (!diff || typeof diff !== 'object' || typeof diff.path !== 'string' || !diff.path) continue
        diffs.push({ path: diff.path, oldText: typeof diff.oldText === 'string' ? diff.oldText : null, newText: typeof diff.newText === 'string' ? diff.newText : null })
      }
    }
    const argPath = typeof args.file_path === 'string' ? args.file_path : typeof args.path === 'string' ? args.path : typeof meta?.path === 'string' ? meta.path : ''
    const patchText = name === 'apply_patch' && typeof args.input === 'string' ? args.input : ''
    const patchPaths = [...patchText.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map(match => match[1].trim()).filter(Boolean)
    if (!diffs.length && status !== 'failed') {
      if (name === 'write' && typeof args.content === 'string') diffs.push({ path: argPath, oldText: null, newText: args.content })
      if (name === 'str_replace_editor' && args.command === 'create' && typeof args.file_text === 'string') diffs.push({ path: argPath, oldText: null, newText: args.file_text })
      if (name === 'str_replace_editor' && args.command === 'str_replace' && typeof args.old_str === 'string' && typeof args.new_str === 'string') diffs.push({ path: argPath, oldText: args.old_str, newText: args.new_str })
      if (name === 'str_replace_editor' && args.command === 'insert' && typeof args.new_str === 'string') diffs.push({ path: argPath, oldText: null, newText: args.new_str })
      if (name === 'edit' && typeof args.old_string === 'string' && typeof args.new_string === 'string') diffs.push({ path: argPath, oldText: args.old_string, newText: args.new_string })
      if (patchText && patchPaths.length) {
        for (const section of patchText.split(/(?=^\*\*\* (?:Add|Update|Delete) File: )/m)) {
          const match = /^\*\*\* (?:Add|Update|Delete) File: (.+)$/m.exec(section)
          if (match) diffs.push({ path: match[1].trim(), oldText: null, newText: section.trimEnd() })
        }
      }
    }
    const paths = [...new Set([argPath, ...patchPaths, ...diffs.map(diff => diff.path)].filter(Boolean))]
    edits.push({
      callId, tool: name, status, paths,
      startedAt: call.time ?? null, finishedAt: result?.time ?? null,
      stopped: meta?.stopped === true,
      error: result?.data?.error?.reason || result?.data?.error?.message || (failed ? '工具调用失败' : ''),
      diffs,
    })
  }
  edits.sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0))
  return { edits, callsCount: calls.size, resultsCount: results.size }
}

async function snapshot(ctx, sessionId, signal) {
  const events = await readEvents(ctx, sessionId, signal)
  let start
  for (const event of events) if (event.type === 'turn/start') start = event
  if (!start) return { events, turn: null }
  const end = events.find(event => event.type === 'turn/end' && event.data.turn === start.data.turn && event.seq > start.seq)
  const range = events.filter(event => event.seq >= start.seq && (!end || event.seq <= end.seq))
  let recorded
  // workspaceChanges appends its log-only event asynchronously on aborted or
  // errored turns, so it can legitimately land after turn/end.
  for (const event of events) {
    if (event.seq > start.seq && event.type === 'workspace/changes' && event.data.turn === start.data.turn) recorded = event
  }
  return { events, range, turn: start.data.turn, start, end, recorded }
}

function workspaceSnapshot(ctx, sessionId, recorded) {
  if (!recorded || typeof ctx.get !== 'function') return null
  const service = ctx.get('workspaceChanges')
  if (!service || typeof service.summary !== 'function') return null
  const summary = service.summary(sessionId, recorded.seq)
  if (!summary) return null
  return { seq: recorded.seq, summary }
}

function publicFiles(summary) {
  return summary.files.map(file => ({
    path: file.path, display: file.display, added: file.added ?? null, deleted: file.deleted ?? null,
    ...(file.binary ? { binary: true } : {}), ...(file.oversized ? { oversized: true } : {}),
  }))
}

function toolFiles(edits) {
  const seen = new Map()
  for (const edit of edits) {
    if (edit.status !== 'completed' && edit.status !== 'partial') continue
    const paths = edit.diffs.length ? edit.diffs.map(diff => diff.path) : edit.paths
    for (const path of paths) if (path && !seen.has(path)) seen.set(path, { path, display: path, added: null, deleted: null })
  }
  return [...seen.values()]
}

function publicEdits(edits) {
  return edits.map(edit => ({
    callId: edit.callId, tool: edit.tool, status: edit.status, paths: edit.paths,
    startedAt: edit.startedAt, finishedAt: edit.finishedAt, stopped: edit.stopped, error: edit.error,
  }))
}

export async function lastTurnChanges(ctx, sessionId, request, signal) {
  const data = await snapshot(ctx, sessionId, signal)
  if (data.turn === null) {
    return { available: true, state: 'no-turn', turn: null, status: 'unknown', startedAt: null, endedAt: null, source: 'none', files: [], edits: [] }
  }
  const ended = data.end ? turnStatus(data.end.data.reason) : 'running'
  const { edits } = collectEdits(data.range, data.start.time ?? null, data.end?.time ?? null)
  const workspace = workspaceSnapshot(ctx, sessionId, data.recorded)
  if (workspace) {
    const files = publicFiles(workspace.summary)
    return {
      available: true, state: files.length ? 'ready' : 'no-edits', turn: data.turn, status: ended,
      startedAt: data.start.time ?? null, endedAt: data.end?.time ?? null, source: 'workspace',
      files, total: workspace.summary.total, added: workspace.summary.added, deleted: workspace.summary.deleted,
      capped: workspace.summary.files.length < workspace.summary.total, edits: publicEdits(edits),
    }
  }
  const files = toolFiles(edits)
  const serviceAvailable = typeof ctx.get === 'function' && !!(ctx.get('workspaceChanges')?.summary)
  const hasSuccessfulEdits = edits.some(edit => edit.status === 'completed' || edit.status === 'partial')
  const state = files.length ? 'ready' : workspace || (ended === 'completed' && serviceAvailable && !hasSuccessfulEdits) ? 'no-edits' : 'unavailable'
  return {
    available: true, state, turn: data.turn, status: ended,
    startedAt: data.start.time ?? null, endedAt: data.end?.time ?? null, source: files.length ? 'tools' : 'none',
    files, total: files.length, added: null, deleted: null, capped: false, edits: publicEdits(edits),
  }
}

export async function lastTurnDiff(ctx, sessionId, request, signal) {
  const data = await snapshot(ctx, sessionId, signal)
  if (data.turn === null) throw Error('还没有可查看的 AI 回合。')
  if (request.turn !== undefined && request.turn !== data.turn) throw Error('上一轮修改记录已变化，请刷新。')
  const workspace = workspaceSnapshot(ctx, sessionId, data.recorded)
  const path = request.path
  if (workspace) {
    const index = Number.isSafeInteger(request.offset) ? request.offset : 0
    const file = workspace.summary.files[index]
    if (!file || (path !== undefined && file.path !== path)) throw Error('上一轮修改记录已变化，请刷新。')
    const service = ctx.get('workspaceChanges')
    const diff = await service.diff(sessionId, workspace.seq, index, signal)
    if (!diff) throw Error('上一轮的工作区差异已不可用，不会用当前 Git 差异代替。')
    return { source: 'workspace', turn: data.turn, path: file.path, diff }
  }
  if (typeof path !== 'string' || !path) throw Error('请选择要查看的文件。')
  const { edits } = collectEdits(data.range, data.start.time ?? null, data.end?.time ?? null)
  const diffs = [], limit = 20
  let total = 0, truncated = false
  scan: for (const edit of edits) {
    if (edit.status !== 'completed' && edit.status !== 'partial') continue
    for (const diff of edit.diffs) {
      if (diff.path !== path) continue
      const oldText = trimText(diff.oldText), newText = trimText(diff.newText)
      const size = (oldText?.text.length || 0) + (newText?.text.length || 0)
      if (diffs.length >= limit || total + size > 48000) { truncated = true; break scan }
      total += size
      diffs.push({ oldText: oldText?.text ?? null, oldTruncated: !!oldText?.truncated, newText: newText?.text ?? null, newTruncated: !!newText?.truncated, tool: edit.tool })
    }
  }
  if (!diffs.length) throw Error('该文件没有可用的上一轮修改内容。')
  return { source: 'tools', turn: data.turn, path, diffs, truncated }
}
