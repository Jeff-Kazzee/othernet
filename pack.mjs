// Build a personal Windows copy from a fixed runtime and an explicit file list.
// The only remote input is the matching upstream Node.js license.
import { readFileSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { appFiles, installedFiles } from './install.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const runtime = {
  version:'v26.14.0',
  binary:'14c768f33959dd5678c37be4d8c31784f6821dedd3b7fe49831858d6d1345623',
  license:'8e603aa87c70d36e497004f0dec63111511cb61b7d65ace12e10ea791599286c'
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

export async function buildFiles() {
  if (process.platform!=='win32' || process.arch!=='x64' || process.version!==runtime.version)
    throw Error('Use the verified Windows x64 Node.js '+runtime.version+' runtime to package this release.')
  const binary = readFileSync(process.execPath)
  if (sha(binary)!==runtime.binary) throw Error('This runtime differs from the verified build.')
  const files = new Map([
    ['Start Othernet.cmd',windowsText(source('Start Othernet.cmd').toString())],
    ['Install Othernet.cmd',windowsText(setup)],
    ['Welcome.txt',windowsText(source('docs/install.md').toString())]
  ])
  for (const name of appFiles) files.set('app/'+name,source(name))
  const response = await fetch('https://raw.githubusercontent.com/nodejs/node/'+runtime.version+'/LICENSE',
    {redirect:'error',signal:AbortSignal.timeout(20000)})
  if (!response.ok) throw Error('Could not read the official Node.js license.')
  const license = Buffer.from(await response.arrayBuffer())
  if (sha(license)!==runtime.license) throw Error('The upstream license has changed. Verify it before building.')
  files.set('runtime/LICENSE.txt',license)
  files.set('runtime/node.exe',binary)
  if (installedFiles.some(name=>!files.has(name))) throw Error('Installation manifest is incomplete.')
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
    entry.writeUInt16LE(20,4)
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
  const files=await buildFiles()
  const archive=zip(files)
  const target=join(root,'output','Othernet-Windows-x64.zip')
  mkdirSync(dirname(target),{recursive:true})
  writeFileSync(target,archive)
  console.log(target+'\n'+files.size+' files, '+archive.length+' bytes\nSHA-256 '+sha(archive))
}
