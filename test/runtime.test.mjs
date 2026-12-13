import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {makeServer} from '../server.mjs'
import {mountPlayer} from '../public/studio-bridge.mjs'

async function site(t){
 const calls=[]
 const server=makeServer({
  async complete(config,task){
   calls.push({provider:config.provider,...task})
   return {text:'<html><button>Play</button></html>'}
  }
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>{server.closeAllConnections();server.close()})
 const origin='http://127.0.0.1:'+server.address().port
 let cookie=''
 async function post(path,body={},expected=200){
  const r=await fetch(origin+'/api/'+path,{
   method:'POST',headers:{origin,cookie,'x-othernet':'1','content-type':'application/json'},
   body:JSON.stringify(body)
  })
  cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
  const data=await r.json()
  assert.equal(r.status,expected,path+' '+(data.error||''))
  return data
 }
 return {origin,post,calls}
}

test('interactive documents have a separate static runtime with no routes back to the app',async t=>{
 const {origin,post}=await site(t)
 const {playerUrl}=await post('network/state')
 const player=new URL(playerUrl).origin
 assert.notEqual(player,origin)
 assert.equal((await fetch(origin+'/runtime.html')).status,404)
 assert.equal((await fetch(player+'/api/network/state',{method:'POST'})).status,404)
 assert.equal((await fetch(player+'/index.html')).status,404)
 assert.equal((await fetch(player+'/runtime.html?url=other')).status,404)
 const runtime=await fetch(player+'/runtime.html')
 assert.equal(runtime.status,200)
 const rules=runtime.headers.get('content-security-policy').split(/;\s*/)
 for(const rule of [
  "default-src 'none'","connect-src 'none'","frame-src 'none'","worker-src 'none'",
  "script-src 'unsafe-inline'","base-uri 'none'","form-action 'none'",
  'sandbox allow-scripts','frame-ancestors '+origin
 ])assert(rules.includes(rule),rule)
 assert.equal(runtime.headers.get('referrer-policy'),'no-referrer')
 assert.equal(runtime.headers.get('x-dns-prefetch-control'),'off')
 assert.match(runtime.headers.get('permissions-policy'),/camera=\(\)/)
 assert.match(await runtime.text(),/setAttribute\('sandbox','allow-scripts'\)/)
 assert.match((await fetch(playerUrl)).headers.get('content-security-policy'),/script-src 'self';/)
})

test('page mode accepts a full multilingual edit while retaining the ordinary and duplicate safeguards',async t=>{
 const {post,calls}=await site(t)
 const config={provider:'go',model:'fixture',access:'api'}
 config.keyId=(await post('key',{config,key:'local-test-fixture'})).keyId
 const page={config,purpose:'page',id:'page',prompt:'空'.repeat(48000),system:'x'.repeat(4000),maxTokens:99000}
 await post('complete',{...page,purpose:'studio'},400)
 await post('complete',{...page,prompt:page.prompt+'x'},400)
 await post('complete',{...page,system:page.system+'x'},400)
 await post('complete',{...page,purpose:'ask',prompt:'hello'},400)
 assert.equal(calls.length,0)
 await post('complete',page)
 await post('complete',page,409)
 await post('complete',{...page,id:'old',purpose:'studio',prompt:'edit a template'})
 assert.deepEqual(calls.map(c=>[c.provider,c.prompt.length,c.maxTokens]),[['go',48000,8192],['go',15,2400]])
})

test('the document port carries only source, ignores privileged and stale events and resets on edits',{timeout:3000},async t=>{
 const attrs={},events=[],container={replaceChildren(){}}
 const frame=new EventTarget()
 let port
 Object.assign(frame,{
  style:{},setAttribute:(name,value)=>attrs[name]=value,remove(){},
  contentWindow:{postMessage(name,target,ports){
   assert.equal(name,'othernet:runtime')
   port=ports[0]
  }}
 })
 globalThis.location={origin:'https://app.example'}
 globalThis.document={createElement:name=>{assert.equal(name,'iframe');return frame}}
 t.after(()=>{delete globalThis.location;delete globalThis.document})
 const firstLink=Promise.withResolvers(),updatedError=Promise.withResolvers()
 const captured=name=>arg=>{
  events.push([name,arg])
  if(name==='link')firstLink.resolve()
  if(name==='error'&&arg==='current')updatedError.resolve()
 }
 const project={title:'Private',description:'Private description',sourceCode:'<html>Play</html>'}
 const config={project,playerUrl:'https://play.example/player.html',progress:{points:100},
  onProgress:captured('progress'),onInvite:captured('invite'),onVote:captured('vote'),
  onError:captured('error'),onLink:captured('link')}
 assert.throws(()=>mountPlayer(container,{...config,playerUrl:'https://app.example/player.html'}),/own origin/)
 const player=mountPlayer(container,config)
 t.after(()=>{player.destroy();port?.close()})
 assert.equal(attrs.sandbox,'allow-scripts')
 assert.equal(attrs.referrerpolicy,'no-referrer')
 assert.equal(frame.src,'https://play.example/runtime.html')
 frame.dispatchEvent(new Event('load'))
 function roundtrip(fn){
  const next=once(port,'message')
  fn()
  return next.then(([message])=>message)
 }
 const first=await roundtrip(()=>port.postMessage({event:'ready'}))
 assert.deepEqual(first,{source:project.sourceCode,version:1,menu:false,escape:false})
 for(const event of ['vote','invite','progress'])port.postMessage({event,version:1})
 port.postMessage({event:'error',version:1,message:'x'.repeat(500)})
 port.postMessage({event:'error',version:1,message:'too many'})
 port.postMessage({event:'link',version:1,slug:'next-stop'})
 await firstLink.promise
 assert.deepEqual(events.splice(0),[['error','x'.repeat(240)],['link','next-stop']])
 const second=await roundtrip(()=>player.update({...project,sourceCode:'<html>Updated</html>'}))
 assert.equal(second.version,2)
 assert.equal(second.source,'<html>Updated</html>')
 port.postMessage({event:'error',version:1,message:'stale'})
 port.postMessage({event:'error',version:2,message:'current'})
 await updatedError.promise
 assert.deepEqual(events,[['error','current']])
 assert.equal((await roundtrip(()=>player.pause())).source,null)
 assert.equal((await roundtrip(()=>player.restart())).source,second.source)
})
