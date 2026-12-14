// Shared by the Windows packager and the optional per-user installer.
// Deliberately list each file. Never crawl a personal copy for more files.
import { lstatSync, mkdirSync, copyFileSync, readFileSync } from 'node:fs'
import { join, resolve, isAbsolute, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'

export const appFiles = [
  'server.mjs', 'connections.mjs', 'codex-bridge.mjs', 'model-sessions.mjs', 'key-store.mjs', 'key-vault.mjs',
  'network.mjs', 'places.mjs', 'handoff.mjs', 'install.mjs', 'codex-pairing.mjs',
  ...[
    'admin.mjs', 'api-key.mjs', 'app.css', 'app.mjs', 'art.mjs', 'discovery.mjs', 'globe.svg',
    'go-catalog.mjs', 'index.html', 'inference.mjs', 'journal.mjs',
    'library.css', 'library.mjs', 'models.css', 'models.mjs', 'people-ui.mjs',
    'people.css', 'people.mjs', 'player.css', 'player.html', 'player.mjs',
    'port.html', 'prints.mjs', 'share.css', 'share.mjs', 'studio-bridge.mjs',
    'studio-pixels.mjs', 'studio-schema.mjs', 'studio-writer.mjs', 'studio.css',
    'studio.mjs', 'tapes.mjs', 'web.css', 'web.mjs', 'world.mjs', 'writing.mjs',
    'browser.css', 'browser.mjs', 'page-model.mjs', 'runtime.html', 'worlds.mjs','addresses.mjs','questions.mjs','topic-links.mjs',
    'search-index.mjs','elsewhere.mjs','elsewhere.css'
  ].map(name => 'public/' + name)
]
export const installedFiles = [
  'Start Othernet.cmd', 'Welcome.txt', 'runtime/node.exe', 'runtime/LICENSE.txt',
  ...appFiles.map(name => 'app/' + name)
]

function checkPath(path, folder, optional=false) {
  const info = lstatSync(path, {throwIfNoEntry:false})
  if (!info && optional) return false
  if (folder ? !info?.isDirectory() : !info?.isFile() || info.nlink !== 1)
    throw Error('Check the extracted files and destination. Links and nonstandard files are unsupported.')
  return true
}

export function installFiles(source, destination) {
  if (resolve(source) === resolve(destination)) throw Error('This copy is already installed.')
  const folders = ['', 'app', 'app/public', 'runtime']
  for (const folder of folders) {
    checkPath(join(source,folder),true)
    checkPath(join(destination,folder),true,true)
  }
  if (checkPath(destination,true,true)) {
    const marker = join(destination,'app/install.mjs')
    if (!checkPath(marker,false,true) || !readFileSync(marker,'utf8').startsWith('// Shared by the Windows packager and the optional per-user installer.'))
      throw Error('Another folder named Othernet already exists. You can run the extracted copy instead.')
  }
  for (const name of installedFiles) {
    checkPath(join(source,name),false)
    checkPath(join(destination,name),false,true)
  }
  for (const folder of folders) mkdirSync(join(destination,folder),{recursive:true})
  // Windows refuses to replace an in-use runtime. Check it before updating app code.
  for (const name of ['runtime/node.exe', ...installedFiles.filter(n=>n!=='runtime/node.exe')])
    copyFileSync(join(source,name),join(destination,name))
}

function install() {
  const { LOCALAPPDATA, SystemRoot } = process.env
  if (process.platform!=='win32' || !LOCALAPPDATA || !isAbsolute(LOCALAPPDATA) || !SystemRoot)
    throw Error('This setup is for Windows. Run the portable version from its extracted folder.')
  const target = join(LOCALAPPDATA,'Othernet')
  installFiles(resolve(dirname(fileURLToPath(import.meta.url)),'..'),target)
  console.log('Installed in ' + target)
  const script = [
    "$ErrorActionPreference = 'Stop'",
    "$programs = [Environment]::GetFolderPath('Programs')",
    "$path = Join-Path $programs 'Othernet.lnk'",
    "$shell = New-Object -ComObject WScript.Shell",
    "$link = $shell.CreateShortcut($path)",
    "$launcher = Join-Path $env:OTHERNET_INSTALL_DIR 'Start Othernet.cmd'",
    "if ($link.TargetPath -and $link.TargetPath -ne $launcher) {throw 'Shortcut in use.'}",
    "$link.TargetPath = $launcher",
    "$link.WorkingDirectory = $env:OTHERNET_INSTALL_DIR",
    "$link.Description = 'Play and create on your own Othernet'",
    "$link.Save()"
  ].join('\n')
  try {
    execFileSync(join(SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),
      ['-NoProfile','-NonInteractive','-Command',script],
      {windowsHide:true,env:{...process.env,OTHERNET_INSTALL_DIR:target}})
    console.log('Open Othernet from your Start menu.')
  } catch {
    console.log('Windows could not add a shortcut. Open Start Othernet.cmd from the installation folder.')
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try { install() } catch(e) {
    console.error('Could not finish setup. Close any running copy of Othernet and check that you extracted the whole ZIP.')
    console.error(e.message)
    process.exitCode = 1
  }
}
