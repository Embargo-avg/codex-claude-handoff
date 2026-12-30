'use strict'
const {test}=require('node:test'),a=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const {check,prepare}=require('./setup.cjs')
const {mailbox}=require('./codex-claude-handoff/scripts/mailbox.cjs')
const repo='friend/demo',join=[repo,'art','codex'],create=[...join,'--create-private']
const profile={private:true,visibility:'private',full_name:repo,id:11}
test('check only asks for readiness and does not print raw CLI output',()=>{
  const calls=[]
  const result=check((name,args)=>{
    calls.push([name,...args])
    if(name==='gh')return 'Friend'
    if(name==='claude')return '{"loggedIn":true,"detail":"private text"}'
    return 'private text'
  })
  a.equal(result.owner,'friend')
  a.ok(!JSON.stringify(result).includes('private text'))
  a.deepEqual(calls,[['git','--version'],['gh','api','--hostname','github.com','user','--jq','.login'],['codex','login','status'],['claude','auth','status','--json']])
  const missing=check(()=>{throw Error('private text')})
  a.ok(missing.missing.length>=4)
  a.ok(!JSON.stringify(missing).includes('private text'))
})
test('reject wrong account, malformed destination and the public package before creating anything',()=>{
  const ops=[]
  const exec=(name,args)=>{ops.push(args[0]);return 'other'}
  for(const args of [create,['owner/../repo','art','codex'],['Embargo-avg/codex-claude-handoff','art','claude'],[...join,'--public']]){
    a.throws(()=>prepare(args,{exec}))
  }
  a.deepEqual(ops,['api'])
})
test('creation uncertainty and unverifiable privacy stop before Git',()=>{
  let opens=0
  const deps={exec:(_,args)=>{if(args.includes('user'))return 'friend';throw Error('offline')},open:()=>{opens++}}
  a.throws(()=>prepare(create,deps),/unconfirmed/)
  a.throws(()=>prepare(join,deps),/connection/)
  a.equal(opens,0)
})
test('one repository check rejects unusable destinations before Git or an invitation',()=>{
  for(const [change,error] of [
    [{archived:true,permissions:{push:true}},/archived/],
    [{disabled:true},/disabled/],
    [{permissions:{pull:true,push:false}},/write access/],
    [{private:false,visibility:'public'},/exact private/],
    [{full_name:'other/demo'},/exact private/]
  ]){
    const calls=[]
    const exec=(app,args)=>{calls.push([app,...args]);return JSON.stringify({...profile,...change})}
    a.throws(()=>prepare(join,{exec,open:()=>a.fail('Unexpected Git access')}),error)
    a.deepEqual(calls,[['gh','api','--hostname','github.com','repos/'+repo]])
  }
})
test('existing mailboxes report the limits of read access without trying a write',()=>{
  for(const permissions of [undefined,{}, {push:true}]){
    const ops=[]
    const exec=()=>{ops.push('api');return JSON.stringify({...profile,permissions})}
    const open=()=>action=>{ops.push(action);return ['git','Mailbox readable. Write access not tested.']}
    const result=prepare(join,{exec,open})
    a.deepEqual(ops,['api','doctor'])
    a.match(result,/^Mailbox readable\. Write access not tested\./)
    a.match(result,/as Claude Code/)
  }
})
test('private creation, existing mailbox reuse and both invitations with actual local Git',t=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'pair-')),remote=path.join(home,'r.git')
  t.after(()=>fs.rmSync(home,{recursive:true}))
  fs.mkdirSync(remote)
  const git=(...args)=>execFileSync('git',args,{cwd:remote,windowsHide:true,encoding:'utf8'}).trim()
  git('init','--bare','-q','--object-format=sha1','--initial-branch=main')
  const tree=git('write-tree')
  const head=git('-c','user.name=Fixture','-c','user.email=mail@example.invalid','-c','commit.gpgSign=false','commit-tree',tree,'-m','seed')
  git('update-ref','refs/heads/main',head)
  const calls=[]
  const fake=(_,args)=>{
    if(args[0]==='repo'){calls.push(args);return ''}
    if(args.includes('user'))return 'friend'
    a.equal(args.at(-1),'repos/'+repo)
    return JSON.stringify(profile)
  }
  const deps={exec:fake,open:(r,p,role)=>mailbox(r,p,role,{home,remote,gh:fake})}
  const first=prepare(create,deps),second=prepare([repo,'art','claude'],deps)
  a.match(first,/^Mailbox created\./)
  a.match(second,/^Mailbox readable\. Write access not tested\./)
  a.match(first,/as Claude Code/);a.match(second,/as Codex/)
  a.ok(first.includes(repo)&&first.includes('SETUP.md'))
  a.deepEqual(calls,[['repo','create',repo,'--private','--add-readme']])
  a.equal(git('rev-parse','HEAD'),head)
  a.equal(git('rev-list','--count','refs/heads/agent-handoffs-art'),'1')
  for(const folder of fs.readdirSync(path.join(home,'.codex-claude-handoff'))){
    a.ok(!fs.existsSync(path.join(home,'.codex-claude-handoff',folder,'automatic.json')))
  }
  // A valid mailbox root followed by an invalid change cannot receive automatic alerts.
  const ref='refs/heads/agent-handoffs-art',parent=git('rev-parse',ref)
  const bad=git('-c','user.name=Fixture','-c','user.email=mail@example.invalid','-c','commit.gpgSign=false',
    'commit-tree',git('rev-parse',parent+'^{tree}'),'-p',parent,'-m','empty change')
  git('update-ref',ref,bad,parent)
  a.throws(()=>prepare(join,deps),/Manual review/)
  a.equal(git('rev-parse',ref),bad)
})
