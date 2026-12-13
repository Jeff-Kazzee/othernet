import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {makeServer} from '../server.mjs'
import {seed} from '../public/world.mjs'
import {question,proposal,reaction} from '../public/inference.mjs'

async function local(t){
  const calls=[]
  const server=makeServer({
    async models(config){ calls.push(config); return ['fixture'] },
    async complete(config,task){
      calls.push(config)
      return {text:'result',usage:{output:task.maxTokens}}
    }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.closeAllConnections();server.close()})
  const url='http://127.0.0.1:'+server.address().port
  let cookie=''
  const post=async(path,body,headers={})=>{
    const r=await fetch(url+'/api/'+path,{method:'POST',
      headers:{'content-type':'application/json','x-othernet':'1',origin:url,cookie,...headers},
      body:JSON.stringify(body)})
    if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
    return {status:r.status,body:await r.json()}
  }
  return {url,post,calls}
}

test('the local server exposes only public files and rejects foreign sources',async t=>{
  const {url,post,calls}=await local(t)
  assert.equal((await (await fetch(url+'/health')).json()).app,'othernet')
  const home=await fetch(url)
  assert.match(home.headers.get('content-security-policy'),/connect-src 'self'/)
  assert.match(await home.text(),/Port Echo/)
  assert.equal((await fetch(url+'/server.mjs')).status,404)
  assert.equal((await post('models',{}, {origin:'https://example.org'})).status,403)
  assert.equal((await post('models',{}, {'x-othernet':'0'})).status,403)
  assert.equal((await post('handoff/exchange',{})).status,403)
  assert.equal((await post('complete',{config:{access:'plan'}})).status,400)
  assert.equal(calls.length,0)
})

test('stopping the server requires a deliberate confirmation from the app',async t=>{
  const {post}=await local(t)
  assert.equal((await post('stop',{confirm:true},{origin:'https://example.org'})).status,403)
  assert.equal((await post('stop',{})).status,400)
  assert.deepEqual((await post('stop',{confirm:true})).body,{stopped:true})
})

test('a session key is bound to one destination and never returned in status or results',async t=>{
  const {post,calls}=await local(t)
  const config={provider:'customoa',baseUrl:'https://example.org/v1',access:'api',model:'fixture'}
  const key='test-only-value'
  const saved=await post('key',{config,key})
  assert.deepEqual(Object.keys(saved.body).sort(),['expiresAt','keyId','remembered'])
  assert.equal(saved.body.remembered,false)
  assert(saved.body.expiresAt>Date.now())
  config.keyId=saved.body.keyId
  assert.deepEqual((await post('key/status',{config},{cookie:''})).body,{valid:false})
  assert.equal((await post('models',{config},{cookie:''})).status,400)
  assert.deepEqual((await post('key/status',{config})).body,{valid:true,remembered:false,expiresAt:saved.body.expiresAt})
  for(const override of [{provider:'oa'},{baseUrl:'https://example.com/v1'},{keyId:'invalid'}]){
    const changed={...config,...override}
    assert.deepEqual((await post('key/status',{config:changed})).body,{valid:false})
    assert.equal((await post('models',{config:changed})).status,400)
  }
  const result=await post('models',{config})
  assert.deepEqual(result.body,{models:['fixture']})
  assert.equal(calls.length,1)
  assert.equal(calls[0].key,key)
  await post('key/forget',{config})
  assert.deepEqual((await post('key/status',{config})).body,{valid:false})
  assert.equal((await post('models',{config})).status,400)
})

test('duplicate IDs, bad input and excessive output budgets cannot multiply calls',async t=>{
  const {post,calls}=await local(t)
  const config={provider:'customoa',baseUrl:'http://127.0.0.1:3999/v1',access:'none',model:'fixture'}
  const body={config,id:'one',prompt:'hello',system:'private',maxTokens:200000}
  assert.equal((await post('complete',{...body,prompt:'x'.repeat(23001)})).status,400)
  const responses=await Promise.all([post('complete',body),post('complete',body)])
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409])
  assert.deepEqual(responses.find(r=>r.status===200).body,{text:'result',usage:{output:2400}})
  assert.equal(calls.length,1)
})

test('private answers cite supplied pages only and cannot change a world',()=>{
  const w=seed(), before=structuredClone(w)
  const page=w.posts.find(p=>p.id==='kit')
  const ask=question(w,'Who heard it?',[page],'two taps')
  assert.throws(()=>ask.parse('{"text":"No","sources":["ivo"]}'),/unknown page/)
  assert.throws(()=>ask.parse('[]'),/JSON/)
  assert.deepEqual(ask.parse('{"text":"Kit","sources":["kit","kit"]}'),{text:'Kit',sources:['kit']})
  const draft=proposal(w,{text:'try this',kind:'lead',person:'nell',post:'kit'})
  assert.equal(draft.parse('{"event":"Look in Box 14","person":"ivo"}'),'Look in Box 14')
  assert.throws(()=>draft.parse(JSON.stringify({event:'a'.repeat(501)})))
  assert.deepEqual(w,before)
})

test('only the first witness receives a private lead and a writer can choose silence',()=>{
  const w=seed()
  const lead={kind:'lead',text:'private hint',quote:'an excerpt'}
  w.people.find(p=>p.id==='ivo').memories.push('unrelated memory')
  const post={links:['kit'],author:'nell',site:'archive',time:48}
  const task=reaction(w,post,lead,true)
  assert.doesNotMatch(task.prompt,/unrelated memory/)
  assert.equal(JSON.parse(task.prompt).stimulus,lead.text)
  assert.deepEqual(JSON.parse(task.prompt).read.map(p=>p.id),['kit'])
  assert.doesNotMatch(reaction(w,post,lead,false).prompt,/private hint|an excerpt/)
  assert.equal(task.parse('{"silent":true}'),null)
  assert.deepEqual(task.parse('{"title":"Record","body":"A reel","author":"ivo","time":5}'),{title:'Record',body:'A reel'})
  assert.throws(()=>task.parse('{"title":"Incomplete"}'))
})
