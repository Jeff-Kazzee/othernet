// Ship one app allowlist with a verified runtime for each desktop target.
// Runtime checksums come from https://nodejs.org/dist/v26.14.0/SHASUMS256.txt
import { execFileSync } from 'node:child_process'
import { readFileSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { appFiles, installedFiles } from './install.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const runtime = {
  version:'v26.14.0',
  license:'8e603aa87c70d36e497004f0dec63111511cb61b7d65ace12e10ea791599286c'
}
export const targets = {
  'Windows-x64':'14c768f33959dd5678c37be4d8c31784f6821dedd3b7fe49831858d6d1345623',
  'Windows-arm64':'9293a4d810886722876081fb58cbc0eef998dbc680e49dbe05d7a38af5b909b3',
  'macOS-arm64':'1c65aaa7d4f1a86e3448f09c536ea45f6e23e2ef472390eee080e9a8deb9a1fe',
  'macOS-x64':'beb83702da2b17cef03a9b714ece776ccdc4cc424c21d6403e4f5d12d9a74ce8',
  'Linux-x64':'a7fa9204c3f21869de0e3e6658ad8fbd119ade99de373d5791c3b72a7f34341c',
  'Linux-arm64':'206121672327663b8b41d73a3a72bd412f4e5d336aad55cbdb3abe4af06787c7'
}
const sha = data => createHash('sha256').update(data).digest('hex')
const windowsText = str => Buffer.from(str.replace(/\r?\n/g,'\r\n'))

const setup = [
  '@echo off',
  'setlocal',
  'cd /d "%~dp0"',
  'set "NODE_OPTIONS="',
  'title Install Othernet',
  'echo Install Othernet for this Windows account?',
  'echo.',
  'echo   "%LOCALAPPDATA%\\Othernet"',
  'echo.',
  'echo Setup adds a Start menu shortcut and replaces existing application files.',
  'echo Close Othernet before updating. Your personal data stays in place.',
  'echo You can also skip setup and use Start Othernet.cmd in this folder.',
  'echo.',
  '"%SystemRoot%\\System32\\choice.exe" /C YN /M "Install or update"',
  'if not "%errorlevel%"=="1" exit /b 0',
  '"runtime\\node.exe" "app\\install.mjs"',
  'pause',''
].join('\n')

function source(name) {
  const path = join(root,name)
  if (!lstatSync(path).isFile()) throw Error('Expected a regular application file at '+name)
  return readFileSync(path)
}

async function verified(url,digest){
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(180000)})
  if(!response.ok)throw Error('Unable to fetch '+url+' (HTTP '+response.status+')')
  const data=Buffer.from(await response.arrayBuffer())
  if(sha(data)!==digest)throw Error('Checksum mismatch for '+url)
  return data
}

async function binaryFor(target){
  const [os,arch]=target.split('-')
  const dist='https://nodejs.org/dist/'+runtime.version+'/'
  if(os==='Windows'){
    if(process.platform==='win32'&&arch===process.arch&&process.version===runtime.version){
      const local=readFileSync(process.execPath)
      if(sha(local)!==targets[target])throw Error('Unexpected local Node.js binary.')
      return local
    }
    return verified(dist+'win-'+arch+'/node.exe',targets[target])
  }
  const dir='node-'+runtime.version+'-'+(os==='macOS'?'darwin':'linux')+'-'+arch
  const input=await verified(dist+dir+'.tar.gz',targets[target])
  // Extract only the executable from the already verified upstream archive.
  return execFileSync('tar',['-xOzf','-',dir+'/bin/node'],{input,maxBuffer:220*1024*1024,windowsHide:true})
}

let license
export async function buildFiles(target='Windows-x64') {
  if(!Object.hasOwn(targets,target))throw Error('Unknown desktop target.')
  const binary=await binaryFor(target)
  const windows=target.startsWith('Windows-')
  const files=new Map()
  const readText=name=>source(name).toString().replace(/\r\n/g,'\n')
  if(windows){
    files.set('Start Othernet.cmd',windowsText(readText('Start Othernet.cmd')))
    files.set('Install Othernet.cmd',windowsText(setup))
  }else{
    const launcher=target.startsWith('macOS-')?'Start Othernet.command':'start-othernet.sh'
    files.set(launcher,Buffer.from(readText('start-othernet.sh')))
  }
  const welcome=readText('docs/install.md')
  files.set('Welcome.txt',windows?windowsText(welcome):Buffer.from(welcome))
  for (const name of appFiles)files.set('app/'+name,Buffer.from(readText(name)))
  license??=await verified('https://raw.githubusercontent.com/nodejs/node/'+runtime.version+'/LICENSE',runtime.license)
  files.set('runtime/LICENSE.txt',license)
  files.set(windows?'runtime/node.exe':'runtime/node',binary)
  if (windows&&installedFiles.some(name=>!files.has(name))) throw Error('Installation manifest is incomplete.')
  if(!windows)return new Map([...files].map(([name,data])=>['Othernet/'+name,data]))
  return files
}

// A small deterministic ZIP32 writer. The bundle contains only known-size,
// regular files, so there are no extra fields, descriptors or ZIP64 records.
export function zip(files) {
  const parts=[], index=[]
  let offset=0, length=0
  if (files.size>=65535) throw Error('Too many package files.')
  for (const [path,data] of files) {
    if (!/^[a-z0-9][a-z0-9. -]*(?:\/[a-z0-9][a-z0-9. -]*)*$/i.test(path)) throw Error('Invalid package path.')
    const name=Buffer.from(path), payload=deflateRawSync(data,{level:6})
    const header=Buffer.alloc(30), entry=Buffer.alloc(46)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20,4)
    header.writeUInt16LE(8,8)
    header.writeUInt16LE(((2026-1980)<<9)|(12<<5)|13,12)
    header.writeUInt32LE(crc32(data),14)
    header.writeUInt32LE(payload.length,18)
    header.writeUInt32LE(data.length,22)
    header.writeUInt16LE(name.length,26)
    entry.writeUInt32LE(0x02014b50)
    const executable=/^Othernet\/(?:runtime\/node|Start Othernet\.command|start-othernet\.sh)$/.test(path)
    entry.writeUInt16LE(0x0314,4)
    entry.writeUInt32LE((executable?0o100755:0o100644)*65536,38)
    header.copy(entry,6,4)
    entry.writeUInt32LE(offset,42)
    parts.push(header,name,payload)
    index.push(entry,name)
    offset+=header.length+name.length+payload.length
    length+=entry.length+name.length
  }
  const footer=Buffer.alloc(22)
  footer.writeUInt32LE(0x06054b50)
  footer.writeUInt16LE(files.size,8)
  footer.writeUInt16LE(files.size,10)
  footer.writeUInt32LE(length,12)
  footer.writeUInt32LE(offset,16)
  return Buffer.concat([...parts,...index,footer])
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const selected=process.argv[2]==='--all'?Object.keys(targets):[process.argv[2]||'Windows-x64']
  for(const name of selected){
    const files=await buildFiles(name)
    const archive=zip(files)
    const target=join(root,'output','Othernet-'+name+'.zip')
    mkdirSync(dirname(target),{recursive:true})
    writeFileSync(target,archive)
    console.log(name,files.size,'files',archive.length,'bytes',sha(archive))
  }
}
