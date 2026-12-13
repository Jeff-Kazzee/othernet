import {mountPlayer} from './studio-bridge.mjs'
import {cleanDraft,makeDraft,slugify} from './studio-schema.mjs'
import {esc} from './people-ui.mjs'
import {pageTask,readPage,navigationTask,topicTask,resultTask,pageReply} from './page-model.mjs'
import {searchTask} from './search-index.mjs'
import {loadSearch,rememberSearch,mountFinder} from './elsewhere.mjs'
import {ensureTopicLinks} from './topic-links.mjs'
import {barIntent,invalidAddress,questionTask} from './questions.mjs'
import {parseAddress,addressFor,findDestination,topicAddress} from './addresses.mjs'
import {worlds,findWorld,editWorld} from './worlds.mjs'

// A tab's local revisions and prompt trail are separate from the public project.
const liveTabs=new Map()
const tabKey=id=>'othernet.tab.'+id
function remember(tab){
 liveTabs.set(tab.id,tab)
 try{sessionStorage.setItem(tabKey(tab.id),JSON.stringify(tab));return true}catch{return false}
}
function recover(id,user){
 let item=liveTabs.get(id)
 try{item??=JSON.parse(sessionStorage.getItem(tabKey(id)))}catch{}
 return item&&(!item.owner||item.owner===user)&&item.id===id?item:null
}
function myTabs(user){
 const ids=new Set(liveTabs.keys())
 try{for(const k of Object.keys(sessionStorage))if(k.startsWith(tabKey('')))ids.add(k.slice(tabKey('').length))}catch{}
 return [...ids].map(id=>recover(id,user)).filter(t=>t?.entries?.[t.index]).sort((a,b)=>b.when-a.when)
}
const current=t=>t.entries[t.index].draft
const worldDraft=w=>makeDraft({...w,remix:true,template:w.type==='game'?'arcade':'zine',pages:[{title:w.title,body:w.description}]})
const worldPath=w=>'/go/'+w.slug
const home=worlds.find(w=>w.slug==='afterglow')||worlds[0]
const short=(s,n=68)=>s.length>n?s.slice(0,n-1)+'…':s

export function mountBrowser(ctx,{route,parts,page,entry,attach}){
 const {root,state,api,go,icon,sheet,toast}=ctx
 const me=state.me?.id
 const finding=route==='find'
 const record=finding&&parts[0]?loadSearch(me,parts[0]):null
 let finder,retryTarget,recovery
 const world=route==='go'?worlds.find(w=>w.slug===parts[0]):undefined
 let tab=route==='tab'?recover(parts[0],me):null
 const expired=(route==='tab'&&!tab)||(route==='go'&&!world)
 const restoring=route==='edit'&&parts[1]&&entry?.history.find(r=>r.id===parts[1])
 const original=world||home
 let draft=finding?{title:record?short(record.query,60)+' · Elsewhere':'Elsewhere',address:'https://elsewhere.search/',slug:'elsewhere'}:
  page||restoring?.content||entry?.draft||(tab?current(tab):worldDraft(original))
 let disposed=false,busy=false,controller,player,hadError='',detach,elapsed
 const canEdit=!finding&&!!(!page||page.remix||page.owner===me)
 const defaultMode=route==='make'?'new':'search'
 let mode=defaultMode,explicitMode=route==='make',aboutPage=false
 const intent=q=>barIntent(q,{mode,canEdit,explicitMode})
 function resetMode(){
  mode=defaultMode
  explicitMode=false
  aboutPage=false
 }
 const link=(path,name,ic)=>'<a href="#'+esc(path)+'">'+icon(ic)+esc(name)+'</a>'
 const btn=(id,name,ic,cls='',label='')=>'<button type="button" class="'+cls+'" data-live="'+id+'" title="'+esc(name)+'" aria-label="'+esc(name)+'">'+(ic?icon(ic):'')+(label?'<span>'+esc(label)+'</span>':'')+'</button>'
 const item=(id,name,ic)=>btn(id,name,ic,'',name)
 const choices=()=>[['search','Search Elsewhere with AI','search'],...(canEdit?[['edit','Change this page','change']]:[]),['new','Make a new site or game','plus'],['imagine','Create a fictional website','dice'],['ask',aboutPage?'Ask about '+draft.title:'Get a short answer without leaving this page','ask']]
 const tabUrl=t=>'/tab/'+t.id
 function destinations(){
  const list=[
   ...myTabs(me).filter(t=>!t.projectId||t.id===tab?.id).map(t=>({...current(t),url:tabUrl(t)})),
   ...state.mine.map(m=>({...m.draft,url:'/private/'+m.id})),
   ...worlds.map(w=>({...w,url:worldPath(w)})),
   ...state.projects.map(p=>({...p,url:'/p/'+p.slug}))
  ]
  return list
 }
 let visits=destinations()
 const resolve=slug=>visits.find(d=>d.slug===slug)
 function visit(slug){navigate(slug+'.echo','')}
 function navigate(href,label){
  if(disposed||busy)return
  const target=parseAddress(href,addressFor(draft)?.url)
  if(!target)return status('That address cannot be opened. Use a fictional web address without credentials.')
  if(target.host==='elsewhere.search')return go('/find')
  const hit=findDestination(target,visits)
  if(hit)return go(hit.url)
  mode='new';input.value=target.display
  run(false,{target,from:draft,label})
 }
 function displayName(){return addressFor(draft)?.display||draft.slug+'.echo'}
 function onError(msg){
  if(disposed||busy)return
  hadError=String(msg).slice(0,260)
  status('This page hit an error. '+hadError,'fix','Fix with a prompt')
 }
 const toolbar=document.createElement('div')
 toolbar.id='netbar'
 toolbar.innerHTML='<div class="net-controls"><a class="net-home" href="#/" aria-label="Othernet home" title="Othernet home"><img width="28" height="28" src="/globe.svg" alt=""></a>'+
  btn('back','Back','back','net-back')+btn('forward','Forward','back','net-forward')+btn('reload','Reload this page','refresh','net-reload')+
  btn('next','Surprise me','dice','net-next')+'</div>'+
  '<form class="net-address" autocomplete="off"><button id="net-host" type="button" data-live="host" title="Current address"></button>'+
  '<input id="address" maxlength="2000" spellcheck="false" autocapitalize="off" aria-label="Type an idea, question, change or address">'+
  '<button class="net-send" aria-label="Go" title="Go">'+icon('arrow')+'</button><div id="net-options" hidden></div></form>'+
  '<div class="net-controls"><button type="button" id="net-ai" data-cmd="models"></button>'+
  btn('undo','Undo last change','rewind','net-undo')+
  btn('save','Save a private copy','book','net-save','Save')+
  ctx.windowsDownload()+
  btn('menu','Othernet menu','menu','net-menu')+'</div>'+
  '<div role="status" class="net-status" hidden></div><section id="net-answer" aria-label="Model answer" tabindex="-1" hidden></section>'
 const $=s=>toolbar.querySelector(s),input=$('#address'),options=$('#net-options'),form=$('form')
 const answer=$('#net-answer')
 function closeAnswer(){
  answer.hidden=true
  answer.replaceChildren()
 }
 function showAnswer(question,text,kind){
  status()
  const label=kind==='imagine'?'Fiction':kind==='ask'?'General knowledge · No live web search':'Model reply · Page unchanged'
  answer.innerHTML='<div class="net-answer-heading"><strong>'+esc(label)+'</strong>'+btn('close-answer','Close answer','close')+'</div>'+
   '<h2>'+esc(question)+'</h2><p>'+esc(text)+'</p><small>'+esc(ctx.writer().label)+'</small>'
  answer.hidden=false
  answer.scrollTop=0
  answer.focus({preventScroll:true})
 }
 answer.onkeydown=e=>{if(e.key==='Escape')closeAnswer()}
 const restoreBar=document.createElement('button')
 restoreBar.id='net-show';restoreBar.title='Show address bar';restoreBar.setAttribute('aria-label',restoreBar.title)
 restoreBar.innerHTML='<img alt="" width="25" height="25" src="/globe.svg">'
 restoreBar.onclick=()=>document.body.classList.remove('net-hidden')
 function status(text='',action='',label='',detail=''){
  const el=$('.net-status')
  clearInterval(elapsed)
  el.hidden=!text
  const waiting=action==='stop'
  el.innerHTML=(waiting?'<i></i>':'')+'<span>'+esc(text)+(detail?'<small>'+esc(detail)+'</small>':'')+'</span>'+(waiting?'<time aria-hidden="true">0:00</time>':'')+
   (action?item(action,label,''):'')+(!waiting?btn('dismiss','Dismiss','close'):'')
  if(waiting){
   const started=Date.now(),time=el.querySelector('time')
   elapsed=setInterval(()=>{
    const seconds=Math.floor((Date.now()-started)/1000)
    time.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
   },1000)
  }
 }
 function modelChanged(){
  const writer=ctx.writer(),online=ctx.canGenerate()
  const name=online?writer.label:'Connect AI'
  $('#net-ai').innerHTML=icon('models')+'<span>'+esc(online?short(writer.model||name,22):name)+'</span>'
  $('#net-ai').title=name
  $('#net-ai').setAttribute('aria-label','Models · '+name)
  if(!options.hidden)suggest()
  if(online&&$('.net-status [data-live=connect]'))ready()
 }
 function ready(){
  status('Your prompt is ready.','retry','Continue',ctx.writer().label+' · Uses your provider account')
 }
 function header(){
  document.title=draft.title+' · Othernet'
  $('#net-host').textContent=displayName()
  $('#net-host').title=displayName()+' · Enter another address'
  $('.net-undo').hidden=!tab?.index
  $('.net-save').hidden=finding||!!(page&&!page.sourceCode)||!!(entry&&!draft.sourceCode)||route==='p'
  const saved=!!(tab?.projectId&&!tab.dirty||entry&&!restoring)
  $('.net-save span').textContent=saved?'Share':'Save'
  $('.net-save').title=saved?'Share this version':'Save a private copy'
  $('.net-save').setAttribute('aria-label',$('.net-save').title)
  input.placeholder=mode==='edit'?'Change this page…':mode==='search'?'Search Elsewhere or invent a URL…':mode==='ask'?'Ask a quick question…':mode==='imagine'?'Imagine a fictional site…':'Describe a site or game…'
  modelChanged()
 }
 function showMenu(node,markup,x,y){
  options.hidden=true
  const pop=ctx.openMenu(node,markup,x,y)
  pop.onclick=e=>{
   const b=e.target.closest('[data-live]')
   if(b){ctx.closeMenu();act(b.dataset.live,b)}
  }
 }
 function focusBar(nextMode,text='',context=false){
  if(busy)return
  aboutPage=context
  explicitMode=!!nextMode
  document.body.classList.remove('net-hidden')
  mode=nextMode||defaultMode;input.value=text;header();input.focus();input.select();suggest()
 }
 function suggest(){
  if(busy)return
  closeAnswer()
  const q=input.value.trim().toLowerCase()
  const matches=visits.filter(p=>p.slug!==draft.slug&&(!q||p.slug.includes(q.replace(/\.echo$/,''))||p.address?.toLowerCase().includes(q)||p.title.toLowerCase().includes(q))).slice(0,4)
  const target=parseAddress(q),known=target&&findDestination(target,visits)
  const active=target?'search':intent(q)
  const rows=choices().sort(([a],[b])=>Number(b===active)-Number(a===active))
  const hint=worlds.find(w=>draft.sourceCode===w.sourceCode)?.followup
  const writer=ctx.writer(),manual=writer.access==='plan'
  const directSearch=!target&&q&&['search','imagine'].includes(active)&&ctx.canGenerate()&&!manual
  const usage=writer.access==='oauth'?'Uses your ChatGPT plan':writer.provider==='go'?'Uses your Go plan':writer.access==='none'?'Sends your search to this endpoint':'API charges may apply'
  const connection=manual?'Manual handoff · Switch to a direct connection':ctx.canGenerate()?writer.label+(directSearch?' · '+usage:''):'Connect AI for any idea'
  const labels={edit:'Change',new:'Create',search:'Search',ask:'Ask',imagine:'Imagine'}
  options.innerHTML='<div class="net-modes">'+rows.map(([key,label,ic])=>btn('mode-'+key,label,ic,key===active?'current':'',labels[key])).join('')+'</div>'+
   '<div class="net-caption">'+esc(target?(known?'Go to ':'Invent ')+target.display:active==='edit'?'Change '+displayName():rows[0][1])+'<small>Enter ↵</small></div>'+
   (hint&&!q&&['new','edit','search'].includes(active)?item('example','Try offline · '+hint,'change'):'')+
   (matches.length?'<div class="net-caption">Go directly to</div>'+matches.map(w=>link(w.url,(addressFor(w)?.display||w.slug+'.echo')+'   ·   '+w.title,w.type==='game'?'game':'globe')).join(''):'')+
   '<button class="net-help" type="button" data-cmd="models">'+icon('models')+'<span>'+esc(connection)+'</span></button>'
  options.hidden=false
 }
 function onContext(x,y,selection=''){
  if(disposed||busy)return
  const quote=String(selection).trim().slice(0,250)
  showMenu(toolbar,'<b>'+esc(quote?short(quote,45):displayName())+'</b>'+
   (canEdit?item('change',quote?'Change this selection':'Change this page','change'):'')+
   item('new','Create a new page','plus')+item('next','Surprise me','dice')+
   (draft.sourceCode?item('source','View source','screen'):'')+
   item('ask-page',quote?'Ask about selection':'Ask about this page','ask')+(page?item('discussion','About & comments','heart'):'')+item('menu','More options','menu'),x,y)
  selectionText=quote
 }
 let selectionText=''
 function draw(){
  if(finding){
   finder=mountFinder(root.querySelector('#play-web'),{ctx,record,selected:parts[1],
    known:item=>findDestination(parseAddress(item.address),visits)?.url,
    search:value=>{
     if(busy)return
     resetMode();input.value=value;run(false,{search:true})
    },
    changed:()=>{if(!busy){input.value='';retryTarget=recovery=undefined;status()}},
    pick:item=>{
     if(busy)return
     const target=parseAddress(item.address)
     input.value=target.display
     run(false,{target,item})
    },stop:()=>controller?.abort()})
  }else if(!attach){
   player?.destroy()
   player=mountPlayer(root.querySelector('#play-web'),{project:draft,playerUrl:ctx.playerUrl,preview:true,onLink:visit,
    onNavigate:navigate,onMenu:onContext,onError,onEscape:()=>{if(!answer.hidden)closeAnswer();else if(!options.hidden)options.hidden=true;else focusBar()}})
  }
  header()
 }
 if(attach)detach=attach({visit,navigate,onError,onContext})
 else root.innerHTML='<div id="play-web"></div>'
 document.body.classList.add('net-open','on-site')
 root.append(toolbar,restoreBar)
 draw()
 root.addEventListener('modelchange',modelChanged)
 const outside=e=>{
  if(!form.contains(e.target))options.hidden=true
  if(!answer.hidden&&!answer.contains(e.target))closeAnswer()
 }
 document.addEventListener('pointerdown',outside)
 form.addEventListener('focusout',()=>setTimeout(()=>{if(!form.contains(document.activeElement))options.hidden=true},80))
 window.addEventListener('blur',hideSuggestions)
 function hideSuggestions(){options.hidden=true}
 input.addEventListener('focus',suggest)
 input.addEventListener('input',()=>{
  if(!busy){retryTarget=recovery=undefined;status()}
  suggest()
 })
 form.addEventListener('keydown',e=>{
  if(busy&&e.key==='Escape'){e.preventDefault();controller?.abort();return}
  if(e.key==='Escape'){options.hidden=true;resetMode();header();input.blur()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   const rows=[input,...options.querySelectorAll('a,button')]
   rows[(rows.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length].focus()
  }
 })
 form.onsubmit=e=>{e.preventDefault();run()}
 toolbar.onclick=e=>{
  const button=e.target.closest('[data-live]')
  if(button)act(button.dataset.live,button)
 }
 if(finding&&parts[0]&&!record)status('This search isn’t available in this tab. Start a new search.')
 else if(expired)status('That tab isn’t available here. You’re on '+home.slug+'.echo.')
 else if(route==='make'||parts[2]&&['remix','edit'].includes(route))focusBar(route==='make'?'new':'edit',(route==='make'?parts[0]:parts[2])||'')
 else if(tab?.message){toast(tab.message);delete tab.message;remember(tab)}

 function setBusy(value){
  busy=value
  finder?.setBusy(value)
  input.readOnly=value;$('.net-send').disabled=value
  toolbar.classList.toggle('working',value)
  if(value)options.hidden=true
 }
 async function persist(t){
  if(!me||!t.dirty)return
  const response=await api('save',{expectedOwner:me,id:t.projectId,rev:t.rev,draft:current(t),source:t.projectId?undefined:t.source,checkpoint:true})
  t.projectId=response.id;t.rev=response.rev;t.dirty=false;t.owner=me
  if(response.conflict)t.message='Edited elsewhere. Your changes are in a new copy.'
  remember(t)
 }
 async function commit(next,idea,editing,{restore,save=false}={}){
  let t=editing&&tab
  if(!t){
   const own=editing&&entry
   const earlier=editing&&draft.sourceCode&&!save
   t={id:crypto.randomUUID(),owner:me,entries:earlier?[{draft:cleanDraft(draft),prompt:'',label:'Original'}]:[],
    projectId:own?entry.id:undefined,rev:own?entry.rev:undefined,source:editing&&page&&page.owner!==me?page.id:undefined,
    sourceSlug:own?entry.sourceSlug:editing&&page&&page.owner!==me?page.slug:'',index:earlier?0:-1}
  }
  if(restore!==undefined)t.index=restore
  else if(!save||!t.entries.length){
   t.entries=t.entries.slice(0,t.index+1)
   t.entries.push({draft:next,prompt:idea,label:idea||'Source edit'})
   t.entries=t.entries.slice(-12);t.index=t.entries.length-1
  }
  t.when=Date.now();t.dirty=true
  const stored=remember(t)
  try{
   await persist(t)
   t.message||=me?'Saved privately':stored?'Kept in this tab · Save to keep a private copy':'Tab storage full · Save before you leave'
  }catch(e){t.message='Only in this tab. '+e.message}
  if(disposed)return
  remember(t)
  if(t!==tab){go(tabUrl(t));return}
  draft=current(t);resetMode();input.value='';hadError='';visits=destinations()
  status();draw()
  toast(t.message);delete t.message;remember(t)
 }
 function remixing(){return !!(page&&page.owner!==me)}
 function localHelp(editing){
  const hint=worlds.find(w=>draft.sourceCode===w.sourceCode)?.followup
  status(editing?'This change needs AI.'+(hint?' Offline, try “'+hint+'”.':''):'Connect a model to invent this page. Your idea will stay in the bar.','connect','Connect AI')
 }
 async function run(offline=false,clicked){
  if(busy||disposed)return
  const q=input.value.trim()
  if(!q){
   if(mode==='search')return go('/find')
   input.focus();suggest();return
  }
  recovery=undefined
  retryTarget=clicked&&{q,clicked}
  const address=clicked?.search?null:clicked?.target||parseAddress(q,/^\//.test(q)?addressFor(draft)?.url:undefined)
  if(address?.host==='elsewhere.search')return go('/find')
  if(!address&&invalidAddress(q)){options.hidden=true;return status('Use a fictional HTTP or HTTPS address without credentials.')}
  const known=address&&findDestination(address,visits)
  if(known)return go(known.url)
  if(address?.echo&&state.unavailable.includes(address.echo))return toast('This address is unavailable.')
  const action=clicked?.search?'search':address?'new':intent(q)
  const topic=action==='imagine'
  if(!address&&action==='new'){
   const exact=visits.find(d=>[d.title.toLowerCase(),d.slug].includes(q.toLowerCase()))
   if(exact)return go(exact.url)
  }
  const editing=action==='edit'&&canEdit
  const idea=address?'Invent a site at '+address.display.replace(/^www\./,''):q
  setBusy(true)
  controller=new AbortController()
  const {signal}=controller
  try{
   if(action==='search'){
    if(!ctx.canGenerate())return status('Choose a model to search Elsewhere.','connect','Connect AI')
    status('Searching Elsewhere…','stop','Stop','AI is finding sites for your search.')
    const raw=await ctx.generatePage({...searchTask(q),listing:true},signal)
    if(signal.aborted||disposed)return
    return go(rememberSearch(me,q,raw,visits))
   }
   if(action==='ask'){
    if(!ctx.canGenerate()||ctx.writer().provider==='go')return status('Choose a writing model to answer this question.','connect','Models')
    const task=questionTask(q,action,aboutPage?draft:null)
    status('Asking '+ctx.writer().label+'…','stop','Stop')
    const reply=await ctx.answerQuestion(task,signal)
    if(signal.aborted||disposed)return
    input.value='';resetMode();header()
    return showAnswer(task.screen,reply,action)
   }
   if(address?.echo){
    const fresh=await ctx.refresh()
    if(signal.aborted||disposed)return
    const hit=findDestination(address,fresh.projects.map(p=>({...p,url:'/p/'+p.slug})))
    if(hit)return go(hit.url)
    if(fresh.unavailable.includes(address.echo))return status('This address is unavailable.')
   }
   let next
   const base=editing?draft:undefined
   if(ctx.canGenerate()&&!offline){
    if(topic||address){
     status(address?'Loading '+short(address.display,48)+'…':'Building your site…','stop','Stop','New pages can take a minute or two.')
    }else status('Building with '+ctx.writer().label+'…','stop','Stop')
    const prior=editing&&tab?tab.entries.slice(0,tab.index+1).map(v=>v.prompt):[]
    const context=clicked?.from||(address?.host===addressFor(draft)?.host?draft:undefined)
    const task=clicked?.item?resultTask(record.query,clicked.item):address?navigationTask(address,context,clicked?.label):topic?topicTask(q,true):pageTask(idea,base,prior)
    const result=await ctx.generatePage(task,signal)
    if(signal.aborted||disposed)return
    const reply=pageReply(result)
    if(reply){
     if(topic||address)throw Error('The model sent text instead of a website. '+short(reply,180))
     return showAnswer(q,reply,'reply')
    }
    next=readPage(result,{base,idea,address:address?.slug,remix:editing&&remixing()})
   }else{
    await api('screen',{text:idea,purpose:'page'})
    if(disposed||signal.aborted)return
    const sample=!address&&!editing&&findWorld(q)
    const changed=editing&&draft.sourceCode&&editWorld(draft.sourceCode,q)
    if(sample)next=worldDraft({...sample,sourceCode:editWorld(sample.sourceCode,q)||sample.sourceCode})
    else if(changed&&changed!==draft.sourceCode)next=readPage(changed,{base,idea,remix:remixing()})
    else return localHelp(editing)
   }
   if(address)next.address=address.url
   if(!editing||!tab&&!entry){
    const originalSlug=next.slug
    for(let i=2;resolve(next.slug);i++)next.slug=slugify(originalSlug.slice(0,41)+'-'+i)
   }
   if(topic&&ctx.canGenerate()&&!offline)next.address=topicAddress(next.slug,visits).url
   if(next.address&&!editing&&next.type==='site'){
    const code=ensureTopicLinks(next.sourceCode,addressFor(next))
    if(code!==next.sourceCode)next=cleanDraft({...next,sourceCode:code})
   }
   status('Opening '+addressFor(next).display+'…')
   await commit(next,q,editing)
  }catch(e){
   if(!disposed){
    if(signal.aborted||e.message==='Generation canceled.')status()
    else if(e.code==='session')status(e.message,'signin','Sign in')
    else if(['credential','permission','limit'].includes(e.code))status(e.message,'connect','Edit connection')
    else status(e.message,'retry','Retry')
   }
  }finally{controller=null;setBusy(false)}
 }
 function menu(node){
  showMenu(node,'<b>'+esc(displayName())+'</b>'+
   (canEdit?item('change','Change this page','change'):'')+
   item('new','Make something new','plus')+item('next','Surprise me','dice')+
   ctx.windowsDownload()+
   (page?item('discussion','About & comments','heart'):'')+
   (page?.remix&&!page.sourceCode?link('/layout-remix/'+page.id,'Remix with layouts','fork'):'')+
   (entry&&!draft.sourceCode?link('/edit/'+entry.id,'Open layout editor','change'):'')+
   (draft.sourceCode&&canEdit?item('source','Edit source','screen'):'')+
   (draft.sourceCode?item('pause','Stop running page','stop'):'')+
   (tab||entry?.checkpoints.length?item('versions','Version history','history'):'')+
   (tab?.index?item('undo','Undo','rewind'):'')+(tab&&tab.index<tab.entries.length-1?item('redo','Redo','arrow'):'')+
   (draft.sourceCode&&canEdit?item('save','Save a private copy','book')+item('share',state.personal?'Share online':'Submit for review','globe'):'')+
   link('/find','Elsewhere search','search')+item('tabs','Recent pages','history')+link('/mine',state.personal?'My internet':'My projects','book')+
   link('/discover','Community directory','compass')+item('connect','Models','models')+item('usage','AI usage','history')+
   item('hide','Hide address bar','expand')+link('/templates','Layout editor','screen')+
   '<button data-cmd="account">'+icon('user')+(me?esc('@'+state.me.handle):'Account & settings')+'</button>')
 }
 function versionRows(){
  return [
   ...(tab?.entries||[]).map((v,i)=>({...v,index:i})).reverse(),
   ...(entry||state.mine.find(d=>d.id===tab?.projectId))?.checkpoints?.filter(c=>c.draft.sourceCode).map(c=>({...c,label:new Date(c.createdAt).toLocaleString()}))||[]
  ]
 }
 async function share(){
  if(!canEdit||!draft.sourceCode)return
  const sourceSlug=tab?.sourceSlug||entry?.sourceSlug||(remixing()?page.slug:'')
  const suggested=tab||entry?draft.slug:slugify(draft.slug.slice(0,40)+'-copy')
  if(state.personal)return ctx.shareProject({draft:{...draft,slug:suggested},sourceSlug})
  if(!state.me){toast('Sign in to submit this version.');return ctx.auth()}
  const projectId=tab?.projectId||entry?.id
  const locked=state.mine.find(d=>d.id===projectId)?.slug
  const checked=k=>draft[k]?' checked':''
  const saved=await sheet('Submit for review','<label>Title<input required maxlength="80" name="title" value="'+esc(draft.title)+'"></label>'+
   '<label>Address (.echo)<input required maxlength="48" name="slug" value="'+esc(locked||suggested)+'" '+(locked?'readonly':'')+'></label>'+
   '<label>Description<textarea required name="description" maxlength="300">'+esc(draft.description)+'</textarea></label>'+
   ['comments','remix','promote'].map((k,i)=>'<label class="tickline"><input type="checkbox" name="'+k+'"'+checked(k)+'> '+['Allow moderated comments','Allow credited remixes','Include in discovery'][i]+'</label>').join('')+
   '<details><summary>Review all source sent</summary><pre>'+esc(draft.sourceCode)+'</pre></details>'+
   '<label class="tickline"><input type="checkbox" name="rights" required> I have permission to share this page and its code publicly.</label>',
   'Submit for review',async raw=>{
    const copy=cleanDraft({...draft,title:raw.title,description:raw.description,slug:raw.slug,comments:!!raw.comments,remix:!!raw.remix,promote:!!raw.promote,
     pages:[{title:raw.title,body:raw.description}]})
    const t=tab||{entries:[{draft:copy}],index:0,source:remixing()?page.id:undefined,projectId,rev:entry?.rev}
    const data=await api('save',{expectedOwner:me,id:t.projectId,rev:t.rev,draft:copy,source:t.projectId?undefined:t.source,checkpoint:true})
    if(tab){tab.projectId=data.id;tab.rev=data.rev;tab.entries[tab.index].draft=draft=copy;tab.dirty=false;remember(tab);header()}
    await api('submit',{id:data.id,rev:data.rev,rights:true})
    return data
   })
  if(saved){go('/mine');toast('Submitted for staff review.')}
 }
 async function act(action,node){
  if(disposed)return
  if(action==='stop'){controller?.abort();return}
  if(busy)return
  const selection=selectionText;selectionText=''
  if(action==='mode-search'&&!input.value.trim())return go('/find')
  if(action.startsWith('mode-'))return focusBar(action.slice(5),input.value)
  try{
   switch(action){
    case 'back':return history.back()
    case 'forward':return history.forward()
    case 'reload':return player?player.restart():ctx.render()
    case 'pause':return player?player.pause():ctx.pause()
    case 'menu':return menu(node.isConnected?node:$('.net-menu'))
    case 'discussion':return root.querySelector('#site-info')?.showPopover()
    case 'ask-page':return focusBar('ask',selection?'What does “'+selection+'” mean?':'What can I do here?',true)
    case 'close-answer':return closeAnswer()
    case 'hide':document.body.classList.add('net-hidden');return
    case 'new':return focusBar('new',selection)
    case 'change':return focusBar('edit',selection?'Change “'+selection+'” to ':'')
    case 'host':return focusBar(null,displayName())
    case 'example':{
     const hint=worlds.find(w=>draft.sourceCode===w.sourceCode)?.followup
     if(hint){focusBar('edit',hint);return run(true)}
     return
    }
    case 'fix':return focusBar('edit','Fix this runtime error and preserve the rest of the page. '+hadError)
    case 'connect':return ctx.models()
    case 'usage':return ctx.showUsage()
    case 'signin':return ctx.auth()
    case 'dismiss':recovery=undefined;return status()
    case 'retry':return run(false,retryTarget?.q===input.value.trim()?retryTarget?.clicked:undefined)
    case 'next':{
     const pool=visits.filter(w=>w.slug!==draft.slug&&(/\/go\//.test(w.url)||w.url.startsWith('/p/')&&w.promote))
     if(pool.length)go(pool[Math.floor(Math.random()*pool.length)].url)
     return
    }
    case 'tabs':{
     const recent=myTabs(me)
     showMenu($('.net-menu'),'<b>Recent pages</b>'+recent.map(t=>link(t.projectId&&!t.dirty?'/private/'+t.projectId:tabUrl(t),current(t).title,'history')).join('')+
      worlds.map(w=>link(worldPath(w),w.slug+'.echo','globe')).join('')+link('/mine','My projects','book'))
     return
    }
    case 'source':{
     if(!canEdit)return
     const source=await sheet('Page source','<label>Self-contained HTML<textarea class="net-code" spellcheck="false" name="html" required maxlength="36000">'+esc(draft.sourceCode)+'</textarea></label>','Run changes',
      raw=>readPage(raw.html,{base:draft,remix:remixing()}))
     if(source&&!disposed){setBusy(true);await commit(source,'',true)}
     return
    }
    case 'save':{
     if(!canEdit||!draft.sourceCode)return
     if(node.classList.contains('net-save')&&((tab?.projectId&&!tab.dirty)||entry&&!restoring))return await share()
     if(!me){
      if(await ctx.auth(state.personal||state.publicWeb?'join':'login'))root.querySelector('[data-live=save]')?.click()
      return
     }
     setBusy(true)
     const copy=cleanDraft(draft)
     if(!tab&&!entry)copy.slug=slugify(copy.slug.slice(0,40)+'-copy')
     await commit(copy,'',true,{save:true});return
    }
    case 'share':return await share()
    case 'versions':{
     const versions=versionRows()
     const choice=await sheet('Version history','<label>Restore a private version<select name="index">'+versions.map((v,i)=>'<option value="'+i+'">'+esc(short(v.label||v.draft.title))+'</option>').join('')+'</select></label><p>Restoring keeps published versions intact.</p>','Restore')
     if(!choice||disposed)return
     const v=versions[choice.index]
     setBusy(true);return await commit(v.draft,'',true,{restore:v.index})
    }
    case 'redo':
    case 'undo':{
     const index=tab.index+(action==='undo'?-1:1)
     if(tab.entries[index]){setBusy(true);await commit(null,'',true,{restore:index})}
     return
    }
   }
  }catch(e){if(!disposed)status(e.message)}
  finally{if(!controller)setBusy(false)}
 }
 function teardown(){
  disposed=true;clearInterval(elapsed);controller?.abort();player?.destroy();finder?.destroy();detach?.()
  root.removeEventListener('modelchange',modelChanged)
  document.removeEventListener('pointerdown',outside)
  window.removeEventListener('blur',hideSuggestions)
  document.body.classList.remove('net-open','net-hidden','on-site')
  toolbar.remove();restoreBar.remove()
 }
 // Keep a draft only in this view. A successful sign-in may restore it once,
 // but never submits a request or carries a draft into a different account.
 teardown.pending=()=>{
  if(recovery)return recovery
  const query=finder?.query()
  if(busy||(!input.value.trim()&&!query?.trim()))return
  return {owner:me,value:input.value,query,mode,explicitMode,aboutPage,retryTarget,
   submitted:!!$('.net-status [data-live=connect],.net-status [data-live=signin],.net-status [data-live=retry]')}
 }
 teardown.expired=pending=>{
  recovery=pending
  status('Session ended. Sign in to recover your prompt.','signin','Sign in')
 }
 teardown.resume=pending=>{
  if(disposed||expired||pending.owner&&pending.owner!==me)return
  ;({mode,explicitMode,aboutPage,retryTarget}=pending)
  input.value=pending.value
  finder?.restore(pending.query)
  header()
  if(pending.submitted&&input.value.trim()){
   if(ctx.canGenerate())ready()
   else status('Choose a model to continue with your prompt.','connect','Connect AI')
  }
 }
 return teardown
}
