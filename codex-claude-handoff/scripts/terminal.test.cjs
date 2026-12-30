'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {test}=require('node:test'),a=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {address}=require('./mailbox.cjs')
const {command,deliver}=require('./auto.cjs')
const {monitor,end}=require('./terminal.cjs')
function lab(t){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'terminal test ')),id=randomUUID(),other=randomUUID()
  const prev=process.env.CLAUDE_CODE_SESSION_ID
  process.env.CLAUDE_CODE_SESSION_ID=id
  const {repo,project,role}={repo:'example/private',project:'demo',role:'claude'}
  const history=['0'.repeat(40)],messages=new Map(),alerts=[]
  function create(name){
    const c=address(repo,name,role,home)
    fs.mkdirSync(c.dir,{recursive:true})
    return {...c,tip:()=>history.at(-1),sync:()=>({head:history.at(-1),history,messages,received:new Set(),invalid:[]}),
      reviewed:()=>false,sensitive:()=>false}
  }
  const c=create(project)
  let clock=0,checks=0
  const source=()=>{checks++;return {repoId:5,comments:[]}}
  const sessions=new Set()
  function start(session=id){
    const m=monitor(session,{home,now:()=>clock,source,open:()=>({channel:c}),emit:line=>alerts.push(line)})
    sessions.add(m);return m
  }
  function close(m){m.close();sessions.delete(m)}
  t.after(()=>{
    if(prev===undefined)delete process.env.CLAUDE_CODE_SESSION_ID
    else process.env.CLAUDE_CODE_SESSION_ID=prev
    for(const m of sessions)close(m)
    fs.rmSync(home,{recursive:true})
  })
  function add(body='untrusted reply'){
    const rev=history.length.toString(16).padStart(40,'0')
    history.push(rev);messages.set(rev,{body,kind:'report',to:role});return rev
  }
  const connect=(chan=c,api=source)=>command(chan,'connect',['here'],api)
  const poll=m=>{clock+=11000;return m.poll()}
  return {c,home,id,other,source,start,close,add,poll,alerts,checks:()=>checks,create,connect}
}
test('only the selected local chat receives one reference, even after restart and 1000 empty checks',t=>{
  const l=lab(t),wrong=l.start(l.other)
  a.throws(()=>l.connect(),/plugin/)
  l.poll(wrong);a.equal(l.checks(),0)
  const m=l.start();l.add('old');l.connect()
  for(let i=0;i<1000;i++)l.poll(m)
  a.equal(l.alerts.length,0)
  const rev=l.add();l.poll(wrong);l.poll(m);l.poll(m)
  a.equal(l.alerts.length,1);a.ok(l.alerts[0].includes(rev));a.ok(!l.alerts[0].includes('untrusted reply'))
  l.close(m);const resumed=l.start();l.poll(resumed);l.poll(resumed)
  a.equal(l.alerts.length,1)
  a.throws(()=>command(l.c,'startup',['enable']),/only while/)
  a.throws(()=>deliver(l.c,'terminal:'+l.id,[{ref:'comment 11'}],()=>a.fail('Unexpected CLI')),/plugin/)
})
test('a competing monitor or second project cannot take the chat during setup',t=>{
  const l=lab(t),second=l.create('second')
  l.start()
  a.throws(()=>l.start(),/active monitor/)
  l.connect(l.c,()=>{a.throws(()=>l.connect(second),/Another setup/);return l.source()})
  a.throws(()=>l.connect(second),/separate chat/)
  a.equal(fs.existsSync(path.join(second.dir,'automatic.json')),false)
})
test('stop and session switch silence pending alerts, another chat cannot receive them',t=>{
  const l=lab(t),m=l.start();l.connect();l.add();l.poll(m)
  command(l.c,'stop',[]);l.poll(m);a.equal(l.alerts.length,0)
  command(l.c,'start',[])
  end(l.id,l.home);a.equal(l.poll(m),false)
  const wrong=l.start(l.other);l.poll(wrong);l.poll(wrong)
  a.equal(l.alerts.length,0)
  l.close(m);const resumed=l.start();l.poll(resumed);a.equal(l.alerts.length,1)
})
test('terminal delivery refuses a missing session or a foreign ID',t=>{
  const l=lab(t);l.start()
  a.throws(()=>command(l.c,'connect',['terminal:'+l.other],l.source),/plugin/)
  delete process.env.CLAUDE_CODE_SESSION_ID
  a.throws(()=>l.connect(),/chosen chat/)
  a.equal(l.checks(),0)
})
