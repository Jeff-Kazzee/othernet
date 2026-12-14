import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {createNetwork} from '../network.mjs'
import {createKeyStore,canRenew} from '../key-store.mjs'
import {makeServer} from '../server.mjs'
import {deviceSeconds} from '../key-vault.mjs'

const login={handle:'moon_writer',password:'fixture password',personal:true}
const api={provider:'customoa',access:'api',baseUrl:'https://example.org/v1'}
const fixture='fixture-'+randomUUID()

async function setup(t){
  const db=new DatabaseSync(':memory:')
  let clock=Date.now()
  const open=()=>createNetwork({database:db,now:()=>clock,personal:true})
  const network=open()
  const keys=createKeyStore(network,{timer:false})
  const {token,me}=await network.action('register',login)
  t.after(()=>{keys.close();db.close()})
  function stage(owner=token,config=api,previous=''){
    let device
    const result=keys.handle('/api/key',owner,previous,{key:fixture,remember:true},config,value=>{device=value})
    return {device,config:{...config,keyId:result.keyId},result}
  }
  function save(owner=token,config=api,previous=''){
    const candidate=stage(owner,config,previous)
    assert(status(keys,owner,candidate.device,candidate.config).remembered)
    return candidate
  }
  const count=()=>db.prepare('SELECT (SELECT COUNT(*) FROM saved_keys)+(SELECT COUNT(*) FROM pending_keys) AS n').get().n
  return {db,network,keys,token,me,save,stage,open,count,advance:ms=>{clock+=ms}}
}
const status=(keys,token,device,config)=>keys.handle('/api/key/status',token,device,{},config)
test('recognizable Claude sign-in tokens cannot be staged, remembered or restored',async t=>{
  const {keys,token,me,count,network,db}=await setup(t)
  const key='sk-ant-oat01-fixture'
  for(const remember of [false,true]){
    for(const config of [api,{provider:'an',access:'api'},{provider:'cc',access:'api'}]){
      assert.throws(()=>keys.handle('/api/key',token,'',{key:' '+key+' ',remember},config,assert.fail),/Claude sign-in/)
    }
  }
  assert.equal(count(),0)
  // Simulate a pending encrypted record from before the input guard existed.
  const destination=JSON.stringify([api.provider,api.baseUrl,api.access])
  const {device,keyId}=network.keyVault.save(me.id,'',destination,key,token)
  const config={...api,keyId}
  assert.throws(()=>status(keys,token,device,config),{code:'credential',message:/Claude sign-in/})
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM saved_keys').get().n,0)
  // Reproduce a legacy confirmed record in the same in-memory fixture.
  db.exec('INSERT INTO saved_keys SELECT id,owner,device,expires,iv,box,tag FROM pending_keys; DELETE FROM pending_keys;')
  assert.throws(()=>keys.authorize(token,config,false,device),/Claude sign-in/)
  assert.equal(config.key,undefined)
  assert(keys.handle('/api/key/forget',token,device,{},config).ok)
  assert.equal(count(),0)
})
test('a copied database and model preferences do not contain a usable device secret or key',async t=>{
  const {db,open,save,token,network,keys,me}=await setup(t)
  const {device,config,result}=save()
  const row=db.prepare('SELECT * FROM saved_keys').get()
  const state=await network.action('state',{},token)
  const visible=JSON.stringify({row,result,state,status:status(keys,token,device,config)})
  for(const value of [fixture,device,token,login.password,api.baseUrl])assert(!visible.includes(value))
  assert.equal(row.owner,me.id)
  assert.equal(row.id,config.keyId)
  const restarted=createKeyStore(open(),{timer:false})
  assert.equal(status(restarted,token,device,config).remembered,true)
  for(const wrong of ['',row.device,'not-a-cookie',device.split('').reverse().join('')]){
    assert(!status(restarted,token,wrong,config).valid)
  }
  for(const changed of [{provider:'customan'},{access:'none'},{baseUrl:api.baseUrl+'/new'}])
    assert(!status(restarted,token,device,{...config,...changed}).valid)
  const call={...config,key:'untrusted'}
  restarted.authorize(token,call,false,device)
  assert.equal(call.key,fixture)
  for(const field of ['iv','tag','box','expires']){
    const value=field==='expires'?row.expires+1000:'tampered'
    db.prepare('UPDATE saved_keys SET '+field+'=?').run(value)
    assert(!status(restarted,token,device,config).valid)
    assert.throws(()=>restarted.authorize(token,{...config},false,device),/Reconnect/)
    db.prepare('UPDATE saved_keys SET '+field+'=?').run(row[field])
  }
})
test('an unconfirmed save can be rolled back when cookies are blocked, without losing the original',async t=>{
  const {keys,token,me,count,network,open}=await setup(t)
  const {keyId}=keys.handle('/api/key',token,'',{key:fixture},api)
  const original={...api,keyId}
  const result=keys.handle('/api/key',token,'',{remember:true,expectedUserId:me.id},original,()=>{})
  const next={...api,keyId:result.keyId}
  assert.equal(count(),1)
  assert(!status(keys,token,'',next).valid)
  const other=await network.action('login',login)
  const restarted=createKeyStore(open(),{timer:false})
  assert.deepEqual(restarted.handle('/api/key/forget',other.token,'',{},next),{ok:false,status:'inaccessible'})
  assert.deepEqual(restarted.handle('/api/key/forget',token,'',{},{...next,provider:'oa'}),{ok:false,status:'inaccessible'})
  assert.equal(count(),1)
  assert.deepEqual(restarted.handle('/api/key/forget',token,'',{},next),{ok:true,status:'deleted'})
  assert.equal(count(),0)
  assert(status(keys,token,'',original).valid)
  assert.throws(()=>keys.handle('/api/key',token,'',{remember:true,expectedUserId:'stale'},original,()=>{}),/account changed/)
  assert.throws(()=>keys.handle('/api/key','guest-'+randomUUID(),'',{key:fixture,remember:true},api,()=>{}),/Sign in/)
})
test('interrupted saves need the browser round trip within two minutes, even across a restart',async t=>{
  const {stage,token,db,open,count,advance}=await setup(t)
  const candidate=stage(),abandoned=stage()
  const pending=db.prepare('SELECT * FROM pending_keys').all()
  assert.equal(pending.length,2)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM saved_keys').get().n,0)
  for(const value of [token,fixture,api.baseUrl,candidate.device])assert(!JSON.stringify(pending).includes(value))
  const restarted=createKeyStore(open(),{timer:false})
  assert.throws(()=>restarted.authorize(token,{...candidate.config},false,candidate.device),/Reconnect/)
  assert(!status(restarted,token,abandoned.device,candidate.config).valid)
  assert(!status(restarted,token,candidate.device,{...candidate.config,provider:'oa'}).valid)
  assert(status(restarted,token,candidate.device,candidate.config).remembered)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pending_keys').get().n,1)
  advance(120000)
  assert(!status(restarted,token,abandoned.device,abandoned.config).valid)
  assert.equal(count(),1)
  advance(-1000)
  assert(!status(restarted,token,abandoned.device,abandoned.config).valid)
  const active={...candidate.config}
  restarted.authorize(token,active,false,candidate.device)
  assert.equal(active.key,fixture)
  const orphan=stage()
  advance(120001)
  const next=stage()
  assert.equal(count(),2)
  assert(!status(restarted,token,orphan.device,orphan.config).valid)
  assert(status(restarted,token,next.device,next.config).valid)
})
test('Forget distinguishes an inaccessible key, a confirmed deletion and an absent record',async t=>{
  const {keys,token,save,db,count}=await setup(t)
  const {device,config}=save()
  const wrong=save()
  const forget=(cookie,ref=config)=>keys.handle('/api/key/forget',token,cookie,{},ref)
  const unavailable={ok:false,status:'inaccessible'}
  for(const cookie of ['',wrong.device,'malformed'])assert.deepEqual(forget(cookie),unavailable)
  assert.deepEqual(forget(device,{...config,baseUrl:api.baseUrl+'/changed'}),unavailable)
  assert(status(keys,token,device,config).valid)
  const row=db.prepare('SELECT tag FROM saved_keys WHERE id=?').get(config.keyId)
  const update=db.prepare('UPDATE saved_keys SET tag=? WHERE id=?')
  update.run('damaged',config.keyId)
  assert.deepEqual(forget(device),unavailable)
  assert.equal(count(),2)
  update.run(row.tag,config.keyId)
  assert.deepEqual(forget(device),{ok:true,status:'deleted'})
  assert.deepEqual(forget(device),{ok:true,status:'absent'})
  assert(!status(keys,token,device,config).valid)
  assert(status(keys,token,wrong.device,wrong.config).valid)
  const temp={...api,keyId:keys.handle('/api/key',token,'',{key:fixture},api).keyId}
  assert.deepEqual(forget('',{...temp,provider:'other'}),unavailable)
  assert.deepEqual(forget('',temp),{ok:true,status:'deleted'})
  assert.deepEqual(forget('',temp),{ok:true,status:'absent'})
})
test('password-confirmed browser cleanup removes stranded and corrupted rows without local references',async t=>{
  const {keys,token,me,save,stage,network,db,count}=await setup(t)
  const first=save(),here=first.device,damaged=save(token,api,here),waiting=stage(token,api,here)
  const elsewhere=save()
  const second=await network.action('register',{...login,handle:'second_member'})
  const neighbor=save(second.token,api,here)
  const temp={...api,keyId:keys.handle('/api/key',token,here,{key:fixture},api).keyId}
  db.prepare('UPDATE saved_keys SET box=? WHERE id=?').run('damaged',damaged.config.keyId)
  const remove=(extra={},cookie=here)=>keys.devices('forgetDeviceKeys',token,cookie,{expectedUserId:me.id,confirm:true,password:login.password,...extra})
  assert.throws(()=>remove({confirm:false}),/Confirm/)
  assert.throws(()=>remove({expectedUserId:second.me.id}),/account changed/)
  assert.throws(()=>remove({password:'wrong password'}))
  assert.throws(()=>remove({},''),/device cookie/)
  assert.equal(count(),5)
  const result=remove()
  assert(result.ok)
  assert.equal(result.deleted,3)
  assert.deepEqual(result.deletedIds.sort(),[first,damaged,waiting].map(k=>k.config.keyId).sort())
  assert.equal(count(),2)
  assert.deepEqual(remove(),{ok:true,deleted:0,deletedIds:[]})
  for(const k of [first,damaged,waiting])assert(!status(keys,token,here,k.config).valid)
  assert(status(keys,second.token,here,neighbor.config).valid)
  assert(status(keys,token,elsewhere.device,elsewhere.config).valid)
  assert(status(keys,token,here,temp).valid)
})
test('other-device removal verifies the password, revokes all other sessions and spares other accounts',async t=>{
  const {keys,network,me,token,save,stage,count}=await setup(t)
  const first=save()
  const other=await network.action('login',{...login,staySignedIn:true})
  const second=save(other.token)
  const interrupted=stage(other.token,api,second.device)
  const neighbor=await network.action('register',{...login,handle:'neighbor'})
  const separate=save(neighbor.token,api,second.device)
  const payload={expectedUserId:me.id,confirm:true}
  assert.deepEqual(keys.devices('devices',token,first.device,payload),{here:1,elsewhere:1,sessions:1})
  assert.throws(()=>keys.devices('disconnectOthers',token,first.device,{...payload,password:'wrong password'}))
  assert.equal(count(),4)
  assert(network.actor(other.token))
  keys.devices('disconnectOthers',token,first.device,{...payload,password:login.password})
  assert.equal(network.actor(other.token),null)
  assert.equal(count(),2)
  assert(status(keys,token,first.device,first.config).valid)
  assert(status(keys,neighbor.token,separate.device,separate.config).valid)
  assert(!status(keys,token,second.device,second.config).valid)
  assert(!status(keys,token,interrupted.device,interrupted.config).valid)
})
test('expired keys cannot be opened with a fresh session and are swept from storage',async t=>{
  const {network,keys,me,save,advance,count}=await setup(t)
  const {device,config}=save()
  advance(deviceSeconds*1000+1)
  const {token}=await network.action('login',login)
  assert(!status(keys,token,device,config).valid)
  advance(-1000)
  assert(!status(keys,token,device,config).valid)
  assert.deepEqual(keys.handle('/api/key/forget',token,device,{},config),{ok:true,status:'absent'})
  keys.devices('devices',token,device,{expectedUserId:me.id})
  assert.equal(count(),0)
  for(const action of ['revision','impression','context','progress','poll','visit','release','logout'])
    assert(!canRenew(action,'',{}))
  assert(!canRenew('state','',{background:true}))
  assert(canRenew('state','',{}))
  assert(!canRenew(null,'/api/models',{}))
  assert(canRenew(null,'/api/complete',{}))
})
test('personal HTTP flow restores the signed-in browser, uses the right provider and permanently forgets a key',async t=>{
  let calls=0
  const s=makeServer({async models(config){assert.equal(config.key,fixture);calls++;return ['fixture']}})
  s.listen(0,'127.0.0.1')
  await once(s,'listening')
  t.after(()=>{s.closeAllConnections();s.close()})
  const origin='http://127.0.0.1:'+s.address().port
  const jar=new Map()
  async function post(path,body={},expected=200){
    const response=await fetch(origin+'/api/'+path,{method:'POST',headers:{origin,'content-type':'application/json','x-othernet':'1',cookie:[...jar.values()].join('; ')},body:JSON.stringify(body)})
    const text=await response.text()
    assert(!text.includes(fixture))
    assert.equal(response.status,expected,path)
    for(const cookie of response.headers.getSetCookie()){
      assert.match(cookie,/HttpOnly; SameSite=Strict/)
      const pair=cookie.split(';')[0]
      if(cookie.endsWith('Max-Age=0'))jar.delete(pair.split('=')[0])
      else jar.set(pair.split('=')[0],pair)
      if(path==='network/register')assert.match(cookie,/Max-Age=2592000/)
      if(path==='key')assert.match(cookie,/Max-Age=31536000/)
    }
    return JSON.parse(text)
  }
  const {me}=await post('network/register',{...login,staySignedIn:true})
  const expectedUserId=me.id
  const temporary=await post('key',{config:api,key:fixture,expectedUserId})
  const saved=await post('key',{config:{...api,keyId:temporary.keyId},remember:true,expectedUserId})
  const config={...api,keyId:saved.keyId}
  assert.equal(jar.size,2)
  assert((await post('key/status',{config})).remembered)
  await post('network/logout')
  assert.equal(jar.size,1)
  await post('models',{config},400)
  await post('network/login',login)
  assert(!(await post('key/status',{config:{...api,keyId:temporary.keyId}})).valid)
  assert.equal((await post('network/devices',{expectedUserId})).here,1)
  await post('models',{config})
  const device=[...jar.entries()].find(([name])=>name.endsWith('_device'))
  jar.delete(device[0])
  assert.deepEqual(await post('key/forget',{config,expectedUserId}),{ok:false,status:'inaccessible'})
  jar.set(...device)
  assert((await post('key/status',{config})).valid)
  assert.deepEqual(await post('key/forget',{config,expectedUserId}),{ok:true,status:'deleted'})
  assert.deepEqual(await post('key/forget',{config,expectedUserId}),{ok:true,status:'absent'})
  await post('models',{config},400)
  assert.equal(calls,1)
})
