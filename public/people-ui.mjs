// Shared controls for the creator tools and the moderation desk.
// All member-provided text is escaped here, including report details.
export const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const path = value => encodeURIComponent(String(value ?? ''))
export const get = (list,id) => list?.find(p=>p.id===id)
export const has = (list,id) => list?.includes(id)
export const staff = me => ['admin','moderator'].includes(me?.role)
const titles={release:'Release',comment:'Comment',suggestion:'Suggestion',profile:'Profile',nomination:'Spotlight nomination',report:'Report',appeal:'Appeal',resident:'AI dispatch',pending:'In review',approved:'Approved',changes:'Needs changes',rejected:'Rejected',quarantined:'Quarantined',withdrawn:'Withdrawn',suspended:'Suspended',banned:'Banned',active:'Active',member:'Member',moderator:'Moderator',admin:'Administrator',seed:'House creator',ai:'AI resident'}
export const name = v=>titles[v]||v||'Unknown'
export const status = (v,label=name(v))=>`<span class="pe-badge pe-${esc(v)}">${esc(label)}</span>`
export const btn = (action,label,id='',variant='',attrs='')=>`<button type="button" class="pe-btn ${variant}" data-pe="${action}" data-id="${esc(id)}" ${attrs}>${label}</button>`
export const link = (href,label,variant='')=>`<a class="pe-btn ${variant}" href="#${href}">${label}</a>`
export const who = (id,handle) => `<a class="pe-link" href="#/u/${path(id)}">@${esc(handle||'member')}</a>`
export const proj = p=>p?`<a class="pe-link" href="#/p/${path(p.slug)}">${esc(p.title)}</a>`:''
export const date = t=> t && Number.isFinite(new Date(t).valueOf())?new Date(t).toLocaleString([], {month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):''
export function when(t) {
 if (!t) return ''
 const age=(Date.now()-Number(t))/60000
 const txt=age<1?'Just now':age<60?Math.floor(age)+'m ago':age<1440?Math.floor(age/60)+'h ago':age<10080?Math.floor(age/1440)+'d ago':new Date(t).toLocaleDateString()
 return `<time title="${esc(date(t))}">${esc(txt)}</time>`
}
export function badge(handle,size='') {
 const str=String(handle||'?')
 const hue=[...str].reduce((a,v)=>a*13+v.charCodeAt(0),19)%6
 return `<span aria-hidden="true" class="pe-avatar pe-hue${hue} ${size}">${esc(str.charAt(0).toUpperCase())}</span>`
}
export const empty=(heading,copy,action='')=>`<div class="pe-empty"><h3>${esc(heading)}</h3><p>${esc(copy)}</p>${action}</div>`
export function tabs(items,current,action='tab') {
 return `<div class="pe-tabs">${items.map(([k,label,count])=>btn(action,esc(label)+(Number.isFinite(count)?' <span>'+count+'</span>':''),k,'pe-tab','aria-pressed="'+(k===current)+'"')).join('')}</div>`
}
export const opt=(v,text,selected=false)=>`<option value="${esc(v)}"${selected?' selected':''}>${esc(text)}</option>`
export function field(label,name,max,opts={}) {
 const {value='',rows=3,optional=false,placeholder=''}=opts
 return `<label class="pe-field">${esc(label)}<textarea name="${esc(name)}" maxlength="${max}" rows="${rows}" placeholder="${esc(placeholder)}"${optional?'':' required'}>${esc(value)}</textarea></label>`
}
export function mount(ctx,type,doAction) {
 const el=document.createElement('div')
 el.className='pe '+type
 ctx.root.replaceChildren(el)
 let busy=false
 el.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-pe]')
  if(!button||busy||!el.contains(button)||button.disabled)return
  busy=true
  button.setAttribute('aria-busy','true')
  try{await doAction(button.dataset.pe,button.dataset.id,button)}
  catch(err){ctx.toast(err.message||'Could not complete the request.')}
  finally{button.removeAttribute('aria-busy');busy=false}
 })
 return el
}
// Native modal and form validation. A rejected request keeps the user's draft.
export function modal({title,body,ok='Continue',danger=false,commit,cancelLabel='Cancel',after=()=>{},open=()=>{}}){
 const el=document.createElement('dialog')
 el.className='pe pe-modal'
 el.setAttribute('aria-label',title)
 el.innerHTML=`<form><div class="pe-row pe-between"><h2>${esc(title)}</h2>${btn('close','&times;','','pe-icon','aria-label="Close"')}</div><div class="pe-flow">${body}</div><p role="alert" class="pe-error" hidden></p><footer>${commit?btn('close',esc(cancelLabel),'','pe-subtle'):''}<button type="submit" class="pe-btn ${danger?'pe-danger':'pe-main'}">${esc(ok)}</button></footer></form>`
 const form=el.querySelector('form'),error=form.querySelector('[role=alert]')
 let busy=false
 el.addEventListener('click',e=>{if(e.target.closest('[data-pe=close]')&&!busy)el.close()})
 el.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
 el.addEventListener('close',()=>el.remove(),{once:true})
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  const data=Object.fromEntries(new FormData(form))
  const missing=[...form.querySelectorAll('textarea[required],input[type=text][required]')].find(control=>!control.value.trim())
  if(missing){error.hidden=false;error.textContent='Please enter text in the required field.';missing.focus();return}
  for(const k of Object.keys(data))data[k]=String(data[k]).trim()
  busy=true;error.hidden=true
  form.querySelectorAll('button').forEach(b=>b.disabled=true)
  try {
   const result=await commit?.(data)
   el.close()
   await after(result,data)
  }catch(e){
   if(!el.open){console.warn('Panel refresh failed');return}
   error.hidden=false;error.textContent=e.message||'Could not complete that request.'
   form.querySelectorAll('button').forEach(b=>b.disabled=false)
   busy=false
  }
 }
 document.body.append(el)
 open(el)
 el.showModal()
 return el
}
export const promptAction=(ctx,title,body,ok,action,payload,after,danger=false)=>modal({title,body,ok,danger,commit:d=>ctx.api(action,typeof payload==='function'?payload(d):payload),after:async(result,data)=>{
 try{await after?.(result,data)}catch(e){ctx.toast('Saved. Refresh to see the latest changes.')}
}})
export const confirmAction=(ctx,title,body,ok,action,payload,after,danger=true)=>promptAction(ctx,title,`<p>${esc(body)}</p>`,ok,action,payload,after,danger)
