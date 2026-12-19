import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

async function setup(){
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,'branchlight-remotes-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
  await writeFile(join(root,'file.txt'),'first\n');git('add','-A');git('commit','-m','first')
  const status=()=>operate(root,{action:'status'})
  const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
  return {base,root,git,status,call}
}

test('multiple remotes can be added, edited, listed and removed with snapshot protection',async()=>{
  const {base,root,call}=await setup()
  try{
    await call('remoteSave',{name:'gitee',mode:'add',value:'https://gitee.com/alice/project.git'})
    await call('remoteSave',{name:'github',mode:'add',value:'git@github.com:alice/project.git'})
    let list=await operate(root,{action:'remoteList'})
    assert.deepEqual(list.map(item=>[item.name,item.provider]),[['gitee','gitee'],['github','github']])
    await assert.rejects(call('remoteSave',{name:'gitee',mode:'add',value:'https://gitee.com/bob/project.git'}),/already exists/)
    await assert.rejects(call('remoteSave',{name:'--help',mode:'add',value:'https://gitee.com/bob/project.git'}),/Invalid remote name/)
    await call('remoteSave',{name:'gitee',mode:'both',value:'https://gitee.com/bob/project.git'})
    await call('remoteSave',{name:'gitee',mode:'pushOnly',value:'https://gitee.com/bob/push.git'})
    list=await operate(root,{action:'remoteList'})
    const gitee=list.find(item=>item.name==='gitee')
    assert.equal(gitee.address,'https://gitee.com/bob/project.git')
    assert.equal(gitee.pushAddress,'https://gitee.com/bob/push.git')
    assert.equal(gitee.pushOnly,true)
    await assert.rejects(call('remoteRemove',{value:'missing'}),/Unknown remote/)
    await call('remoteRemove',{value:'gitee'})
    list=await operate(root,{action:'remoteList'})
    assert.deepEqual(list.map(item=>item.name),['github'])
    for(const value of ['bad name','feature..x','topic.lock','-leading']){
      await assert.rejects(call('create',{value}),error=>/分支或标签名称无效/.test(error.message)&&error.message!=='1')
    }
    await assert.rejects(call('tag',{value:'bad tag'}),/分支或标签名称无效/)
  }finally{
    if(dirname(root)===base&&basename(root).startsWith('branchlight-remotes-'))await rm(root,{recursive:true,force:true,maxRetries:3})
  }
})

test('tag push and explicit remote push use the selected remote without force-overwriting tags',async()=>{
  const {base,root,git,status,call}=await setup()
  const bare=await mkdtemp(join(base,'branchlight-bare-'))
  try{
    execFileSync('git',['init','--bare','-b','main',bare],{encoding:'utf8'})
    git('remote','add','gitee',bare)
    const head=git('rev-parse','HEAD')
    git('tag','v1')
    await call('pushTag',{value:'v1',remote:'gitee'})
    assert.equal(git('--git-dir',bare,'rev-parse','refs/tags/v1'),head)
    assert.equal(git('--git-dir',bare,'for-each-ref','refs/heads'),'')
    await assert.rejects(call('pushTag',{value:'missing',remote:'gitee'}),/Unknown tag/)
    await assert.rejects(call('pushTag',{value:'v1',remote:'missing'}),/Unknown push remote/)
    await assert.rejects(call('push',{remote:'--help'}),/Unknown push remote/)
    await assert.rejects(call('push',{remote:'gitee',username:'bad name'}),/Invalid account username/)
    await call('push',{remote:'gitee',username:'alice'})
    assert.equal(git('--git-dir',bare,'rev-parse','refs/heads/main'),head)
    git('tag','v2')
    await writeFile(join(root,'file.txt'),'second\n')
    await call('stage',{path:'file.txt'})
    await call('commitPush',{value:'second',remote:'gitee'})
    const second=git('rev-parse','HEAD')
    assert.notEqual(second,head)
    assert.equal(git('--git-dir',bare,'rev-parse','refs/heads/main'),second)
    assert.equal(git('--git-dir',bare,'rev-parse','refs/tags/v1'),head)
    assert.throws(()=>git('--git-dir',bare,'rev-parse','refs/tags/v2'))
  }finally{
    if(dirname(root)===base&&basename(root).startsWith('branchlight-remotes-'))await rm(root,{recursive:true,force:true,maxRetries:3})
    if(dirname(bare)===base&&basename(bare).startsWith('branchlight-bare-'))await rm(bare,{recursive:true,force:true,maxRetries:3})
  }
})
