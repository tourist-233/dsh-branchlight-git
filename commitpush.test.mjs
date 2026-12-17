import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

test('commit and push validates the remote, pushes the new commit and reports a push failure',async()=>{
  const base=await realpath(tmpdir()),dir=await mkdtemp(join(base,'branchlight-push-'))
  const root=join(dir,'work'),remote=join(dir,'remote.git'),missing=join(dir,'missing.git')
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
  const status=()=>operate(root,{action:'status'})
  const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
  try {
    await mkdir(root)
    git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
    await writeFile(join(root,'note.txt'),'first\n')
    await call('stage')
    const initial=await status()
    await assert.rejects(call('commitPush',{value:'first'}),/No remote configured/)
    assert.equal((await status()).head,initial.head)
    git('init','--bare','-b','main',remote);git('remote','add','origin',remote)
    await call('commitPush',{value:'first'})
    const pushed=await status()
    assert.notEqual(pushed.head,initial.head)
    assert.deepEqual(pushed.staged,[])
    assert.equal(pushed.upstream,'origin/main')
    assert.equal(git('--git-dir='+remote,'log','-1','--format=%s'),'first')
    await writeFile(join(root,'note.txt'),'second\n');await call('stage')
    const previous=git('rev-parse','HEAD')
    git('remote','set-url','origin',missing)
    await assert.rejects(call('commitPush',{value:'second'}),/本地提交已成功，但推送失败/)
    assert.notEqual(git('rev-parse','HEAD'),previous)
    assert.equal(git('log','-1','--format=%s'),'second')
    assert.deepEqual((await status()).staged,[])
    await assert.rejects(call('commitPush',{value:'  '}),/Invalid commit/)
  } finally {
    if(dirname(dir)===base&&basename(dir).startsWith('branchlight-push-'))await rm(dir,{recursive:true,force:true,maxRetries:3})
  }
})
