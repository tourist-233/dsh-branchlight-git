import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

const tmppath=async()=>await realpath(tmpdir())
async function setupRepo(){
  const base=await tmppath(),root=await mkdtemp(join(base,'branchlight-revert-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
  const status=()=>operate(root,{action:'status'})
  const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
  const commit=async(text,value,message)=>{await writeFile(join(root,text),value);await call('stage');await call('commit',{value:message});return git('rev-parse','HEAD')}
  return {base,root,git,status,call,commit}
}
test('revertCommit creates an inverse commit without rewriting history',async()=>{
  const {base,root,git,status,call,commit}=await setupRepo()
  try {
    await commit('note.txt','one\ntwo\nthree\n','base')
    const reverted=await commit('note.txt','one\nTWO\nthree\n','second')
    const before=git('rev-parse','HEAD')
    await call('revertCommit',{value:reverted})
    const after=await status()
    assert.notEqual(after.head,before);assert.equal(after.head,git('rev-parse','HEAD'))
    assert.equal(await readFile(join(root,'note.txt'),'utf8'),'one\ntwo\nthree\n')
    assert.match(git('log','-1','--format=%s'),/Revert "second"/)
    assert.equal(git('rev-parse','HEAD^'),reverted)
    assert.equal(after.staged.length,0);assert.equal(after.modified.length,0)
    await writeFile(join(root,'note.txt'),'dirty\n')
    await assert.rejects(call('revertCommit',{value:reverted}),/Commit or stash changes before reverting/)
    git('checkout','--','note.txt')
  } finally {
    if(dirname(root)===base&&basename(root).startsWith('branchlight-revert-'))await rm(root,{recursive:true,force:true,maxRetries:3})
  }
})

test('revertCommit aborts safely on conflicts and refuses unsupported commits',async()=>{
  const {base,root,git,status,call,commit}=await setupRepo()
  try {
    const rootCommit=await commit('note.txt','one\ntwo\nthree\n','base')
    await assert.rejects(call('revertCommit',{value:rootCommit}),/cannot be reverted/)
    const middle=await commit('note.txt','one\nsecond\nthree\n','second')
    await commit('note.txt','one\nthird\nthree\n','third')
    const before=git('rev-parse','HEAD')
    await assert.rejects(call('revertCommit',{value:middle}),/已自动中止/)
    assert.equal(git('rev-parse','HEAD'),before)
    assert.equal(await readFile(join(root,'note.txt'),'utf8'),'one\nthird\nthree\n')
    const statusNow=await status()
    assert.equal(statusNow.staged.length,0);assert.equal(statusNow.modified.length,0);assert.equal(statusNow.conflict.length,0)
    assert.throws(()=>git('rev-parse','--verify','REVERT_HEAD'))
  } finally {
    if(dirname(root)===base&&basename(root).startsWith('branchlight-revert-'))await rm(root,{recursive:true,force:true,maxRetries:3})
  }
})
