'use strict'
const os=require('node:os'), path=require('node:path')
const {execFileSync}=require('node:child_process')
const {address,mailbox}=require('./codex-claude-handoff/scripts/mailbox.cjs')
const {github}=require('./codex-claude-handoff/scripts/auto.cjs')
const {install}=require('./install-handoff.cjs')
const guide='https://github.com/Embargo-avg/codex-claude-handoff/blob/main/SETUP.md'

function run(app,args) {
  try {
    return execFileSync(app,args,{cwd:__dirname,encoding:'utf8',windowsHide:true,timeout:30000,
      stdio:'pipe',env:{...process.env,GH_HOST:'github.com',GH_PROMPT_DISABLED:'1',DISABLE_AUTOUPDATER:'1'}}).trim()
  } catch {throw Error('Check '+app+' installation, sign-in and connectivity.')}
}
function account(exec) {
  const user=exec('gh',['api','--hostname','github.com','user','--jq','.login'])
  if(!/^[a-z0-9][a-z0-9-]{0,38}$/i.test(user))throw Error('Check GitHub sign-in.')
  return user.toLowerCase()
}
function check(exec=run) {
  const missing=[]
  let owner
  if(Number(process.versions.node.split('.')[0])<24) missing.push('Use Node.js 24 or newer for automatic delivery.')
  try{exec('git',['--version'])}catch{missing.push('Install Git.')}
  try{owner=account(exec)}catch{missing.push('Check GitHub CLI and run gh auth login if needed.')}
  try{exec('codex',['login','status'])}catch{missing.push('Check the Codex CLI and its sign-in.')}
  try{
    if(JSON.parse(exec('claude',['auth','status','--json'])).loggedIn!==true)throw Error()
  }catch{missing.push('Check the Claude Code CLI and its sign-in.')}
  return {owner,missing}
}
function prepare(args,{exec=run,open=mailbox}={}) {
  const [repo,project,role,flag]=args
  if(!(args.length===3||args.length===4&&flag==='--create-private'))throw Error('Expected OWNER/REPO PROJECT codex|claude [--create-private].')
  const c=address(repo,project,role)
  if(c.repo==='embargo-avg/codex-claude-handoff')throw Error('Choose a separate private repository.')
  if(flag){
    if(c.repo.split('/')[0]!==account(exec))throw Error('Only create a private mailbox under the signed-in personal account.')
    try{exec('gh',['repo','create',c.repo,'--private','--add-readme'])}
    catch{throw Error('Creation unconfirmed. Check the repository before proceeding. Never retry or use an existing repository automatically.')}
  }
  // Reuse the exact response checked for identity and privacy. Writes check privacy again.
  let response
  github({...c,dir:__dirname},{},(app,args)=>{
    response=exec(app,args)
    return response
  })
  const {archived,disabled,permissions}=JSON.parse(response)
  if(archived===true)throw Error('This repository is archived. Choose an active private repository.')
  if(disabled===true)throw Error('This repository is disabled. Choose an active private repository.')
  if(permissions?.push===false)throw Error('This account lacks write access. Choose a private repository you can write to.')
  const helper=open(c.repo,project,role)
  const [,state]=helper('doctor')
  const create=state==='Repository readable. Mailbox not created yet.'
  if(create) helper('init')
  else if(state!=='Mailbox readable. Write access not tested.')throw Error('Check the mailbox manually.')
  const peer=role==='codex'?'Claude Code':'Codex'
  const status=create?'Mailbox created.':state
  return status+' Automatic delivery needs separate consent.\nPaste in '+peer+':\n'+
    'Help me join the existing private mailbox '+c.repo+' for project '+project+' as '+peer+' in this chat. Follow '+guide+
    ' and check before installing or enabling automatic delivery. Do not send anything yet.'
}
module.exports={check,prepare}
if(require.main===module) {
  const [action='check',...args]=process.argv.slice(2)
  try{
    if(action==='check'&&!args.length) {
      const {owner,missing}=check()
      if(owner)console.log('Signed-in GitHub account: '+owner)
      console.log(missing.join('\n')||'Basic checks passed. Confirm billing, Git access and chat support before linking.')
      if(missing.length)process.exitCode=1
    }else if(action==='prepare') {
      console.log(prepare(args))
    }else if(action==='install'&&(!args.length||args.length===1&&args[0]==='--upgrade')){
      const count=install(os.homedir(),path.join(__dirname,'codex-claude-handoff'),!!args.length)
      console.log('Verified both installed skills. Copies changed: '+count)
    }else throw Error('Use check, install [--upgrade] or prepare OWNER/REPO PROJECT ROLE [--create-private].')
  }catch(e){console.error(e.message);process.exitCode=1}
}
