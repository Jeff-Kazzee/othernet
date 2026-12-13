import {cleanDraft,slugify,templates,covers,layouts,sprites,validateDraft,pixelArt} from './studio-schema.mjs'
import {drawPixels} from './studio-pixels.mjs'
import {weekly} from './discovery.mjs'
import {inferTemplate,proposeLocal,proposeExternal,starter,unsupported} from './studio-writer.mjs'
import {mountPlayer} from './studio-bridge.mjs'

const select=(value,items)=>items.map(it=>{
 const [key,name]=Array.isArray(it)?it:[it,it[0].toUpperCase()+it.slice(1)]
 return '<option value="'+key+'" '+(value===key?'selected':'')+'>'+name+'</option>'
}).join('')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const permitted=['remix','comments','promote','residents']
const permissions={remix:'Allow credited remixes',comments:'Allow moderated comments',promote:'Include in front-page rotation',residents:'Invite AI residents to visit'}
function read(key){try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}}
function write(key,data){try{if(data)sessionStorage.setItem(key,JSON.stringify(data));else sessionStorage.removeItem(key);return true}catch{return false}}
const timeLabel=at=>new Date(at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})

export function mountStudio(ctx,{id='',source='',query='',template='',revision=''}={}){
 const {root,state,api,toast,icon,cover,esc,playerUrl}=ctx
 const me=state.me,mine=state.mine?.find(p=>p.id===id)
 const original=source&&state.projects.find(p=>p.id===source)
 const version=revision&&mine?.history.find(r=>r.id===revision)
 const locked=mine?.slug||state.projects.find(p=>p.id===id)?.slug
 const special=source&&!original?.remix||id&&!mine||revision&&!version
 if(special){
  root.innerHTML='<section class="studio"><h1>This version is unavailable</h1><p>Check the project address or sign in to the account that owns it.</p><a href="#/make">Open a new studio</a></section>'
  return ()=>{}
 }
 let initial=starter(Object.hasOwn(templates,template)?template:inferTemplate(query),query)
 if(mine)initial=cleanDraft(version?.content||mine.draft)
 if(original)initial=cleanDraft({...original,title:'Remix of '+original.title,slug:original.slug+'-remix',links:[original.slug,...original.links],remix:false})
 if(locked)initial.slug=locked
 let key='othernet:work:'+location.hash
 const guestKey=key+':guest'
 const accountKey=()=>key+':'+(me?.id||'guest')
 const recovered=read(accountKey())
 const guest=me&&!id&&read(guestKey)
 let draft=cleanDraft(recovered?.draft||guest?.draft||initial)
 if(!draft.pages.length)draft.pages=[{title:draft.title,body:draft.description,image:draft.cover,layout:'article',choices:[]}]
 let rev=recovered?.rev??mine?.rev,projectId=id,checkpoints=[...(mine?.checkpoints||[])],tick=0,written=0
 let plan=null,tab='build',page=0,prompt=query||'',mode=mine||source?'edit':'build',engine=ctx.canGenerate()?'model':'local',busy=false,disposed=false,focused='',autoSave,renderTimer,queue=Promise.resolve(),dirty=!!(recovered||guest||version),width='desktop'
 const undo=[],redo=[]
 const $=sel=>root.querySelector(sel)
 const button=(key,txt,cls='',attrs='')=>'<button type="button" data-st="'+key+'" class="'+cls+'" '+attrs+'>'+txt+'</button>'
 const iconBtn=(key,ic,title,off=false)=>button(key,icon(ic),'st-square','title="'+title+'" aria-label="'+title+'" '+(off?'disabled':''))
 const titleBar=()=>'<div class="st-main"><div class="st-name"><small>Studio</small><h1 id="st-title">'+esc(draft.title||'Untitled')+'</h1></div>'+
  '<div class="st-actions"><span class="st-state" role="status" id="st-save-state"></span>'+iconBtn('undo','rewind','Undo changes')+button('redo','Redo')+button('history',icon('history')+' Versions')+button('save','Save','st-line')+
  button('wide',icon('expand')+' Full page','st-line')+(state.personal?button('send-copy',icon('globe')+' Share online','st-primary'):button('review','Save &amp; submit','st-primary'))+'</div></div>'
 root.innerHTML='<section class="studio">'+titleBar()+'<div class="st-grid"><section class="st-tools"><div class="st-tabs"></div><div class="st-panel"></div></section>'+
  '<section class="st-preview"><div class="st-window"><div class="st-address">'+icon('explore')+'<span id="st-address"></span></div><div class="st-view">'+button('desktop','Desktop')+button('phone','Phone')+iconBtn('restart','rewind','Restart preview')+'</div></div><div class="st-canvas"><div id="st-player"></div></div><div class="st-tray"></div></section></div>'+
  button('close-wide',icon('change')+' Edit','st-close-wide','aria-label="Return to Studio" title="Return to Studio (Esc)"')+
  '<dialog class="st-pop" aria-labelledby="st-dialog-title"></dialog></section>'
 const studio=$('.studio'),dialog=$('.st-pop')
 function wide(on){
  document.body.classList.toggle('preview-wide',on)
  for(const target of ['.st-main','.st-tools','.st-window','.st-tray'])$(target).inert=on
  if(on)$('[data-st="close-wide"]').focus({preventScroll:true})
  else $('[data-st="wide"]').focus({preventScroll:true})
 }
 function escape(e){if(e.key==='Escape'&&document.body.classList.contains('preview-wide'))wide(false)}
 document.addEventListener('keydown',escape)
 const player=mountPlayer($('#st-player'),{project:draft,playerUrl,preview:true,onEscape:()=>wide(false),onPage:i=>{
  if(!plan&&draft.pages[i]){page=i;if(tab==='pages')renderPanel();sync()}
 },onLink:slug=>toast('Preview only · '+slug+'.echo '+(state.projects.some(p=>p.slug===slug)?'is available.':'is unavailable.'))})
 const textStatus=msg=>{if(!disposed)$('#st-save-state').textContent=msg}
 function sync(){
  if(disposed)return
  const candidate=plan||draft
  $('#st-title').textContent=candidate.title||'Untitled'
  $('#st-address').textContent=(candidate.slug||'untitled')+'.echo'+(page&&!plan?'/'+(page+1):'')
  $('[data-st="undo"]').disabled=!undo.length||!!plan
  $('[data-st="redo"]').disabled=!redo.length||!!plan
  for(const el of studio.querySelectorAll('[data-st=save],[data-st=review],[data-st=history],[data-st=send-copy]'))el.disabled=!!plan||busy
  for(const k of ['phone','desktop'])$('[data-st="'+k+'"]').setAttribute('aria-pressed',String(width===k))
  $('.st-canvas').classList.toggle('phone',width==='phone')
  const incoming=projectId?state.projects.filter(p=>p.links.includes(draft.slug)):[]
  const suggestions=state.comments?.filter(c=>c.type==='suggestion'&&c.project===projectId&&c.accepted&&!c.shipped)||[]
  $('.st-tray').innerHTML=plan?'<strong>Draft preview · changes not yet saved</strong>':
   '<span>'+icon('play')+' Interactive preview · '+(candidate.type==='site'?candidate.pages.length+' pages':templates[candidate.template].name)+'</span>'+
   (incoming.length?button('inbound',incoming.length+' incoming link'+(incoming.length===1?'':'s'),'st-text'):'')+
   (suggestions.length?button('ideas',suggestions.length+' accepted ideas','st-text'):'')+
   (draft.type==='site'||draft.template==='story'?button('edit-page','Edit this page','st-text'):button('play-rules','Game settings','st-text'))
 }
 function remember(){
  const ok=write(accountKey(),{draft:cleanDraft(draft),rev})
  if(!me)textStatus(ok?'Saved in this tab':'Tab storage unavailable')
  return ok
 }
 function history(){
  const clean=cleanDraft(draft)
  if(!same(undo.at(-1),clean))undo.push(clean)
  if(undo.length>35)undo.shift()
  redo.length=0
 }
 function changed(immediate=false){
  dirty=true;tick++;if(locked)draft.slug=locked
  if(me)textStatus('Unsaved')
  remember();sync()
  clearTimeout(autoSave);clearTimeout(renderTimer)
  if(!plan){
   if(immediate)player.update(draft,page)
   else renderTimer=setTimeout(()=>player.update(draft,page),310)
  }
  if(me)autoSave=setTimeout(()=>save(false).catch(()=>{}),900)
 }
 function save(checkpoint=false){
  clearTimeout(autoSave)
  const snapshot=cleanDraft(draft),snapshotTick=tick
  if(!me){if(!remember())return Promise.reject(Error('Browser storage is unavailable. Sign in to save your work.'));return Promise.resolve()}
  const previousKey=accountKey()
  const action=async()=>{
   if(snapshotTick<written||(!dirty&&projectId&&!checkpoint))return
   textStatus('Saving…')
   const data=await api('save',{expectedOwner:me.id,id:projectId||undefined,rev,draft:snapshot,source:projectId?undefined:source||undefined,checkpoint})
   projectId=data.id;rev=data.rev;written=snapshotTick
   if(checkpoint)checkpoints=[{draft:snapshot,createdAt:Date.now()},...checkpoints].slice(0,12)
   if(!disposed&&location.hash!== '#/edit/'+projectId){
    window.history.replaceState(null,'','#/edit/'+projectId)
    key='othernet:work:'+location.hash
   }
   if(data.conflict)toast('That version changed elsewhere. Both drafts are saved as separate projects.')
   if(guest)write(guestKey,null)
   if(snapshotTick===tick){dirty=false;write(previousKey,null);write(accountKey(),null);textStatus('Saved privately')}
   else{write(previousKey,null);remember()}
  }
  const result=queue.then(action)
  queue=result.catch(e=>{textStatus('Offline · retry Save');if(!disposed&&!busy)toast(e.message)})
  return result
 }
 function apply(next,where=page){
  history()
  draft=cleanDraft(next);plan=null;focused='';page=Math.max(0,Math.min(where,draft.pages.length-1))
  changed(true);renderPanel()
 }
 function modal(title,contents,actions=''){
  dialog.innerHTML='<div class="st-dialog-head"><h2 id="st-dialog-title">'+esc(title)+'</h2>'+iconBtn('close','close','Close')+'</div><div class="st-dialog-body">'+contents+'<p id="st-error" role="alert"></p></div>'+(actions?'<div class="st-dialog-actions">'+actions+'</div>':'')
  if(!dialog.open)dialog.showModal()
  player.pause()
 }
 const field=(label,k,v,max=80,rows=0,attrs='')=>'<label class="st-field"><span>'+label+'</span>'+(rows?'<textarea rows="'+rows+'" data-field="'+k+'" maxlength="'+max+'" '+attrs+'>'+esc(v??'')+'</textarea>':'<input type="text" data-field="'+k+'" value="'+esc(v??'')+'" maxlength="'+max+'" '+attrs+'>')+'</label>'
 const dropdown=(label,k,value,items)=>'<label class="st-field"><span>'+label+'</span><select data-field="'+k+'">'+select(value,items)+'</select></label>'
 const coverPick=(k,v)=>'<div class="st-prints">'+covers.map(c=>button(k+':'+c,cover(c),'st-print','title="'+c+'" aria-label="Use '+c+' illustration" aria-pressed="'+(c===v)+'"')).join('')+'</div>'
 const tabNames=()=>({build:'Build',pages:draft.type==='game'&&draft.template!=='story'?'Game':'Pages',design:'Style',share:'Publish'})
 const drawingButton=()=>{
  const image=pixelArt(draft.pages[page]?.pixels)
  return button('draw',(image?'<span class="st-pixels">'+image+'</span>':icon('change'))+(image?'Edit stamp':'Draw a stamp')+' · '+(draft.type==='game'&&draft.template!=='story'?'game poster':'page '+(page+1)),'st-line')
 }
 function renderPanel(){
  if(disposed)return
  const entries=Object.entries(tabNames())
  $('.st-tabs').innerHTML=entries.map(([k,v])=>button('tab:'+k,v,'','aria-pressed="'+(k===tab)+'" '+(plan?'disabled':''))).join('')
  const panel=$('.st-panel')
  if(plan){
   const diff=Object.keys(plan).filter(k=>!same(plan[k],draft[k]))
   const line=(v)=>esc(typeof v==='string'?v:JSON.stringify(v))
   panel.innerHTML='<h2>Review your changes</h2><p>The preview shows the proposed version. Keep or discard it before editing.</p><div class="st-row">'+button('accept','Accept changes','st-primary')+button('discard','Discard','st-line')+'</div>'+
    '<div class="st-diff">'+diff.map(k=>'<details><summary>'+esc(k==='pages'?'Pages · '+plan.pages.length:k)+'</summary><small>Current</small><pre>'+line(draft[k])+'</pre><small>Proposed</small><pre>'+line(plan[k])+'</pre></details>').join('')+'</div>'
  }else panel.innerHTML=tab==='build'?buildPanel():tab==='pages'?pagePanel():tab==='design'?designPanel():sharePanel()
  panel.scrollTop=0;sync()
 }
 function buildPanel(){
  const t=templates[draft.template],site=draft.type==='site'
  const modes=[['build','Generate a new draft'],['edit','Edit this project']]
  if(site||draft.template==='story')modes.push(['page','Edit page '+(page+1)])
  return '<div class="st-segments">'+['site','game'].map(k=>button('type:'+k,k==='site'?'Site':'Game','','aria-pressed="'+(draft.type===k)+'"')).join('')+'</div>'+
   '<div class="st-presets">'+Object.keys(templates).filter(k=>templates[k].type===draft.type).map(k=>button('starter:'+k,cover(k)+'<span>'+templates[k].name+'</span>','','aria-pressed="'+(draft.template===k)+'"')).join('')+'</div>'+
   '<div class="st-between"><p>'+esc(t.description)+'</p>'+button('blank','Blank '+(site?'site':'game'),'st-text')+'</div>'+
   '<div class="st-divider"></div>'+
   dropdown('Prompt action','mode',mode,modes)+
   field('Describe your '+(mode==='page'?'change':draft.type),'prompt',prompt,1600,4,'placeholder="'+(site?'A rooftop garden with a gallery and green theme…':'An arcade game with a cat, 3 levels and 45 seconds…')+'"')+
   '<div class="st-row">'+button('local','Local rules','','aria-pressed="'+(engine==='local')+'"')+button('model','Use model','','aria-pressed="'+(engine==='model')+'"')+'</div>'+
   (engine==='model'?button('models',icon('models')+' '+esc(ctx.writer().model)+' · Change','st-text st-writer'):'')+
   '<small id="st-plan"></small>'+button('generate',icon('change')+' Preview changes','st-primary st-full')+
   '<p class="st-note">'+(engine==='local'?'Local rules adjust starters, themes and game settings. Choose a model for open-ended writing.':'You’ll review the model task before sending.')+'</p>'+
   '<div class="st-divider"></div>'+button('challenge','Weekly idea · '+esc(weekly()),'st-inspire')
 }
 function pagePanel(){
  const p=draft.pages[page],story=draft.template==='story'
  if(draft.type==='game'&&!story){
   const game=draft.game
   const numeric=(label,k,min,max)=>'<label class="st-field"><span>'+label+'</span><input data-field="game.'+k+'" type="number" min="'+min+'" max="'+max+'" value="'+game[k]+'"></label>'
   return '<h2>'+templates[draft.template].name+'</h2><p>'+esc(templates[draft.template].description)+'</p>'+
    dropdown('Difficulty','game.difficulty',game.difficulty,[[1,'Easy'],[2,'Medium'],[3,'Hard']])+
    (draft.template==='arcade'?dropdown('Player sprite','game.sprite',game.sprite,sprites):'')+
    '<div class="st-two">'+numeric('Levels','levels',1,5)+numeric('Seconds per level','seconds',15,180)+'</div>'+
    numeric(draft.template==='puzzle'?'Board size factor':draft.template==='ferry'?'Bells to ring':'Sparks to catch','goal',3,30)+
    '<p>'+(draft.template==='puzzle'?'Boards range from 3 to 12 pairs, based on level, difficulty and size.':draft.template==='ferry'?'For longer crossings, time automatically extends to fit the notes.':'Each new level adds two sparks and increases the speed.')+'</p>'+
    drawingButton()+field('Game title','title',draft.title)+field('Start screen text','description',draft.description,300,4)+button('edit-prompt','Change with a prompt','st-line')
  }
  const choiceLabel=story?'Choices · one Label|2 per line':p.layout==='poll'?'Poll options · one per line':p.layout==='gallery'?'Print captions · one per line':p.layout==='radio'?'Track titles · one per line':''
  return '<div class="st-between"><h2>'+(story?'Scenes':'Pages')+'</h2>'+button('add','+ Add','st-line',draft.pages.length>=20?'disabled':'')+'</div>'+
  '<div class="st-pagelist">'+draft.pages.map((q,i)=>button('page:'+i,(i+1)+'. '+esc(q.title||'Untitled'),'','aria-pressed="'+(i===page)+'"')).join('')+'</div>'+
  field(story?'Scene title':'Page title','page.title',p.title)+field('Body','page.body',p.body,3000,5)+
  (story?'':dropdown('Layout','page.layout',p.layout,layouts.map(k=>k==='invite'?['invite','Open to proposals']:k)))+
  (p.layout==='invite'?'<small>Keep comments open so people can suggest approved destinations. Update this page and your outgoing links when you choose a proposal.</small>':'')+
  (choiceLabel?field(choiceLabel,'page.choices',p.choices.join('\n'),610,3)+'<small>Up to six lines, 100 characters each. '+(story?'Numbers jump to scenes. Leave blank for an ending.':'')+'</small>':'')+
  dropdown('Illustration','page.image',p.image,[['','Use cover'],...covers])+drawingButton()+
  '<div class="st-row">'+button('edit-prompt','Edit with prompt','st-line')+button('remove','Remove page','st-text',draft.pages.length===1?'disabled':'')+'</div>'
 }
 function designPanel(){
  return '<h2>Visual identity</h2>'+field('Project title','title',draft.title)+
   '<label class="st-field"><span>Accent color</span><input type="color" data-field="theme" value="'+draft.theme+'"></label>'+
   '<div class="st-palette">'+['#1c675d','#346396','#305bac','#e38733','#842f69','#b13742','#191f38'].map(c=>button('color:'+c,'','','aria-label="Use '+c+'" style="background:'+c+'" aria-pressed="'+(c===draft.theme)+'"')).join('')+'</div>'+
   drawingButton()+'<h3>Cover illustration</h3>'+coverPick('cover',draft.cover)+'<small>Use the curated art library. Page illustrations can be changed individually.</small>'
 }
 function sharePanel(){
  const peers=state.projects.filter(q=>q.id!==projectId)
  return '<h2>Prepare a release</h2>'+field('Title','title',draft.title)+
   field('Address · .echo','slug',draft.slug,48,0,locked?'disabled':'')+
   field('Description','description',draft.description,300,3)+field('Tags · separated by commas','tags',draft.tags.join(', '),154)+
   '<h3>Link this project to the web</h3><p>Choose at least one approved destination.</p>'+
   '<div class="st-links">'+draft.links.map(s=>button('unlink:'+s,esc(s)+'.echo'+(peers.some(q=>q.slug===s)?'':' · broken')+' ×','st-line')).join('')+'</div>'+
   '<select aria-label="Link to a destination" data-field="link"><option value="">Add a destination…</option>'+peers.filter(q=>!draft.links.includes(q.slug)).map(q=>'<option value="'+esc(q.slug)+'">'+esc(q.title)+' · '+esc(q.slug)+'.echo</option>').join('')+'</select>'+
   '<div class="st-divider"></div>'+permitted.map(k=>'<label class="st-check"><input type="checkbox" data-field="'+k+'" '+(draft[k]?'checked':'')+'>'+permissions[k]+'</label>').join('')+
   (state.personal?button('send-copy','Share online or download','st-full st-primary')+
    '<p>Send a copy to another Othernet for review. Your working copy stays here.</p>'+
    (state.setup?'':button('review','Submit to this local catalog','st-full st-line')):
    button('review','Review submission','st-full st-primary')+button('send-copy','Download project file','st-full st-line'))
 }

 function updatePlan(){
  const label=$('#st-plan')
  if(!label)return
  const t=mode==='build'?inferTemplate(prompt,draft.template):draft.template
  const count=mode==='build'?starter(t).pages.length:draft.pages.length
  label.textContent=templates[t].name+' · '+(templates[t].type==='site'||t==='story'?count+' starter pages':templates[t].description)+' · '+(engine==='local'?'No model charge':'One request · provider charges may apply')+
    (unsupported(prompt)?' · That capability is unavailable. This preview will use supported components.':'')
 }
 function fieldEvent(e){
  const el=e.target,field=el.dataset.field
  if(!field||plan)return
  const v=el.value
  if(field==='prompt'){prompt=v;updatePlan();return}
  if(field==='mode'){mode=v;renderPanel();return}
  if(field==='link'){
   if(v&&!draft.links.includes(v)&&draft.links.length<12)apply({...draft,links:[...draft.links,v]})
   else if(v)toast('Use up to 12 destinations.')
   return
  }
  if(focused!==field){history();focused=field}
  if(el.type==='checkbox')draft[field]=el.checked
  else if(field.startsWith('page.')){
   const k=field.slice(5)
   draft.pages[page][k]=k==='choices'?v.split('\n').slice(0,6).map(s=>s.slice(0,100)):v
  }else if(field.startsWith('game.')){
   const k=field.slice(5)
   draft.game[k]=k==='sprite'?v:Number(v)
  }else if(field==='tags')draft.tags=v.split(',').slice(0,6)
  else if(field==='slug')draft.slug=slugify(v)
  else{
   if(field==='title'&&!locked&&(!draft.slug||draft.slug===slugify(draft.title)))draft.slug=slugify(v)
   draft[field]=v
  }
  if(draft.type==='game'&&draft.template!=='story'&&draft.pages[0])Object.assign(draft.pages[0],{title:draft.title,body:draft.description})
  changed()
  if(field==='page.layout'){renderPanel();focused=''}
 }
 studio.addEventListener('input',fieldEvent)
 studio.addEventListener('focusout',e=>{
  focused=''
  const f=e.target.dataset?.field
  if(f==='slug')e.target.value=draft.slug
  if(f?.startsWith('game.')&&e.target.type==='number'){
   draft.game=cleanDraft(draft).game
   e.target.value=draft.game[f.slice(5)]
  }
 })
 function changeTab(next){
  tab=next
  if(tab==='build'&&mode==='page'&&draft.type==='game'&&draft.template!=='story')mode='edit'
  renderPanel();updatePlan()
 }
 function switchTemplate(t,blank=false){
  if(!Object.hasOwn(templates,t))return
  const next=starter(t)
  if(blank){
   next.title='';next.slug='';next.description='';next.pages=[{title:'',body:'',image:'',layout:'article',choices:[]}]
  }
  next.links=draft.links
  for(const k of permitted)next[k]=draft[k]
  mode='build';prompt='';apply(next,0)
  if(blank)changeTab('pages')
 }
 function diff(next){
  if(locked)next.slug=locked
  if(same(next,cleanDraft(draft)))return toast('No changes found. Try a color, a new title or a specific game setting.')
  plan=next;clearTimeout(renderTimer);player.update(plan,mode==='page'?page:0);renderPanel()
 }
 function review(){
  if(!me){remember();ctx.auth();return}
  const candidate=cleanDraft(draft)
  const issues=validateDraft(candidate)
  if(!candidate.links.length)issues.push('Choose a destination on the Publish tab.')
  if(candidate.links.some(x=>!state.projects.some(p=>p.slug===x&&p.id!==projectId)))issues.push('Replace unavailable links.')
  if(issues.length){
   changeTab(issues[0].startsWith('Choose')||issues[0].startsWith('Add a title')||issues[0].startsWith('Replace')?'share':'pages')
   return toast(issues[0])
  }
  const sourceHandle=original?.handle||mine?.source?.handle
  modal('Review submission',
   '<div class="st-summary">'+cover(candidate.cover)+'<div><h3>'+esc(candidate.title)+'</h3><p>'+esc(candidate.slug)+'.echo</p></div></div>'+
   '<p>'+esc(candidate.description)+'</p><p>'+esc(candidate.tags.join(' · '))+'</p>'+
   (sourceHandle?'<p>Credit · Remixed from @'+esc(sourceHandle)+'</p>':'')+
   '<p>Outgoing links · '+candidate.links.map(s=>esc(s)+'.echo').join(', ')+'</p>'+
   '<p>Enabled · '+(permitted.filter(k=>candidate[k]).map(k=>permissions[k]).join(', ')||'No optional features')+'</p>'+
   candidate.pages.map((p,i)=>p.pixels?'<div class="st-dot-preview"><div class="st-pixels">'+pixelArt(p.pixels)+'</div><p>Stamp · page '+(i+1)+'</p></div>':'').join('')+
   '<details><summary>All submitted fields</summary><pre>'+esc(JSON.stringify(candidate,null,2))+'</pre></details>'+
   '<p>Staff will review this version. If approved, everyone on '+(state.personal?'this computer’s local catalog':'this Othernet')+' can access it. Further edits stay private until you submit again.</p>'+
   '<label class="st-check"><input type="checkbox" id="st-rights">I have permission to publish this work and its assets.</label>',
   button('close','Back to editor','st-line')+button('submit','Save &amp; submit','st-primary'))
 }
 async function handle(action){
  const [a,k]=action.split(':')
  if(a==='close')dialog.close()
  if(a==='wide')wide(true)
  if(a==='close-wide')wide(false)
  if(a==='send-copy'&&!plan){
   if(!me)remember()
   return ctx.shareProject({draft:cleanDraft(draft),sourceSlug:original?.slug||mine?.sourceSlug||''})
  }
  if(a==='tab')changeTab(k)
  if(a==='page'){page=Number(k);player.update(draft,page);renderPanel()}
  if(a==='play-rules'||a==='edit-page')changeTab('pages')
  if(a==='edit-prompt'){mode=draft.type==='site'||draft.template==='story'?'page':'edit';changeTab('build');$('[data-field="prompt"]').focus()}
  if(a==='type'&&draft.type!==k)switchTemplate(k==='site'?'museum':'arcade')
  if(a==='starter'&&draft.template!==k)switchTemplate(k)
  if(a==='blank')switchTemplate(draft.template,true)
  if(a==='challenge'){prompt=weekly();mode='build';renderPanel()}
  if(a==='phone'||a==='desktop'){width=a;sync()}
  if(a==='restart')player.restart()
  if(a==='color')apply({...draft,theme:k})
  if(a==='draw'&&draft.pages[page]){
   const at=page
   drawPixels({dialog,modal,button,initial:draft.pages[at].pixels,apply:pixels=>{
    const next=structuredClone(draft)
    next.pages[at].pixels=pixels
    apply(next,at)
   }})
  }
  if(a==='cover'){
   const next=structuredClone(draft)
   if(next.pages[0]&&(next.pages[0].image===draft.cover||next.type==='game'))next.pages[0].image=k
   next.cover=k;apply(next)
  }
  if(a==='unlink')apply({...draft,links:draft.links.filter(x=>x!==k)})
  if(a==='add'&&draft.pages.length<20){
   apply({...draft,pages:[...draft.pages,{title:'New page',body:'',layout:'article',image:draft.cover,choices:[]}]},draft.pages.length)
  }
  if(a==='remove'&&draft.pages.length>1){
   const pages=draft.pages.filter((p,i)=>i!==page)
   if(draft.template==='story'){
    const next=structuredClone(pages)
    for(const p of next)p.choices=p.choices.map(c=>c.replace(/\|(\d+)$/,(_,n)=>'|'+(+n===page+1?'?':+n>page+1?+n-1:n)))
    apply({...draft,pages:next})
   }else apply({...draft,pages})
  }
  if(a==='undo'||a==='redo'){
   const stack=a==='undo'?undo:redo
   if(stack.length){
    ;(a==='undo'?redo:undo).push(cleanDraft(draft))
    draft=stack.pop();page=Math.min(page,draft.pages.length-1);changed(true);changeTab(tab)
   }
  }
  if(a==='local'||a==='model'){
   if(a==='model'&&!ctx.canGenerate()){ctx.models();return}
   engine=a;renderPanel()
  }
  if(a==='accept'){
   const candidate=plan
   const index=mode==='page'?page:0
   const openSite=candidate.type==='site'
   mode='edit';prompt='';apply(candidate,index)
   if(openSite)wide(true)
   else toast('Changes accepted. Edit any field before submitting.')
  }
  if(a==='models')return ctx.models()
  if(a==='discard'){plan=null;player.update(draft,page);renderPanel()}
  if(a==='generate'){
   const q=prompt.trim()
   if(!q){$('[data-field="prompt"]').focus();return toast('Describe the place or change you want.')}
   if(engine==='model'&&!ctx.canGenerate())return ctx.models()
   const b=$('[data-st="generate"]')
   if(unsupported(q)&&b.dataset.allowed!==q){
    b.dataset.allowed=q;b.textContent='Use supported alternative';return toast('Scripts, 3D, account forms and multiplayer are unavailable. Preview a component-based alternative instead.')
   }
   b.textContent='Preparing preview…'
   try{
    await api('screen',{text:q,purpose:'studio'})
    if(disposed)return
    const candidate=engine==='local'?proposeLocal(draft,q,mode,page):await proposeExternal(ctx.generate,draft,q,mode,page)
    if(disposed)return
    await api('screen',{text:JSON.stringify(candidate,(key,value)=>key==='pixels'?undefined:value).slice(0,22990),purpose:'studio'})
    if(!disposed)diff(candidate)
   }finally{b.textContent='Preview changes'}
  }
  if(a==='save'){
   await save(true)
   if(!disposed&&!me){
    if(await ctx.auth())ctx.root.querySelector('[data-st=save]')?.click()
   }else if(!disposed)toast('Private checkpoint saved.')
  }
  if(a==='history'){
   const past=mine?.history||[]
   const versions=[...checkpoints.map(q=>['Checkpoint · '+timeLabel(q.createdAt),q.draft]),...past.map(q=>[q.status+' · '+timeLabel(q.createdAt),q.content])]
   modal('Versions',versions.length?'<p>Restore a copy into the editor. Existing releases will stay unchanged.</p>'+versions.map(([label,v],i)=>button('restore:'+i,'<b>'+esc(v.title||'Untitled')+'</b><small>'+esc(label)+'</small>','st-version')).join(''):'<p>'+(me?'Use Save to add a private checkpoint. Automatic saves keep your latest draft.':'Sign in to create checkpoints and recover older versions.')+'</p>')
  }
  if(a==='restore'){
   const i=Number(k)
   const copy=checkpoints[i]?.draft||mine?.history[i-checkpoints.length]?.content
   if(copy?.pages?.length){dialog.close();apply(copy,0);toast('Version restored in your private draft.')}
  }
  if(a==='inbound'){
   modal('Incoming links',state.projects.filter(p=>p.links.includes(draft.slug)).map(p=>'<a class="st-version" href="#/p/'+esc(p.slug)+'"><b>'+esc(p.title)+'</b><small>'+esc(p.slug)+'.echo · @'+esc(p.handle)+'</small></a>').join(''))
  }
  if(a==='ideas'){
   modal('Accepted suggestions',state.comments.filter(c=>c.type==='suggestion'&&c.project===projectId&&c.accepted&&!c.shipped).map(c=>'<p><strong>@'+esc(c.handle)+'</strong> '+esc(c.content?.text||c.text||'')+'</p>').join(''))
  }
  if(a==='review')review()
  if(a==='submit'){
   if(!$('#st-rights').checked)throw Error('Confirm your publishing rights first.')
   await save(false)
   if(disposed)return
   await api('submit',{id:projectId,rev,rights:true})
   dialog.close()
   toast('Submitted for staff review. Your private draft is still editable.')
   await ctx.refresh();ctx.go('/mine')
  }
  updatePlan()
 }
 studio.addEventListener('click',async e=>{
  const b=e.target.closest('[data-st]')
  if(!b||busy)return
  const action=b.dataset.st
  const blocking=['submit','generate','save'].includes(action)
  if(blocking){
   busy=true
   $('.st-tools').inert=true
   if(dialog.open)dialog.inert=true
   sync()
  }
  try{await handle(action)}
  catch(err){
   if(disposed||err.name==='AbortError')return
   if(dialog.open)$('#st-error').textContent=err.message
   else toast(err.message||'Please try again.')
  }finally{
   if(!disposed){
    busy=false;dialog.inert=false;$('.st-tools').inert=false;sync();updatePlan()
   }
  }
 })
 if(guest)textStatus('Tab draft · Save to keep')
 else textStatus(recovered?'Recovered · save to sync':version?'Older version · private':mine?'Saved privately':me?'New draft':'Private in this tab')
 if(guest||recovered)toast('Your last edits are back in the studio.')
 changeTab('build')
 const writerChanged=()=>{
  engine=ctx.canGenerate()?'model':'local'
  if(tab==='build'&&!plan){renderPanel();updatePlan()}
 }
 ctx.root.addEventListener('modelchange',writerChanged)
 return ()=>{
  document.removeEventListener('keydown',escape)
  document.body.classList.remove('preview-wide')
  ctx.root.removeEventListener('modelchange',writerChanged)
  disposed=true;clearTimeout(renderTimer);clearTimeout(autoSave)
  if(me&&dirty&&tick>0)save(false).catch(()=>{})
  if(dialog.open)dialog.close()
  player.destroy()
 }
}
