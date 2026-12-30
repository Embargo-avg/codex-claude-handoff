'use strict'
const fs=require('node:fs'), path=require('node:path'), os=require('node:os')
const {createHash}=require('node:crypto')
const skill='codex-claude-handoff'
const previous={
  '':['SKILL.md','agents','scripts'],
  agents:['openai.yaml'],
  scripts:['mailbox.cjs','mailbox.test.cjs','listener.cjs','startup.cjs','startup.test.cjs','auto.cjs','auto.test.cjs']
}
const layout={
  ...previous,
  '':[...previous[''],'.claude-plugin'],
  '.claude-plugin':['plugin.json'],
  scripts:[...previous.scripts,'terminal.cjs','terminal.test.cjs']
}
const previousDigest='c0616fdc395a73a58ac23cc3be48b44b67e34a2335a1ef90e56460d0b032c10e'
const v020Digest='e8ec591a2b6d8db91a5a481b3936f5ed4bf54345495621cf819ca4fc0c725783'
const v021Digest='9cc27077d4ec14ba7d2afc881d99d70bb2dffddd7809606dadc0e0d9809f1f49'
function digest(files) {
  const hash=createHash('sha256')
  for(const name of [...files.keys()].sort()) {
    const content=files.get(name).toString('latin1').replaceAll('\r\n','\n')
    hash.update(name.split(path.sep).join('/')+'\0'+createHash('sha256').update(content,'latin1').digest('hex'))
  }
  return hash.digest('hex')
}

function directory(dir) {
  const stat=fs.lstatSync(dir,{throwIfNoEntry:false})
  if(stat && !stat.isDirectory()) throw Error('Expected a real directory at '+dir)
  return !!stat
}

function readPackage(root,entries,strict=true) {
  const files=new Map()
  for(const [sub,names] of Object.entries(entries)) {
    const dir=path.join(root,sub)
    if(!directory(dir)) throw Error('Missing directory '+dir)
    if(strict) {
      for(const name of fs.readdirSync(dir)) {
        if(!names.includes(name)) throw Error('Unexpected installed entry '+path.join(dir,name))
      }
    }
    for(const name of names) {
      const relative=path.join(sub,name)
      if(Object.hasOwn(entries,relative)) continue
      const file=path.join(root,relative)
      const stat=fs.lstatSync(file)
      if(!stat.isFile() || stat.nlink!==1) throw Error('Expected an unlinked regular file at '+file)
      files.set(relative,fs.readFileSync(file))
    }
  }
  return files
}

function verify(root,entries,...expected) {
  const actual=digest(readPackage(root,entries))
  if(!expected.includes(actual)) throw Error('Different installed file in '+root+'. Keep your changes and compare the folders manually.')
  return actual
}

function install(home,source,upgrade=false) {
  if(Number(process.versions.node.split('.')[0])<20) throw Error('Use Node.js 20 or newer.')
  if(!directory(home)) throw Error('Missing home directory '+home)
  const files=readPackage(source,layout,false), expected=digest(files)
  const changes=[]
  for(const app of ['.agents','.claude']) {
    const base=path.join(home,app), parent=path.join(base,'skills'), target=path.join(parent,skill)
    const exists=directory(base) && directory(parent) && directory(target)
    let entries,installedDigest
    if(exists) {
      entries=directory(path.join(target,'.claude-plugin')) ? layout : previous
      installedDigest=entries===layout ? verify(target,layout,expected,v020Digest,v021Digest) : verify(target,previous,previousDigest)
      if(installedDigest===expected) continue
    }
    changes.push({base,target,exists,entries,installedDigest})
  }
  if(!upgrade && changes.some(change=>change.exists)) throw Error('Previous version found. To back it up and update both apps, run node install-handoff.cjs --upgrade')
  // Keep staging and backups outside the skills folders, where apps discover skills.
  const undo=[]
  try {
    for(const change of changes) {
      const {base,target,exists}=change
      fs.mkdirSync(path.dirname(target),{recursive:true})
      const folder=fs.mkdtempSync(path.join(base,skill+'-backup-'))
      const stage=path.join(folder,'new'), backup=path.join(folder,'previous')
      change.folder=folder
      for(const sub of Object.keys(layout)) fs.mkdirSync(path.join(stage,sub))
      for(const [name,data] of files) fs.writeFileSync(path.join(stage,name),data,{flag:'wx'})
      verify(stage,layout,expected)
      if(exists) {
        fs.renameSync(target,backup)
        undo.push(()=>fs.renameSync(backup,target))
        verify(backup,change.entries,change.installedDigest)
      }
      fs.renameSync(stage,target)
      undo.push(()=>fs.renameSync(target,stage))
      verify(target,layout,expected)
    }
  } catch(error) {
    for(const restore of undo.reverse()) {
      try { restore() } catch(err) { error.message+=' Rollback failed: '+err.message }
    }
    for(const {folder} of changes) if(folder) error.message+=' Recovery folder: '+folder
    throw error
  }
  for(const {folder,exists} of changes) {
    if(exists) console.log('Previous copy saved in '+path.join(folder,'previous'))
    else {
      try { fs.rmdirSync(folder) } catch(err) { console.warn('Could not remove temporary folder: '+err.message) }
    }
  }
  return changes.length
}

module.exports={install}
if(require.main===module) {
  try {
    const upgrade=process.argv.length===3 && process.argv[2]==='--upgrade'
    if(process.argv.length!==2 && !upgrade) throw Error('Usage: node install-handoff.cjs [--upgrade]')
    const count=install(os.homedir(),path.join(__dirname,skill),upgrade)
    console.log('Verified Codex and Claude Code skills. Copies installed or updated: '+count)
    console.log('In your current Codex or Claude Code chat, ask "Please use SETUP.md in this folder to finish setting up the handoff."')
  } catch(err) {
    console.error('Installation stopped. '+err.message)
    process.exitCode=1
  }
}
