import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rename,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

async function setup(){
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,'branchlight-daily-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
  git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
  const status=()=>operate(root,{action:'status'})
  const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
  const commit=async message=>{await call('stage');await call('commit',{value:message});return git('rev-parse','HEAD')}
  return {base,root,git,status,call,commit}
}

test('directory actions stage and unstage only their subtree',async()=>{
  const {base,root,git,status,call,commit}=await setup()
  try{
    await mkdir(join(root,'src dir','sub'),{recursive:true})
    await writeFile(join(root,'src dir','a.txt'),'a1\n');await writeFile(join(root,'src dir','sub','b.txt'),'b1\n');await writeFile(join(root,'other.txt'),'o1\n')
    await commit('base')
    await writeFile(join(root,'src dir','a.txt'),'a2\n');await writeFile(join(root,'src dir','sub','b.txt'),'b2\n');await writeFile(join(root,'other.txt'),'o2\n')
    await call('stage',{path:'src dir'})
    let changed=await status()
    assert.deepEqual(changed.staged.map(f=>f.path).sort(),['src dir/a.txt','src dir/sub/b.txt'])
    assert.deepEqual(changed.modified.map(f=>f.path),['other.txt'])
    await call('unstage',{path:'src dir'})
    changed=await status()
    assert.equal(changed.staged.length,0)
    assert.equal(changed.modified.length,3)
    await assert.rejects(call('stage',{path:'missing'}),/File status changed/)
  }finally{
    if(dirname(root)===base&&basename(root).startsWith('branchlight-daily-'))await rm(root,{recursive:true,force:true,maxRetries:3})
  }
})

test('fileHistory lists commits for a file and follows renames',async()=>{
  const {base,root,git,status,call,commit}=await setup()
  try{
    await mkdir(join(root,'src'))
    await writeFile(join(root,'src','a.txt'),'1\n');await writeFile(join(root,'src','other.txt'),'x\n')
    const first=await commit('first change on a')
    await writeFile(join(root,'src','a.txt'),'2\n');const second=await commit('second change on a')
    await writeFile(join(root,'src','other.txt'),'y\n');await commit('only other')
    let history=await operate(root,{action:'fileHistory',path:'src/a.txt'})
    assert.deepEqual(history.map(row=>row.hash),[second,first])
    assert.equal(history[0].subject,'second change on a')
    assert.equal(typeof history[0].time,'number')
    await rename(join(root,'src','a.txt'),join(root,'src','moved.txt'))
    const third=await commit('rename a')
    history=await operate(root,{action:'fileHistory',path:'src/moved.txt'})
    assert.deepEqual(history.map(row=>row.hash),[third,second,first])
    await assert.rejects(operate(root,{action:'fileHistory',path:'../outside'}),/Invalid/)
    assert.equal((await status()).staged.length,0)
  }finally{
    if(dirname(root)===base&&basename(root).startsWith('branchlight-daily-'))await rm(root,{recursive:true,force:true,maxRetries:3})
  }
})
