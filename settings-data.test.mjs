import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSettings } from './settings/client.js'
import { createAccountStore } from './settings/accounts.js'
import { createPreferences } from './settings/preferences.js'

function harness(storage) {
  let hooks = [], cursor = 0, pending = [], tree, rendering = false
  const equal = (a, b) => !!a && !!b && a.length === b.length && a.every((value, i) => Object.is(value, b[i]))
  const hook = init => { if (cursor >= hooks.length) hooks.push(init); return hooks[cursor++] }
  const React = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      const p = { ...(props || {}) }
      if (children.length) p.children = children.length === 1 ? children[0] : children
      return typeof type === 'function' ? type(p) : { type, props: p }
    },
    useRef(init) { return hook({ current: init }) },
    useReducer(reducer, init) {
      const slot = hook({ value: init })
      return [slot.value, action => { slot.value = reducer(slot.value, typeof action === 'function' ? action(slot.value) : action); schedule() }]
    },
    useState(init) { return React.useReducer((_, next) => typeof next === 'function' ? next(_) : next, init) },
    useMemo(fn, deps) {
      const slot = hook({})
      if (!slot.deps || !equal(slot.deps, deps)) { slot.value = fn(); slot.deps = deps }
      return slot.value
    },
    useEffect(fn, deps) {
      const slot = hook({})
      if (!slot.deps || !equal(slot.deps, deps)) { slot.deps = deps; pending.push({ slot, fn }) }
    },
  }
  const prefs = createPreferences(React, storage)
  const panel = createSettings(React, createAccountStore(), prefs)
  const call = async request => {
    const values = {
      githubAccounts: { available: true, accounts: [] }, globalIdentity: { name: '', email: '' },
      defaultBranch: { value: 'main' }, environmentInfo: { git: { available: true, version: 'git' }, credentialManager: { available: true, version: 'gcm' }, platform: 'win32' },
    }
    return { ok: true, value: values[request.action] }
  }
  const ctx = {
    locale: { bind: () => (key, params) => params ? key + JSON.stringify(params) : key, getLocale: () => ({ active: 'zh' }), register: () => () => {} },
    connection: { rpc: { call } },
  }
  function render() {
    cursor = 0; pending = []
    tree = panel.GeneralSettings({ ctx })
    const effects = pending; pending = []
    for (const { slot, fn } of effects) { slot.cleanup?.(); slot.cleanup = fn() }
  }
  function schedule() { if (rendering) return; rendering = true; try { render() } finally { rendering = false } }
  return { prefs, storage, render, get tree() { return tree } }
}

function walk(node, visit) {
  if (node == null || typeof node === 'boolean') return
  if (Array.isArray(node)) { node.forEach(item => walk(item, visit)); return }
  if (typeof node !== 'object') return
  visit(node); walk(node.props?.children, visit)
}
function textOf(node) {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return textOf(node.props?.children)
}
const attr = (tree, key, value) => { let found; walk(tree, node => { if (!found && node.props?.[key] === value) found = node }); return found }
const button = (tree, label) => { let found; walk(tree, node => { if (!found && node.type === 'button' && textOf(node) === label) found = node }); return found }
const tick = () => new Promise(resolve => setTimeout(resolve, 15))

test('data management exports, validates and confirms imports, and resets all preferences without accounts', async t => {
  const storage = new Map([['branchlight-git:accounts:v1', '[{"keep":true}]']])
  const localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
  const saved = { localStorage: globalThis.localStorage, document: globalThis.document }
  globalThis.localStorage = localStorage
  let clicked = 0, anchor
  globalThis.document = {
    body: { appendChild() {} },
    createElement(tag) { anchor = { tag, href: '', download: '', click() { clicked++ }, remove() {} }; return anchor },
  }
  t.after(() => { if (saved.localStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage = saved.localStorage; if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document })

  const h = harness(localStorage)
  h.render(); await tick()
  attr(h.tree, 'data-settings-category', 'data').props.onClick()
  assert(attr(h.tree, 'data-section', 'dataExport') && attr(h.tree, 'data-section', 'dataImport') && attr(h.tree, 'data-section', 'dataReset'))
  assert(button(h.tree, 'exportPreferences') && attr(h.tree, 'data-settings-reset-all', 'true'))

  h.prefs.save({ draftPrompt: 'custom prompt', prScope: 'all' })
  button(h.tree, 'exportPreferences').props.onClick()
  assert.equal(clicked, 1); assert.equal(anchor.tag, 'a'); assert.match(anchor.download, /^branchlight-git-preferences-.*\.json$/)
  assert(textOf(h.tree).includes('exportDone'))

  const imported = JSON.stringify({ format: 'branchlight-git-preferences', version: 1, preferences: { draftPrompt: 'imported prompt', prScope: 'all' } })
  const fileInput = () => attr(h.tree, 'data-settings-import', 'true')
  await fileInput().props.onChange({ target: { value: 'file.json', files: [{ text: async () => imported }] } })
  await tick()
  assert(attr(h.tree, 'data-settings-import-confirm', 'true'))
  assert(textOf(h.tree).includes('importPending{"count":2}'))
  assert.equal(h.prefs.get().draftPrompt, 'custom prompt', 'validated import waits for confirmation')

  attr(h.tree, 'data-settings-import-cancel', 'true').props.onClick()
  assert(!attr(h.tree, 'data-settings-import-confirm', 'true'))
  assert.equal(h.prefs.get().draftPrompt, 'custom prompt', 'cancel leaves preferences unchanged')

  await fileInput().props.onChange({ target: { value: 'file.json', files: [{ text: async () => imported }] } })
  await tick(); attr(h.tree, 'data-settings-import-confirm-button', 'true').props.onClick()
  assert.equal(h.prefs.get().draftPrompt, 'imported prompt'); assert.equal(h.prefs.get().prScope, 'all')
  assert.equal(h.prefs.get().prBaseCustom, '', 'missing imported keys fall back to defaults')
  assert(textOf(h.tree).includes('importDone{"count":2}'))
  assert.equal(storage.get('branchlight-git:accounts:v1'), '[{"keep":true}]')

  const before = h.prefs.get()
  await fileInput().props.onChange({ target: { value: 'bad.json', files: [{ text: async () => '{"format":"branchlight-git-preferences","version":1,"preferences":{"prScope":"bad"}}' }] } })
  await tick()
  assert(textOf(h.tree).includes('importPreferenceInvalid{"label":"PR 默认查看范围"}')); assert(!attr(h.tree, 'data-settings-import-confirm', 'true'))
  assert.deepEqual(h.prefs.get(), before)
  await fileInput().props.onChange({ target: { value: 'future.json', files: [{ text: async () => '{"format":"branchlight-git-preferences","version":2,"preferences":{}}' }] } })
  await tick()
  assert(textOf(h.tree).includes('importVersion{"version":"2"}'))
  assert.deepEqual(h.prefs.get(), before)

  const search = value => attr(h.tree, 'data-settings-search', 'true').props.onChange({ target: { value } })
  search('恢复')
  assert(button(h.tree, 'resetAllPreferences'), 'reset action is searchable')
  button(h.tree, 'resetAllPreferences').props.onClick()
  assert(attr(h.tree, 'data-settings-reset-all-confirm', 'true'), 'reset confirmation remains visible while searching')
  attr(h.tree, 'data-settings-reset-all-cancel', 'true').props.onClick()
  search('导入')
  await fileInput().props.onChange({ target: { value: 'search.json', files: [{ text: async () => imported }] } })
  await tick()
  assert(attr(h.tree, 'data-settings-import-confirm', 'true'), 'import confirmation remains visible while searching')
  attr(h.tree, 'data-settings-import-cancel', 'true').props.onClick()
  search('')

  attr(h.tree, 'data-settings-reset-all', 'true').props.onClick()
  assert(attr(h.tree, 'data-settings-reset-all-confirm', 'true'))
  assert.equal(h.prefs.get().draftPrompt, 'imported prompt', 'reset waits for confirmation')
  attr(h.tree, 'data-settings-reset-all-cancel', 'true').props.onClick()
  assert(!attr(h.tree, 'data-settings-reset-all-confirm', 'true'))
  assert.equal(h.prefs.get().draftPrompt, 'imported prompt')
  attr(h.tree, 'data-settings-reset-all', 'true').props.onClick()
  attr(h.tree, 'data-settings-reset-all-confirm-button', 'true').props.onClick()
  assert.deepEqual(h.prefs.get(), h.prefs.defaults); assert(textOf(h.tree).includes('resetAllDone'))
  assert.equal(storage.get('branchlight-git:accounts:v1'), '[{"keep":true}]', 'accounts storage is untouched')
})

test('a slow earlier import selection cannot overwrite the latest chosen file', async t => {
  const storage = new Map()
  const localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
  const saved = globalThis.localStorage
  globalThis.localStorage = localStorage
  t.after(() => { if (saved === undefined) delete globalThis.localStorage; else globalThis.localStorage = saved })
  const h = harness(localStorage)
  h.render(); await tick()
  attr(h.tree, 'data-settings-category', 'data').props.onClick()

  let resolveOld
  const oldFile = { name: 'old.json', text: () => new Promise(resolve => { resolveOld = resolve }) }
  const newFile = { name: 'new.json', text: async () => JSON.stringify({ format: 'branchlight-git-preferences', version: 1, preferences: { draftPrompt: 'new prompt' } }) }
  const input = () => attr(h.tree, 'data-settings-import', 'true')
  const oldRead = input().props.onChange({ target: { value: '', files: [oldFile] } })
  const newRead = input().props.onChange({ target: { value: '', files: [newFile] } })
  await newRead; await tick()
  assert(attr(h.tree, 'data-settings-import-confirm', 'true'))
  assert(textOf(h.tree).includes('importPendingFile{"file":"new.json"}'))

  resolveOld(JSON.stringify({ format: 'branchlight-git-preferences', version: 1, preferences: { draftPrompt: 'old prompt' } }))
  await oldRead; await tick()
  assert(textOf(h.tree).includes('importPendingFile{"file":"new.json"}'))
  assert(!textOf(h.tree).includes('old.json'))
  attr(h.tree, 'data-settings-import-confirm-button', 'true').props.onClick()
  assert.equal(h.prefs.get().draftPrompt, 'new prompt')
})
