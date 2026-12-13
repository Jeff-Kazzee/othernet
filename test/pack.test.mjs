import test from 'node:test'
import assert from 'node:assert/strict'
import {crc32,inflateRawSync} from 'node:zlib'
import * as fs from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {zip} from '../pack.mjs'
import {installedFiles,appFiles,installFiles} from '../install.mjs'

test('packaged application allowlist omits personal files and includes every shipped module dependency',()=>{
  assert.equal(new Set(installedFiles).size,installedFiles.length)
  for(const file of installedFiles) assert.doesNotMatch(file,/(?:^|\/)\.|sqlite|operator|\.env|\.log|\.json|test\/|private\/|node_modules/i)
  for(const name of appFiles){
    const path=new URL('../'+name,import.meta.url)
    const text=fs.readFileSync(path,'utf8')
    assert(!/C:[/\\]Users[/\\]/i.test(text),name+' contains a developer path')
    for(const match of text.matchAll(/(?:from\s*|import\(\s*|(?:src|href)=)['"](\.?\/[\w.-]+\.(?:mjs|css|html|svg))['"]/g)){
      const dep=match[1].startsWith('/')?'public'+match[1]:new URL(match[1],path).pathname.slice(new URL('../',import.meta.url).pathname.length)
      assert(appFiles.includes(dep),'Missing '+dep+' for '+name)
    }
  }
})

test('ZIP stores matching checksums, paths, directory offsets and compressed payloads',()=>{
  const fixture=new Map([['Start Othernet.cmd',Buffer.from('start')],['app/public/index.html',Buffer.from('<html>hello')]])
  const bytes=zip(fixture),end=bytes.length-22
  assert.equal(bytes.readUInt32LE(end),0x06054b50)
  assert.equal(bytes.readUInt16LE(end+10),2)
  let offset=bytes.readUInt32LE(end+16)
  for(const [name,data] of fixture){
    assert.equal(bytes.readUInt32LE(offset),0x02014b50)
    const local=bytes.readUInt32LE(offset+42)
    assert.equal(bytes.readUInt32LE(local),0x04034b50)
    const length=bytes.readUInt16LE(local+26)
    assert.equal(bytes.toString('utf8',local+30,local+30+length),name)
    assert.equal(bytes.toString('utf8',offset+46,offset+46+length),name)
    const start=local+30+length
    assert.equal(bytes.readUInt32LE(local+14),crc32(data))
    assert.deepEqual(inflateRawSync(bytes.subarray(start,start+bytes.readUInt32LE(local+18))),data)
    offset+=46+length
  }
  assert.equal(offset,end)
  assert.throws(()=>zip(new Map([['../escape',Buffer.alloc(0)]])),/Invalid package path/)
})

test('a user install copies only the app, preserves data on update and refuses unrelated folders',{skip:!fs.mkdtempDisposableSync},t=>{
  const temp=fs.mkdtempDisposableSync(join(tmpdir(),'othernet-test-'))
  t.after(()=>temp.remove())
  const portable=join(temp.path,'new copy'),target=join(temp.path,'installed')
  for(const name of installedFiles){
    const file=join(portable,name)
    fs.mkdirSync(dirname(file),{recursive:true})
    fs.writeFileSync(file,name==='app/install.mjs'?fs.readFileSync(new URL('../install.mjs',import.meta.url)):'payload')
  }
  fs.mkdirSync(join(portable,'app/.othernet'))
  fs.writeFileSync(join(portable,'app/.othernet/private'),'unrelated')
  installFiles(portable,target)
  assert(!fs.existsSync(join(target,'app/.othernet')))
  fs.mkdirSync(join(target,'app/.othernet'))
  fs.writeFileSync(join(target,'app/.othernet/private'),'my world')
  fs.writeFileSync(join(portable,'app/server.mjs'),'new version')
  installFiles(portable,target)
  assert.equal(fs.readFileSync(join(target,'app/.othernet/private'),'utf8'),'my world')
  assert.equal(fs.readFileSync(join(target,'app/server.mjs'),'utf8'),'new version')
  assert.throws(()=>installFiles(portable,temp.path),/already exists/)
  assert.throws(()=>installFiles(portable,portable),/already installed/)
})
