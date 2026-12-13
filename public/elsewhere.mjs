import {esc} from './people-ui.mjs'
import {parseAddress} from './addresses.mjs'
import {readResults} from './search-index.mjs'

// Searches are private, tab-scoped documents. A route contains a random ID,
// never a query. History and reload restore the index without calling a model.
const memory=new Map()
const storageKey=owner=>'othernet.find.'+(owner||'guest')
function cache(owner){
 const key=storageKey(owner)
 if(!memory.has(key)){
  let rows
  try{rows=JSON.parse(sessionStorage.getItem(key))}catch{}
  memory.set(key,Array.isArray(rows)?rows.slice(0,20):[])
 }
 return memory.get(key)
}
function persist(owner){
 try{sessionStorage.setItem(storageKey(owner),JSON.stringify(cache(owner)))}catch{}
}
function restore(row){
 const results=readResults(row.raw,row.query)
 for(const item of results){
  const n=row.suffix?.[item.id]
  if(Number.isSafeInteger(n)&&n>1)item.address=item.address.replace('.', '-'+n+'.')
 }
 return {id:row.id,query:row.query,results,filter:row.filter,scroll:row.scroll}
}
export function rememberSearch(owner,query,raw,visits){
 const results=readResults(raw,query)
 const rows=cache(owner)
 const hosts=new Set(visits.map(v=>v.address&&parseAddress(v.address)?.host))
 for(const row of rows){
  try{for(const item of restore(row).results)hosts.add(parseAddress(item.address).host)}catch{}
 }
 const suffix={}
 for(const item of results){
  const host=parseAddress(item.address).host
  let n=1,next=host
  while(hosts.has(next))next=host.replace('.', '-'+(++n)+'.')
  if(n>1)suffix[item.id]=n
  hosts.add(next)
 }
 const id=crypto.randomUUID()
 rows.unshift({id,query,raw,suffix})
 rows.length=Math.min(rows.length,20)
 persist(owner)
 return '/find/'+id
}
export function loadSearch(owner,id){
 const row=cache(owner).find(v=>v?.id===id)
 if(!row)return
 try{return restore(row)}catch{}
}
const colors=['#255ee5','#e34b39','#f3a323','#255ee5','#14946d','#e34b39','#255ee5','#14946d','#255ee5']
const wordmark='<a href="#/find" class="ew-word" aria-label="Elsewhere search home">'+
 [...'Elsewhere'].map((c,i)=>'<span style="color:'+colors[i]+'">'+c+'</span>').join('')+'</a>'
const planet='<svg class="ew-orbit" viewBox="0 0 238 112" fill="none" aria-hidden="true">'+
 '<circle cx="120" cy="58" r="42" fill="#eaf1ff" stroke="#265add" stroke-width="3.5"/>'+
 '<path d="M78 58h84M86 33q34 12 68 0M86 83q34-12 68 0M120 16v84M120 16c-30 16-30 68 0 84M120 16c30 16 30 68 0 84" stroke="#265add" stroke-width="2.6"/>'+
 '<path d="M76 54C-3 103 51 107 128 74S222 9 159 29" stroke="#fff" stroke-width="9"/>'+
 '<path d="M76 54C-3 103 51 107 128 74S222 9 159 29" stroke="#265add" stroke-width="4" stroke-linecap="round"/>'+
 '<circle cx="57" cy="92" r="8" fill="#e34b39"/><circle cx="176" cy="55" r="5" fill="#169875"/>'+
 '<path d="m49 13 4 11 11 4-11 4-4 11-4-11-11-4 11-4zm142 54 3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#f4ad22"/></svg>'
const kinds={All:'All',Guide:'Guides',Forum:'Forums',Story:'Stories',Game:'Games',Tool:'Tools'}
const styles=[['#e3edff','#1d52ab'],['#ffe5db','#ab3f28'],['#daefe8','#176e56'],['#eae1ff','#6137b7'],['#fff0c3','#94550a']]
function resultRow(item,i,id,opened){
 const {category,name,title,address,description}=item
 const [bg,ink]=styles[i%styles.length]
 const url=opened||'/find/'+id+'/'+item.id
 return '<article class="ew-hit" data-kind="'+category+'"><a href="#'+esc(url)+'" data-pick="'+item.id+'"'+(opened?' class="ew-visited"':'')+'>'+
  '<span class="ew-site"><span class="ew-favicon" style="background:'+bg+';color:'+ink+'" aria-hidden="true">'+esc([...name][0].toUpperCase())+'</span>'+
  '<span>'+esc(name)+'<small>'+esc(parseAddress(address).display)+' <b>·</b> '+category+'</small></span></span>'+
  '<h2>'+esc(title)+'</h2></a><p>'+esc(description)+'</p></article>'
}
export function mountFinder(host,{ctx,record,selected,known,search,pick,stop,changed}){
 const {icon}=ctx,owner=ctx.state.me?.id
 const items=record?.results||[]
 const form='<form class="ew-form" role="search">'+
  '<input type="search" aria-label="Search Elsewhere" maxlength="2000" autocomplete="off" required placeholder="Search the Othernet" value="'+esc(record?.query)+'">'+
  '<button type="submit" aria-label="Search">'+icon('search')+'</button></form>'
 const categories=Object.keys(kinds).filter(c=>c==='All'||items.some(x=>x.category===c))
 const controls='<div class="ew-writer"></div>'
 const recent=cache(owner).filter(row=>typeof row?.query==='string'&&/^[a-f0-9-]{36}$/.test(row.id)).slice(0,4)
 host.className='elsewhere'+(record?' ew-results':' ew-home')
 host.innerHTML=record?
  '<div class="ew-header">'+wordmark+form+controls+'</div>'+
  '<div class="ew-filters" role="group" aria-label="Filter results">'+categories.map(c=>'<button data-category="'+c+'">'+kinds[c]+'</button>').join('')+'</div>'+
  '<div class="ew-feed"><div class="ew-note"><span></span> · Open a new link to build its site.</div>'+
   items.map((item,i)=>resultRow(item,i,record.id,known(item))).join('')+
   '<a href="#/find" class="ew-end">Start another search '+icon('arrow')+'</a></div>':
  '<div class="ew-center">'+planet+wordmark+form+
   '<p class="ew-tagline">Search a parallel internet. AI writes the results and builds the sites you open.</p>'+controls+
   (recent.length?'<div class="ew-recent"><strong>Recent searches</strong>'+recent.map(row=>'<a href="#/find/'+row.id+'">'+icon('history')+esc(row.query)+'</a>').join('')+'</div>':'')+'</div>'
 const $=s=>host.querySelector(s)
 const input=$('input')
 let busy=false,filter=categories.includes(record?.filter)?record.filter:'All'
 function updateModel(){
  const profiles=ctx.webProfiles(),current=ctx.writer()
  const writer=$('.ew-writer')
  writer.innerHTML=profiles.length?'<label>AI for this tab<select aria-label="AI for this tab">'+
   (profiles.some(p=>p.id===current.id)?'':'<option value="">Choose a model</option>')+
   profiles.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===current.id?' selected':'')+'>'+esc(p.label)+'</option>').join('')+
   '</select></label>':'<button data-cmd="models">'+icon('models')+' Connect AI</button>'
  const select=writer.querySelector('select')
  if(select){
   select.disabled=busy
   select.onchange=async()=>{
    if(!select.value)return
    try{await ctx.setWebWriter(select.value)}catch(e){ctx.toast(e.message);updateModel()}
   }
  }
 }
 function show(kind){
  filter=kind
  let count=0
  for(const btn of host.querySelectorAll('[data-category]'))btn.setAttribute('aria-pressed',String(btn.dataset.category===kind))
  for(const el of host.querySelectorAll('[data-kind]')){
   el.hidden=kind!=='All'&&el.dataset.kind!==kind
   if(!el.hidden)count++
  }
  $('.ew-note span').textContent=count+' AI result'+(count===1?'':'s')
 }
 updateModel()
 if(record){
  show(selected?'All':filter)
  host.scrollTop=Number(record.scroll)||0
  const link=[...host.querySelectorAll('[data-pick]')].find(a=>a.dataset.pick===selected)
  if(link)link.focus()
 }
 input.oninput=changed
 $('.ew-form').onsubmit=e=>{
  e.preventDefault()
  if(!busy&&input.value.trim())search(input.value.trim())
 }
 host.onclick=e=>{
  const btn=e.target.closest('[data-category]')
  if(btn)return show(btn.dataset.category)
  const link=e.target.closest('[data-pick]')
  if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
  e.preventDefault()
  if(busy||!e.isTrusted)return
  const result=items.find(x=>x.id===link.dataset.pick)
  if(result)pick(result)
 }
 host.onkeydown=e=>{if(busy&&e.key==='Escape')stop()}
 ctx.root.addEventListener('modelchange',updateModel)
 return {
  query:()=>input.value,
  restore:value=>{if(typeof value==='string')input.value=value},
  setBusy(value){
   busy=value
   input.readOnly=busy
   for(const node of host.querySelectorAll('select,.ew-form button'))node.disabled=busy
   host.setAttribute('aria-busy',String(busy))
  },
  destroy(){
   ctx.root.removeEventListener('modelchange',updateModel)
   const row=record&&cache(owner).find(r=>r.id===record.id)
   if(row){row.filter=filter;row.scroll=host.scrollTop;persist(owner)}
  }
 }
}
