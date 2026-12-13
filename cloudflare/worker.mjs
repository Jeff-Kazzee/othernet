import { DurableObject } from 'cloudflare:workers'
import { seeds } from '../places.mjs'
import { createKeyStore, cookieValue, canRenew } from '../key-store.mjs'
import { initialSessionSeconds } from '../network.mjs'
import { createCloudNetwork } from './storage.mjs'
import { allowedProvider, models, complete } from './providers.mjs'
import assets from './.wrangler/assets.mjs'

const cookie = '__Host-othernet'
const deviceCookie = '__Host-othernet-device'
const cookieLine = (name,value,seconds)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(value?seconds:0)
const mime = { html:'text/html', svg:'image/svg+xml', mjs:'text/javascript', css:'text/css' }
const headers = {
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'X-DNS-Prefetch-Control':'off'
}
const fail = message => { throw Error(message) }
const json = (data,status=200,extra={}) => Response.json(data,{status,headers:{...headers,...extra}})
const error = (message,status=400) => json({error:message},status)
const modelPath = /^\/api\/(?:models|complete|key(?:\/(?:status|forget))?)$/
const networkPath = /^\/api\/network\/([a-zA-Z0-9_-]+)$/
const appPolicy = player => "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; frame-src "+player

function serve(request,path,player,env) {
  const file = path==='/'?'/index.html':path
  const isPlayerAsset = /^\/(?:runtime\.html|player\.(?:html|css|mjs))$/.test(file)
  if (player!==isPlayerAsset || !Object.hasOwn(assets,file)) return error('Page unavailable.',404)
  const policy = file==='/runtime.html'
    ? "script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data:; font-src data:"
    : "script-src 'self'; style-src 'self' 'unsafe-inline'"
  const rules = player
    ? "default-src 'none'; "+policy+"; img-src data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; frame-ancestors "+env.APP_ORIGIN+"; base-uri 'none'; form-action 'none'; sandbox allow-scripts"
    : appPolicy(env.PLAYER_ORIGIN)
  return new Response(request.method==='HEAD'?null:assets[file],{headers:{
    ...headers,
    'Content-Type':mime[file.split('.').pop()]+'; charset=utf-8',
    'Content-Security-Policy':rules,
    'Permissions-Policy':"camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=()"+(player?', clipboard-read=(), clipboard-write=(), fullscreen=()':'')
  }})
}

export default {
  async fetch(request,env) {
    const {origin,pathname} = new URL(request.url)
    const player = origin===env.PLAYER_ORIGIN
    if ((!player && origin!==env.APP_ORIGIN) || new URL(env.APP_ORIGIN).hostname===new URL(env.PLAYER_ORIGIN).hostname)
      return error('Use the configured Othernet address.',403)
    if (['HEAD','GET'].includes(request.method)) {
      if (!player && pathname==='/health') return json({app:'othernet',version:10})
      return serve(request,pathname,player,env)
    }
    if (player || request.method!=='POST' || request.headers.get('origin')!==env.APP_ORIGIN ||
        request.headers.get('x-othernet')!=='1' || !(networkPath.test(pathname)||modelPath.test(pathname)))
      return error('This operation is unavailable.',403)
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')) return error('Expected JSON.',415)
    // One named object owns all state, including moderation and session lookup.
    try {
      return await env.COMMUNITY.getByName('othernet').fetch(request)
    } catch {
      return error('The community is temporarily unavailable. Please try again later.',503)
    }
  }
}

async function payload(request,limit) {
  if (!request.body || Number(request.headers.get('content-length'))>limit) fail('Check the request size.')
  let size=0, body=''
  const decoder = new TextDecoder()
  for await (const chunk of request.body) {
    size+=chunk.byteLength
    if (size>limit) fail('Request too large. Shorten the prompt.')
    body+=decoder.decode(chunk,{stream:true})
  }
  let data
  try { data=JSON.parse(body+decoder.decode()) } catch { fail('Expected valid JSON.') }
  if (!data || Array.isArray(data) || typeof data!=='object') fail('Expected an object.')
  return data
}

function text(value,max) {
  if (typeof value!=='string'||!value.trim()||value.length>max) fail('Invalid or oversized input.')
  return value
}

export class Community extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env)
    this.network=createCloudNetwork(ctx,env,seeds)
    this.keys=createKeyStore(this.network,{timer:false})
    this.revision=crypto.randomUUID()
    this.active=0
    this.used=new Set()
    this.bursts=new Map()
  }
  // Bound short bursts without writing IP addresses or prompt content to disk.
  allow(id,max) {
    const now=Date.now()
    let bucket=this.bursts.get(id)
    if (!bucket || bucket.until<=now) {
      bucket={count:0,until:now+60000}
      if (this.bursts.size>=4096) this.bursts.delete(this.bursts.keys().next().value)
      this.bursts.set(id,bucket)
    }
    return ++bucket.count<=max
  }
  async fetch(request) {
    try {
      const path=new URL(request.url).pathname
      const action=networkPath.exec(path)?.[1]
      if (action==='revision') {
        const token=cookieValue(request.headers.get('cookie'),cookie)
        return json({revision:this.revision,userId:this.network.actor(token)?.id||''})
      }
      const ip=request.headers.get('cf-connecting-ip')||'local'
      if (!this.allow(ip,180) ||
          (['login','register','disconnectOthers','forgetDeviceKeys'].includes(action) && !this.allow('auth:'+ip,12)) ||
          (action==='register' && !this.allow('registrations',20))) return error('Try again in a minute.',429)
      const data=await payload(request,action?600000:path==='/api/complete'?400000:96000)
      const token=cookieValue(request.headers.get('cookie'),cookie)
      const device=cookieValue(request.headers.get('cookie'),deviceCookie)
      const response=action?await this.community(action,data,token,device):
        await this.provider(path,data,token,request.signal,device)
      if(response.ok&&!request.signal.aborted&&token&&canRenew(action,path,data)){
        const seconds=this.network.renewSession(token)
        if(seconds)response.headers.append('Set-Cookie',cookieLine(cookie,token,seconds))
      }
      return response
    } catch (e) {
      if (['AbortError','TimeoutError'].includes(e.name)) return error('Request interrupted. Check provider usage before trying again.')
      const reason=String(e.message||'Request failed.')
      if(['credential','limit','permission'].includes(e.code))return json({error:reason,code:e.code},400)
      return error(/SQLITE|D1_ERROR|Durable Object|internal error|^TypeError/i.test(reason)?'Community request failed.':reason.slice(0,400))
    }
  }
  async community(action,data,token,device) {
    const actor=this.network.actor(token)
    const context={personal:false,publicWeb:true,shared:true,localAI:false,locked:!!actor&&actor.status!=='active',deviceKeys:true}
    if (action==='context') return json({userId:actor?.id,handle:actor?.handle,...context})
    if (['devices','disconnectOthers','forgetDeviceKeys'].includes(action)) {
      const result=this.keys.devices(action,token,device,data)
      if(action!=='devices')this.revision=crypto.randomUUID()
      return json(result)
    }
    if (context.locked && ['visit','impression','release'].includes(action)) return error('Sign in with an active account.',403)
    const extra={}
    const setSession=value=>{
      extra['Set-Cookie']=cookieLine(cookie,value,initialSessionSeconds(data.staySignedIn))
    }
    const result=await this.network.action(action,data,token)
    if (!['state','screen','progress','visit','impression','release','poll','save'].includes(action)) this.revision=crypto.randomUUID()
    if (action==='state') {
      if (!result.me) {
        result.setup=false
        if (token) { this.keys.drop(token); setSession('') }
      }
      if (context.locked) Object.assign(result,{projects:[],people:[],comments:[],unavailable:[],progress:{}})
      Object.assign(result,{playerUrl:this.env.PLAYER_ORIGIN+'/player.html',revision:this.revision,...context})
    }
    if (['register','login','logout'].includes(action)) {
      if (actor && action!=='logout') await this.network.action('logout',{},token)
      this.keys.drop(token)
      setSession(result.token||'')
      delete result.token
    }
    return json(result,200,extra)
  }
  async provider(path,data,token,signal,device) {
    const config={...data.config}
    const actor=this.network.actor(token)
    if(!actor)return json({code:'session',error:'Your session ended. Sign in again to continue.'},403)
    if(data.expectedUserId!==undefined&&data.expectedUserId!==actor.id)
      return json({code:'account',error:'Account changed. Reload before using a connection.'},403)
    if (actor?.status!=='active'||!allowedProvider(config)) return error('Sign in and choose a supported API provider.',403)
    if (path.startsWith('/api/key')) {
      const extra={}
      const setDevice=(value,seconds)=>{extra['Set-Cookie']=cookieLine(deviceCookie,value,seconds)}
      return json(this.keys.handle(path,token,device,data,config,setDevice),200,extra)
    }
    const verifyKey=data.verifyKey===true
    this.keys.authorize(token,config,path==='/api/models'&&!verifyKey,device)
    if (this.active>=8||!this.allow('model:'+actor.id,30)) return error('Too many requests. Try again in a minute.',429)
    const page=data.purpose==='page'
    signal=AbortSignal.any([signal,AbortSignal.timeout(page?180000:90000)])
    this.active++
    try {
      if (path==='/api/models') return json({models:await models(config,{signal,verifyKey})})
      if (config.provider==='go'&&!page&&data.purpose!=='studio') fail('Use OpenCode Go for site and game projects in Studio.')
      const id=actor.id+':'+text(data.id,120)
      if (this.used.has(id)) return error('Already submitted. Check usage before retrying.',409)
      const prompt=text(data.prompt,page?48000:23000),system=text(data.system,4000)
      this.used.add(id)
      if (this.used.size>5000) this.used.delete(this.used.values().next().value)
      const maxTokens=Math.min(page?8192:2400,Math.max(128,Math.trunc(Number(data.maxTokens))||1000))
      const result=await complete(config,{system,prompt,maxTokens,signal})
      return json({text:text(result.text,36000),usage:result.usage})
    } finally { this.active-- }
  }
}
