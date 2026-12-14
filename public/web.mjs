import {icon as portIcon} from './art.mjs'
import {initModels} from './models.mjs'
import {mountPlayer} from './studio-bridge.mjs'
import {mountBrowser} from './browser.mjs'
import {esc} from './people-ui.mjs'
import {cover} from './prints.mjs'
import {mountAdmin,mountRules,mountInbox,mountProfile,mountDiscussion,openReport,openNomination,openAppeal} from './people.mjs'
import {catalog,chooseTrail,firstPlaces,matchSearch,weekly} from './discovery.mjs'
import {pixelArt} from './studio-schema.mjs'
import {promptModel} from './writing.mjs'
import {barIntent,questionTask} from './questions.mjs'
import {mountReceive} from './share.mjs'
import {communitySettings,personalShelf,libraryIntro,shareProject,importProject,privateView} from './library.mjs'

const $=id=>document.getElementById(id)
const main=$('main'),pop=$('surface')
const encode=encodeURIComponent
const href=(path,content,cls='',attr='')=>'<a href="#'+esc(path)+'" class="'+cls+'" '+attr+'>'+content+'</a>'
const custom={
 dice:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM8 8h.5m7.5 0h.5M12 12h.5M8 16h.5m7.5 0h.5',
 heart:'M12 21C-8 8 7-2 12 7c5-9 20 1 0 14Z',
 game:'M8 6h8q3 0 4 4l2 7q-1 5-6 0l-1-2H9l-1 2q-5 5-6 0l2-7q1-4 4-4M8 9v4M6 11h4M15 11h.1M18 9h.1',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 screen:'M3 4h18v16H3zM3 9h18M6 6.5h.1m3 0h.1',
 bell:'M6 10q0-7 6-7t6 7q0 4 2 7H4q2-3 2-7M10 20q2 2 4 0',
 flag:'M5 22V3q4-2 8 0t7 0v11q-4 2-8 0t-7 0',
 compass:'M12 2l2.5 7L22 12l-7.5 3-2.5 7-2.5-7L2 12l7.5-3Z',
 eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 shield:'M12 2l9 4q0 12-9 16Q3 18 3 6zM8 12l3 3 5-6',
 refresh:'M20 11a8 8 0 1 0 0 4M20 4v7h-7',
 expand:'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
 user:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21q0-6 9-6t9 6',
 stop:'M5 5h14v14H5z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 menu:'M3 6h18M3 12h18M3 18h18'
}
function icon(name,fill=false){
 if(custom[name])return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+custom[name]+'"/></svg>'
 const s=portIcon(name,fill)
 return s.includes('undefined')?portIcon('explore'):s
}
const cmd=(key,txt,ic='',cls='soft',title='',id='')=>'<button type="button" data-cmd="'+key+'" data-key="'+esc(id)+'" class="'+cls+'"'+(title?' aria-label="'+esc(title)+'" title="'+esc(title)+'"':'')+'>'+(ic?icon(ic):'')+txt+'</button>'
const wrapper=(html,cls='')=>'<div class="wrap-web '+cls+'">'+html+'</div>'
const empty=(title,detail='',cta='')=>'<section class="blank"><h2>'+esc(title)+'</h2><p>'+esc(detail)+'</p>'+cta+'</section>'
const date=n=>new Date(n).toLocaleDateString([],{day:'numeric',month:'short'})
const find=(list,id)=>list?.find(p=>p.id===id)
const url=p=>'/p/'+p.slug
const byline=p=>href('/u/'+encode(p.owner),'@'+esc(p.handle),'byline')
const kind=p=>p.type==='game'?'Game':'Site'
const isStaff=()=>!!state?.admin
let state,cleanup,flash,cycle=0,route,parts,selectedMode='search',activePlayer,currentPage=0,searchTerm='',sourceProject='',userKey
let historyKey=location.hash
const scrollAt=new Map()
function toast(msg){
 $('notice').textContent=msg
 $('notice').classList.add('visible')
 clearTimeout(flash)
 flash=setTimeout(()=>$('notice').classList.remove('visible'),4500)
}
let usage=[]
async function request(path,body,signal){
 const generating=path==='/api/complete'
 const receipt=generating?{model:body.config.model,status:'Waiting'}:null
 if(receipt){
  body={...body,expectedUserId:userKey||''}
  usage.unshift(receipt)
  usage.length=Math.min(usage.length,20)
 }
 try{
  const r=await fetch(path,{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json','x-othernet':'1'},signal})
  const answer=await r.json().catch(()=>({error:'Unexpected response. Check your connection and provider usage before retrying.'}))
  if(!r.ok||answer.error)throw Object.assign(Error(answer.error||'Request failed.'),{status:r.status,code:answer.code})
  if(receipt){
   const u=answer.usage
   const tokens=u?.total_tokens??(u?.input_tokens+u?.output_tokens)
   receipt.status='Completed · '+(Number.isFinite(tokens)?tokens.toLocaleString()+' tokens':'Token count unavailable')
  }
  return answer
 }catch(e){
  if(receipt)receipt.status=e.name==='AbortError'?'Stopped · Check provider usage':'Failed · Check provider usage'
  throw e
 }
}
function showUsage(){
 const detail=usage.length?'<ol>'+usage.map(r=>'<li><strong>'+esc(r.model)+'</strong><br>'+esc(r.status)+'</li>').join('')+'</ol>':'<p>No generation requests in this tab yet.</p>'
 return sheet('AI usage',detail+'<p>Last 20 requests in this tab since sign-in or reload. Searches and new pages each use a separate request. Check your provider for billing and plan limits.</p>','Done')
}
const api=(action,body={})=>request('/api/network/'+action,body)
const models=initModels({request,onChange(){
 rememberWriter('')
 top()
 main.dispatchEvent(new Event('modelchange'))
 if(route==='ask')doAsk(parts[0]||'')
 toast('Model settings saved.')
}})
// Only a saved profile ID belongs in tab storage. The connection and its
// credentials stay with the model manager for the current account.
const tabWriters=new Map()
const writerKey=()=>'othernet.writer.'+(state.shared?'shared.':'local.')+(userKey||'guest')
function rememberWriter(id){
 const key=writerKey()
 tabWriters.set(key,id)
 try{if(id)sessionStorage.setItem(key,id);else sessionStorage.removeItem(key)}catch{}
}
function webWriter(){
 const key=writerKey()
 if(!tabWriters.has(key)){
  let id=''
  try{id=sessionStorage.getItem(key)||''}catch{}
  tabWriters.set(key,id)
 }
 const id=tabWriters.get(key)
 if(!id)return models.get('human')
 const profiles=models.saved()
 // A removed connection must never silently send prompts to a different provider.
 return profiles.find(p=>p.id===id)||profiles.find(p=>p.provider==='offline')
}
const webModels={get:webWriter,requireAccess:models.requireAccess}
function webProfiles(){
 return models.saved().filter(p=>p.provider!=='offline').map(({id,name,label})=>({
  id,label:name&&name!==label?name+' · '+label:label
 }))
}
function setWebWriter(id){
 if(!webProfiles().some(p=>p.id===id))return false
 rememberWriter(id===models.get('human').id?'':id)
 main.dispatchEvent(new Event('modelchange'))
 return true
}
async function showModels(){
 if((state.locked||state.shared)&&!state.me&&!(await auth('login',true)))return
 if(state.me&&state.me.status!=='active')return toast('Check your inbox for account restrictions.')
 models.open()
}
function go(to){
 const next='#'+to
 if(location.hash===next)return render()
 location.hash=next
}
function closeMenu(){if(pop.matches(':popover-open'))pop.hidePopover()}
function openMenu(node,html,x,y){
 closeMenu()
 pop.innerHTML=html
 pop.onclick=null
 pop.showPopover()
 const a=node.getBoundingClientRect()
 pop.style.left=Math.min(innerWidth-pop.offsetWidth-10,Math.max(8,x??a.right-pop.offsetWidth))+'px'
 pop.style.top=Math.min(innerHeight-pop.offsetHeight-10,Math.max(8,y??a.bottom+5))+'px'
 pop.querySelector('button,a')?.focus({preventScroll:true})
 return pop
}
function sheet(title,html,accept='Continue',check){
 const dlg=document.createElement('dialog')
 dlg.className='web-dialog'
 dlg.innerHTML='<form><div class="web-head"><h2>'+esc(title)+'</h2><button type="button" aria-label="Close" class="round" data-dismiss>'+icon('close')+'</button></div><div class="web-form">'+html+'</div><p class="issue" role="alert"></p><div class="web-act"><button type="button" data-dismiss class="soft">Cancel</button><button class="blue" type="submit">'+esc(accept)+'</button></div></form>'
 document.body.append(dlg)
 return new Promise(resolve=>{
   let value=null
   dlg.onclose=()=>{dlg.remove();resolve(value)}
   for(const el of dlg.querySelectorAll('[data-dismiss]'))el.onclick=()=>dlg.close()
   dlg.querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const form=e.target,b=form.querySelector('button[type=submit]')
    b.disabled=true
    try{
     const raw=Object.fromEntries(new FormData(form))
     const answer=check?await check(raw,form,e.submitter):raw
     if(answer){value=answer;dlg.close()}
    }catch(err){form.querySelector('.issue').textContent=err.message}
    finally{b.disabled=false}
   }
   dlg.showModal()
 })
}
let signingIn=false
async function auth(type='login',connecting=false){
 if(signingIn)return false
 signingIn=true
 try{return await signInSheet(type,connecting)}
 finally{signingIn=false}
}
async function signInSheet(type,connecting){
 const version=cycle,hash=location.hash
 const personal=state.personal,open=personal||state.publicWeb
 const op=type==='operator',self=type==='join'&&open,register=type!=='login'
 const needCode=register&&!self
 const dataDir=state.desktop==='darwin'?'~/Library/Application Support/Othernet':state.desktop==='linux'?'$XDG_DATA_HOME/othernet (default ~/.local/share/othernet)':'.othernet'
 const notice=op?'<p>Use the one-time code from world.sqlite.operator.txt in this installation’s data folder.</p><code>'+dataDir+'</code>':
    self&&personal?'<p>Save private projects and AI preferences on this computer. Your online profile and your guest connections stay separate.</p>':
    self?'<p>Save a private draft or submit a site or game for review. Only approved releases go on the public web.</p>':
    register?'<p>Use an invitation or a setup code from this server.</p>':
    personal?'<p>Open your private library on this computer.</p>':''
 const swap=(id,label)=>'<button class="text-link" type="button" data-switch="'+id+'">'+label+'</button>'
 const title=op?'Set up the administrator':self&&personal?'Create a local profile':register?'Join Othernet':'Welcome back'
 const intro=connecting&&state.shared?'<p>Browse for free. Sign in to Othernet to connect your own API key. Your provider may charge for each search and new page.</p>'+
   (state.publicWeb?'<p>Using a subscription? <a href="#/download" target="_blank" rel="noopener noreferrer" class="text-link">Download Othernet</a> for ChatGPT through Codex or a manual handoff to Claude Code.</p>':''):notice
 const join=open?swap('join',personal?'Create a local profile':'Create an account'):''
 const start=sheet(title,intro+(!register?join:'')+
  '<label>Handle<input required autofocus name="handle" maxlength="24" minlength="3" pattern="[A-Za-z0-9_]{3,24}" placeholder="3 to 24 letters, numbers or underscores" autocomplete="username"></label>'+
  '<label>Password<input type="password" required name="password" minlength="8" maxlength="128" autocomplete="'+(register?'new-password':'current-password')+'" placeholder="At least 8 characters"></label>'+
  (needCode?'<label>'+(op?'Setup code':'Invitation or setup code')+'<input name="code" required autocomplete="off" spellcheck="false"></label>':'')+
  (state.deviceKeys?'<label class="tickline login-retention"><input type="checkbox" name="staySignedIn" autocomplete="off"><span>Stay signed in on this device<small>Sign-in lasts 7 days by default. Check this box for up to 30 days of inactivity and 90 days total. Always sign out on shared computers.</small></span></label>':'')+
  (register?'<label class="tickline"><input required name="agree" type="checkbox"> I’m 18 or older and agree to the <a href="#/rules" target="_blank" rel="noopener" class="text-link">community rules</a>.</label>':'')+
  (register?swap('login','Already registered? Sign in'):
   swap('register','Use an invitation or setup code')),
  op?'Create admin account':self&&personal?'Create profile':register?'Join':'Sign in',
  async raw=>{
   const accepted=await api(register?'register':'login',{...raw,staySignedIn:!!raw.staySignedIn,agree:!!raw.agree,...(self?personal?{personal:true}:{join:true}:{})})
   const snap=await api('state').catch(()=>null)
   if(!accepted.me?.id||snap?.me?.id!==accepted.me.id)
    throw Error((register?'Account created. ':'')+'Couldn’t confirm your sign-in. Allow cookies for this site and sign in again.')
   return stateFor(snap)
  })
 let next
 const form=document.querySelector('.web-dialog[open] [data-switch]')?.closest('dialog')
 for(const button of form.querySelectorAll('[data-switch]'))button.onclick=()=>{next=button.dataset.switch;form.close()}
 const accepted=await start
 if(next)return signInSheet(next,connecting)
 if(!accepted)return false
 if(version!==cycle||hash!==location.hash){await render();return false}
 const pending=cleanup?.pending?.()
 if(op)go('/admin')
 else{
  await render(accepted)
  if(cycle!==version+1||location.hash!==hash||userKey!==accepted.me.id)return false
  if(pending&&(!pending.owner||pending.owner===userKey))cleanup?.resume?.(pending)
 }
 toast(op?'Your admin account is ready.':personal&&self?'Your private library is ready.':'Signed in.')
 return true
}
function stateFor(s){
 let ids=[]
 try{ids=JSON.parse(localStorage.getItem('othernet.hidden.'+(s.me?.id||'guest'))||'[]')}catch{}
 const hidden=new Set(Array.isArray(ids)?ids:[])
 for(const name of ['projects','comments','people'])s[name]=s[name].filter(p=>!hidden.has(p.id)&&!hidden.has(p.owner))
 s.unavailable.push(...s.admin?.projects?.filter(p=>hidden.has(p.id)).map(p=>p.slug)||[])
 return s
}
function downloadButton(){
 if(!state.shared||!state.publicWeb)return ''
 return cmd('downloads','<span>Download</span>','download','desktop-download','Download Othernet for Windows, macOS or Linux')
}
function downloads(){
 if(!state.shared||!state.publicWeb)return
 const options=[
  ['Windows','Windows 10 or later','Install Othernet.cmd',[['x64','Intel / AMD'],['arm64','ARM64']]],
  ['macOS','macOS 13.5 or later','Start Othernet.command',[['arm64','Apple silicon'],['x64','Intel']]],
  ['Linux','glibc 2.28 or later','./start-othernet.sh',[['x64','Intel / AMD'],['arm64','ARM64']]]
 ]
 const release='https://github.com/Jeff-Kazzee/othernet/releases/latest'
 const dialog=document.createElement('dialog')
 dialog.className='web-dialog downloads'
 dialog.setAttribute('aria-labelledby','download-title')
 dialog.innerHTML='<form method="dialog" class="web-head"><h2 id="download-title">Download Othernet</h2><button class="round" aria-label="Close">'+icon('close')+'</button></form>'+
  '<p>Choose your computer’s processor. Each ZIP includes the app and Node.js.</p>'+
  options.map(([os,requires,start,builds])=>'<section><h3>'+os+' <small>'+requires+'</small></h3><div>'+
    builds.map(([arch,label])=>'<a href="'+release+'/download/Othernet-'+os+'-'+arch+'.zip" aria-label="Download '+os+' '+label+' ZIP" target="_blank" rel="noopener noreferrer">'+icon('download')+label+'</a>').join('')+
    '</div><p>Extract and run <code>'+start+'</code></p></section>').join('')+
  '<a class="text-link" target="_blank" rel="noopener noreferrer" href="'+release+'">Setup help and checksums ↗</a>'
 document.body.append(dialog)
 dialog.onclose=()=>dialog.remove()
 dialog.showModal()
}
function makeContext(root){
 const conversation=crypto.randomUUID()
 const ctx={root,state,api,go,auth,toast,esc,icon,cover,projectCard,render,sheet,openMenu,closeMenu,playerUrl:state.playerUrl,
  generatePage:(task,signal)=>promptModel({models:webModels,...task,request,sheet,api,conversation,purpose:'page',signal}),
  answerQuestion:(task,signal)=>promptModel({models:webModels,...task,request,sheet,api,purpose:'question',signal}),
  pause:()=>activePlayer?.pause(),
  shareProject:data=>shareProject(ctx,data),
  models:showModels,downloadButton,showUsage,canGenerate:()=>webWriter().provider!=='offline',
  writer:webWriter,webProfiles,setWebWriter,
  generate:(prompt,system)=>promptModel({models:webModels,prompt,system,request,sheet,api,conversation,purpose:'studio'}),
  canCastGenerate:()=>models.get('cast').provider!=='offline',
  castGenerate:(prompt,system)=>promptModel({models,prompt,system,request,sheet,api,role:'cast'}),
  report:(type,id,scene)=>openReport(ctx,type,id,scene),
  refresh:async()=>{state=stateFor(await api('state'));ctx.state=state;return state}}
 return ctx
}
function top(){
 const me=state.me
 const writer=webWriter()
 const connected=writer.provider!=='offline'
 $('mast').innerHTML=wrapper('<a class="brand" href="#/"><img width="34" height="34" alt="" src="/globe.svg">Othernet</a>'+
 '<nav aria-label="Main">'+[['discover','Discover'],['games','Games'],['sites','Sites'],['mine',state.personal?'My internet':'My projects']].map(([path,title])=>href('/'+path,title,route===path?'active':'')).join('')+
 '<a href="/port.html">Port Echo</a></nav>'+
 '<div class="web-act tools-web">'+(me?href('/inbox',icon('bell')+(state.notifications.some(n=>!n.read)?'<i class="signal"></i>':''),'round','aria-label="Inbox" title="Inbox"'):'')+
 (state.locked?'':cmd('models','<span>Models</span>','models','soft nav-models'+(connected?' selected-model':''),connected?'Models · '+writer.label:'Models · Choose your AI'))+
 href('/make',icon('plus')+'Create','blue')+(me?cmd('account',esc(me.handle.slice(0,1).toUpperCase()),'','account','Account settings'):cmd('auth','Sign in','','soft'))+
 cmd('account','','menu','round nav-more','Open navigation')+'</div>','mast-in')
 $('foot').innerHTML=wrapper('<a href="#/" class="small-brand">Othernet</a>'+downloadButton()+href('/rules','Community rules')+'<a href="/port.html">Port Echo simulator</a>'+cmd('models','Models','models','text-link')+(isStaff()?href('/admin','Admin'):state.setup?cmd('operator','Admin setup','','text-link'):'')+cmd('help','Help','help','text-link'),'footer-row')
}
async function manageDevices(){
 const expectedUserId=state.me?.id
 if(!expectedUserId)return auth()
 const {here,elsewhere,sessions}=await api('devices',{expectedUserId})
 const counts='<dl class="device-counts"><div><dt>Keys saved here</dt><dd>'+here+'</dd></div>'+
  '<div><dt>Keys on other browsers</dt><dd>'+elsewhere+'</dd></div>'+
  '<div><dt>Other sign-ins</dt><dd>'+sessions+'</dd></div></dl>'
 const info='<p>Signed in as <b>@'+esc(state.me.handle)+'</b>. Signing out clears temporary keys. Keys you chose to remember stay encrypted for this browser.</p>'+
  counts+'<p>Choose <b>Forget key</b> in Models to remove a key here. To stop all use of a key, revoke it with the provider.</p>'
 const choice=await sheet('Devices & keys',info+
  (here?'<button class="soft" type="submit" value="here">Forget all keys here…</button>':'')+
  (elsewhere||sessions?'<button class="soft" type="submit" value="others">Disconnect other devices…</button>':''),
  'Open Models',(_,form,button)=>button?.value||'models')
 if(!choice)return
 if(choice==='models')return showModels()
 const local=choice==='here'
 const result=await sheet(local?'Forget all keys here?':'Disconnect other devices?',
  '<p>'+(local?'Remove every key saved for this account in this browser, including keys missing from Models. You’ll stay signed in. Other browsers keep their keys.':
    'Sign out every other session and remove your saved keys from other browsers, including browsers with cleared cookies. This browser stays signed in.')+'</p>'+
  '<label>Current password<input required type="password" name="password" autocomplete="current-password" maxlength="128"></label>',
  local?'Forget all keys here':'Disconnect other devices',({password})=>{
   const body={expectedUserId,confirm:true,password}
   return local?models.forgetDeviceKeys(()=>api('forgetDeviceKeys',body)):api('disconnectOthers',body)
  })
 if(!result)return
 if(!local)return toast('Other sign-ins and saved keys on other devices were removed.')
 toast(result.preferencesSaved===false?'Saved keys removed. Some connection settings could not be updated.':
  result.deleted?'Saved keys removed from this browser.':'No saved keys remained in this browser.')
}
function account(node){
 const me=state.me
 const links=(me?'<b>@'+esc(me.handle)+'</b>'+href('/mine',icon('book')+'My projects')+href('/u/'+encode(me.id),icon('user')+'My profile')+href('/saved',icon('star')+'Saved')+href('/inbox',icon('bell')+'Inbox'):'')+
 (me?href('/following',icon('user')+'Following'):'')+cmd('import-project','Import project','book')+
 (isStaff()?href('/admin',icon('shield')+'Admin panel'):'')+
 (state.setup?cmd('operator','Admin setup','shield'):'')+
 cmd('models','Models','models')+href('/rules',icon('flag')+'Community rules')+cmd('help','Help','help')+
 (me?(state.deviceKeys&&me.status==='active'?cmd('devices','Devices & keys','shield'):'')+cmd('logout','Sign out','back'):cmd('auth','Sign in','user'))+
 (!state.shared&&(state.setup||me?.role==='admin')?cmd('stop','Stop server','stop'):'')
 openMenu(node,links)
}
function searchBar(mode='search',q=''){
 selectedMode=mode
 return '<div class="bar-area"><form id="search-web">'+cmd('mode',mode[0].toUpperCase()+mode.slice(1)+icon('down'),mode==='make'?'change':mode,'search-mode','Choose search action')+
 '<input id="address" maxlength="1000" autocomplete="off" aria-label="Search or enter a synthetic address" value="'+esc(q)+'" placeholder="'+(mode==='search'?(innerWidth<680?'Search Othernet':'Find sites, games, creators or enter a .echo address'):mode==='ask'?'Ask a question or start with “imagine”':mode==='make'?'Describe a site or game to build':'Describe the change you want')+'">'+
 '<button class="round" aria-label="Go">'+icon('arrow')+'</button></form>'+cmd('surprise','Surprise me','dice','outline-web surprise','Open a random destination')+'</div>'
}
function saveBtn(p,full=false){
 const on=state.saved.includes(p.id)
 return '<button data-cmd="bookmark" class="'+(full?'soft':'round')+(on?' selected':'')+'" data-key="'+esc(p.id)+'" aria-pressed="'+on+'" aria-label="'+(on?'Remove bookmark':'Bookmark')+'">'+icon('star',on)+(full?(on?'Saved':'Save'):'')+'</button>'
}
function projectCard(p){
 const drawing=pixelArt(p.pages[0]?.pixels)
 const print=cover(p.cover)+(drawing?'<span class="card-art">'+drawing+'</span>':'')
 return '<article class="towncard" data-project="'+esc(p.id)+'">'+href(url(p),print,'poster','tabindex="-1" aria-hidden="true"')+
 '<div class="card-info"><div>'+href(url(p),esc(p.title),'card-name')+'<div class="by">'+icon(p.type==='site'?'globe':'game')+byline(p)+(p.stats.saves?' · '+p.stats.saves+' saves':'')+'</div></div>'+
 cmd('actions','','more','round','Actions for '+p.title,p.id)+'</div></article>'
}
const grid=ps=>'<div class="project-grid">'+ps.map(projectCard).join('')+'</div>'
const heading=(title,right='')=>'<div class="web-head"><h2>'+esc(title)+'</h2>'+right+'</div>'
function hero(p){
 const featured=p.spotlight
 return '<article class="feature-web" data-project="'+esc(p.id)+'">'+cover(p.cover)+'<div class="hero-copy">'+
 '<div class="feature-owner">'+icon('compass')+(featured?'Spotlight':'Team pick')+' · '+byline(p)+'</div>'+
 '<h1>'+esc(p.title)+'</h1><p>'+esc(p.description)+'</p><div class="web-act">'+href(url(p),icon(p.type==='game'?'play':'globe')+(p.type==='game'?'Play now':'Visit site'),'light-cta')+
 (featured?cmd('why','Why this pick?','','why','',p.id):'')+'</div></div></article>'
}
function trailBlock(list){
 const connected=list.length===3&&list.slice(1).every((p,i)=>list[i].links.includes(p.slug))
 return '<aside class="trail">'+heading(connected?'Follow a trail':'Nearby places',connected?cmd('trail','','refresh','round','Try another trail'):'')+
 '<div class="trail-list">'+list.map(p=>'<div data-project="'+p.id+'">'+href(url(p),'<span>'+cover(p.cover)+'</span><div><strong>'+esc(p.title)+'</strong><small>'+kind(p)+' · @'+esc(p.handle)+'</small></div>'+icon('arrow'),'trail-stop')+'</div>').join('')+'</div></aside>'
}
function crowd(filter){
 const {favorites}=catalog(state.projects,filter)
 return heading('Crowd favorites','<div class="web-act toggles">'+['Today','Week','Month'].map((label,i)=>cmd('window',label,'',filter===i?'on':'','',i)).join('')+'</div>')+
 (favorites.length?grid(favorites):'<p class="quiet-web">No projects have enough visits in this period yet.</p>')
}
let trailIndex=0
function home(){
 const {featured,regular,staff}=catalog(state.projects,0)
 if(!featured)return empty('A quiet moment','No approved destinations yet.',href('/make','Create a site','blue'))
 const first=firstPlaces(regular,4)
 const picks=[...first,...staff.filter(p=>p.id!==featured.id)].slice(0,4)
 const trail=chooseTrail(regular,trailIndex)
 const window=[0,1,2].find(i=>catalog(regular,i).favorites.length)
 const rest=[...regular.filter(p=>!p.seed),...staff].filter(p=>p.id!==featured.id&&!picks.includes(p))
 const team=window===undefined?rest.filter(p=>p.seed).slice(0,4):[]
 const more=rest.filter(p=>!team.includes(p))
 return '<div class="cover-layout">'+hero(featured)+trailBlock(trail)+'</div>'+
 personalShelf({state,cover,icon})+
 '<section class="shelf">'+heading(first.length?'Just opened':'Explore Othernet',href('/all','See all '+icon('arrow'),'text-link'))+grid(picks)+'</section>'+
 (window!==undefined?'<section class="shelf" id="crowd">'+crowd(window)+'</section>':team.length?'<section class="shelf">'+heading('Team picks')+grid(team)+'</section>':'')+
 '<section class="shelf">'+heading('This week’s prompt')+'<div class="prompt-web">'+icon('change')+'<p>'+esc(weekly())+'</p>'+href('/make/'+encode(weekly()),'Try the prompt '+icon('arrow'),'text-link')+'</div></section>'+
 (more.length?'<section class="shelf">'+heading('More to discover')+grid(more)+'</section>':'')
}

function browse(){
 const ps=state.projects
 const [q='',filter]=parts
 const make=text=>href('/make/'+encode(text||''),icon('plus')+'Make this place','blue')
 if(route==='search'){
  const {found,users,hits}=matchSearch(ps,state.people,q||'',filter)
  const filters=['All','Sites','Games','People','New'].map(name=>href('/search/'+encode(q)+'/'+name.toLowerCase(),name,(filter||'all')===name.toLowerCase()?'on':'')).join('')
  const pageHits=hits.filter(p=>p.index>0)
  const hidden=state.unavailable.includes(q.toLowerCase().replace(/\.echo.*$/,''))
  if(!found.length&&/\.echo(?:\/|$)/i.test(q)&&(!filter||filter==='all')){
    if(hidden)return unavailable()
    const base=state.projects.find(p=>p.slug+'.echo'===q.toLowerCase().split('/')[0])
    return empty('Unbuilt · '+q.slice(0,80),base?'This route belongs to @'+base.handle+'. Offer the maker an idea or create a separate place.':'No one has published at this address yet.',
      (base?href(url(base),'Visit the site','soft'):'')+make(base?q.replace('.echo/',' '):q.replace(/\.echo.*/i,'')))
  }
  return heading('Search results','<div class="web-act toggles">'+filters+'</div>')+
   users.map(u=>href('/u/'+encode(u.id),icon('user')+' @'+esc(u.handle)+' '+icon('arrow'),'soft person-hit')).join('')+
   (pageHits.length?'<div class="subhits">'+pageHits.slice(0,6).map(({p,index})=>href(url(p)+'/'+(index+1),icon('book')+esc(p.pages[index].title)+' · '+esc(p.title),'soft')).join('')+'</div>':'')+
   grid(found)+(!users.length&&!found.length?(hidden?empty('Address unavailable','Explore another destination.',href('/','Discover','soft')):empty('No community results for “'+q.slice(0,86)+'”','Ask your model or make a site about it.',href('/ask/'+encode(q),'Ask AI','soft')+make(q))):'')
 }
 if(route==='ask')return '<div class="answer-web" aria-live="polite"></div>'
 const titles={all:'All destinations',saved:'Saved',following:'Following',games:'Games',sites:'Sites'}
 let list=route==='saved'?ps.filter(p=>state.saved.includes(p.id)):route==='following'?ps.filter(p=>state.following.includes(p.owner)):route==='all'?ps:ps.filter(p=>p.type+'s'===route)
 const tags=[...new Set(list.flatMap(p=>p.tags))].sort()
 const chosen=q&&tags.includes(q)?q:''
 if(chosen)list=list.filter(p=>p.tags.includes(q))
 const choices=tags.length?'<select id="topics" class="pick-web" aria-label="Filter by tag"><option value="">All topics</option>'+tags.map(t=>'<option '+(chosen===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>':''
 return heading(titles[route]||'Discover',choices)+(list.length?grid(list):empty(route==='saved'?'Nothing bookmarked yet':'No destinations yet','Follow a creator or save places to visit later.',href('/','Discover','soft')))
}
function mine(){
 return wrapper(libraryIntro({state,icon},cmd)+
  (!state.me?'':state.mine.length?state.mine.slice().sort((a,b)=>b.updatedAt-a.updatedAt).map(d=>{
    const p=find(state.projects,d.id),last=d.last,stats=p?.stats
    const status=d.quarantined?'Restricted':last?.status==='pending'?'In review':last?.status==='changes'?'Needs changes':last?.status==='rejected'?'Rejected':p?'Published':last?.status==='withdrawn'?'Withdrawn':'Draft'
    return '<article class="library-item"><a href="#/private/'+d.id+'" class="small-cover" aria-label="Open private copy">'+cover(d.draft.cover)+'</a><div><div class="small-web">'+status+' · Updated '+date(d.updatedAt)+'</div><h3>'+esc(d.draft.title)+'</h3>'+
     (last?.reason?'<p>'+esc(last.reason)+'</p>':'')+
     (p?'<div class="small-web">'+stats.visits+' visits · '+stats.saves+' saves · '+stats.impressions+' impressions · '+(p.spotlight?'In spotlight':p.promote?'Discovery on':'Promotion off')+'</div>':'')+
     '<div class="web-act">'+href('/private/'+d.id,icon('play')+'Open','soft')+href('/edit/'+d.id,icon('change')+'Edit','soft')+
     (state.personal?cmd('share-project','Share online','globe','blue','',d.id):'')+(p?href(url(p),'View live','soft')+(p.promote?cmd('nominate','Nominate for spotlight','','soft','',d.id):''):'')+
     (p||last?.status==='pending'?cmd('withdraw','Withdraw','','soft','',d.id):'')+
     (['changes','rejected','quarantined'].includes(last?.status)?cmd('appeal','Appeal','','soft','',last.id):'')+'</div>'+
     (d.history.length?'<details><summary>Release history</summary>'+d.history.map(v=>'<div class="web-head"><span>'+esc(v.content.title)+' · '+date(v.createdAt)+' · '+esc(v.status)+'</span>'+href('/edit/'+d.id+'/'+v.id,'Restore as draft','text-link')+'</div>').join('')+'</details>':'')+
     '</div></article>'
  }).join(''):empty('Your first project starts here','Make a game from a prompt or build a site page by page.',href('/make','Open studio','blue'))),'inner-web')
}
function doAsk(q){
 const {hits}=matchSearch(state.projects,state.people,q)
 const selection=parts[1]&&state.projects.find(p=>p.slug===parts[1])
 const evidence=selection?[selection]:hits.filter(h=>h.score>=8||q.toLowerCase().includes(h.p.title.toLowerCase())).slice(0,6).map(h=>h.p)
 const box=main.querySelector('.answer-web')
 const builtin=evidence.length?'<h3>Related places on Othernet</h3>'+evidence.map(p=>'<p>'+href(url(p),esc(p.title),'text-link')+' by '+byline(p)+' · '+esc(p.description)+'</p>').join(''):''
 const cfg=webWriter()
 const choose=cfg.provider==='offline'||cfg.provider==='go'
 const mode=barIntent(q,{mode:'new'})==='imagine'?'imagine':'ask'
 box.innerHTML='<h2>'+esc(selection?'Ask about '+selection.title:mode==='imagine'?'Imagine a story':'Ask your model')+'</h2>'+
  '<p class="answer-text">'+(mode==='imagine'?'Fiction':'General knowledge · No live web search')+'</p><div class="web-act">'+
  (choose?cmd('models',cfg.provider==='go'?'Choose a writing model · Go is for Studio':'Choose a model','models'):cmd('askai','Ask '+esc(cfg.model),'ask','blue'))+'</div>'+builtin
 let controller
 box.querySelector('[data-cmd=askai]')?.addEventListener('click',async e=>{
   const b=e.currentTarget,answer=box.querySelector('.answer-text'),label=b.innerHTML,previous=answer.textContent
   if(controller)return controller.abort()
   try{
    controller=new AbortController()
    b.textContent='Stop'
    answer.textContent='Asking '+cfg.model+'…'
    const a=await promptModel({models:webModels,...questionTask(q,mode,selection),request,sheet,api,purpose:'question',signal:controller.signal})
    answer.textContent=previous+'\n\n'+a
    b.remove()
   }catch(err){answer.textContent=controller.signal.aborted||err.message==='Generation canceled.'?previous:err.message}
   finally{controller=null;b.innerHTML=label}
 })
}
function unavailable(){
 return wrapper(empty('This place is unavailable','It may have been withdrawn or put on hold. You can still explore other places.',href('/','Discover','blue')),'inner-web')
}
function viewProject(p,ctx,{onError,visit,navigate,onContext}){
 const related=p.links.map(slug=>state.projects.find(t=>t.slug===slug)).filter(Boolean)
 const linksIn=state.projects.filter(t=>t.links.includes(p.slug))
 const own=p.owner===state.me?.id
 const parent=find(state.projects,p.source?.id)
 const credit=p.source?'Remixed from '+(parent?href(url(parent),esc(parent.title),'text-link'):'a release by @'+esc(p.source.handle))+' · Version '+esc(p.source.release.slice(0,7)):''
 const change=own?href('/edit/'+p.id,'Edit','soft'):p.remix?href('/remix/'+p.id,icon('fork')+'Remix','soft'):''
 const index=Number(parts[1])-1
 const start=state.progress[p.id]
 currentPage=p.pages[index]?index:start?.page||0
 const details='<p class="intro-web">'+esc(p.description)+'</p><div class="web-act mini-tags">'+p.tags.map(t=>href('/'+p.type+'s/'+encode(t),'#'+esc(t),'text-link')).join('')+'</div>'+
 (credit?'<p>'+credit+'</p>':'')+
 (p.credits.length?'<p>Contributors · '+p.credits.map(u=>'@'+esc(u)).join(', ')+'</p>':'')
 const extra='<div class="bridge-web">'+[["Follow a link",related],["Links here",linksIn]].map(([label,ps])=>'<div><h3>'+label+'</h3>'+(ps.length?ps.map(item=>href(url(item),esc(item.title)+icon('arrow'),'text-link')).join(''):'<small>No active links</small>')+'</div>').join('')+'</div>'+
 '<div id="discussion"></div>'
   main.innerHTML='<div id="playing" data-project="'+p.id+'"><div id="play-web"></div>'+
    '<button class="world-button" popovertarget="site-info" aria-label="Othernet menu" title="Othernet menu"><img src="/globe.svg" alt=""></button></div>'+
    '<aside id="site-info" popover aria-label="About this website">'+
    '<div class="web-head">'+cmd('back','','back','round','Exit website')+'<h1>'+esc(p.title)+'</h1><button class="round" popovertarget="site-info" aria-label="Close menu">'+icon('close')+'</button></div>'+
    '<div class="site-source">'+byline(p)+' · '+esc(p.slug)+'.echo<br><span id="position-web"></span></div>'+
    '<div class="web-act">'+href('/discover',icon('compass')+'Discover','soft')+saveBtn(p,true)+change+
    (p.type==='game'?cmd('restart','Restart','refresh')+(p.sourceCode?'':cmd('pause','Pause','pause')):'')+
    cmd('ask','Ask','ask','soft','',p.id)+cmd('share','Share','chain')+cmd('report','Report','flag','soft','Report this project',p.id)+'</div>'+
    details+extra+'</aside>'

 const holder=$('play-web'),pos=$('position-web')
 const position=i=>{currentPage=i;pos.textContent=p.type==='game'?'Game · '+p.title:'Page '+(i+1)+' of '+p.pages.length+' · '+p.pages[i]?.title}
 position(currentPage)
 let visited=false,ok=true,age=0,past=Date.now(),checking=false,persistent
 const from=sourceProject
 const qualify=()=>{
  if(visited||!state.me)return
  visited=true
  api('visit',{id:p.id,release:p.release,from}).catch(()=>{})
 }
 const save=data=>{
  if(state.me&&ok)api('progress',{id:p.id,release:p.release,data}).catch(e=>{if(ok)toast(e.message)})
 }
 activePlayer=mountPlayer(holder,{project:p,playerUrl:state.playerUrl,page:currentPage,progress:start,
  onMenu:onContext,onError,onNavigate:navigate,
  onEscape:()=>{if(pop.matches(':popover-open'))closeMenu();else $('site-info').togglePopover()},
  onVote:state.me?(page,choice)=>api('poll',{id:p.id,release:p.release,page,choice}):undefined,
  onInvite:()=>{
    if(!state.me)return auth()
    document.body.classList.remove('theater')
    $('site-info').showPopover()
    $('discussion').querySelector('[data-pe="tab"][data-id="ideas"]')?.click()
    $('discussion').scrollIntoView({block:'start'})
    $('discussion').querySelector('textarea')?.focus()
  },
  onLink:slug=>{qualify();sourceProject=p.id;visit(slug)},onPage:position,
  onProgress:d=>{if(d.best||d.level||d.polls)qualify();save(d)}})
 activePlayer.reset=()=>{save(null);activePlayer.restart()}
 const watcher=setInterval(()=>{
  if(!document.hidden)age+=Math.min(Date.now()-past,2000)
  past=Date.now()
  if(age>=20000)qualify()
 },1000)
 const check=async()=>{
  if(checking)return
  checking=true
  try{
   await api('release',{id:p.id,release:p.release})
  }catch{
   if(ok){cleanup?.();main.innerHTML=unavailable()}
  }finally{checking=false}
 }
 persistent=setInterval(check,15000)
 document.addEventListener('visibilitychange',check)
 const discussion=mountDiscussion(makeContext($('discussion')),p)
 const follow=e=>{
  if(e.target.closest('.bridge-web a')){qualify();sourceProject=p.id}
 }
 main.addEventListener('click',follow)
 return ()=>{
   if(!ok)return
   ok=false;clearInterval(watcher);clearInterval(persistent)
   document.removeEventListener('visibilitychange',check)
   main.removeEventListener('click',follow)
   activePlayer?.destroy();activePlayer=null
   if(typeof discussion==='function')discussion()
   document.body.classList.remove('theater','on-site')
   searchTerm=''
 }
}
function impressions(){
 if(!state.me)return
 const timers=new Map()
 const observer=new IntersectionObserver(entries=>{
  for(const item of entries){
   const node=item.target
   clearTimeout(timers.get(node))
   if(item.intersectionRatio>=.5)timers.set(node,setTimeout(()=>{
     if(!document.hidden){api('impression',{id:node.dataset.project}).catch(()=>{});observer.unobserve(node)}
   },1000))
  }
 },{threshold:[.5]})
 main.querySelectorAll('[data-project]').forEach(n=>observer.observe(n))
 return ()=>{observer.disconnect();timers.forEach(clearTimeout)}
}
async function render(snapshot){
 const run=++cycle
 closeMenu()
 cleanup?.();cleanup=null
 const hash=location.hash.slice(1)
 if(hash&&hash[0]!=='/'){
  if(hash==='main'){main.focus();return}
  return location.replace('/port.html#'+hash)
 }
 ;[route,...parts]=hash.slice(1).split('/').map(x=>{try{return decodeURIComponent(x)}catch{return ''}})
 const openModels=route==='models'
 const openDownloads=route==='download'
 if(openModels||openDownloads)route=''
 try{
  const snap=snapshot??stateFor(await api('state'))
  if(run!==cycle)return
  if(userKey!==snap.me?.id)usage=[]
  state=snap;userKey=state.me?.id
  models.setContext({userId:userKey,handle:state.me?.handle,shared:state.shared,localAI:state.localAI,deviceKeys:state.deviceKeys})
  top()
  const ctx=makeContext(main)
  main.innerHTML=''
  document.title='Othernet'+(route?' · '+route[0].toUpperCase()+route.slice(1):' · Discover')
  let teardown
  if(route==='receive'){
    teardown=mountReceive(ctx)
  }else if(state.locked&&!['rules','inbox'].includes(route)){
    main.innerHTML=wrapper(state.me?empty('Account restricted','Check Inbox for next steps.',href('/inbox','View inbox','blue')):empty('Welcome to Othernet','This shared web is open to invited members.',cmd('auth','Sign in','','blue')))
  }else if(!state.me&&['admin','inbox','edit','private','saved','following'].includes(route)){
    main.innerHTML=wrapper(empty('Sign in to continue','This page belongs to your Othernet account.',cmd('auth','Sign in','','blue')+(state.setup&&route==='admin'?cmd('operator','Admin setup','','soft'):'')))
  }else if(route==='admin'){
    if(!isStaff())main.innerHTML=unavailable()
    else teardown=mountAdmin(ctx)
  }else if(route==='inbox')teardown=mountInbox(ctx)
  else if(route==='u')teardown=mountProfile(ctx,parts[0])
  else if(route==='rules')teardown=mountRules(ctx)
  else if(['','make','go','tab','find'].includes(route)&&!(route==='make'&&parts[1])){
    teardown=mountBrowser(ctx,{route,parts})
  }else if(route==='private'||route==='edit'&&find(state.mine,parts[0])?.draft?.sourceCode){
    const entry=find(state.mine,parts[0])
    if(entry)teardown=mountBrowser(ctx,{route,parts,entry,...(entry.draft.sourceCode?{}:{attach:callbacks=>privateView(ctx,entry,callbacks)})})
    else main.innerHTML=unavailable()
  }else if(['templates','edit','make','layout-remix'].includes(route)){
    const {mountStudio}=await import('./studio.mjs')
    if(run!==cycle)return
    const source=route==='layout-remix'&&find(state.projects,parts[0])
    if(route==='edit'&&!find(state.mine,parts[0])||route==='layout-remix'&&(!source?.remix||source.hasSource))main.innerHTML=unavailable()
    else teardown=await mountStudio(ctx,{id:route==='edit'?parts[0]:undefined,source:source?.id,query:route==='edit'?parts[2]:parts[0],template:parts[1],revision:route==='edit'?parts[1]:undefined})
  }else if(route==='mine')main.innerHTML=mine()
  else if(route==='p'||route==='remix'){
    let p=state.projects.find(p=>route==='p'?p.slug===parts[0]:p.id===parts[0]&&p.remix)
    if(p?.hasSource)p=(await api('release',{id:p.id,release:p.release})).project
    if(run!==cycle)return
    if(!p)main.innerHTML=unavailable()
    else teardown=mountBrowser(ctx,{route,parts,page:p,attach:callbacks=>viewProject(p,ctx,callbacks)})
  }else if(['discover','search','ask','sites','games','following','saved','all'].includes(route)){
    main.innerHTML=wrapper(searchBar(route==='ask'?'ask':'search',['ask','search'].includes(route)?parts[0]:'')+(route==='discover'?home():browse()),'front-web')
    if(route==='ask')doAsk(parts[0]||'')
    if(route==='discover')teardown=impressions()
    if($('topics'))$('topics').onchange=e=>go('/'+route+'/'+encode(e.target.value))
  }else main.innerHTML=unavailable()
  if(run!==cycle)return
  sourceProject=''
  cleanup=typeof teardown==='function'?teardown:()=>teardown?.destroy?.()
  if(openDownloads){
    history.replaceState(null,'','#/')
    downloads()
  }else if(openModels&&!state.locked){
    history.replaceState(null,'','#/')
    showModels()
  }
  if(historyKey!==location.hash)window.scrollTo(0,scrollAt.get(location.hash)||0)
  historyKey=location.hash
 }catch(e){
   if(run!==cycle)return
   main.innerHTML=wrapper(empty('Couldn’t open this page',e.message,cmd('retry','Try again','','blue')))
   console.error(e)
 }
}

function actions(node,p,x,y,quoted){
 if(!p)return
 const selection=quoted??(window.getSelection()?.toString()?.trim().slice(0,400)||'')
 searchTerm=selection
 openMenu(node,'<b>'+esc(p.title)+'</b>'+href(url(p),icon(p.type==='site'?'globe':'play')+'Open')+
 cmd('ask',selection?'Ask about selection':'Ask about this','ask','soft','',p.id)+
 (state.me?.id===p.owner?href('/edit/'+p.id,icon('change')+'Edit project'):p.remix?href('/remix/'+p.id,icon('fork')+'Remix this project'):'')+
 href('/make/'+encode(selection),icon('plus')+'Make a new place')+saveBtn(p,true)+href('/u/'+encode(p.owner),icon('user')+'View creator')+
 cmd('report','Report','flag','soft','',p.id),x,y)
}
async function dispatch(b){
 const command=b.dataset.cmd,id=b.dataset.key,p=find(state.projects,id)
 const ctx=makeContext(main)
 closeMenu()
 switch(command){
 case 'downloads':return downloads()
 case 'actions':return actions(b,p)
 case 'account':return account(b)
 case 'devices':return manageDevices()
 case 'auth':return auth()
 case 'join':return auth('join')
 case 'community':return communitySettings(ctx)
 case 'copy-address':{
   try{await navigator.clipboard.writeText(location.origin);toast('Community address copied. Use it in Share online on your own computer.')}
   catch{await sheet('Community address','<label>Use this in Share online<input readonly value="'+esc(location.origin)+'"></label>','Done')}
   return
 }
 case 'import-project':return importProject(ctx)
 case 'share-project':{
  const entry=find(state.mine,id)
  if(entry&&state.personal)return shareProject(ctx,entry)
  return
 }
 case 'operator':return auth('operator')
 case 'logout':
  await api('logout')
  tabWriters.clear()
  for(const key of Object.keys(sessionStorage))if(key.startsWith('othernet:work:')||key.startsWith('othernet.'))sessionStorage.removeItem(key)
  location.replace(location.pathname)
  if(!location.hash)location.reload()
  return
 case 'mode':return openMenu(b,['search','ask','make','change'].map(m=>cmd('choose',m[0].toUpperCase()+m.slice(1),m==='make'?'plus':m,'soft','',m)).join(''))
 case 'choose':{
   const q=$('address').value
   main.querySelector('.bar-area').outerHTML=searchBar(id,q)
   $('address').focus();$('address').select();return
 }
 case 'stop':
  if(await sheet('Stop Othernet?','<p>This closes the server for all local users and clears session keys. Drafts and the shared catalog stay on disk.</p>','Stop server')){
   await request('/api/stop',{confirm:true});cleanup?.()
   document.body.innerHTML=empty('Othernet is stopped','Run the Othernet launcher again to return.')
  }
  return
 case 'help':return sheet('Explore Othernet','<p>Type a topic and press Enter to search with AI. Your model writes a list of links. Click a result to build its site, then follow links to create more pages. Each search and each new page uses your model connection. An invented address opens directly. Imagine creates one fictional site.</p><p>Choose Ask for a short answer or Change to edit the current page. Right-click a passage to ask about it or change it. Choose a saved connection for this tab or open Models to update your defaults.</p><p>Use the menu to reach recent pages, the community directory, the layout editor or your private library. Share online sends only your chosen copy. Public releases need staff review.</p>','Got it')
 case 'models':return showModels()
 case 'trail':main.querySelector('.trail').outerHTML=trailBlock(chooseTrail(catalog(state.projects).regular,++trailIndex));return
 case 'window':$('crowd').innerHTML=crowd(+id);cleanup?.();cleanup=impressions();return
 case 'why':return sheet('Spotlight pick','<p>'+esc(p.spotlight)+'</p><p>Have a project to share? Nominate a published creation in My projects.</p>','Done')
 case 'surprise':{
   const eligible=state.projects.filter(x=>x.promote&&x.owner!==state.me?.id)
   if(!eligible.length)return toast('No places available in discovery.')
   let recent=[]
   try{recent=JSON.parse(sessionStorage.getItem('othernet.recent')||'[]')}catch{}
   const unvisited=eligible.filter(x=>!recent.includes(x.id))
   const pool=unvisited.length?unvisited:eligible
   const selected=pool[Math.floor(Math.random()*pool.length)]
   sessionStorage.setItem('othernet.recent',JSON.stringify([...recent,selected.id].slice(-8)))
   return go(url(selected))
 }
 case 'ask':{
  const q=await sheet('Ask about '+p.title,'<label>Private question<textarea rows="3" required autofocus name="q" maxlength="800">'+esc(searchTerm?'What does “'+searchTerm+'” mean?':'What can I do here?')+'</textarea></label>','Ask')
  if(q)return go('/ask/'+encode(q.q)+'/'+p.slug)
  return
 }
 case 'bookmark':{
  if(!state.me)return auth()
  await api('bookmark',{id})
  await ctx.refresh()
  const on=state.saved.includes(id)
  for(const target of main.querySelectorAll('[data-cmd=bookmark]'))if(target.dataset.key===id)target.outerHTML=saveBtn(p,true)
  if(route==='saved')await render()
  return toast(on?'Added to Saved':'Bookmark removed')
 }
 case 'pause':return activePlayer?.pause()
 case 'restart':return activePlayer?.reset()
 case 'expand':document.body.classList.toggle('theater');return
 case 'share':{
  const here=location.origin+'/#/p/'+encode(route==='remix'?find(state.projects,parts[0])?.slug:parts[0])+(currentPage?'/'+(currentPage+1):'')
  try{await navigator.clipboard.writeText(here);toast(state.shared?'Link copied.':'Local link copied. Open it on this computer.')}
  catch{await sheet('Share this project','<label>Project link<input readonly value="'+esc(here)+'"></label>','Done')}
  return
 }
 case 'back':return previousHash?history.back():go('/')
 case 'report':return openReport(ctx,'project',id,p&&route==='p'?p.pages[currentPage]?.title:'')
 case 'appeal':return openAppeal(ctx,id)
 case 'nominate':return openNomination(ctx,id)
 case 'withdraw':{
  if(await sheet('Withdraw this project?','<p>The link and all current submissions will close. Your private working copy will remain.</p>','Withdraw')){
   await api('withdraw',{id});await render()
  }
  return
 }
 case 'retry':return render()
 }
}
let previousHash=''
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cmd]')
 if(b){e.preventDefault();dispatch(b).catch(e=>toast(e.message))}
 if(e.target.closest('.jump')){e.preventDefault();main.focus()}
 if(e.target.closest('a[href^="#/"]'))closeMenu()
})
document.addEventListener('contextmenu',e=>{
 const card=e.target.closest('[data-project]')
 if(!card)return
 e.preventDefault();actions(card,find(state.projects,card.dataset.project),e.clientX,e.clientY)
})
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return
 if(e.key==='Escape')document.body.classList.remove('theater')
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey){
  e.preventDefault()
  if($('address')){$('address').focus();$('address').select()}
  else go('/search/')
 }
 if(e.key==='F10'&&e.shiftKey){
  const card=e.target.closest('[data-project]')
  if(card){e.preventDefault();actions(e.target,find(state.projects,card.dataset.project))}
 }
})
document.addEventListener('submit',async e=>{
 if(e.target.id!=='search-web')return
 e.preventDefault()
 const q=$('address').value.trim()
 const [slug,path]=q.toLowerCase().split('/')
 const match=state.projects.find(p=>p.slug+'.echo'===slug)
 if(selectedMode==='search'&&match){
   const hit=matchSearch(state.projects,[],q).hits[0]
   if(hit)return go(url(match)+(path?'/'+(hit.index+1):''))
 }
 if(selectedMode==='change'){
   if(match&&match.owner===state.me?.id)return go('/edit/'+match.id)
   if(match&&match.remix)return go('/remix/'+match.id)
   if(!q)return go('/mine')
   const options=[...state.mine.map(d=>['edit/'+d.id,'Edit · '+d.draft.title]),...state.projects.filter(p=>p.remix&&p.owner!==state.me?.id).map(p=>['remix/'+p.id,'Remix · '+p.title])]
   if(!options.length)return toast('Choose an editable project or start a new one with Make.')
   const c=await sheet('Where should this change go?','<p>'+esc(q)+'</p><label>Project<select name="target">'+options.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('')+'</select></label>','Open editor')
   if(c)go('/'+c.target+'//'+encode(q))
   return
 }
 if(!q&&selectedMode==='search')return go('/all')
 if(!q&&selectedMode==='ask'){return $('address').focus()}
 go('/'+selectedMode+'/'+encode(q))
})
history.scrollRestoration='manual'
window.addEventListener('hashchange',e=>{
 previousHash=new URL(e.oldURL).hash||'#/'
 scrollAt.set(previousHash,window.scrollY)
 render()
})
window.addEventListener('pageshow',e=>{if(e.persisted)render()})
let refreshing=false
async function checkUpdates(){
 if(!state||refreshing||signingIn||document.hidden)return
 const version=cycle
 refreshing=true
 try{
  const {revision,userId}=await api('revision')
  if(signingIn||version!==cycle||revision===state.revision&&(userId===undefined||userId===(userKey||'')))return
  const s=await api('state',{background:true})
  if(signingIn||version!==cycle)return
  if(s.me?.id!==userKey){
   if(s.me||!userKey)return location.reload()
   const pending=cleanup?.pending?.()
   await render(stateFor(s))
   if(cycle===version+1&&pending&&cleanup){
    if(cleanup.expired)cleanup.expired(pending)
    else cleanup.pending=()=>pending // The private page now shows only a sign-in gate.
   }
   else toast('Your session ended. Sign in again to use your account.')
   return
  }
  if(s.me?.role!==state.me?.role||s.me?.status!==state.me?.status)return render(stateFor(s))
  if(['','go','tab','find','make','templates','layout-remix','remix','edit','admin','receive','private'].includes(route))return
  const updated=stateFor(s)
  const signature=a=>JSON.stringify([a.projects.map(p=>[p.release,p.spotlight]),a.people.map(u=>[u.id,u.bio]),a.comments.map(v=>v.id),
    a.mine.map(m=>[m.id,m.live,m.quarantined,m.last?.status]),a.items.map(i=>[i.id,i.status]),a.notifications.map(n=>[n.id,n.read])])
  if(signature(updated)===signature(state)){state.revision=revision;return}
  if(route==='p'&&find(updated.projects,main.querySelector('[data-project]')?.dataset.project)?.release===state.projects.find(p=>p.slug===parts[0])?.release&&
      state.comments.every(c=>updated.comments.some(d=>d.id===c.id)))return
  if(document.querySelector('dialog[open]'))return
  const before=$('address')?.value
  const mode=selectedMode
  const inbox=route==='inbox'&&main.querySelector('[data-pe="tab"][aria-pressed="true"]')?.dataset.id
  await render(updated)
  if(inbox==='review')main.querySelector('[data-pe="tab"][data-id="review"]')?.click()
  if(before!==undefined&&main.querySelector('.bar-area'))main.querySelector('.bar-area').outerHTML=searchBar(mode,before)
 }catch{}finally{refreshing=false}
}
window.addEventListener('focus',checkUpdates)
document.addEventListener('visibilitychange',checkUpdates)
setInterval(checkUpdates,12000)
render()
