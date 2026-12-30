'use strict'
const path=require('node:path')
const {execFileSync}=require('node:child_process')

// Windows PowerShell treats typographic apostrophes as quote delimiters too.
function literal(file) {
  if(!/^[a-z]:[\\/]/i.test(file) || /["%\x00-\x1f]/.test(file)) throw Error('Expected an absolute local startup path without quotes or percent signs.')
  return "'"+file.replace(/['\u2018-\u201b]/g,'$&$&')+"'"
}
function startup(action,id,options={}) {
  if(!['enable','disable','status'].includes(action) || typeof id!=='string' || !/^[a-f0-9]{64}$/.test(id))
    throw Error('Invalid startup action or mailbox ID.')
  if(process.platform!=='win32') throw Error('Startup shortcuts require Windows.')
  if((options.script!==undefined || options.folder!==undefined) && !path.isAbsolute(options.folder||''))
    throw Error('Expected a temporary startup folder.')
  const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const script=literal(options.script??path.join(__dirname,'mailbox.cjs'))
  const command=`Start-Process -WindowStyle Hidden -FilePath ${literal(process.execPath)} -ArgumentList ([char]34 + ${script} + [char]34 + ' --service ${id}')`
  const args=`-NoProfile -NonInteractive -WindowStyle Hidden -Command "${command}"`
  const env={...process.env,LINK_FOLDER:options.folder??'',LINK_NAME:'Codex-Claude-'+id,LINK_ARGS:args,LINK_ACTION:action}
  const manage=`
    $ErrorActionPreference='Stop'
    $folder=$env:LINK_FOLDER
    if (!$folder) { $folder=[Environment]::GetFolderPath('Startup') }
    if (![IO.Directory]::Exists($folder)) { throw 'Startup folder unavailable.' }
    $file=[IO.Path]::Combine($folder,$env:LINK_NAME+'.lnk')
    $target=Join-Path $PSHOME 'powershell.exe'
    $shell=New-Object -ComObject WScript.Shell
    function Verify($path) {
      $link=$shell.CreateShortcut($path)
      if (!$link.Description.Equals($env:LINK_NAME) -or !$link.Arguments.Equals($env:LINK_ARGS) -or $link.TargetPath -ne $target) {
        throw 'Unrecognized startup shortcut. Left unchanged.'
      }
    }
    if (Test-Path -LiteralPath $file) {
      Verify $file
      if ($env:LINK_ACTION -eq 'disable') { [IO.File]::Delete($file) }
    } elseif ($env:LINK_ACTION -eq 'enable') {
      # Keep unfinished links out of Startup. Move refuses to overwrite another link.
      $tmp=[IO.Path]::Combine([IO.Path]::GetTempPath(),[IO.Path]::GetRandomFileName()+'.lnk')
      try {
        $link=$shell.CreateShortcut($tmp)
        $link.TargetPath=$target
        $link.Description=$env:LINK_NAME
        $link.Arguments=$env:LINK_ARGS
        $link.Save()
        Verify $tmp
        [IO.File]::Move($tmp,$file)
      } finally { [IO.File]::Delete($tmp) }
    }
    if ([IO.File]::Exists($file)) { 'Startup shortcut enabled.' } else { 'Startup shortcut disabled.' }
  `
  try {
    return execFileSync(shell,['-NoProfile','-NonInteractive','-Command',manage],
      {env,windowsHide:true,encoding:'utf8',timeout:15000,stdio:'pipe'}).trim()
  } catch {throw Error('Could not verify the startup shortcut. Check for a conflicting file or restricted access.')}
}
module.exports={startup}
