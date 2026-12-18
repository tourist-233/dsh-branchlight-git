import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,readFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

test('stage and unstage one hunk and hide whitespace-only changes in preview',async()=>{
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,'branchlight-hunk-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  const status=()=>operate(root,{action:'status'})
  const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
  const note=join(root,'note.txt'),original=Array.from({length:12},(_,i)=>`line ${i+1}`).join('\n')+'\n'
  try{
    git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
    await writeFile(note,original);await call('stage');await call('commit',{value:'base'})
    await writeFile(note,original.replace('line 2','changed two').replace('line 11','changed eleven'))
    const diff=await operate(root,{action:'diff',path:'note.txt'})
    assert.equal((diff.match(/^@@ /gm)||[]).length,2)
    await call('stageHunk',{path:'note.txt',hunk:0})
    let s=await status();assert(s.staged.some(f=>f.path==='note.txt'));assert(s.modified.some(f=>f.path==='note.txt'))
    const cached=git('show',':note.txt');assert.match(cached,/changed two/);assert.doesNotMatch(cached,/changed eleven/)
    assert.match(await readFile(note,'utf8'),/changed eleven/)
    assert.equal((await operate(root,{action:'diff',path:'note.txt',staged:true})).match(/^@@ /gm).length,1)
    await call('stageHunk',{path:'note.txt',hunk:0,staged:true})
    s=await status();assert.equal(s.staged.length,0);assert(s.modified.some(f=>f.path==='note.txt'))
    await writeFile(note,original.replace('line 2\n','line 2   \n'))
    assert.match(await operate(root,{action:'diff',path:'note.txt'}),/line 2/)
    assert.equal((await operate(root,{action:'diff',path:'note.txt',ignoreWhitespace:true})).trim(),'')
    await assert.rejects(operate(root,{action:'diff',path:'note.txt',ignoreWhitespace:'true'}),/Invalid whitespace/)
    await writeFile(note,'x'.repeat(2097153))
    await assert.rejects(operate(root,{action:'diff',path:'note.txt'}),/Over 2 MiB/)
  }finally{if(dirname(root)===base&&basename(root).startsWith('branchlight-hunk-'))await rm(root,{recursive:true,force:true,maxRetries:3})}
})

test('large directories cannot be batch-staged from one directory action',async()=>{
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,'branchlight-tree-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  try{
    git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false')
    await mkdir(join(root,'src'),{recursive:true});await writeFile(join(root,'src','file.txt'),'base\n');git('add','-A');git('commit','-m','base')
    for(let i=0;i<501;i++)await writeFile(join(root,'src',`new-${i}.txt`),'new\n')
    await assert.rejects(operate(root,{action:'stage',path:'src'}),/Too many files/)
  }finally{if(dirname(root)===base&&basename(root).startsWith('branchlight-tree-'))await rm(root,{recursive:true,force:true,maxRetries:3})}
})
