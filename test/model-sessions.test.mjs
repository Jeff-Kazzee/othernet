import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {request} from 'node:http'
import {makeServer} from '../server.mjs'
import {createLocalProfiles} from '../model-sessions.mjs'

async function pilot(t,hosted=false){
  const calls=[]
  let code
  const adapter={
    async models(config){calls.push(config);return ['available']},
    async complete(config){calls.push(config);return {text:'fixture'}}
  }
  const profiles=new Map(),open=new Set()
  const codex=({home})=>{
    // Mimic the CLI persisting a login in an isolated home across process exits.
    assert(!open.has(home))
    open.add(home)
    const signedIn=()=>{if(!profiles.has(home))throw Error('Sign in first.')}
    return {
      async status(){return {connected:profiles.has(home),pending:false}},
      async login(){profiles.set(home,'connection-'+profiles.size);return {authUrl:'https://chatgpt.com/test'}},
      async cancel(){return {ok:true}},
      async logout(){profiles.delete(home);return {ok:true}},
      async models(){signedIn();return ['plan-model']},
      async complete(){signedIn();return {text:profiles.get(home)}},
      close(){open.delete(home)}
    }
  }
  const server=makeServer(adapter,{onBootstrap:c=>code=c,codex,
    ...hosted?{appOrigin:'https://app.example',playerOrigin:'https://player.example'}:{}})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.closeAllConnections();server.close()})
  const port=server.address().port,host=hosted?'app.example':'127.0.0.1:'+port
  const origin=hosted?'https://'+host:'http://'+host
  function send(cookie,path,body={},status=200){
    return new Promise((resolve,reject)=>{
      const r=request({hostname:'127.0.0.1',port,path:'/api/'+path,method:'POST',
        headers:{host,origin,cookie,'content-type':'application/json','x-othernet':'1'}},async res=>{
        try{
          let data=''
          for await(const chunk of res)data+=chunk
          assert.equal(res.statusCode,status,path+' '+data)
          assert(!data.includes('secret-fixture'))
          resolve({cookie:res.headers['set-cookie']?.[0].split(';')[0],...JSON.parse(data)})
        }catch(e){reject(e)}
      })
      r.once('error',reject)
      r.end(JSON.stringify(body))
    })
  }
  const admin=(await send('','network/register',{code,handle:'owl_lantern',password:'private fixture'})).cookie
  const invite=await send(admin,'network/invite',{role:'member'})
  const member=(await send('','network/register',{code:invite.code,handle:'visitor',password:'different fixture'})).cookie
  return {admin,member,calls,send,profiles,open}
}

const task={prompt:'fixture',system:'fixture',id:'sample'}
test('invited members can use their selected API without sharing it with staff or another login',async t=>{
  const {admin,member,calls,send}=await pilot(t,true)
  const config={access:'api',provider:'ds',model:'fixture'}
  await send('','key',{config,key:'secret-fixture'},403)
  const {keyId}=await send(member,'key',{config,key:'secret-fixture'})
  Object.assign(config,{keyId,key:'browser-injected'})
  assert((await send(member,'key/status',{config})).valid)
  assert(!(await send(admin,'key/status',{config})).valid)
  await send(admin,'key/forget',{config})
  await send(admin,'complete',{...task,config},400)
  await send(member,'complete',{...task,config:{...config,provider:'an'}},400)
  assert.deepEqual((await send(member,'models',{config})).models,['available'])
  assert.equal((await send(member,'complete',{...task,config})).text,'fixture')
  assert.equal(calls.length,2)
  assert(calls.every(c=>c.key==='secret-fixture'&&c.provider==='ds'))
  const other=(await send('','network/login',{handle:'visitor',password:'different fixture'})).cookie
  assert(!(await send(other,'key/status',{config})).valid)
  await send(member,'network/logout')
  await send(member,'models',{config},403)
  assert.equal(calls.length,2)
})

test('the hosted API refuses local destinations and disables access for suspended members',async t=>{
  const {admin,member,calls,send}=await pilot(t,true)
  for(const bad of [
    {provider:'customoa',access:'api'},{provider:'oa',baseUrl:'https://example.org',access:'api'},
    {provider:'customan',access:'none'},{provider:'codex',access:'oauth'},{provider:'cc',access:'plan'},
    {provider:['go'],access:'api'}
  ]){
    for(const path of ['key','models','complete'])await send(admin,path,{...task,config:bad,key:'secret-fixture'},403)
  }
  for(const path of ['codex/login','codex/logout','codex/status','codex/cancel','handoff/start','stop'])await send(admin,path,{},403)
  const config={provider:'go',access:'api',format:'auto',model:'example'}
  await send(member,'models',{config})
  assert.equal(calls[0].key,undefined)
  config.keyId=(await send(member,'key',{config,key:'secret-fixture'})).keyId
  await send(member,'complete',{...task,config},400)
  await send(member,'complete',{...task,purpose:'studio',config})
  assert.equal(calls[1].key,'secret-fixture')
  const {userId}=await send(member,'network/context')
  await send(admin,'network/account',{id:userId,status:'suspended',reason:'test suspension'})
  await send(member,'models',{config},403)
  await send(member,'complete',{...task,purpose:'studio',config},403)
  assert.equal(calls.length,2)
})

test('local ChatGPT sign-in, models and generation are private to each member and guest browser',async t=>{
  const {admin,member,calls,send,profiles,open}=await pilot(t)
  const config={provider:'codex',access:'oauth',model:'plan-model'}
  const guest=(await send('','network/context')).cookie
  const other=(await send('','network/state')).cookie
  assert.match(guest,/=guest-/)
  assert.notEqual(guest,other)
  let i=0
  for(const visitor of [member,guest,other,admin]){
    const ctx=await send(visitor,'network/context')
    assert(ctx.localAI&&ctx.personal&&!ctx.publicWeb&&!ctx.locked)
    assert((await send(visitor,'network/state')).localAI)
    assert.equal((await send(visitor,'codex/status')).connected,false)
    await send(visitor,'models',{config},400)
    assert.equal((await send(visitor,'codex/login')).authUrl,'https://chatgpt.com/test')
    assert((await send(visitor,'codex/status')).connected)
    assert.deepEqual((await send(visitor,'models',{config})).models,['plan-model'])
    assert.equal((await send(visitor,'complete',{...task,id:'profile-'+i,config})).text,'connection-'+i)
    i++
  }
  assert.equal(profiles.size,4)
  for(const home of profiles.keys())assert.match(home,/codex-profiles[\\/][a-f0-9]{64}$/)
  await send('','codex/status',{},400)
  assert.equal(open.size,4)
  assert((await send(guest,'codex/logout')).ok)
  assert.equal(open.size,3)
  assert(!(await send(guest,'codex/status')).connected)
  assert((await send(other,'codex/status')).connected)
  assert((await send(member,'codex/status')).connected)
  await send(admin,'complete',{...task,config:{...config,provider:'oa'}},403)
  assert.equal(calls.length,0)
})

test('stale Codex actions cannot open, inspect or disconnect another member or guest profile',async t=>{
  const {member,admin,send,profiles,open}=await pilot(t)
  const expectedUserId=(await send(member,'network/context')).userId
  const other=(await send(admin,'network/context')).userId
  const guest=(await send('','network/context')).cookie
  for(const action of ['status','login','cancel','logout']){
    const path='codex/'+action
    assert.equal((await send(member,path,{expectedUserId:other},403)).code,'account')
    assert.equal((await send(member,path,{expectedUserId:''},403)).code,'account')
    assert.equal((await send(guest,path,{expectedUserId},403)).code,'session')
  }
  assert.equal(open.size,0)
  await send(member,'codex/login',{expectedUserId})
  await send(member,'codex/logout',{expectedUserId:other},403)
  await send(member,'codex/logout',{expectedUserId,installed:true},409)
  assert.ok((await send(member,'codex/cancel',{expectedUserId})).ok)
  assert.ok((await send(member,'codex/status',{expectedUserId})).connected)
  await send(member,'codex/logout',{expectedUserId,installed:false})
  assert.equal(profiles.size,0)
})

test('changing local account releases the previous client and suspended members cannot use it',async t=>{
  const {member,admin,send,open}=await pilot(t)
  const config={provider:'codex',access:'oauth',model:'plan-model'}
  await send(member,'codex/login')
  assert.equal(open.size,1)
  await send(member,'network/logout')
  assert.equal(open.size,0)
  assert(!(await send(member,'codex/status')).connected)
  const login=await send('','network/login',{handle:'visitor',password:'different fixture'})
  assert((await send(login.cookie,'codex/status')).connected)
  const {userId}=await send(login.cookie,'network/context')
  await send(admin,'network/account',{id:userId,status:'suspended',reason:'test restriction'})
  assert.equal((await send(login.cookie,'network/context')).localAI,false)
  for(const path of ['codex/login','codex/logout','codex/status','codex/cancel','models','complete']){
    await send(login.cookie,path,{...task,config},403)
  }
})

test('a successful direct account switch revokes access through the replaced cookie',async t=>{
  const {member,send,open}=await pilot(t)
  await send(member,'codex/login')
  const login=await send(member,'network/login',{handle:'owl_lantern',password:'private fixture'})
  assert.equal(open.size,0)
  assert.equal((await send(member,'network/context')).userId,undefined)
  assert(!(await send(member,'codex/status')).connected)
  assert(!(await send(login.cookie,'codex/status')).connected)
})

test('idle profile cleanup runs independently for each local client and server shutdown closes the rest',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let closed=0
  const profiles=createLocalProfiles({codex:()=>({close(){closed++}})})
  const first=profiles.get(null,'first')
  profiles.get(null,'second')
  t.mock.timers.tick(14*60000)
  assert.equal(profiles.get(null,'first'),first)
  t.mock.timers.tick(60000)
  assert.equal(closed,1)
  assert.equal(profiles.get(null,'first'),first)
  profiles.close()
  assert.equal(closed,2)
  profiles.close()
  assert.equal(closed,2)
})
