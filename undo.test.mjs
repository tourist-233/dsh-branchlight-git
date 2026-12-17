import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

test('undoing the latest commit keeps its changes and refuses the initial commit',async()=>{
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,'branchlight-undo-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
  const status=()=>operate(root,{action:'status'})
  const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
  const note=join(root,'note.txt')
  try {
    git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
    await writeFile(note,'first\n')
    await call('stage');await call('commit',{value:'first'})
    const first=await status()
    assert.equal(first.parent,null)
    await assert.rejects(call('undoCommit'),/first commit cannot be undone/)
    await writeFile(note,'second\n');await call('stage');await call('commit',{value:'second'})
    await writeFile(note,'working change\n');await call('stage')
    const before=await status()
    assert.equal(before.parent,first.head)
    await call('undoCommit')
    const after=await status()
    assert.equal(after.head,first.head);assert.equal(after.parent,null)
    assert.equal(after.lastMessage,'first')
    assert.deepEqual(after.staged,[])
    assert(after.modified.some(file=>file.path==='note.txt'))
    assert.equal(await readFile(note,'utf8'),'working change\n')
    assert.equal(git('show','HEAD:note.txt'),'first')
    await assert.rejects(operate(root,{action:'undoCommit',snapshot:before.snapshot}),/刷新/)
    await assert.rejects(operate(root,{action:'undoCommit'}),/仓库状态发生变化/)
  } finally {
    if(dirname(root)===base&&basename(root).startsWith('branchlight-undo-'))await rm(root,{recursive:true,force:true,maxRetries:3})
  }
})
