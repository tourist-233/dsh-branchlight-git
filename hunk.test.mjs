import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {operate} from './git.js'

test('stage and unstage one hunk and hide whitespace-only changes in preview',async()=>{
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,'branchlight-hunk-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
  const status=()=>operate(root,{action:'status'})
  const call=async(action,extra={})=>operate(root,{action,snapshot:(await status()).snapshot,...extra})
  const note=join(root,'note.txt')
  const original=Array.from({length:12},(_,i)=>`line ${i+1}`).join('\n')+'\n'
  try {
    git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false');git('config','core.autocrlf','false')
    await writeFile(note,original)
    await call('stage');await call('commit',{value:'base'})
    const changed=original.replace('line 2','changed two').replace('line 11','changed eleven')
    await writeFile(note,changed)
    const raw=await operate(root,{action:'diff',path:'note.txt'})
    assert.equal((raw.match(/^@@ /gm)||[]).length,2)
    await assert.rejects(call('stageHunk',{path:'note.txt',hunk:99}),/Hunk changed/)
    await call('stageHunk',{path:'note.txt',staged:false,hunk:0})
    const partial=await status()
    assert(partial.staged.some(f=>f.path==='note.txt'))
    assert(partial.modified.some(f=>f.path==='note.txt'))
    const index=git('show',':note.txt')
    assert.match(index,/changed two/);assert.doesNotMatch(index,/changed eleven/)
    const work=await readFile(note,'utf8')
    assert.match(work,/changed two/);assert.match(work,/changed eleven/)
    const cached=await operate(root,{action:'diff',path:'note.txt',staged:true})
    assert.equal((cached.match(/^@@ /gm)||[]).length,1)
    assert.match(cached,/changed two/)
    await call('stageHunk',{path:'note.txt',staged:true,hunk:0})
    const unstaged=await status()
    assert.equal(unstaged.staged.length,0)
    assert(unstaged.modified.some(f=>f.path==='note.txt'))
    git('checkout','--','note.txt')
    await writeFile(note,original.replace('line 2\n','line 2   \n'))
    assert.match(await operate(root,{action:'diff',path:'note.txt'}),/line 2/)
    assert.equal((await operate(root,{action:'diff',path:'note.txt',ignoreWhitespace:true})).trim(),'')
  } finally {
    if(dirname(root)===base&&basename(root).startsWith('branchlight-hunk-'))await rm(root,{recursive:true,force:true,maxRetries:3})
  }
})
