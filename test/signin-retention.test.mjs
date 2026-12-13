import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {createNetwork,initialSessionSeconds} from '../network.mjs'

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
  at(5*60000)
  assert.equal(net.disconnectOtherSessions(token,profile.password),1)
})
