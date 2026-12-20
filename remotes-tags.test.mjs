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

for(const scenario of ['publish amended screenshots','abort on conflict','push rejected'])test(`integrate diverged branch: ${scenario}`,async()=>{
  const conflict=scenario==='abort on conflict'
  const {base,root,git,status,call}=await setup()
  const bare=await mkdtemp(join(base,'branchlight-sync-'))
  try{
    git('init','--bare','-b','main',bare)
    git('remote','add','mirror-test',bare)
    const target={remote:'mirror-test'}
    const published=()=>git('--git-dir',bare,'rev-parse','main')
    await writeFile(join(root,'file.txt'),'published\n')
    git('commit','-am','docs')
    git('push','-u',target.remote,'main')
    const tip=published()
    if(conflict)await writeFile(join(root,'file.txt'),'incompatible\n')
    else await writeFile(join(root,'image.png'),Buffer.from([0,1,2,3]))
    git('add','-A');git('commit','--amend','--no-edit')
    const original=git('rev-parse','HEAD'),tree=git('rev-parse','HEAD^{tree}')
    const {snapshot}=await status()
    const preview=await operate(root,{...target,action:'checkDivergence',snapshot})
    assert.deepEqual(preview,{hash:tip,ahead:1,behind:1})
    assert.equal((await status()).snapshot,snapshot)
    assert.equal(published(),tip)
    const confirm=()=>operate(root,{action:'rebasePush',...target,snapshot,hash:preview.hash})
    if(conflict){
      await assert.rejects(confirm(),/已自动中止/)
      assert.equal(published(),tip);assert.equal(git('rev-parse','HEAD'),original)
      assert.equal(git('branch','--show-current'),'main');assert.equal(git('status','--porcelain'),'')
    }else if(scenario==='push rejected'){
      git('--git-dir',bare,'config','receive.hideRefs','refs/heads/main')
      await assert.rejects(confirm(),/本地变基已完成/)
      assert.equal(published(),tip);assert.equal(git('rev-parse','HEAD^'),tip)
      assert.equal(git('rev-parse','HEAD^{tree}'),tree)
    }else{
      await confirm()
      assert.equal(git('rev-parse','HEAD^'),tip)
      assert.equal(git('rev-parse','HEAD^{tree}'),tree)
      assert.equal(published(),git('rev-parse','HEAD'))
      await assert.rejects(confirm(),/刷新/)
      await assert.rejects(call('checkDivergence',target),/已同步/)
    }
  }finally{
    if(dirname(root)===base&&basename(root).startsWith('branchlight-remotes-'))await rm(root,{recursive:true,force:true,maxRetries:3})
    if(dirname(bare)===base&&basename(bare).startsWith('branchlight-sync-'))await rm(bare,{recursive:true,force:true,maxRetries:3})
  }
})

test('integration fetches new objects but refuses changed tips, dirty files and mixed endpoints',async()=>{
  const {base,root,git,status,call}=await setup()
  const bare=await mkdtemp(join(base,'branchlight-sync-'))
  try{
    git('init','--bare','-b','main',bare);git('remote','add','origin',bare);git('push','origin','main')
    const advance=()=>{
      const remoteGit=(...args)=>git('--git-dir',bare,'-c','user.name=Test','-c','user.email=t@example.invalid',...args)
      const id=remoteGit('commit-tree','main^{tree}','-p','main','-m','remote')
      remoteGit('update-ref','refs/heads/main',id);return id
    }
    const remote='origin',tip=advance()
    git('commit','--allow-empty','-m','local')
    const original=git('rev-parse','HEAD'),{snapshot}=await status()
    assert.equal((await call('checkDivergence',{remote})).hash,tip)
    const newer=advance()
    await assert.rejects(operate(root,{action:'rebasePush',snapshot,remote,hash:tip}),/远程分支已变化/)
    assert.equal(git('rev-parse','HEAD'),original);assert.equal(git('--git-dir',bare,'rev-parse','main'),newer)
    git('remote','set-url','--push','origin',root)
    await assert.rejects(call('checkDivergence',{remote}),/单地址/)
    await writeFile(join(root,'untracked.txt'),'keep')
    await assert.rejects(call('checkDivergence',{remote}),/未跟踪文件/)
  }finally{
    if(dirname(root)===base&&basename(root).startsWith('branchlight-remotes-'))await rm(root,{recursive:true,force:true,maxRetries:3})
    if(dirname(bare)===base&&basename(bare).startsWith('branchlight-sync-'))await rm(bare,{recursive:true,force:true,maxRetries:3})
  }
})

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
