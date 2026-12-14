import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { homedir } from 'node:os'
import { createNetwork, initialSessionSeconds } from './network.mjs'
import { canRenew, cookieValue } from './key-store.mjs'
import { seeds } from './places.mjs'
import { complete, models } from './connections.mjs'
import { createHandoffs } from './handoff.mjs'
import { createKeyStore, createLocalProfiles, allowedConnection } from './model-sessions.mjs'
import { createInstalledCodex,codexPageTimeout } from './codex-bridge.mjs'
import { createPairing, pairBrowser } from './codex-pairing.mjs'

const mime = { html:'text/html', svg:'image/svg+xml', mjs:'text/javascript', css:'text/css' }
const maximum=96000
function fail(message) { throw new Error(message) }
async function payload(req,limit=maximum) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) fail('Expected JSON.')
  let size=0
  const chunks=[]
  for await(const part of req){
    size+=part.length
    if(size>limit) fail('Request too large. Shorten the prompt.')
    chunks.push(part)
  }
  try { return JSON.parse(Buffer.concat(chunks)) } catch { fail('Invalid JSON.') }
}
function text(value,max){
  if(typeof value!=='string'||!value.trim()||value.length>max)fail('Invalid or oversized input.')
  return value
}
const providerRoutes=new Set(['/api/models','/api/complete','/api/key','/api/key/status','/api/key/forget'])
const guestToken=/^guest-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
// This origin only serves the two static players. Generated documents never
// become URLs, files or scripts on either server. The trusted runtime creates
// its opaque srcdoc child only after the application sends a document.
function playerServer(parent,externalHost) {
  const sub=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=(), clipboard-read=(), clipboard-write=(), fullscreen=()')
    res.setHeader('X-DNS-Prefetch-Control','off')
    const runtime=req.url==='/runtime.html'
    // srcdoc inherits this policy. In particular, frame-src on the outer
    // runtime also blocks the inner document navigating itself off-site.
    const policy=runtime
      ?"script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data:; font-src data:"
      :"script-src 'self'; style-src 'self' 'unsafe-inline'"
    res.setHeader('Content-Security-Policy',"default-src 'none'; "+policy+"; img-src data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; frame-ancestors "+parent+"; base-uri 'none'; form-action 'none'; sandbox allow-scripts")
    if(req.method==='GET'&&req.headers.host===(externalHost||'127.0.0.1:'+sub.address().port)&&(runtime||/^\/player\.(html|css|mjs)$/.test(req.url))){
      try{
        const data=await readFile(new URL('./public'+req.url,import.meta.url))
        res.writeHead(200,{'Content-Type':mime[req.url.split('.')[1]]+'; charset=utf-8'})
        return res.end(data)
      }catch{}
    }
    res.writeHead(404).end()
  })
  return sub
}
// Optional reverse-proxy mode. Both upstreams still listen on loopback.
// Trust only the two exact configured HTTPS origins, never forward headers.
function origins(app,player){
  if(!app&&!player)return null
  const urls=[app,player].map(value=>{
    if(!URL.canParse(value)||new URL(value).origin!==value||!value.startsWith('https://'))fail('Set both HTTPS origins without trailing slashes or paths.')
    return new URL(value)
  })
  if(urls[0].hostname===urls[1].hostname)fail('The player needs a different hostname.')
  return {app:urls[0],player:urls[1]}
}
export function makeServer(adapter={complete,models},options={}){
  const remote=origins(options.appOrigin,options.playerOrigin)
  const personal=!remote&&options.personal!==false
  const publicWeb=!!remote&&options.publicWeb===true
  const network=createNetwork({path:options.path||':memory:',seeds:options.seeds||seeds,personal,publicWeb,now:options.now})
  if(!options.path||options.path===':memory:')options.onBootstrap?.(network.bootstrapCode)
  let player,playerOrigin='',ready,revision=randomUUID()
  const secrets=createKeyStore(network), used=new Set()
  const profiles=remote?null:createLocalProfiles(options)
  const paired=personal&&options.path&&options.path!==':memory:'?createPairing(options.path,options.installedCodex||createInstalledCodex):null
  const registrations=[]
  function context(actor){
    const enabled=actor?actor.status==='active':!remote||publicWeb
    return {personal,publicWeb,shared:!!remote,localAI:!!profiles?.available&&enabled,locked:!enabled,deviceKeys:true,
      desktop:personal&&options.desktop?process.platform:undefined}
  }
  const handoffs=createHandoffs()
  let active=0
  const server=createServer(async(req,res)=>{
    await ready
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; frame-src "+playerOrigin)
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cache-Control','no-store')
    let renew
    const json=(status,data)=>{
      if(res.destroyed)return
      const body=JSON.stringify(data)
      // A provider call can outlive this sign-in. Recheck the session only
      // once a successful response is ready, just before sending its headers.
      if(status>=200&&status<300)renew?.()
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
      res.end(body)
    }
    const host=remote?.app.host||'127.0.0.1:'+server.address().port
    if (req.headers.host!==host) return json(403,{error:'Use the configured Othernet address.'})
    if (req.method==='GET'){
      const file=req.url.slice(1).split('?')[0]||'index.html'
      if(file==='health')return json(200,{app:'othernet',version:10})
      if(!/^(?:player|runtime)\./.test(file)&&/^[a-z0-9_-]+\.(html|css|mjs|svg)$/.test(file)){
        try{
          const content=await readFile(new URL('./public/'+file,import.meta.url))
          res.writeHead(200,{'Content-Type':mime[file.split('.')[1]]+'; charset=utf-8'})
          return res.end(content)
        }catch{}
      }
      return json(404,{error:'Page unavailable.'})
    }
    const exchange=req.url==='/api/handoff/exchange'
    if(remote&&!req.url.startsWith('/api/network/')&&!providerRoutes.has(req.url))return json(403,{error:'Open your personal installation for local controls.'})
    const expectedOrigin=exchange?undefined:(remote?.app.origin||'http://'+host)
    if(req.method!=='POST'||req.headers.origin!==expectedOrigin||req.headers['x-othernet']!=='1')return json(403,{error:'Requests must come from Othernet.'})
    try{
      const match=/^\/api\/network\/([a-zA-Z0-9_-]+)$/.exec(req.url)
      // A page edit may contain both a complete document and new instructions.
      // Keep the byte ceiling separate from the per-field character budgets.
      const writing=req.url==='/api/complete'||req.url==='/api/handoff/start'||exchange
      const data=await payload(req,match?600000:writing?400000:maximum)
      const cookie='othernet_'+server.address().port
      const deviceName=remote?'__Host-othernet-device':cookie+'_device'
      const token=cookieValue(req.headers.cookie,cookie)
      const device=cookieValue(req.headers.cookie,deviceName)
      const sessionLine=(val,seconds=604800)=>cookie+'='+val+'; Path=/api/; HttpOnly; SameSite=Strict; '+(remote?'Secure; ':'')+'Max-Age='+(val?seconds:0)
      const setSession=(val,seconds)=>res.setHeader('Set-Cookie',sessionLine(val,seconds))
      const setDevice=(value,seconds)=>res.appendHeader('Set-Cookie',deviceName+'='+value+'; Path='+(remote?'/; Secure; ':'/api/; ')+'HttpOnly; SameSite=Strict; Max-Age='+seconds)
      const actor=network.actor(token)
      if(actor&&canRenew(match?.[1],req.url,data))renew=()=>{
        const seconds=network.renewSession(token)
        // A successful key save can also have a device cookie to send.
        if(seconds)res.appendHeader('Set-Cookie',sessionLine(token,seconds))
      }
      let owner=(actor||guestToken.test(token))?token:''
      function ensureVisitor(){
        if(!owner&&!remote){
          owner='guest-'+randomUUID()
          setSession(owner)
        }
        return owner
      }
      if(match){
        const action=match[1]
        if(action==='revision')return json(200,{revision,userId:actor?.id||''})
        if(action==='context'){
          ensureVisitor()
          return json(200,{userId:actor?.id,handle:actor?.handle,...context(actor)})
        }
        if(['devices','disconnectOthers','forgetDeviceKeys'].includes(action)){
          const result=secrets.devices(action,token,device,data)
          if(action!=='devices')revision=randomUUID()
          return json(200,result)
        }
        if(remote&&context(actor).locked&&['visit','impression','release'].includes(action)){
          fail('Sign in with an active account to open projects.')
        }
        if(publicWeb&&action==='register'&&data?.join===true){
          const now=Date.now()
          while(registrations.length&&registrations[0]<=now-60000)registrations.shift()
          if(registrations.length>=20)return json(429,{error:'Many people are joining. Try again in a minute.'})
          registrations.push(now)
        }
        const result=await network.action(action,data,token)
        if(!['state','screen','progress','visit','impression','release','poll','save'].includes(action))revision=randomUUID()
        if(action==='state'){
          if(token&&!result.me&&!guestToken.test(token)){secrets.drop(token);paired?.disconnect(token);setSession('')}
          ensureVisitor()
          if(publicWeb&&!result.me)result.setup=false
          if(context(actor).locked)Object.assign(result,{projects:[],people:[],comments:[],unavailable:[],progress:{}})
          Object.assign(result,{playerUrl:playerOrigin+'/player.html',revision,...context(actor)})
        }
        if(['register','login','logout'].includes(action)){
          // Switching straight to a different account must invalidate the old
          // Othernet session as well as releasing its local client and keys.
          if(actor&&action!=='logout')await network.action('logout',{},token)
          setSession(result.token||'',initialSessionSeconds(data.staySignedIn))
          delete result.token
          secrets.drop(token)
          paired?.disconnect(token)
          profiles?.release(actor,token)
        }
        return json(200,result)
      }
      if(req.url==='/api/stop'){
        if(data.confirm!==true||active)fail('Finish active requests and confirm before closing Othernet.')
        const {me,setup}=await network.action('state',{},token)
        if(!setup&&me?.role!=='admin')fail('Sign in as the operator to stop this server.')
        secrets.close()
        res.setHeader('Connection','close')
        res.once('finish',()=>server.close())
        return json(200,{stopped:true})
      }
      if(exchange)return json(200,handoffs.exchange(data.ticket,data.action,data.text))
      if(req.url==='/api/handoff/start')return json(200,handoffs.start(data.task))
      if(req.url==='/api/handoff/status')return json(200,handoffs.status(data.ticket))
      if(req.url==='/api/handoff/stop'){handoffs.stop(data.ticket);return json(200,{ok:true})}
      const codexRoute=req.url.startsWith('/api/codex/')
      if(!codexRoute&&!providerRoutes.has(req.url))return json(404,{error:'Unknown request.'})
      // The browser cookie can change between opening Models and clicking an
      // account control in another tab. Check before touching either profile.
      if((remote&&!actor)||(data.expectedUserId&&!actor))
        return json(403,{code:'session',error:'Your session ended. Sign in again to continue.'})
      if(data.expectedUserId!==undefined&&data.expectedUserId!==(actor?.id||''))
        return json(403,{code:'account',error:'Account changed. Reload before using a connection.'})
      if(codexRoute){
        if(!context(actor).localAI)return json(403,{error:'Connect ChatGPT on an active personal installation.'})
        const action=req.url.slice('/api/codex/'.length)
        if(!['login','status','cancel','logout'].includes(action))return json(404,{error:'Unknown account operation.'})
        const visitor=ensureVisitor()
        const installed=!!paired?.approved(visitor)
        if(action==='logout'&&data.installed!==undefined&&data.installed!==installed)
          return json(409,{error:'The Codex connection changed. Reopen Models to check which account is connected.'})
        if(installed){
          if(action==='cancel')return json(200,{ok:true})
          if(action==='logout'){paired.disconnect(visitor);return json(200,{ok:true})}
          if(action==='login')fail('Disconnect the paired Codex session first.')
          // An unavailable CLI must not strand a pairing without a disconnect button.
          try{
            const result=await paired.get(visitor).status()
            return json(200,{...result,installed:true})
          }catch{
            return json(200,{installed:true,connected:false,pending:false,
              message:'Could not reach the installed Codex CLI. Restart Othernet after updating Codex or disconnect this browser.'})
          }
        }
        const codex=profiles.get(actor,visitor)
        let result
        try{result=await codex[action]()}
        catch(error){
          if(action!=='status'||!paired)throw error
          result={connected:false,pending:false,message:'Could not reach Codex. Install or update the Codex CLI and restart Othernet.'}
        }
        if(paired&&action==='status'&&!result.connected&&!result.pending){
          result.browserId=paired.identify(visitor)
          result.desktop=context(actor).desktop
        }
        if(action==='logout')profiles.release(actor,owner)
        return json(200,result)
      }
      const config={...data?.config}
      if(!allowedConnection(config,{remote,actor}))return json(403,{error:'Use an active account and an available provider for this installation.'})
      if(req.url.startsWith('/api/key')){
        if(req.url==='/api/key')ensureVisitor()
        return json(200,secrets.handle(req.url,owner,device,data,config,setDevice))
      }
      const verifyKey=data.verifyKey===true&&config.access==='api'
      secrets.authorize(owner,config,req.url==='/api/models'&&!verifyKey,device)
      if(active>=4)fail('Too many active calls. Try again when a request finishes.')
      const client=config.access==='oauth'?(paired?.approved(owner)?paired.get(owner):profiles.get(actor,ensureVisitor())):adapter
      const cancel=new AbortController()
      res.on('close',()=>cancel.abort())
      const pageTimeout=config.access==='oauth'?codexPageTimeout:180000
      const signal=AbortSignal.any([cancel.signal,AbortSignal.timeout(data.purpose==='page'?pageTimeout:90000)])
      active++
      try{
        if(req.url==='/api/models')return json(200,{models:await client.models(config,{signal,verifyKey})})
        const page=data.purpose==='page'
        if(config.provider==='go'&&!page&&data.purpose!=='studio')fail('Use OpenCode Go for site and game projects in Studio. Choose another provider for writing.')
        const id=text(data.id,120)
        if(used.has(id))return json(409,{error:'This request was already submitted. Check usage before retrying.'})
        const prompt=text(data.prompt,page?48000:23000),system=text(data.system,4000)
        used.add(id)
        if(used.size>5000)used.delete(used.values().next().value)
        const maxTokens=Math.min(page?8192:2400,Math.max(128,Math.trunc(Number(data.maxTokens))||1000))
        const result=await client.complete(config,{system,prompt,maxTokens,signal})
        return json(200,{text:text(result.text,36000),usage:result.usage})
      }finally{active--}
    }catch(err){
      const reason=err.name==='TimeoutError'||err.name==='AbortError'?'Request interrupted. Check provider usage before trying again.':err.message
      json(400,{error:String(reason||'Request failed').slice(0,400),code:['credential','limit','permission'].includes(err.code)?err.code:undefined})
    }
  })
  server.once('listening',()=>{
    player=playerServer(remote?.app.origin||'http://127.0.0.1:'+server.address().port,remote?.player.host)
    ready=new Promise(resolve=>player.listen(options.playerPort||0,'127.0.0.1',()=>{
      playerOrigin=remote?.player.origin||'http://127.0.0.1:'+player.address().port
      options.onPlayerPort?.(player.address().port)
      resolve()
    }))
  })
  server.once('close',()=>{
    secrets.close()
    profiles?.close()
    paired?.close()
    player?.close()
    player?.closeAllConnections()
    network.close()
  })
  return server
}

export function desktopDirectory(platform,home,xdg){
  if(platform==='darwin')return join(home,'Library','Application Support','Othernet')
  if(platform==='linux')return join(xdg&&isAbsolute(xdg)?xdg:join(home,'.local','share'),'othernet')
  return fileURLToPath(new URL('./.othernet/',import.meta.url))
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const port=Number(process.env.OTHERNET_PORT||4397)
  const {OTHERNET_ORIGIN:appOrigin,OTHERNET_PLAYER_ORIGIN:playerOrigin}=process.env
  const origin=appOrigin||'http://127.0.0.1:'+port
  const launch=()=>{
    console.log('Othernet  '+origin+'   |   Ctrl+C to stop')
    if(process.argv.includes('--open')&&!appOrigin){
      const [exe,...args]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler',origin]:
        [process.platform==='darwin'?'/usr/bin/open':'xdg-open',origin]
      const child=spawn(exe,args,{detached:true,windowsHide:true,stdio:'ignore'})
      const manual=()=>console.log('Open '+origin+' in a browser.')
      child.once('error',manual)
      child.once('exit',code=>{if(code)manual()})
      child.unref()
    }
  }
  const desktop=process.argv.includes('--desktop')&&!appOrigin&&!playerOrigin
  const dir=desktopDirectory(desktop?process.platform:'source',homedir(),process.env.XDG_DATA_HOME)
  mkdirSync(dir,{recursive:true,mode:0o700})
  if(process.argv[2]==='--pair-codex'){
    if(appOrigin||playerOrigin)throw Error('Pairing is only available in the personal edition.')
    pairBrowser(join(dir,'world.sqlite'),process.argv[3]||'')
    console.log('Paired one local browser. Choose Check pairing in Models. This expires within seven days.')
    process.exit(0)
  }
  const server=makeServer(undefined,{path:join(dir,'world.sqlite'),desktop,appOrigin,playerOrigin,publicWeb:process.env.OTHERNET_PUBLIC==='1',playerPort:appOrigin?Number(process.env.OTHERNET_PLAYER_PORT||4398):0})
  server.on('error',async err=>{
    if(err.code==='EADDRINUSE'&&!appOrigin){
      try{
        const status=await fetch(origin+'/health',{redirect:'error',signal:AbortSignal.timeout(1200)})
        if((await status.json()).app==='othernet'){ launch();return }
      }catch{}
    }
    console.error('Could not start Othernet. Choose another OTHERNET_PORT.',err.code)
    process.exitCode=1
  })
  server.listen(port,'127.0.0.1',launch)
}
