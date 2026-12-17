import {operate} from './git.js'
import {mkdtemp, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname,basename} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const root = await mkdtemp(join(tmpdir(),'aicode-check-'))
const git = (...args)=>execFileSync('git',args,{cwd:root,timeout:10000,encoding:'utf8'})
const op = (action,value,path,staged)=>operate(root,{action,value,path,staged})
const file='-中文 [a] 文本.txt'
try {
  assert((await op('status')).empty)
  await op('init'); git('config','user.name','Test'); git('config','user.email','test@example.invalid')
  await writeFile(join(root,file),'alpha\n')
  assert.equal((await op('status')).branch,'main')
  assert.match(await op('diff',null,file),/\+alpha/)
  await assert.rejects(op('stage',null,'../elsewhere'))
  await op('stage',null,file); await op('unstage'); await op('stage'); await op('commit','initial')
  await writeFile(join(root,file),'beta\n'); await op('stage',null,file)
  await writeFile(join(root,file),'gamma\n')
  assert.match(await op('diff',null,file,true),/\+beta/)
  assert.match(await op('diff',null,file),/\+gamma/)
  await op('unstage',null,file); await op('stash'); await op('pop','stash@{0}')
  await op('create','topic'); await op('stage'); await op('commit','second'); await op('tag','v1')
  await op('switch','main'); await op('merge','topic')
  assert((await op('branches')).includes('refs/tags/v1'))
  assert.match((await op('history')).join(' '),/second/)
  assert.match(await op('show',(await op('status')).head),/gamma/)
  await assert.rejects(op('switch','--detach'))
  git('init','--bare','-b','main','.git/test-remote'); git('remote','add','origin',join(root,'.git/test-remote'))
  await op('push'); await op('push'); await op('fetch'); await op('pull')
  assert.equal((await op('status')).upstream,'origin/main')
  console.log('Git integration passed')
} finally {
  if(dirname(root)===tmpdir() && basename(root).startsWith('aicode-check-')) await rm(root,{recursive:true,force:true,maxRetries:3})
}
