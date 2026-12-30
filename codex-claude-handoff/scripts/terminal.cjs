'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {randomUUID}=require('node:crypto')
const {address,mailbox}=require('./mailbox.cjs')
const {tick,lock,deliver}=require('./auto.cjs')

function marker(home,session) {
  if(typeof session!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(session))throw Error('Use here inside the chosen Claude Code terminal with the plugin enabled.')
  return path.join(home,'.codex-claude-handoff','active-'+session)
}
function get(f){try{return fs.readFileSync(f,'utf8')}catch{return ''}}
function matching(home,session) {
  const base=path.dirname(marker(home,session))
  const found=[]
  for(const id of fs.readdirSync(base)){
    if(!/^[a-f0-9]{64}$/.test(id))continue
    const dir=path.join(base,id)
    let s
    try{s=JSON.parse(get(path.join(dir,'automatic.json')))}catch{continue}
    if(s.role!=='claude'||s.args?.[0]!=='terminal:'+session)continue
    const c=address(s.repo,s.project,s.role,home)
    if(c.dir!==dir)throw Error('Mailbox identity mismatch.')
    found.push(c)
  }
  return found
}
function requireActive(c,target,session=process.env.CLAUDE_CODE_SESSION_ID,home=os.homedir()) {
  const f=marker(home,session)
  if(target!=='terminal:'+session||!get(f)||Date.now()-fs.statSync(f).mtimeMs>30000)
    throw Error('Enable the local handoff plugin in this Claude terminal and verify the monitor first.')
  const stale=lock(f+'.monitor')
  if(stale){stale.close();throw Error('Restart the inactive handoff plugin first.')}
  if(matching(home,session).some(other=>other.dir!==c.dir))throw Error('Choose a separate chat for each project.')
}
function reserve(c,target,session=process.env.CLAUDE_CODE_SESSION_ID,home=os.homedir()){
  const dir=marker(home,session)+'.binding'
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const owner=lock(dir)
  if(!owner)throw Error('Another setup is linking this chat.')
  try{requireActive(c,target,session,home);return owner}
  catch(error){owner.close();throw error}
}
function end(session,home=os.homedir()) {
  const f=marker(home,session)
  if(fs.existsSync(f))fs.unlinkSync(f)
}
// Never print diagnostics. Every line on stdout can spend a model turn.
function monitor(session,{home=os.homedir(),open=mailbox,source,now=Date.now,emit=line=>fs.writeSync(1,line+'\n')}={}) {
  const f=marker(home,session),token=randomUUID()
  fs.mkdirSync(f+'.monitor',{mode:0o700,recursive:true})
  const lease=lock(f+'.monitor',1000)
  if(!lease)throw Error('This chat already has an active monitor.')
  fs.writeFileSync(f,token,{mode:0o600})
  let owner,c,channel,next=0,delay=10000
  const active=()=>get(f)===token
  const paused=()=>fs.existsSync(path.join(c.dir,'paused'))
  function release(){owner?.close();owner=null;channel=null;next=0;delay=10000}
  function poll() {
    if(!active()){release();return false}
    fs.utimesSync(f,new Date(),new Date())
    if(owner&&paused())release()
    if(now()<next)return true
    if(!owner) {
      const found=matching(home,session)
      if(found.length!==1)return true
      c=found[0]
      if(paused())return true
      owner=lock(c.dir)
      if(!owner)return true
    }
    const report=status=>fs.writeFileSync(path.join(c.dir,'health'),status,{mode:0o600})
    try {
      const s=JSON.parse(get(path.join(c.dir,'automatic.json')))
      if(s.args[0]!=='terminal:'+session||s.role!==c.role||s.project!==c.project||s.repo!==c.repo||s.failures>=2||s.inFlight||paused()){
        release();return true
      }
      channel??=open(c.repo,c.project,c.role).channel
      const status=tick(channel,source,(ctx,target,items)=>{
        if(!active()||paused()||target!=='terminal:'+session)throw Error('Session changed.')
        return deliver(ctx,target,items,undefined,emit)
      },now)
      report(status)
      if(status==='stop')release()
      delay=10000
    }catch{
      delay=Math.min(delay*2,300000)
      report('Check mailbox access and history.')
    }
    next=now()+delay
    return true
  }
  function close(){
    release()
    if(active())end(session,home)
    lease.close()
  }
  return {poll,close}
}
module.exports={monitor,end,requireActive,reserve}
if(require.main===module){
  try{
    if(process.argv[2]==='end'){
      const e=JSON.parse(fs.readFileSync(0,'utf8'))
      // An old process exiting after a restart must not revoke its replacement.
      if(e.hook_event_name==='SessionEnd'&&['clear','resume'].includes(e.reason))end(e.session_id)
    }else{
      const m=monitor(process.env.CLAUDE_CODE_SESSION_ID)
      process.once('exit',m.close)
      function poll(){
        try{if(m.poll())setTimeout(poll,2500)}catch{setTimeout(poll,10000)}
      }
      poll()
    }
  }catch{}
}
