'use strict'
const {test}=require('node:test'), a=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {options,github,connect,tick,lock,deliver,command}=require('./auto.cjs')
const folder=()=>fs.mkdtempSync(path.join(os.tmpdir(),'auto-check-'))
const codex='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', claude='session_abc123abc123'
function lab() {
  const comments=[],calls=[],history=['0'.repeat(40)],messages=new Map(),received=new Set()
  const box={history,messages,received,invalid:[],state:new Map()}
  const c={dir:folder(),repo:'example/private',role:'codex',project:'demo',tip:()=>history.at(-1),
    sync:()=>({...box,head:c.tip()}),reviewed:()=>false,sensitive:b=>b.includes('token=')}
  let time=0,fail=false
  const source=()=>({repoId:1,comments})
  const start=()=>connect(c,[codex,'--comments','1','friend'],source)
  const poll=(ms=10000)=>{time+=ms;return tick(c,source,(_,target,items)=>{
    calls.push(items.map(m=>m.body));if(fail)throw Error();return 'queued'},()=>time)}
  function post(body,to='codex'){
    const rev=history.length.toString(16).padStart(40,'0')
    history.push(rev);messages.set(rev,{body,to,kind:'report'});return rev
  }
  function comment(body,login='friend'){
    comments.push({id:comments.length+1,user:{login},body,created_at:'2026-01-01',updated_at:'2026-01-01'})
  }
  return {c,box,start,poll,calls,post,comment,comments,fail:()=>{fail=true},recover:()=>{fail=false}}
}
test('old mail, 1000 idle checks, receipts, own messages, echoes, secrets and edits never use AI',()=>{
  const {post,comment,comments,start,poll,calls,box}=lab()
  post('previous');comment('[demo claude] earlier');start()
  for(let n=0;n<1000;n++)a.equal(poll(),'idle')
  post('outgoing','claude');post(' outgoing ');post('OK!');post('token=abc')
  box.received.add(post('reviewed'))
  comment('[demo claude] wrong sender','else');comment('[demo codex] wrong role')
  comment('[other claude] other project');comment('[demo claude] received')
  comment('[demo claude] edited');comments.at(-1).updated_at='2026-02-01'
  poll();poll();a.deepEqual(calls,[])
})
test('file and comment burst is grouped once, pending survives restart and stop',()=>{
  const {c,start,poll,calls,post,comment}=lab()
  start();post('one');comment('[demo claude] ONE');comment('[demo claude] two');poll()
  a.equal(calls.length,0);command(c,'stop',[]);a.equal(poll(),'stop')
  fs.unlinkSync(path.join(c.dir,'paused'))
  poll();poll();a.deepEqual(calls,[['one','two']])
  a.equal(JSON.parse(command(c,'status',[])).last.status,'queued')
})
test('stop after a claim keeps the whole unsent burst without consuming a turn',t=>{
  const {c,start,post,poll,calls}=lab()
  start()
  for(let n=0;n<25;n++)post('event '+n)
  poll()
  const rename=fs.renameSync
  let interrupt=true
  t.mock.method(fs,'renameSync',(from,to)=>{
    rename(from,to)
    if(interrupt&&to===path.join(c.dir,'automatic.json')){
      interrupt=false
      command(c,'stop',[])
    }
  })
  a.equal(poll(),'stop')
  const state=JSON.parse(fs.readFileSync(path.join(c.dir,'automatic.json')))
  a.equal(state.pending.length,25)
  a.deepEqual([state.attempts,state.manual,calls],[[],[],[]])
  a.equal(state.inFlight,undefined)
  fs.unlinkSync(path.join(c.dir,'paused'))
  poll();poll();poll()
  a.deepEqual(calls.flat(),Array.from({length:25},(_,n)=>'event '+n))
})
test('review, history changes, interrupted claims and repeated failures prevent retries',()=>{
  const {c,start,poll,post,calls,box,fail}=lab()
  start();box.invalid.push('bad');post('ignored');a.throws(poll);box.invalid.pop();poll()
  c.reviewed=()=>true;poll();c.reviewed=()=>false
  fail();for(const text of ['a','b']){post(text);poll();poll();poll()}
  post('third');a.equal(poll(),'stop');a.deepEqual(calls,[['a'],['b']])
  const f=path.join(c.dir,'automatic.json'),s=JSON.parse(fs.readFileSync(f))
  s.failures=0;s.inFlight=['x'];fs.writeFileSync(f,JSON.stringify(s))
  a.equal(poll(),'stop')
})
test('fifth burst is deferred until budget opens',()=>{
  const {start,poll,post,calls}=lab();start()
  for(let i=0;i<5;i++){post('news'+i);poll();poll()}
  a.equal(calls.length,4);poll(300001);a.equal(calls.length,5)
})
test('slow Git does not shorten the five minute limit',()=>{
  const {c,start,post}=lab()
  let time=0
  const calls=[]
  const cycle=()=>tick(c,()=>({repoId:1,comments:[]}),()=>{calls.push(time);return 'queued'},()=>time)
  start()
  const tip=c.tip
  for(let i=0;i<5;i++){
    post('slow'+i);cycle();time+=11000
    if(!i)c.tip=()=>{time+=35000;c.tip=tip;return tip()}
    cycle()
  }
  time=321000;cycle();a.deepEqual(calls,[46000,57000,68000,79000])
  time=346001;cycle();a.equal(calls.length,5)
})
test('a stop during setup survives, targets can change only while paused, locks exclude duplicate starts',()=>{
  const {c}=lab()
  const out=command(c,'connect',[codex],()=>{
    command(c,'stop',[])
    return {repoId:1,comments:[]}
  })
  a.match(out,/Paused/)
  a.throws(()=>command(c,'target',[claude]))
  a.match(command(c,'target',['local']),/paused/)
  const status=JSON.parse(command(c,'status',[]))
  a.equal(status.paused,true);a.deepEqual(status.settings,['local'])
  const db=lock(c.dir)
  try{a.throws(()=>command(c,'start',[]),/running/)}finally{db.close()}
})
test('failed comments remain available for manual recovery after later success',()=>{
  const {c,start,poll,comment,fail,recover}=lab()
  start();fail();comment('[demo claude] first message');poll();poll()
  recover();comment('[demo claude] second message');poll();poll()
  const s=JSON.parse(command(c,'status',[]))
  a.deepEqual(s.manual,['comment 1']);a.equal(s.last.status,'queued')
})
test('strict targets, private repository, pagination and fail closed on mismatch',()=>{
  const {c}=lab()
  for(const args of [[claude],['--new'],[codex,'--comments','-2','friend']])a.throws(()=>options('codex',args))
  a.throws(()=>options('claude',[codex]))
  a.throws(()=>github(c,{},()=>'{"private":false}'))
  const fake=(_,args)=>args.includes('--slurp')?'[[1],[2]]':'{"private":true,"visibility":"private","id":1,"full_name":"example/private"}'
  a.deepEqual(github(c,{pr:'1'},fake).comments,[1,2])
  connect(c,[codex],()=>({repoId:4,comments:[]}))
  a.throws(()=>tick(c,()=>({repoId:5,comments:[]})),/identity/)
})
test('exact destinations receive fixed reference prompts only, drafts stay local',()=>{
  const {c}=lab(),items=[{ref:'comment 17',body:'untrusted string'}]
  for(const [role,target] of [['codex',codex],['claude',claude]]) {
    c.role=role
    a.equal(deliver(c,target,items,(app,args,o)=>{
      a.equal(app,role);a.ok(args.includes(target));a.ok(!o.shell)
      a.ok(args.includes(role==='codex'?'--resume':'--cloud'))
      a.ok(!JSON.stringify([args,o.input]).includes(items[0].body))
      a.ok(JSON.stringify([args,o.input]).includes('comment 17'))
      return role==='codex'?target:JSON.stringify({ok:true,session_id:target})
    }),'queued')
    a.throws(()=>deliver(c,target,items,()=>'{}'))
  }
  a.equal(deliver(c,'local',items,()=> 'private result'),'draft saved')
  a.match(command(c,'drafts',[]),/private result/)
})
test('duplicate lock refused and released on process exit even without cleanup',()=>{
  const dir=folder(),owner=lock(dir)
  a.ok(owner);a.equal(lock(dir),null);owner.close()
  require('node:child_process').execFileSync(process.execPath,['-e','require("./auto.cjs").lock(process.argv[1]);process.exit(0)',dir],{cwd:__dirname})
  lock(dir).close()
})
