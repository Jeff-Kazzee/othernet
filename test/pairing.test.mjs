import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pairBrowser,createPairing} from '../codex-pairing.mjs'
import {makeServer} from '../server.mjs'

function database(t){
 const dir=mkdtempSync(join(tmpdir(),'othernet-pairing-'))
 if(t)t.after(()=>rmSync(dir,{recursive:true,force:true}))
 return join(dir,'world.sqlite')
}

test('only a local approval authorizes a browser, replacing or expiring it releases the old process',t=>{
 const db=database(t)
 let closed=0
 const active=createPairing(db,()=>({close(){closed++}}))
 const id=active.identify('browser-one')
 assert.equal(active.approved('browser-one'),false)
 assert.throws(()=>pairBrowser(db,'bad'))
 pairBrowser(db,id)
 assert.ok(!readFileSync(join(db,'..','codex-pairing.json'),'utf8').includes('browser-one'))
 assert.equal(active.approved('browser-one'),true)
 assert.throws(()=>active.get('browser-two'))
 active.get('browser-one')
 assert.equal(active.disconnect('browser-two'),false)
 pairBrowser(db,active.identify('browser-two'))
 assert.equal(active.approved('browser-one'),false)
 assert.equal(closed,1)
 active.get('browser-two')
 const now=Date.now()
 t.mock.method(Date,'now',()=>now+8*86400000)
 assert.equal(active.approved('browser-two'),false)
 assert.equal(closed,2)
})

test('personal browser can use only its approved CLI for models and pages, and disconnect leaves official login alone',async t=>{
 const path=database()
 let uses=0,unavailable=false
 async function status(){
  if(unavailable)throw Error('private diagnostic')
  return {connected:true}
 }
 const server=makeServer(undefined,{path,
  codex:()=>({status:async()=>({connected:false}),close(){}}),
  installedCodex:()=>({status,models:async()=>['fixture'],complete:async()=>{uses++;return {text:'fixture page'}},close(){}})
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(async()=>{
  const closed=once(server,'close')
  server.closeAllConnections();server.close();await closed
  rmSync(join(path,'..'),{recursive:true,force:true})
 })
 const origin='http://127.0.0.1:'+server.address().port
 const api=()=>{
  let cookie
  return async (path,body={})=>{
   const res=await fetch(origin+'/api/'+path,{method:'POST',headers:{origin,'x-othernet':'1','content-type':'application/json',...cookie?{cookie}:{}},body:JSON.stringify(body)})
   if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
   return res.json()
  }
 }
 const a=api(),b=api()
 const first=await a('codex/status')
 assert.equal(first.connected,false)
 assert.notEqual((await b('codex/status')).browserId,first.browserId)
 assert.ok((await a('codex/pair',{id:first.browserId})).error)
 pairBrowser(path,first.browserId)
 assert.equal((await a('codex/status')).installed,true)
 assert.equal((await b('codex/status')).connected,false)
 assert.ok((await a('codex/cancel',{expectedUserId:''})).ok)
 assert.ok((await a('codex/logout',{installed:false})).error)
 assert.equal((await a('codex/status')).installed,true)
 const config={provider:'codex',access:'oauth',model:'fixture'}
 assert.deepEqual((await a('models',{config})).models,['fixture'])
 const task={config,system:'website',purpose:'page',prompt:'A page',id:'fixture-id'}
 assert.equal((await a('complete',task)).text,'fixture page')
 assert.equal(uses,1)
 unavailable=true
 const problem=await a('codex/status')
 assert.ok(problem.installed&&!problem.connected)
 assert.match(problem.message,/disconnect this browser/i)
 assert.doesNotMatch(JSON.stringify(problem),/private diagnostic/)
 assert.ok((await a('codex/logout',{installed:true})).ok)
 assert.equal((await a('codex/status')).connected,false)
 pairBrowser(path,first.browserId)
 await a('network/register',{personal:true,handle:'coffee',password:'private-fixture',agree:true})
 assert.equal((await a('codex/status')).connected,false)
 assert.equal(createPairing(path,()=>{}).approved(''),false)
})
