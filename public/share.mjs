import {cleanDraft,templates,validateDraft,slugify} from './studio-schema.mjs'
import {mountPlayer} from './studio-bridge.mjs'
import {esc} from './people-ui.mjs'

const format='othernet.project',version=1,maxSize=600000
const storageKey='othernet:sharing:destination'
const local=origin=>/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(origin)
const error=message=>{throw Error(message)}
const indicator=/\b(?:(?:sk-|oc_sk_)[a-z0-9_-]{12,}|(?:api[_ -]?key|password|authorization|secret)\s*[:=]\s*\S{6,})/i
let pending

export function destination(value){
 const origin=String(value||'').trim()
 if(!/^https?:\/\/[^\s\\/?#@]+\/?$/i.test(origin)||!URL.canParse(origin))
  error('Enter an Othernet address starting with https:// and leave off the page path.')
 const url=new URL(origin)
 if(url.protocol!=='https:'&&!local(url.origin))
  error('Use HTTPS, or a local test server at http://127.0.0.1 with its port.')
 return url.origin
}
export function getGalleryOrigin(){
 try{
  const origin=destination(localStorage.getItem(storageKey))
  return origin===location.origin?'':origin
 }catch{return ''}
}
export function setGalleryOrigin(value){
 const origin=value===''?'':destination(value)
 if(origin===location.origin)error('Enter a different Othernet address.')
 if(origin)localStorage.setItem(storageKey,origin)
 else localStorage.removeItem(storageKey)
 return origin
}

// Build an explicit on-disk format using the same allowlist as the player.
// Never spread a Studio record or the active connection into a transfer.
export function snapshot({draft,sourceSlug=''}){
 if(!draft||!Object.hasOwn(templates,draft.template)||!Array.isArray(draft.pages)||draft.pages.length>20)
  error('Choose a supported Othernet site or game.')
 const copy=cleanDraft(draft)
 if(!copy.title||!copy.pages.length)error('Add a project title and a page first.')
 if(typeof sourceSlug!=='string'||sourceSlug!==slugify(sourceSlug))
  error('The remix source address is invalid.')
 const result={format,version,draft:copy,sourceSlug}
 const json=JSON.stringify(result)
 if(indicator.test(json.normalize('NFKC')))error('Remove possible passwords or API keys from this project before sharing.')
 if(json.length>150000||new TextEncoder().encode(json).byteLength>maxSize)
  error('Shorten the project before sharing.')
 return result
}
function equalData(a,b){
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 const keys=Object.keys(a)
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equalData(a[k],b[k]))
}
export function unpack(raw){
 if(typeof raw!=='string'||raw.length>maxSize)error('Choose an Othernet project file up to 600 KB.')
 let data
 try{data=JSON.parse(raw)}catch{error('Choose a valid .othernet.json file.')}
 if(data?.format!==format||data.version!==version)error('This file needs a supported Othernet project version.')
 if(!Object.hasOwn(data,'sourceSlug'))data.sourceSlug=''
 const safe=snapshot(data)
 if(!equalData(safe,data))error('This file contains invalid or unsupported fields. Export a new copy from Othernet.')
 return safe
}
function card(ctx,{draft:d,sourceSlug}){
 return '<div class="sh-card"><div class="sh-print">'+ctx.cover(d.cover)+'</div><div><strong>'+esc(d.title)+'</strong>'+
  '<div class="sh-meta">'+(d.type==='site'?'Site':'Game')+' · '+(d.sourceCode?'Interactive HTML · '+d.sourceCode.length.toLocaleString()+' characters':esc(templates[d.template].name)+' · '+d.pages.length+(d.pages.length===1?' page':' pages'))+'</div>'+
  (sourceSlug?'<div class="sh-meta">Remix of '+esc(sourceSlug)+'.echo</div>':'')+'</div></div>'
}
function details(data){
 return '<details class="sh-details"><summary>Inspect the project data</summary><pre>'+esc(JSON.stringify(data,null,2))+'</pre></details>'
}
function modal(ctx,title,body){
 const dlg=document.createElement('dialog')
 dlg.className='web-dialog sh-modal'
 dlg.setAttribute('aria-labelledby','sh-title')
 dlg.innerHTML='<div class="web-head"><h2 id="sh-title">'+title+'</h2><button class="round" aria-label="Close" type="button" data-sh-close>'+ctx.icon('close')+'</button></div>'+
 '<div class="web-form">'+body+'<p class="sh-error" role="alert"></p><p class="sh-status" role="status"></p></div>'
 document.body.append(dlg)
 dlg.querySelector('[data-sh-close]').onclick=()=>dlg.close()
 const leave=()=>dlg.close()
 window.addEventListener('hashchange',leave)
 dlg.addEventListener('close',()=>{window.removeEventListener('hashchange',leave);dlg.remove()},{once:true})
 dlg.showModal()
 return dlg
}
function download(data){
 const file=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
 const url=URL.createObjectURL(file),a=document.createElement('a')
 a.href=url
 a.download=(data.draft.slug||'project')+'.othernet.json'
 document.body.append(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}

// Open a fresh tab without granting the destination navigation access to the
// source. Send content only after that exact tab and origin answer the probe.
function transfer(origin,data,finish){
 const peer=window.open('about:blank','_blank')
 if(!peer)error('Allow the preview tab to open or download the project file instead.')
 peer.opener=null
 peer.location.replace(origin+'/#/receive')
 const id=crypto.randomUUID()
 let sent=false
 function stop(){
  clearTimeout(timeout);clearInterval(interval)
  window.removeEventListener('message',onMessage)
 }
 function done(msg){stop();finish(msg)}
 function onMessage(e){
  if(e.source!==peer||e.origin!==origin||e.data?.id!==id)return
  if(e.data.type==='othernet:ready'&&!sent){
   sent=true
   peer.postMessage({type:'othernet:project',id,raw:JSON.stringify(data)},origin)
  }else if(sent&&e.data.type==='othernet:received')done()
 }
 window.addEventListener('message',onMessage)
 const interval=setInterval(()=>{
  if(peer.closed)return done('The preview tab is unavailable. Try downloading a project file.')
  if(!sent)peer.postMessage({type:'othernet:hello',id},origin)
 },450)
 const timeout=setTimeout(()=>done('The destination did not confirm receipt. Check the other tab or use a project file.'),20000)
 return stop
}

export function shareProject(ctx,project){
 let data
 try{data=snapshot(project)}catch(e){ctx.toast(e.message);return}
 const online=local(location.origin)
 const dlg=modal(ctx,online?'Share this creation':'Export this creation',card(ctx,data)+
  '<p class="sh-meta">Includes '+(data.draft.sourceCode?'the complete HTML, styles and scripts':'pages, artwork and game rules')+', links and sharing choices. Your other drafts, model settings and account stay here.</p>'+
  details(data)+
  (online?'<label>Destination web<input id="sh-origin" type="url" autocomplete="off" spellcheck="false" placeholder="https://your-othernet.example"></label>'+
  '<label class="tickline"><input id="sh-permission" type="checkbox"><span id="sh-confirm">I have permission to share this copy with the destination.</span></label>'+
  '<button class="blue" id="sh-send" type="button" disabled>Open preview in a new tab '+ctx.icon('arrow')+'</button>'+
  '<p class="sh-meta">Only send to an Othernet you trust. You’ll choose whether to save privately or submit for review there.</p>':'')+
  '<div class="sh-download"><button class="outline-web" id="sh-download" type="button">'+ctx.icon('book')+' Download project file</button>'+
  '<small>Use Import project on another Othernet to open this copy.</small></div>')
 const q=sel=>dlg.querySelector(sel)
 q('#sh-download').onclick=()=>download(data)
 if(!online)return
 const field=q('#sh-origin'),permit=q('#sh-permission'),send=q('#sh-send'),status=q('.sh-status'),issue=q('.sh-error')
 let stop,approvedOrigin=''
 field.value=getGalleryOrigin()
 function changed(){
  permit.checked=false
  send.disabled=true
  issue.textContent=status.textContent=''
  permit.disabled=true
  q('#sh-confirm').textContent='I have permission to share this copy with the destination.'
  if(!field.value.trim())return
  try{
   const origin=destination(field.value)
   if(origin===location.origin)error('Enter the address of a different Othernet.')
   q('#sh-confirm').textContent='I have permission to send this copy to '+origin+'.'
   permit.disabled=false
  }catch(e){issue.textContent=e.message}
 }
 field.oninput=changed
 permit.onchange=()=>{
  approvedOrigin=permit.checked?destination(field.value):''
  send.disabled=!permit.checked
 }
 changed()
 send.onclick=()=>{
  if(!permit.checked||send.disabled)return
  try{
   const origin=destination(field.value)
   if(origin!==approvedOrigin||origin===location.origin){changed();return}
   stop=transfer(origin,data,message=>{
    send.disabled=field.disabled=permit.disabled=false
    if(message){issue.textContent=message;status.textContent='';return}
    try{setGalleryOrigin(origin)}catch{}
    send.textContent='Open preview again'
    permit.checked=false
    send.disabled=true
    status.textContent='Copy delivered. Continue in the preview tab to save or submit it.'
   })
   send.disabled=field.disabled=permit.disabled=true
   issue.textContent=''
   status.textContent='Waiting for '+origin+'…'
  }catch(e){issue.textContent=e.message}
 }
 dlg.addEventListener('close',()=>stop?.(),{once:true})
}

export function importProject(ctx){
 const dlg=modal(ctx,'Import a project','<p>Choose an .othernet.json file. Preview the copy before deciding where to save it.</p>'+
  '<label>Othernet project<input type="file" id="sh-file" accept=".json,application/json"></label>')
 const input=dlg.querySelector('#sh-file')
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  input.disabled=true
  try{
   if(file.size>maxSize)error('The project is too large. Choose a file up to 600 KB.')
   const data=unpack(await file.text())
   if(!dlg.open)return
   pending={data,from:'Project file'}
   dlg.close()
   ctx.go('/receive')
  }catch(e){
   input.value=''
   input.disabled=false
   dlg.querySelector('.sh-error').textContent=e.message
  }
 }
}

function preview(ctx,entry){
 const {root,state}=ctx
 const {data,from}=entry,{draft,sourceSlug}=data
 const q=sel=>root.querySelector(sel)
 const active=state.me?.status==='active'
 const playerReady=Boolean(draft.pages.length&&state.playerUrl)
 const choices=[['comments','Comments'],['remix','Remixes'],['promote','Front-page discovery'],['residents','Resident visits']]
 const enabled=choices.filter(([field])=>draft[field]).map(([,label])=>label)
 const gallery=state.publicWeb?'Approved projects appear on the public internet here.':state.shared?'Approved projects appear in this private community.':'Approved projects appear on this installation.'
 const account=active?'<p class="sh-by">Saving as <strong>@'+esc(state.me.handle)+'</strong></p>':''
 const form=active?'<label>Project address<div class="sh-slug"><input id="sh-slug" maxlength="48" spellcheck="false" value="'+esc(draft.slug)+'"><span>.echo</span></div></label>'+
  '<div class="sh-links"></div><p class="sh-guidance"></p>'+
  '<label class="tickline"><input id="sh-rights" type="checkbox"><span>I have the rights to share this project and it follows the <a href="#/rules" target="_blank" rel="noopener">community rules</a>.</span></label>'+
  '<button id="sh-submit" class="blue" type="button" disabled>Submit for review</button>'+
  '<button id="sh-private" class="outline-web" type="button">Save a private copy</button>'+
  '<p class="sh-meta">'+gallery+' You can save privately and edit your copy first.</p>':
  state.me?'<p>Check your inbox before importing a project.</p><a class="outline-web" href="#/inbox">Open inbox</a>':
  '<p>Sign in here to save or submit this copy. The preview stays in this tab while you sign in.</p><button class="blue" id="sh-auth" type="button">Sign in to continue</button>'
 root.innerHTML='<section class="wrap-web sh-receive"><div class="sh-head"><div><p class="sh-eyebrow">Project transfer</p><h1>Review your copy</h1></div>'+
 '<a class="soft" href="#/">Discard and leave</a></div>'+
 '<div class="sh-grid"><div class="sh-left"><div class="sh-frame" '+(playerReady?'':'hidden')+'></div>'+
 '<article class="sh-summary">'+card(ctx,data)+'<p>'+esc(draft.description)+'</p><p class="sh-meta">Enabled after approval · '+(enabled.join(', ')||'No optional features')+'</p>'+details(data)+'</article></div>'+
 '<aside class="sh-panel"><p class="sh-eyebrow">Destination</p><h2>'+esc(location.host)+'</h2><p class="sh-meta">From '+esc(from)+'</p>'+account+
 '<div class="web-form">'+form+'<p class="sh-error" role="alert"></p></div></aside></div></section>'
 const panel=q('.sh-panel')
 let busy=false,closed=false
 let player
 const startPreview=()=>{
  player=mountPlayer(q('.sh-frame'),{project:draft,playerUrl:state.playerUrl,preview:true})
 }
 // Unreviewed source from a file or another server is inert until requested.
 if(playerReady&&draft.sourceCode){
  q('.sh-frame').innerHTML='<div class="blank"><p>This copy includes executable scripts. Check the project data before running an isolated preview.</p><button class="outline-web" id="sh-preview" type="button">Run preview</button></div>'
  q('#sh-preview').onclick=startPreview
 }else if(playerReady)startPreview()
 if(active){
  const slug=q('#sh-slug'),rights=q('#sh-rights'),save=q('#sh-private'),submit=q('#sh-submit')
  const links=[...draft.links],peers=new Map(state.projects.map(p=>[p.slug,p]))
  const body=()=>({...draft,slug:slugify(slug.value),links:[...links]})
  function check(){
   const project=body(),problems=validateDraft(project)
   if(peers.has(project.slug))problems.push('Choose an unused address.')
   if(!project.sourceCode&&!links.length)problems.push('Choose a link to a live destination.')
   if(links.some(k=>!peers.has(k)||k===project.slug))problems.push('Replace links that are unavailable here.')
   if(state.paused)problems.push('Submissions are paused here.')
   q('.sh-guidance').textContent=problems[0]||''
   submit.disabled=busy||!rights.checked||!!problems.length
   save.disabled=busy
  }
  function linksUI(){
   const area=q('.sh-links')
   area.innerHTML='<label for="sh-link">Links on this web</label>'+
    '<div>'+links.map(k=>'<button type="button" class="sh-chip" data-unlink="'+esc(k)+'">'+esc(k)+'.echo'+(peers.has(k)?'':' · missing')+' ×</button>').join('')+'</div>'+
    '<select id="sh-link" '+(links.length>=12?'disabled':'')+'><option value="">Add a destination…</option>'+
    [...peers.values()].filter(p=>!links.includes(p.slug)).map(p=>'<option value="'+esc(p.slug)+'">'+esc(p.title)+' · '+esc(p.slug)+'.echo</option>').join('')+'</select>'
   area.onclick=e=>{
    const button=e.target.closest('[data-unlink]')
    if(!button||busy)return
    links.splice(links.indexOf(button.dataset.unlink),1)
    changed();linksUI()
   }
   q('#sh-link').onchange=e=>{
    const key=e.target.value
    if(!peers.has(key)||links.includes(key)||links.length>=12||busy)return
    links.push(key)
    changed();linksUI()
   }
  }
  function changed(){
   rights.checked=false
   q('.sh-error').textContent=''
   check()
   if(!draft.sourceCode)player?.update(body())
   q('.sh-details pre').textContent=JSON.stringify({...data,draft:body()},null,2)
  }
  async function commit(review){
   if(busy||review&&(!rights.checked||submit.disabled))return
   busy=true
   check()
   q('.sh-error').textContent=''
   q('.web-form').inert=true
   const btn=review?submit:save,previous=btn.textContent
   btn.textContent=review?'Submitting…':'Saving…'
   try{
    // This ID belongs to the receiving account. It only crosses the same-origin
    // API boundary so a login change in another tab cannot redirect a save.
    const response=await ctx.api('importProject',{draft:body(),sourceSlug,submit:review,rights:review&&rights.checked,expectedOwner:state.me.id})
    if(!response.id||review&&!response.item)error('Could not confirm the transfer. Check My projects before retrying.')
    if(pending===entry)pending=null
    if(closed)return
    const result='<p class="sh-eyebrow">'+esc(location.host)+'</p><h2 id="sh-result" tabindex="-1">'+(review?'Submitted for review':'Private copy saved')+'</h2>'+
     '<p>'+(review?'A moderator will check your creation before its address goes live. Track the decision in My projects.':'Your library contains this copy. Edit it and submit when it’s ready.')+'</p>'+
     '<div class="web-act">'+(review?'':'<a class="blue" href="#/edit/'+encodeURIComponent(response.id)+'">'+(draft.sourceCode?'Open page':'Open Studio')+'</a>')+
     '<a class="'+(review?'blue':'outline-web')+'" href="#/mine">My projects</a></div>'
    panel.innerHTML=result
    q('#sh-result').focus()
   }catch(e){
    if(closed)return
    busy=false;btn.textContent=previous
    q('.web-form').inert=false
    q('.sh-error').textContent=e.message||'Check My projects before trying again.'
    check()
   }
  }
  slug.oninput=changed
  slug.onchange=()=>{slug.value=slugify(slug.value)}
  rights.onchange=check
  save.onclick=()=>commit(false)
  submit.onclick=()=>commit(true)
  linksUI();check()
 }else if(!state.me)q('#sh-auth').onclick=()=>ctx.auth()
 return ()=>{closed=true;player?.destroy()}
}

// A pending transfer lives only in this tab during login. Nothing is written
// to the destination server until its member chooses Save or Submit.
export function mountReceive(ctx){
 const {root}=ctx
 let teardown,sender
 function receive(event){
  if(pending||!local(event.origin)||event.origin===location.origin||!event.source||event.source===window)return
  const message=event.data
  if(typeof message?.id!=='string'||!/^[a-f0-9-]{36}$/.test(message.id))return
  const reply=type=>event.source.postMessage({type,id:message.id},event.origin)
  if(message.type==='othernet:hello'){
   sender={window:event.source,origin:event.origin,id:message.id}
   reply('othernet:ready')
  }else if(message.type==='othernet:project'&&sender?.window===event.source&&sender.origin===event.origin&&sender.id===message.id){
   try{
    pending={data:unpack(message.raw),from:event.origin}
    teardown=preview(ctx,pending)
    reply('othernet:received')
   }catch(e){
    const issue=root.querySelector('.sh-error')
    if(issue)issue.textContent=e.message
   }
  }
 }
 if(pending)teardown=preview(ctx,pending)
 else{
  root.innerHTML='<section class="blank sh-empty"><p class="sh-eyebrow">Project transfer</p><h2>Bring a creation here</h2>'+
   '<p>Waiting for a copy from your personal Othernet. You can also choose a project file from your device.</p>'+
   '<button class="blue" type="button" id="sh-load">Import project file</button><p class="sh-error" role="alert"></p></section>'
  root.querySelector('#sh-load').onclick=()=>importProject(ctx)
  window.addEventListener('message',receive)
 }
 return ()=>{
  window.removeEventListener('message',receive)
  teardown?.()
  if(location.hash!=='#/receive')pending=null
 }
}
