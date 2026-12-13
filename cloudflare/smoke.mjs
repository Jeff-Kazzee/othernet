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
const worker = new Miniflare(convertV4MiniflareOptions({
  scriptPath:'.wrangler/release/worker.js', modules:true,
  compatibilityDate:cfg.compatibility_date, compatibilityFlags:cfg.compatibility_flags,
  bindings:{...cfg.vars, OPERATOR_HASH:createHash('sha256').update(code).digest('hex')},
  durableObjects:{COMMUNITY:{className:'Community',useSQLite:true}},
  outboundService:async request=>{
    assert.equal(new URL(request.url).origin,'https://api.openai.com')
    assert.equal(request.headers.get('authorization'),'Bearer fixture-only')
    calls++
    return Response.json({output_text:'moonlight'})
  }
}))
const get = path=>worker.dispatchFetch(path)
function session(){
  let cookie=''
  return async (path,body={},status=200,origin=app,host=app)=>{
    const url=host+(path.startsWith('/')?path:'/api/network/'+path)
    const res=await worker.dispatchFetch(url,{
      method:'POST',headers:{origin,cookie,'content-type':'application/json','x-othernet':'1'},
      body:JSON.stringify(body)
    })
    const data=await res.json()
    assert.equal(res.status,status,path+' '+(data.error||''))
    const next=res.headers.get('set-cookie')
    if(next) {
      assert.match(next,/^__Host-othernet=.*Path=\/; HttpOnly; Secure; SameSite=Strict/)
      cookie=next.split(';')[0]
    }
    assert(!data.token)
    return data
  }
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
  const profile={handle:'luna_member',password}
  const account=await member('register',{...profile,join:true,agree:true,role:'admin'})
  assert.equal(account.me.role,'member')
  await member('/api/key',{config:{...config,baseUrl:'https://example.com'},key:'fixture-only'},403)
  const {keyId}=await member('/api/key',{config,key:'fixture-only'})
  config.keyId=keyId
  assert((await member('/api/key/status',{config})).valid)
  assert.equal((await operator('register',{handle:'luna_owner',password,code})).me.role,'admin')
  assert(!(await operator('/api/key/status',{config})).valid)
  const invite=await operator('invite',{role:'moderator'})
  assert.equal((await reviewer('register',{handle:'luna_review',password,code:invite.code})).me.role,'moderator')
  const task={id:randomUUID(),config,prompt:'Moon hotels',system:'Write a page.',purpose:'page',maxTokens:8192}
  assert.equal((await member('/api/complete',task)).text,'moonlight')
  await member('/api/complete',task,409)
  assert.equal(calls,1)
  const draft=makeDraft({title:'Garden of the Moon',template:'museum',description:'Visit the glowing garden.',links:[state.projects[0].slug]})
  await member('save',{draft})
  assert.equal((await member('state')).mine.length,1)
  assert.equal((await guest('state')).mine.length,0)
  await member('logout')
  await member('login',profile)
  assert(!(await member('/api/key/status',{config})).valid)
  assert.equal((await member('state')).mine.length,1)
  console.log('Worker passed. Isolated player, 12 sites, guest, owner, moderator, member, private draft, session key and mock generation.')
} finally {
  await worker.dispose()
}
