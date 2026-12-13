import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import {createNetwork,initialSessionSeconds} from '../network.mjs'
import {makeServer} from '../server.mjs'

const day=86400000, monthSeconds=30*day/1000
const profile={handle:'orbit_maker',password:'fixture only',personal:true}
const digest=value=>createHash('sha256').update(value).digest('hex')

function setup(t){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  // Start with a pre-upgrade database that has only the original session schema.
  db.exec('CREATE TABLE sessions(hash TEXT PRIMARY KEY,owner TEXT,expires INTEGER)')
  let clock=0
  const open=()=>createNetwork({database:db,now:()=>clock,personal:true})
  const count=()=>db.prepare('SELECT COUNT(*) AS n FROM session_limits').get().n
  return {db,open,count,at:value=>{clock=value}}
}

test('legacy and default sign-ins stay fixed at seven days without explicit consent',async t=>{
  const {db,open,at,count}=setup(t)
  const legacy=randomUUID()
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(legacy),'seed:Kit',2*day)
  const net=open()
  const {token}=await net.action('register',profile)
  const second=await net.action('login',{...profile,staySignedIn:'true'})
  for(const flag of [false,undefined,'true',1])assert.equal(initialSessionSeconds(flag),7*86400)
  assert.equal(initialSessionSeconds(true),monthSeconds)
  at(day)
  assert.equal(net.actor(legacy).id,'seed:Kit')
  for(const key of [legacy,token,second.token])assert.equal(net.renewSession(key),0)
  assert.equal(count(),0)
  at(2*day)
  assert.equal(net.actor(legacy),null)
  at(7*day)
  assert.equal(net.actor(token),null)
  assert.equal(net.actor(second.token),null)
})

test('trusted sign-in persists on reactivation and renews at most once a day through day 90',async t=>{
  const {db,open,at,count}=setup(t)
  const {token,me}=await open().action('register',{...profile,staySignedIn:true})
  const net=open()
  assert.equal(net.actor(token).id,me.id)
  assert.equal(count(),1)
  const row=db.prepare('SELECT hash,deadline FROM session_limits').get()
  assert.equal(row.hash,digest(token))
  assert.equal(row.deadline,90*day)
  const state=JSON.stringify(await net.action('state',{},token))
  for(const value of [token,row.hash,profile.password,'"deadline"','"staySignedIn"'])assert(!state.includes(value))
  at(day-1)
  assert.equal(net.renewSession(token),0)
  at(day)
  assert.equal(net.renewSession(token),monthSeconds)
  assert.equal(net.renewSession(token),0)
  at(0)
  assert.equal(net.renewSession(token),0)
  for(const days of [28,54]){
    at(days*day)
    assert.equal(net.renewSession(token),monthSeconds)
  }
  at(82*day)
  assert.equal(net.renewSession(token),8*86400)
  at(89*day)
  assert.equal(net.renewSession(token),0)
  assert.equal(net.actor(token).id,me.id)
  at(90*day)
  assert.equal(net.renewSession(token),0)
  assert.equal(net.actor(token),null)
  assert.equal(count(),0)
  at(89*day)
  assert.equal(net.actor(token),null)
})

test('reads do not extend idle sessions, logout revokes one session, and stale metadata is swept',async t=>{
  const {open,at,count}=setup(t)
  const net=open()
  await net.action('register',profile)
  const login=()=>net.action('login',{...profile,staySignedIn:true})
  const a=await login(),b=await login(),c=await login()
  assert.equal(count(),3)
  await net.action('logout',{},a.token)
  assert.equal(net.renewSession(a.token),0)
  assert.equal(net.actor(a.token),null)
  assert.equal(count(),2)
  at(29*day)
  assert.equal((await net.action('state',{},b.token)).me.id,b.me.id)
  at(30*day)
  assert.equal((await net.action('state',{},b.token)).me,null)
  assert.equal(count(),1)
  await net.action('login',profile)
  assert.equal(count(),0)
  assert.equal(net.actor(c.token),null)
  assert.equal(net.renewSession(''),0)
  assert.equal(net.renewSession(randomUUID()),0)
})

test('a restricted account cannot renew its sign-in',async t=>{
  let clock=0
  const net=createNetwork({personal:true,now:()=>clock})
  t.after(()=>net.close())
  const admin=await net.action('register',{handle:'orbit_desk',password:profile.password,code:net.bootstrapCode})
  const {token,me}=await net.action('register',{...profile,staySignedIn:true})
  await net.action('account',{id:me.id,status:'suspended',reason:'Temporary hold'},admin.token)
  clock=day
  assert.equal(net.actor(token).status,'suspended')
  assert.equal(net.renewSession(token),0)
  assert.throws(()=>net.countOtherSessions(token),/active account/)
  assert.throws(()=>net.disconnectOtherSessions(token,profile.password),/active account/)
  clock=30*day
  assert.equal(net.actor(token),null)
})

test('signing out other devices verifies the password and preserves this session and other accounts',async t=>{
  const {db,open,count}=setup(t)
  const net=open()
  const {token,me}=await net.action('register',{...profile,handle:'Orbit_Maker',staySignedIn:true})
  const other=await net.action('login',profile)
  const remembered=await net.action('login',{...profile,staySignedIn:true})
  const separate=await net.action('register',{...profile,handle:'separate',staySignedIn:true})
  assert.throws(()=>net.countOtherSessions(''),/active account/)
  assert.throws(()=>net.disconnectOtherSessions('',profile.password),/active account/)
  assert.equal(net.countOtherSessions(token),2)
  assert.throws(()=>net.disconnectOtherSessions(token),/password/)
  assert.throws(()=>net.disconnectOtherSessions(token,'wrong phrase'),/Check your handle/)
  assert.equal(net.countOtherSessions(token),2)
  assert.equal(net.disconnectOtherSessions(token,profile.password),2)
  assert.equal(net.countOtherSessions(token),0)
  assert.equal(net.actor(other.token),null)
  assert.equal(net.actor(remembered.token),null)
  assert.equal(net.actor(token).id,me.id)
  assert.equal(net.actor(separate.token).id,separate.me.id)
  assert.equal(count(),2)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,2)
})

test('login rate limits also apply to revocation and expire after five minutes',async t=>{
  const {open,at}=setup(t)
  const net=open()
  const {token}=await net.action('register',profile)
  await net.action('login',profile)
  for(let i=0;i<8;i++)assert.throws(()=>net.disconnectOtherSessions(token,'wrong phrase'),/Check your handle/)
  await assert.rejects(net.action('login',profile),/Too many login/)
  assert.throws(()=>net.disconnectOtherSessions(token,profile.password),/Too many login/)
  assert.throws(()=>net.forgetDeviceKeys(token,profile.password),/Too many login/)
  at(5*60000)
  assert.equal(net.disconnectOtherSessions(token,profile.password),1)
})

test('disconnect revokes expired sessions too, even when the clock moves back',async t=>{
  const {db,open,count,at}=setup(t)
  const net=open()
  const trusted={...profile,staySignedIn:true}
  const {token}=await net.action('register',trusted)
  const earlier=await net.action('login',trusted)
  const legacy=await net.action('login',profile)
  at(5*day)
  assert.equal(net.renewSession(token),monthSeconds)
  at(31*day)
  assert.equal(net.countOtherSessions(token),0)
  assert.equal(net.disconnectOtherSessions(token,profile.password),0)
  assert.equal(count(),1)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,1)
  at(day)
  assert.equal(net.actor(earlier.token),null)
  assert.equal(net.actor(legacy.token),null)
  assert(net.actor(token))
})

// Simulate one browser sharing a cookie jar across concurrent requests. The
// mock provider never makes an outbound request and finishes only on demand.
async function withProvider(t){
  let clock=0
  const started=Promise.withResolvers(),reply=Promise.withResolvers()
  const server=makeServer({
    async complete(){
      started.resolve()
      return reply.promise
    }
  },{now:()=>clock,seeds:[]})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{reply.resolve({text:'done'});server.closeAllConnections();server.close()})
  const origin='http://127.0.0.1:'+server.address().port
  const jar=new Map()
  async function post(path,data={},status=200){
    const response=await fetch(origin+'/api/'+path,{method:'POST',
      headers:{origin,'content-type':'application/json','x-othernet':'1',cookie:[...jar.values()].join('; ')},
      body:JSON.stringify(data)})
    const body=await response.json()
    assert.equal(response.status,status,path)
    const cookies=response.headers.getSetCookie()
    for(const header of cookies){
      const pair=header.split(';')[0],name=pair.split('=')[0]
      if(header.endsWith('Max-Age=0'))jar.delete(name)
      else jar.set(name,pair)
    }
    return {body,cookies}
  }
  const {body:{me}}=await post('network/register',{...profile,staySignedIn:true})
  const config={provider:'oa',access:'api'}
  const {body:{keyId}}=await post('key',{config,key:'fixture-only'})
  const request={id:randomUUID(),prompt:'a test',system:'a test',config:{...config,keyId}}
  return {post,request,started:started.promise,reply,me,at:value=>{clock=value}}
}

test('a slow provider cannot replace a newer sign-in with a revoked session',async t=>{
  const {post,request,started,reply,at}=await withProvider(t)
  at(day)
  const pending=post('complete',request)
  await Promise.race([started,pending])
  await post('network/logout')
  const {body:{me}}=await post('network/register',{...profile,handle:'another_writer'})
  reply.resolve({text:'done'})
  assert.deepEqual((await pending).cookies,[])
  assert.equal((await post('network/state')).body.me.id,me.id)
})

test('renewal is decided when a successful response finishes, even across the daily threshold',async t=>{
  const {post,request,started,reply,at}=await withProvider(t)
  at(day-1)
  const pending=post('complete',request)
  await Promise.race([started,pending])
  at(day)
  reply.resolve({text:'done'})
  const {cookies}=await pending
  assert.equal(cookies.length,1)
  assert.match(cookies[0],/Max-Age=2592000$/)
  assert.deepEqual((await post('network/state')).cookies,[])
})

test('failed requests cannot use a renewal and saving a device key can send both cookies',async t=>{
  const {post,request,started,reply,at,me}=await withProvider(t)
  at(day)
  const pending=post('complete',request,400)
  await Promise.race([started,pending])
  reply.reject(Error('simulated provider failure'))
  assert.deepEqual((await pending).cookies,[])
  assert.deepEqual((await post('key',{config:request.config,key:''},400)).cookies,[])
  const {cookies,body}=await post('key',{config:request.config,remember:true,expectedUserId:me.id})
  assert.equal(cookies.length,2)
  assert(cookies.some(line=>/Max-Age=2592000$/.test(line)))
  assert(cookies.some(line=>/_device=/.test(line)))
  const config={...request.config,keyId:body.keyId}
  assert((await post('key/status',{config})).body.valid)
})

test('current-device recovery requires confirmation and a password without needing saved preferences',async t=>{
  const {post,request,me}=await withProvider(t)
  const {body:{keyId}}=await post('key',{config:request.config,remember:true,expectedUserId:me.id})
  const config={...request.config,keyId}
  const action='network/forgetDeviceKeys'
  const payload={expectedUserId:me.id,password:profile.password,confirm:true}
  assert((await post('key/status',{config})).body.valid)
  await post(action,{...payload,expectedUserId:'different-account'},400)
  await post(action,{...payload,confirm:false},400)
  await post(action,{...payload,password:'wrong password'},400)
  assert((await post('key/status',{config})).body.valid)
  const {body}=await post(action,payload)
  assert.equal(body.deleted,1)
  assert.deepEqual(body.deletedIds,[keyId])
  assert.equal((await post('network/devices',{expectedUserId:me.id})).body.here,0)
  assert(!(await post('key/status',{config})).body.valid)
  assert.equal((await post('network/state')).body.me.id,me.id)
})
