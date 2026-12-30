'use strict'
const fs=require('node:fs'), path=require('node:path'), os=require('node:os')
const {test}=require('node:test'), a=require('node:assert/strict')
const {install}=require('./install-handoff.cjs')
const previous=['SKILL.md','agents/openai.yaml',...['mailbox','mailbox.test','listener','startup','startup.test','auto','auto.test'].map(s=>'scripts/'+s+'.cjs')]
const names=[...previous,'.claude-plugin/plugin.json','scripts/terminal.cjs','scripts/terminal.test.cjs']
function lab(t) {
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'installer-lab-'))
  t.after(()=>fs.rmSync(home,{recursive:true}))
  const source=path.join(home,'package')
  const targets=['.agents','.claude'].map(app=>path.join(home,app,'skills','codex-claude-handoff'))
  for(const name of names) {
    const file=path.join(source,name)
    fs.mkdirSync(path.dirname(file),{recursive:true})
    fs.writeFileSync(file,name)
  }
  return {home,source,targets,run:()=>install(home,source)}
}
test('both apps get only the twelve expected files and rerunning writes nothing',t=>{
  const {source,targets,run}=lab(t)
  fs.writeFileSync(path.join(source,'scripts','extra.cjs'),'ignored')
  a.equal(run(),2)
  for(const target of targets) {
    for(const name of names) a.equal(fs.readFileSync(path.join(target,name),'utf8'),name)
    a.equal(fs.readdirSync(path.join(target,'scripts')).length,9)
  }
  a.equal(run(),0)
})

function upgradeLab(t,installed,pin) {
  const {home,source,targets}=lab(t)
  for(const target of targets) {
    for(const name of installed) {
      const file=path.join(target,name)
      fs.mkdirSync(path.dirname(file),{recursive:true})
      fs.writeFileSync(file,name+'\r\n')
    }
  }
  // Replace only the release being tested with the matching miniature LF fixture.
  const script=path.join(home,'install-handoff.cjs')
  const digest=installed===previous
    ? '14e2dcbba15a8bc371031ca627a0d577cc6530df332e265e13a5afb8d5695081'
    : 'c02b67b849ea36d9fb59136251e595ca52f9f9ba76818b0d3be820216f16e51c'
  fs.writeFileSync(script,fs.readFileSync(require.resolve('./install-handoff.cjs'),'utf8')
    .replace(new RegExp("const "+pin+"='[a-f0-9]+'"),"const "+pin+"='"+digest+"'"))
  return {targets,run:upgrade=>require(script).install(home,source,upgrade)}
}
for(const [version,installed,pin] of [
  ['nine files',previous,'previousDigest'],
  ['0.2.0',names,'v020Digest'],
  ['0.2.1',names,'v021Digest']
]) {
  test(version+' - a pristine previous version requires explicit upgrade and keeps both exact backups',t=>{
    const {targets,run}=upgradeLab(t,installed,pin)
    a.throws(run,/--upgrade/)
    a.equal(run(true),2)
    for(const target of targets) {
      const base=path.dirname(path.dirname(target))
      const backup=fs.readdirSync(base).find(n=>n.startsWith('codex-claude-handoff-backup-'))
      for(const name of installed) a.equal(fs.readFileSync(path.join(base,backup,'previous',name),'utf8'),name+'\r\n')
      for(const name of names) a.equal(fs.readFileSync(path.join(target,name),'utf8'),name)
    }
    a.equal(run(true),0)
  })
  test(version+' - even explicit upgrade rejects edits before either app changes',t=>{
    const {targets:[codex,claude],run}=upgradeLab(t,installed,pin)
    const file=path.join(claude,'SKILL.md')
    fs.appendFileSync(file,'keep')
    a.throws(()=>run(true),/Different installed file/)
    a.deepEqual(fs.readdirSync(path.dirname(path.dirname(codex))),['skills'])
    a.equal(fs.readFileSync(file,'utf8'),'SKILL.md\r\nkeep')
  })
  test(version+' - a failed second replacement restores both previous copies',t=>{
    const {targets,run}=upgradeLab(t,installed,pin)
    const rename=fs.renameSync
    t.mock.method(fs,'renameSync',(from,to)=>{
      if(to===targets[1] && path.basename(from)==='new') throw Error('simulated failure')
      rename(from,to)
    })
    a.throws(()=>run(true),/simulated failure/)
    for(const target of targets) {
      a.equal(fs.existsSync(path.join(target,'.claude-plugin')),installed===names)
      for(const name of installed) a.equal(fs.readFileSync(path.join(target,name),'utf8'),name+'\r\n')
    }
  })
}
test('a differing Claude skill stops before installing Codex',t=>{
  const {targets:[codex,claude],source,run}=lab(t)
  fs.cpSync(source,claude,{recursive:true})
  const file=path.join(claude,'scripts','auto.test.cjs')
  fs.writeFileSync(file,'keep')
  a.throws(run,/Different installed file/)
  a.equal(fs.existsSync(codex),false)
  a.equal(fs.readFileSync(file,'utf8'),'keep')
})
test('an extra installed file stops installation',t=>{
  const {targets:[codex],run}=lab(t)
  run()
  fs.writeFileSync(path.join(codex,'extra'),'keep')
  a.throws(run,/Unexpected installed entry/)
})
test('a linked app folder cannot redirect the install',t=>{
  const {home,source,targets:[codex],run}=lab(t)
  fs.symlinkSync(source,path.join(home,'.claude'),'junction')
  a.throws(run,/real directory/)
  a.equal(fs.existsSync(codex),false)
  a.equal(fs.existsSync(path.join(source,'skills')),false)
})
test('a hard-linked packaged file is rejected before writing',t=>{
  const {source,home,run}=lab(t)
  fs.linkSync(path.join(source,'SKILL.md'),path.join(home,'linked'))
  a.throws(run,/regular file/)
  a.equal(fs.existsSync(path.join(home,'.agents')),false)
})
