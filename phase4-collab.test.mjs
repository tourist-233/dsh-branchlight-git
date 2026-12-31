import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {collab,parseRemoteUrl,parseCredentialOutput} from './collab.js'
import {sanitizeEvidence,sanitizeStat} from './draft.js'

async function makeRepo(remoteUrl){
  const base=await realpath(tmpdir()),root=await mkdtemp(join(base,'branchlight-collab-'))
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
  git('init','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');git('config','commit.gpgsign','false')
  await writeFile(join(root,'a.txt'),'base\n');git('add','-A');git('commit','-m','base commit')
  git('switch','-c','feature');await writeFile(join(root,'a.txt'),'feature change\n');git('add','-A');git('commit','-m','feat: change feature file')
  git('remote','add','origin',remoteUrl)
  return {root,head:git('rev-parse','HEAD'),cleanup:()=>dirname(root)===base&&basename(root).startsWith('branchlight-collab-')?rm(root,{recursive:true,force:true,maxRetries:5}):Promise.resolve()}
}

function modelContext(reply,capture){
  return {
    agents:{get:()=>({model:{current:()=>({provider:'test',model:'test-model'})}})},
    llm:{async *stream(options){
      if(capture)capture(options)
      yield {type:'text-delta',text:reply}
      yield {type:'finish',reason:{kind:'stop'}}
    }},
  }
}

const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json'}})
const credential=async()=>({username:'tester',password:'secret-token'})
const signal=()=>new AbortController().signal

test('remote URL parsing and credential output validation cover supported platforms',()=>{
  assert.equal(parseRemoteUrl('https://github.com/acme/demo.git').provider,'github')
  assert.equal(parseRemoteUrl('git@github.com:acme/demo.git').path,'acme/demo')
  const gitlab=parseRemoteUrl('https://gitlab.com/group/sub/demo.git')
  assert.equal(gitlab.provider,'gitlab');assert.equal(gitlab.path,'group/sub/demo');assert.equal(gitlab.apiBase,'https://gitlab.com/api/v4')
  const gitee=parseRemoteUrl('git@gitee.com:acme/demo.git')
  assert.equal(gitee.provider,'gitee');assert.equal(gitee.apiBase,'https://gitee.com/api/v5')
  for(const bad of ['https://token@github.com/acme/demo.git','https://bitbucket.org/acme/demo.git','https://github.com/only-owner','https://gitlab.com:8443/a/b','http://github.com/a/b']){
    assert.throws(()=>parseRemoteUrl(bad))
  }
  assert.deepEqual(parseCredentialOutput('protocol=https\nhost=github.com\nusername=alice\npassword=abc=123\n\n','fallback'),{username:'alice',password:'abc=123'})
  assert.equal(parseCredentialOutput('username=alice\npassword=abc\n','fallback').username,'alice')
  assert.throws(()=>parseCredentialOutput('protocol=https\nhost=evil.example\nusername=alice\npassword=abc\n\n','fallback','github.com'),/其他主机/)
  assert.throws(()=>parseCredentialOutput('username=alice\n\n'),/访问令牌/)
  assert.throws(()=>parseCredentialOutput('password='+'x'.repeat(8193)),/访问令牌/)
})

test('GitHub overview lists PRs and checks without leaking the token',async()=>{
  const repo=await makeRepo('https://github.com/acme/demo.git')
  const seen=[]
  const sha='a'.repeat(40)
  const fetchImpl=async(url,options)=>{
    const parsed=new URL(url);seen.push({url:parsed,options})
    if(parsed.pathname==='/repos/acme/demo'&&!options.method||parsed.pathname==='/repos/acme/demo'&&options.method==='GET')return json({default_branch:'main',html_url:'https://github.com/acme/demo'})
    if(parsed.pathname==='/repos/acme/demo/pulls')return json([{number:5,title:'Feature PR',state:'open',draft:false,user:{login:'tester'},html_url:'https://github.com/acme/demo/pull/5',head:{ref:'feature',sha},base:{ref:'main'},mergeable_state:'clean',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-02T00:00:00Z'}])
    if(parsed.pathname===`/repos/acme/demo/commits/${sha}/check-runs`)return json({check_runs:[{id:11,name:'tests',status:'completed',conclusion:'failure',html_url:'https://github.com/acme/demo/actions/runs/1',output:{title:'Tests failed',summary:'assertion failed',text:'stack line\npassword=supersecret'}}]})
    if(parsed.pathname===`/repos/acme/demo/commits/${sha}/status`)return json({statuses:[{context:'build',state:'success',target_url:'https://ci.example.invalid/1',description:'passed'}]})
    return json({message:'not found'},404)
  }
  try{
    const result=await collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prOverview',remote:'origin',username:'tester'}})
    assert.equal(result.provider,'github');assert.equal(result.platform,'GitHub');assert.equal(result.term,'Pull Request')
    assert.equal(result.branch,'feature');assert.equal(result.defaultBranch,'main')
    assert(result.baseBranches.includes('main'),'base branch list includes local main')
    assert.equal(result.prs.length,1);assert.equal(result.prs[0].number,5)
    assert.equal(result.prs[0].checksState,'failure');assert.equal(result.prs[0].checks.length,2)
    assert.equal(result.prs[0].checks[0].name,'tests')
    const list=seen.find(call=>call.url.pathname==='/repos/acme/demo/pulls')
    assert.equal(list.url.searchParams.get('head'),'acme:feature')
    assert.equal(seen[0].options.headers.Authorization,'Bearer secret-token')
    assert(!JSON.stringify(result).includes('secret-token'),'token is not returned to the UI')
  }finally{await repo.cleanup()}
})

test('GitHub creation, AI PR draft and failure analysis keep actions explicit',async()=>{
  const repo=await makeRepo('https://github.com/acme/demo.git')
  const sha='a'.repeat(40)
  const calls=[]
  let remoteSha=repo.head
  const fetchImpl=async(url,options)=>{
    const parsed=new URL(url);calls.push({url:parsed,options})
    if(parsed.pathname==='/repos/acme/demo/git/ref/heads/feature')return json({object:{sha:remoteSha}})
    if(parsed.pathname==='/repos/acme/demo/pulls'&&options.method==='POST')return json({number:8,html_url:'https://github.com/acme/demo/pull/8',title:JSON.parse(options.body).title},201)
    if(parsed.pathname==='/repos/acme/demo/pulls/5')return json({title:'Feature PR',head:{sha}})
    if(parsed.pathname===`/repos/acme/demo/commits/${sha}/check-runs`)return json({check_runs:[{id:11,name:'tests',status:'completed',conclusion:'failure',html_url:'https://github.com/acme/demo/actions/runs/1',output:{title:'Tests failed',summary:'assertion failed',text:'AssertionError: expected 2 got 3\npassword=supersecret'}}]})
    if(parsed.pathname===`/repos/acme/demo/commits/${sha}/status`)return json({statuses:[]})
    if(parsed.pathname==='/repos/acme/demo/check-runs/11/annotations')return json([{path:'src/a.js',start_line:10,title:'Assertion',message:'expected 2 got 3'}])
    return json({message:'not found'},404)
  }
  try{
    const created=await collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prCreate',remote:'origin',username:'tester',base:'main',title:'My PR',body:'Description',mode:'ready',hash:repo.head,branch:'feature',value:'https://github.com/acme/demo'}})
    assert.equal(created.number,8);assert.equal(created.url,'https://github.com/acme/demo/pull/8');assert.equal(created.platform,'GitHub')
    const post=calls.find(call=>call.options.method==='POST')
    assert.deepEqual(JSON.parse(post.options.body),{title:'My PR',head:'feature',base:'main',body:'Description',draft:false})
    await assert.rejects(collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prCreate',remote:'origin',base:'main',title:'My PR',hash:'b'.repeat(40),branch:'feature'}}),/提交已变化/)
    await assert.rejects(collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prCreate',remote:'origin',base:'main',title:'My PR',hash:repo.head,branch:'other'}}),/当前分支已变化/)
    const postsBefore=()=>calls.filter(call=>call.options.method==='POST').length
    const countBefore=postsBefore()
    remoteSha='d'.repeat(40)
    await assert.rejects(collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prCreate',remote:'origin',base:'main',title:'My PR',hash:repo.head,branch:'feature'}}),/远程分支不存在或与当前提交不一致/)
    assert.equal(postsBefore(),countBefore,'no PR is created when the remote branch is stale or not pushed')
    remoteSha=repo.head

    const callsBeforeDraft=calls.length
    let draftPrompt
    const draft=await collab(modelContext('```json\n'+JSON.stringify({title:'Add feature change',body:'## Summary\n- changed a.txt'})+'\n```',options=>{draftPrompt=options}),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prDraft',remote:'origin',base:'main',language:'en'}})
    assert.deepEqual(draft,{title:'Add feature change',body:'## Summary\n- changed a.txt'})
    assert.equal(draftPrompt.purpose,'branchlight-git-pr-draft')
    assert(draftPrompt.messages[0].content[0].text.includes('feat: change feature file'))
    assert(draftPrompt.messages[0].content[0].text.includes('feature change'))
    assert(!calls.slice(callsBeforeDraft).some(call=>call.options.method==='POST'&&call.url.pathname.endsWith('/pulls')),'AI draft never creates a PR')

    let analysisPrompt
    const result=await collab(modelContext('Likely cause: assertion mismatch.',options=>{analysisPrompt=options}),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'ciAnalyze',remote:'origin',username:'tester',value:'5',language:'en'}})
    assert.equal(result.prNumber,5);assert.equal(result.analysis,'Likely cause: assertion mismatch.')
    assert.deepEqual(result.checks,['tests'])
    const sent=analysisPrompt.messages[0].content[0].text
    assert(sent.includes('AssertionError: expected 2 got 3'));assert(sent.includes('expected 2 got 3'))
    assert(!sent.includes('supersecret')&&!sent.includes('secret-token'),'sensitive log lines and tokens never reach the model')
  }finally{await repo.cleanup()}
})

test('GitLab adapter uses merge requests, pipelines and job traces with token fallback',async()=>{
  const repo=await makeRepo('https://gitlab.com/group/sub/demo.git')
  const project='group%2Fsub%2Fdemo',sha='b'.repeat(40)
  const calls=[];let bearerAttempts=0,forceFallback=true
  const fetchImpl=async(url,options)=>{
    const parsed=new URL(url);calls.push({url:parsed,options})
    if(!options.headers.Authorization&&options.headers['PRIVATE-TOKEN'])bearerAttempts++
    if(forceFallback&&parsed.pathname===`/api/v4/projects/${project}`&&options.method==='GET'&&options.headers.Authorization){forceFallback=false;return json({message:'unauthorized'},401)}
    if(parsed.pathname===`/api/v4/projects/${project}`&&options.method==='GET')return json({default_branch:'main',web_url:'https://gitlab.com/group/sub/demo'})
    if(parsed.pathname===`/api/v4/projects/${project}/merge_requests`&&options.method==='GET')return json([{iid:3,title:'MR title',state:'opened',draft:false,author:{username:'tester'},web_url:'https://gitlab.com/group/sub/demo/-/merge_requests/3',source_branch:'feature',target_branch:'main',sha,detailed_merge_status:'mergeable',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-02T00:00:00Z',head_pipeline:{id:77,status:'failed',web_url:'https://gitlab.com/group/sub/demo/-/pipelines/77'}}])
    if(parsed.pathname===`/api/v4/projects/${project}/pipelines/77/jobs`)return json([{id:91,name:'test',stage:'test',status:'failed',web_url:'https://gitlab.com/group/sub/demo/-/jobs/91'}])
    if(parsed.pathname===`/api/v4/projects/${project}/repository/branches/feature`)return json({commit:{id:repo.head}})
    if(parsed.pathname===`/api/v4/projects/${project}/merge_requests`&&options.method==='POST')return json({iid:4,web_url:'https://gitlab.com/group/sub/demo/-/merge_requests/4',title:JSON.parse(options.body).title},201)
    if(parsed.pathname===`/api/v4/projects/${project}/merge_requests/3`)return json({title:'MR title',head_pipeline:{id:77,status:'failed'}})
    if(parsed.pathname===`/api/v4/projects/${project}/jobs/91/trace`)return new Response('FAIL test\nAuthorization: Bearer abcdef123456\nreal failure line\n',{status:200,headers:{'content-type':'text/plain'}})
    return json({message:'not found'},404)
  }
  try{
    const overview=await collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prOverview',remote:'origin'}})
    assert.equal(overview.provider,'gitlab');assert.equal(overview.term,'Merge Request');assert.equal(overview.prs[0].number,3)
    assert.equal(overview.prs[0].checksState,'failure');assert.equal(overview.prs[0].checks[0].name,'test')
    const create=await collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prCreate',remote:'origin',base:'main',title:'My MR',body:'MR body',mode:'draft',hash:repo.head,branch:'feature',value:'https://gitlab.com/group/sub/demo'}})
    assert.equal(create.number,4);assert.equal(create.title,'Draft: My MR')
    const post=calls.find(call=>call.options.method==='POST')
    assert.deepEqual(JSON.parse(post.options.body),{source_branch:'feature',target_branch:'main',title:'Draft: My MR',description:'MR body'})
    let prompt
    const result=await collab(modelContext('Pipeline failed at test.',options=>{prompt=options}),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'ciAnalyze',remote:'origin',value:'3',language:'en'}})
    assert.equal(result.analysis,'Pipeline failed at test.')
    const evidence=prompt.messages[0].content[0].text
    assert(evidence.includes('real failure line'))
    assert(!evidence.includes('abcdef123456')&&!evidence.includes('Authorization: Bearer'))
    assert.equal(bearerAttempts,1,'GitLab falls back to PRIVATE-TOKEN after a Bearer 401')
  }finally{await repo.cleanup()}
})

test('Gitee supports PR list and creation while reporting CI checks as unsupported',async()=>{
  const repo=await makeRepo('git@gitee.com:acme/demo.git')
  const calls=[]
  const fetchImpl=async(url,options)=>{
    const parsed=new URL(url);calls.push({url:parsed,options})
    if(parsed.pathname==='/api/v5/repos/acme/demo'&&options.method==='GET')return json({default_branch:'master'})
    if(parsed.pathname==='/api/v5/repos/acme/demo/pulls'&&options.method==='GET')return json([
      {number:2,title:'Gitee PR',state:'open',user:{login:'tester'},html_url:'https://gitee.com/acme/demo/pulls/2',source_branch:'feature',target_branch:'main',sha:'c'.repeat(40),merge_status:'can_be_merged'},
      {number:1,title:'Other branch',state:'open',source_branch:'other',target_branch:'main'},
    ])
    if(parsed.pathname==='/api/v5/repos/acme/demo/branches/feature')return json({commit:{sha:repo.head}})
    if(parsed.pathname==='/api/v5/repos/acme/demo/pulls'&&options.method==='POST'){const body=JSON.parse(options.body);return json({number:3,html_url:'https://gitee.com/acme/demo/pulls/3',title:body.title},201)}
    return json({message:'not found'},404)
  }
  try{
    const overview=await collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prOverview',remote:'origin'}})
    assert.equal(overview.provider,'gitee');assert.equal(overview.checksSupported,false)
    assert.equal(overview.prs.length,1);assert.equal(overview.prs[0].number,2);assert(overview.prs[0].checksNote.includes('CI'))
    assert.equal(calls[0].options.headers.Authorization,'token secret-token')
    const created=await collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'prCreate',remote:'origin',base:'main',title:'Gitee PR',body:'body',mode:'ready',hash:repo.head,branch:'feature',value:'https://gitee.com/acme/demo'}})
    assert.equal(created.number,3);assert.equal(created.platform,'Gitee')
    await assert.rejects(collab(modelContext('',null),{root:repo.root,session:{id:'s'},signal:signal(),credential,fetchImpl,request:{action:'ciAnalyze',remote:'origin',value:'2',language:'en'}}),/暂不提供 CI/)
  }finally{await repo.cleanup()}
})

test('CI evidence sanitizer strips terminal codes, credentials and private keys',()=>{
  const text=sanitizeEvidence('\x1b[31mFAIL test\x1b[0m\npassword=abc\ntoken: xyz\nglpat-abcdefghijklmnopqrst\nDB_PASS=hunter2\nJWT=eyJhbGciOi\ncontact dev@example.invalid\n-----BEGIN PRIVATE KEY-----\nsecret\n-----END PRIVATE KEY-----\nnormal line',1000)
  assert(text.includes('FAIL test'));assert(text.includes('normal line'))
  assert(!text.includes('password=abc')&&!text.includes('token: xyz')&&!text.includes('secret'))
  assert(!text.includes('dev@example.invalid')&&!text.includes('\x1b'))
  assert(!text.includes('glpat-')&&!text.includes('DB_PASS=')&&!text.includes('JWT='))
  const stat=sanitizeStat(' .env | 2 +-\n src/app.js | 3 ++-\n id_rsa | 1 +')
  assert(stat.includes('src/app.js'));assert(!stat.includes('.env')&&!stat.includes('id_rsa'),'PR statistics filter sensitive filenames')
})
