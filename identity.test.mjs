import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import cp from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { identity } from './identity.js'

// All subprocesses are stubs: no browser, control panel, user config or account access.
test('identity command boundaries', async t => {
  const calls = []
  const config = new Map()
  const fake = t.mock.method(cp,'spawn',(exe,args,opts) => {
    const record={exe,args,opts};calls.push(record)
    const child = new EventEmitter()
    let stdin=''
    if (opts.stdio[0] === 'pipe') child.stdin={on(){},end(data){stdin=data}}
    if (opts.stdio[1] === 'pipe') child.stdout = new PassThrough()
    if (opts.stdio[2] === 'pipe') child.stderr = new PassThrough()
    queueMicrotask(() => {
      let output = '', code = 0
      if (args[0] === 'rev-parse') output = process.cwd()
      if (args[0] === 'check-ref-format') output='main'
      if (args[0] === 'config') {
        if (args.includes('--get')) {
          output = config.get(args.at(-1)) || ''
          if (!output) code = 1
        } else {
          const key=args.at(-2),value=args.at(-1)
          config.set(key,value)
        }
      }
      if (args.includes('list')) {
        output = 'warning: not an account\r\nalice\r\ninvalid text\r\nhttps://example.invalid\r\nBob-2\r\nalice'
        child.stderr?.end(output+'\n')
      } else child.stdout?.end(output+'\n')
      record.input=stdin
      child.emit('close',code)
    })
    return child
  })
  syncBuiltinESMExports()
  t.after(()=>{fake.mock.restore();syncBuiltinESMExports()})
  const action = (action,fields={}) => identity('not-a-repository',{action,...fields})
  await assert.rejects(action('githubLogout',{value:'--browser'}))
  await assert.rejects(action('identitySave',{name:'a\nb',email:'a@example.invalid'}))
  await assert.rejects(action('identitySave',{name:'a',email:'not-email'}))
  await assert.rejects(action('other'))
  assert.equal(calls.length,0)
  assert.deepEqual(await action('githubAccounts'),{available:true,accounts:['alice','Bob-2']})
  await assert.rejects(action('githubLogout',{value:'unlisted'}))
  assert.equal(calls.length,2)
  await action('githubLogout',{value:'alice'})
  assert.deepEqual(calls.at(-1).args,['credential-manager','github','logout','alice','--no-ui'])
  assert.deepEqual(await action('githubLogin'),{ok:true})
  assert.deepEqual(calls.at(-1).args,['credential-manager','github','login','--browser'])
  assert.deepEqual(calls.at(-1).opts.stdio,['ignore','ignore','ignore'])
  const gcmEnv = calls.find(c=>c.args[0]==='credential-manager').opts.env
  assert.notEqual(gcmEnv.GCM_CREDENTIAL_STORE,'wincred')
  await action('credentialManager')
  assert.match(calls.at(-1).exe,/System32[\\/]control\.exe$/)
  assert.deepEqual(calls.at(-1).args,['/name','Microsoft.CredentialManager'])
  assert(calls.every(x=>x.opts.cwd !== 'not-a-repository'))
  assert.deepEqual(await identity(process.cwd(),{action:'identity'}),{name:'',email:'',localName:'',localEmail:''})
  const name='测试作者', email='test@example.invalid'
  assert.deepEqual(await identity(process.cwd(),{action:'identitySave',name,email}),{name,email,localName:name,localEmail:email})
  const writes=calls.filter(c=>c.args[0]==='config'&&!c.args.includes('--get'))
  assert.deepEqual(writes.map(c=>c.args),[['config','--local','user.name',name],['config','--local','user.email',email]])
  const globalName='Global Author',globalEmail='global@example.invalid'
  await assert.rejects(action('globalIdentitySave',{name:'',email:'bad'}))
  assert.deepEqual(await action('globalIdentitySave',{name:globalName,email:globalEmail}),{name:globalName,email:globalEmail})
  assert.deepEqual(calls.slice(-4).map(c=>c.args),[
    ['config','--global','user.name',globalName],['config','--global','user.email',globalEmail],
    ['config','--global','--get','user.name'],['config','--global','--get','user.email'],
  ])
  const beforeStore=calls.length
  await assert.rejects(action('accountStore',{provider:'gitee',host:'bad/host',username:'alice',value:'secret-token'}))
  await assert.rejects(action('accountStore',{provider:'gitee',host:'gitee.com',username:'bad name',value:'secret-token'}))
  await assert.rejects(action('accountStore',{provider:'gitee',host:'gitee.com',username:'alice',value:'secret\ntoken'}))
  assert.equal(calls.length,beforeStore)
  assert.deepEqual(await action('accountStore',{provider:'gitee',host:'gitee.com',username:'alice',value:'secret-token'}),{ok:true})
  assert.equal(calls.length,beforeStore+1)
  const stored=calls.at(-1)
  assert.deepEqual(stored.args,['credential-manager','store'])
  assert.equal(stored.opts.stdio[0],'pipe')
  assert.equal(stored.input,'protocol=https\nhost=gitee.com\nusername=alice\npassword=secret-token\n\n')
  assert(!stored.args.join(' ').includes('secret-token'))
  fake.mock.mockImplementation(()=>{throw Error('private subprocess details')})
  assert.deepEqual(await action('githubAccounts'),{available:false,accounts:[]})
  for (const key of ['githubLogin','githubLogout','credentialManager','identity']) {
    await assert.rejects(action(key,{value:'alice'}),e=>!e.message.includes('private subprocess details'))
  }
})

test('default branch validation and environment diagnostics', async t => {
  const calls=[]
  const fake=t.mock.method(cp,'spawn',(exe,args,opts)=>{
    calls.push({exe,args,opts})
    const child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough()
    queueMicrotask(()=>{let output='';if(args[0]==='--version')output='git version 2.45.0';else if(args[0]==='credential-manager')output='GCM 2.6.0';else if(args[0]==='check-ref-format')output='main';child.stdout.end(output+'\n');child.emit('close',0)})
    return child
  })
  syncBuiltinESMExports();t.after(()=>{fake.mock.restore();syncBuiltinESMExports()})
  assert.deepEqual(await identity(process.cwd(),{action:'environmentInfo'}),{git:{available:true,version:'git version 2.45.0'},credentialManager:{available:true,version:'GCM 2.6.0'},platform:process.platform})
  await assert.rejects(identity(process.cwd(),{action:'defaultBranchSave',value:'bad name'}))
  assert.deepEqual(await identity(process.cwd(),{action:'defaultBranchSave',value:'main'}),{value:''})
  assert.ok(calls.some(call=>call.args.includes('init.defaultBranch')))
})
