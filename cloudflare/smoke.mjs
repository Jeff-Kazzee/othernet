// Exercise the actual release bundle. No user data, credentials or live APIs.
import assert from 'node:assert/strict'
import {createHash, randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {makeDraft} from '../public/studio-schema.mjs'

const cfg=JSON.parse(readFileSync('./wrangler.jsonc','utf8'))
const app=cfg.vars.APP_ORIGIN, player=cfg.vars.PLAYER_ORIGIN
const code=randomUUID(), password=randomUUID()
let calls=0
const options = convertV4MiniflareOptions({
  scriptPath:'.wrangler/release/worker.js', modules:true,
  compatibilityDate:cfg.compatibility_date, compatibilityFlags:cfg.compatibility_flags,
  bindings:{...cfg.vars, OPERATOR_HASH:createHash('sha256').update(code).digest('hex')},
  durableObjects:{COMMUNITY:{className:'Community',useSQLite:true}},
  outboundService:async request=>{
    assert.equal(new URL(request.url).origin,'https://api.openai.com')
    if(request.method==='GET'){
      if(request.headers.get('authorization')==='Bearer fixture-rejected')return new Response('private',{status:401})
      assert.equal(request.headers.get('authorization'),'Bearer fixture-only')
      return Response.json({data:[{id:'fixture'}]})
    }
    assert.equal(request.headers.get('authorization'),'Bearer fixture-only')
    calls++
    return Response.json({output_text:'moonlight',usage:{input_tokens:9,output_tokens:3,total_tokens:12}})
  }
})
const worker = new Miniflare(options)
const get = path=>worker.dispatchFetch(path)
const signInCookie='__Host-othernet', deviceCookie='__Host-othernet-device'
function session(){
  // Keep the device credential and the sign-in session independent, as a
  // browser does. A second call to session() represents a different device.
  const jar=new Map()
  const send=async (path,body={},status=200,origin=app,host=app)=>{
    const url=host+(path.startsWith('/')?path:'/api/network/'+path)
    const cookie=host===app?[...jar.values()].map(c=>c.pair).join('; '):''
    const res=await worker.dispatchFetch(url,{
      method:'POST',headers:{origin,cookie,'content-type':'application/json','x-othernet':'1'},
      body:JSON.stringify(body)
    })
    const data=await res.json()
    assert.equal(res.status,status,path+' '+(data.error||''))
    for(const next of res.headers.getSetCookie()) {
      const [pair,...attrs]=next.split(/;\s*/)
      const name=pair.split('=')[0]
      assert([signInCookie,deviceCookie].includes(name))
      for(const attr of ['Path=/','HttpOnly','Secure','SameSite=Strict'])assert(attrs.includes(attr),attr)
      assert(!attrs.some(v=>/^domain=/i.test(v)))
      const maxAge=Number(attrs.find(v=>v.startsWith('Max-Age='))?.slice(8))
      assert(Number.isInteger(maxAge))
      if(maxAge>0) jar.set(name,{pair,maxAge})
      else jar.delete(name)
    }
    assert(!data.token)
    assert(!JSON.stringify(data).includes('fixture-only'))
    return data
  }
  send.lifetime=name=>jar.get(name)?.maxAge
  return send
}
try {
  const guest=session(), member=session(), operator=session(), reviewer=session()
  assert.equal((await get(app+'/')).status,200)
  for(const url of [app+'/runtime.html',app+'/player.mjs',app+'/.othernet/world.sqlite',player+'/',player+'/web.mjs',player+'/health'])
    assert.equal((await get(url)).status,404,url)
  const runtime=await get(player+'/runtime.html')
  assert.equal(runtime.status,200)
  const policy=runtime.headers.get('content-security-policy')
  for(const part of ['sandbox allow-scripts','connect-src \'none\'','frame-ancestors '+app])assert(policy.includes(part))
  const state=await guest('state')
  assert.equal(state.projects.length,12)
  assert(!state.me && !state.setup && state.publicWeb && !state.localAI)
  assert.equal(state.playerUrl,player+'/player.html')
  await guest('state',{},403,player)
  await guest('state',{},403,app,player)
  await guest('/api/codex/login',{},403)
  const config={provider:'oa',access:'api',model:'fixture',format:'responses'}
  await guest('/api/key',{config,key:'fixture-only'},403)
  await guest('/api/key',{config,key:'fixture-only',remember:true},403)
  const profile={handle:'luna_member',password}
  const account=await member('register',{...profile,join:true,agree:true,role:'admin',staySignedIn:true})
  assert.equal(account.me.role,'member')
  assert.equal((await member('revision')).userId,account.me.id)
  assert.equal((await guest('revision')).userId,'')
  assert.equal((await guest('/api/key/status',{config},403)).code,'session')
  assert.equal(member.lifetime(signInCookie),30*86400)
  await member('/api/key',{config:{...config,baseUrl:'https://example.com'},key:'fixture-only'},403)
  const {keyId}=await member('/api/key',{config,key:'fixture-only'})
  config.keyId=keyId
  assert.deepEqual((await member('/api/models',{config,verifyKey:true})).models,['fixture'])
  const rejected=await member('/api/key',{config,key:'fixture-rejected'})
  const invalid=await member('/api/models',{config:{...config,keyId:rejected.keyId},verifyKey:true},400)
  assert.equal(invalid.code,'credential')
  assert(!invalid.error.includes('private'))
  assert.equal(member.lifetime(deviceCookie),undefined)
  assert((await member('/api/key/status',{config})).valid)
  assert.equal((await operator('register',{handle:'luna_owner',password,code})).me.role,'admin')
  assert(!(await operator('/api/key/status',{config})).valid)
  const invite=await operator('invite',{role:'moderator'})
  assert.equal((await reviewer('register',{handle:'luna_review',password,code:invite.code})).me.role,'moderator')
  const task={id:randomUUID(),config,prompt:'Moon hotels',system:'Write a page.',purpose:'page',maxTokens:8192}
  assert.equal((await member('/api/complete',{...task,expectedUserId:'stale'},403)).code,'account')
  const reply=await member('/api/complete',{...task,expectedUserId:account.me.id})
  assert.equal(reply.text,'moonlight')
  assert.equal(reply.usage.total_tokens,12)
  await member('/api/complete',task,409)
  assert.equal(calls,1)
  const draft=makeDraft({title:'Garden of the Moon',template:'museum',description:'Visit the glowing garden.',links:[state.projects[0].slug]})
  assert.match((await member('save',{draft,expectedOwner:'stale'},400)).error,/Account changed/)
  assert.equal((await member('state')).mine.length,0)
  await member('save',{draft,expectedOwner:account.me.id})
  assert.equal((await member('state')).mine.length,1)
  assert.equal((await guest('state')).mine.length,0)
  await member('logout')
  await member('login',profile)
  assert.equal(member.lifetime(signInCookie),7*86400)
  assert(!(await member('/api/key/status',{config})).valid)
  assert.equal((await member('state')).mine.length,1)
  const saved=await member('/api/key',{config,key:'fixture-only',remember:true})
  assert(saved.remembered && saved.expiresAt>Date.now())
  assert(member.lifetime(deviceCookie)>0)
  const remembered={...config,keyId:saved.keyId}
  const status=client=>client('/api/key/status',{config:remembered})
  const second=session()
  await second('login',profile)
  assert(!(await status(second)).valid)
  assert.deepEqual(await second('/api/key/forget',{config:remembered}),{ok:false,status:'inaccessible'})
  assert(!(await member('/api/key/status',{config:{...remembered,provider:'ds'}})).valid)

  // The member has not confirmed the device cookie yet. Eviction must keep
  // the short-lived encrypted save but drop a separate in-memory credential.
  const ephemeral=await member('/api/key',{config,key:'fixture-only'})
  const temporary={...config,keyId:ephemeral.keyId}
  assert((await member('/api/key/status',{config:temporary})).valid)
  await worker.setOptions(options)
  assert(!(await member('/api/key/status',{config:temporary})).valid)
  const restored=await status(member)
  assert(restored.valid && restored.remembered)
  assert.equal(restored.expiresAt,saved.expiresAt)
  await member('logout')
  assert.equal(member.lifetime(signInCookie),undefined)
  assert(member.lifetime(deviceCookie)>0)
  await member('/api/key/status',{config:remembered},403)
  await member('login',{handle:'luna_review',password})
  assert(!(await status(member)).valid)
  await member('login',{...profile,staySignedIn:true})
  assert.equal(member.lifetime(signInCookie),30*86400)
  assert((await status(member)).valid)
  assert.equal((await member('/api/complete',{...task,id:randomUUID(),config:remembered})).text,'moonlight')
  assert.equal(calls,2)
  assert.deepEqual(await second('/api/key/forget',{config:remembered}),{ok:false,status:'inaccessible'})
  assert((await status(member)).valid)
  assert.deepEqual(await member('/api/key/forget',{config:remembered}),{ok:true,status:'deleted'})
  assert.deepEqual(await member('/api/key/forget',{config:remembered}),{ok:true,status:'absent'})
  const recovery=await member('/api/key',{config,key:'fixture-only',remember:true})
  const lost={...config,keyId:recovery.keyId}
  assert((await member('/api/key/status',{config:lost})).valid)
  const confirm={password,confirm:true,expectedUserId:account.me.id}
  assert.equal((await member('devices',{expectedUserId:account.me.id})).here,1)
  assert.deepEqual(await member('forgetDeviceKeys',confirm),{ok:true,deleted:1,deletedIds:[lost.keyId]})
  await worker.setOptions(options)
  assert(!(await status(member)).valid)
  assert(!(await member('/api/key/status',{config:lost})).valid)
  assert.equal((await member('state')).me.id,account.me.id)
  console.log('Worker passed. Isolated player, 12 sites, roles, private draft, session and remembered keys, device separation, restart, revocation and mock generation.')
} finally {
  await worker.dispose()
}
