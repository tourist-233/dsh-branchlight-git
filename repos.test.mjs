import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp, realpath, mkdir, symlink, rm, writeFile, readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, dirname, basename} from 'node:path'
import {clone, repositories, resolveRepo} from './repos.js'

async function fixture(t) {
  const parent = await realpath(tmpdir())
  const temp = await mkdtemp(join(parent,'aicode-repos-'))
  t.after(async()=>{
    assert.equal(dirname(await realpath(temp)), parent)
    assert.ok(basename(temp).startsWith('aicode-repos-'))
    await rm(temp,{recursive:true,force:true,maxRetries:3})
  })
  const root = join(temp,'workspace')
  await mkdir(root)
  return {root, temp}
}

function init(dir) {
  execFileSync('git',['init','-q','-b','main',dir],{timeout:10000})
}

test('unborn roots, one level discovery and deeper manual selection', async t=>{
  const {root} = await fixture(t)
  assert.deepEqual(await repositories(root),[])
  init(root)
  init(join(root,'子目录 A'))
  init(join(root,'sub','nested'))
  assert.deepEqual(await repositories(root),['.','子目录 A'])
  assert.equal(await resolveRepo(root,'.'),root)
  assert.equal(await resolveRepo(root,'sub/nested'),join(root,'sub','nested'))
  await assert.rejects(resolveRepo(root,'sub'))
  await assert.rejects(repositories(root,AbortSignal.abort()),{name:'AbortError'})
})

test('reject traversal, linked directories and external metadata',async t=>{
  const {root,temp} = await fixture(t)
  const outside = join(temp,'other')
  init(outside)
  init(join(root,'real'))
  await symlink(outside,join(root,'out'),'junction')
  await symlink(join(root,'real'),join(root,'in'),'junction')
  await mkdir(join(root,'fake'))
  await writeFile(join(root,'fake','.git'),`gitdir: ${join(outside,'.git').replaceAll('\\','/')}\n`)
  await mkdir(join(root,'linked'))
  await symlink(join(outside,'.git'),join(root,'linked','.git'),'junction')
  for(const name of ['in','out','fake','linked','../other','..\\other',outside,'real/../real','real/.git','C:other','',null]) {
    await assert.rejects(resolveRepo(root,name))
  }
  assert.deepEqual(await repositories(root),['real'])
})

test('reject malformed remotes and unsafe destinations without contacting a remote',async t=>{
  const {root} = await fixture(t)
  const url = 'https://example.invalid/user/repo.git'
  await mkdir(join(root,'exists'))
  for(const bad of ['file:///repo','http://host/repo','git@host:repo','--upload-pack=cmd','https://u:p@host/repo',
    'https://@host/repo','https://host/repo?token=abc','https://host/repo#x','https://host/repo%00','https://host/repo\n--arg']) {
    await assert.rejects(clone(root,bad,'exists'),/HTTPS/)
  }
  for(const name of ['','.',undefined,'exists','../test','a/b','--config','.git','NUL']) {
    await assert.rejects(clone(root,url,name),/工作区|已存在/)
  }
  await assert.rejects(clone(root,url,'valid',AbortSignal.abort()),{name:'AbortError'})
  assert.deepEqual(await readdir(root),['exists'])
})
