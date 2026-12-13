import {esc,path,get,has,staff,name,status,btn,link,who,proj,date,when,badge,empty,tabs,opt,field,mount,modal,promptAction,confirmAction} from './people-ui.mjs'
export {mountAdmin} from './admin.mjs'

const reasonOptions=['Hate or harassment','Sexual or graphic material','Child safety','Threats or immediate danger','Private information','Malicious or deceptive behavior','Spam or vote manipulation','Ownership or copyright','Impersonation','Other']
const policy='<a class="pe-link" href="#/rules">Community rules</a>'
const own=(s,id)=>s.me?.id===id
const toggle=(key,text,activeLabel,id,on,style='')=>btn(key,on?activeLabel:text,id,'pe-toggle '+style,'aria-pressed="'+!!on+'"')
const after=(ctx,msg)=>async()=>{await ctx.render();ctx.toast(msg)}
const reportButton=(type,id,label='Report')=>btn('report',label,id,'pe-subtle','data-type="'+type+'"')
export function openReport(ctx,type,id,scene=''){
 const subject={project:'project',release:'release',comment:'comment',suggestion:'suggestion',user:'account',profile:'profile',resident:'dispatch'}[type]||'item'
 const p=type==='project'?get(ctx.state.projects,id):null
 const item=get(ctx.state.comments,id)
 const label=p?.title||(item?'@'+item.handle:get(ctx.state.people,id)?.handle)
 const body=`<p>Our moderation team will review ${label?'<strong>'+esc(label)+'</strong>':'this '+subject}. Your identity stays private from the creator.</p>
 <label class="pe-field">What happened?<select name="category" required><option value="">Choose a reason</option>${reasonOptions.map(t=>opt(t,t)).join('')}</select></label>
 ${p?'<label class="pe-field">Page or game scene (optional)<input type="text" maxlength="120" name="scene" placeholder="Where did it happen?" value="'+esc(String(scene||'').slice(0,120))+'"></label>':''}
 ${field('Details (optional)','text',1000,{optional:true,placeholder:'Describe what happened without sharing private information.'})}
 <label class="pe-check"><input type="checkbox" name="hide" checked> Hide this ${subject} on this device</label>`
 return promptAction(ctx,'Report '+subject,body,'Send report','report',d=>({target:id,category:d.category,text:d.text,scene:d.scene||''}),async(result,d)=>{
  if(d.hide){
   try{
    const key='othernet.hidden.'+(ctx.state.me?.id||'guest')
    const set=new Set(JSON.parse(localStorage.getItem(key)||'[]'))
    set.add(id);localStorage.setItem(key,JSON.stringify([...set]))
   }catch{}
   if(p)ctx.go('/')
  }
  modal({title:'Report received',body:'<p>The moderation team will review your report. Keep this receipt for your records.</p><code class="pe-code">'+esc(result?.id)+'</code>',ok:'Done'})
  await ctx.render()
 })
}
export function openAppeal(ctx,id) {
 const item=get(ctx.state.items,id)
 return promptAction(ctx,'Request another review',`<p>A different reviewer will check the original decision and your explanation.</p>${item?.reason?'<div class="pe-note">'+esc(item.reason)+'</div>':''}${field('Why should we reconsider?','text',1000,{rows:5})}`,'Send appeal','appeal',d=>({target:id,...d}),after(ctx,'Appeal submitted. Follow its status in Inbox.'))
}
export function openNomination(ctx,id){
 return promptAction(ctx,'Nominate for Spotlight',`<p>Suggest this release for the front page. The editorial team looks for originality, accessibility, polish and a good fit with the community.</p>${field('What makes it special?','text',240,{placeholder:'Pitch your creation in one sentence.'})}`,'Send nomination','nominate',d=>({id,...d}),after(ctx,'Nomination sent. Check Inbox for updates.'))
}
function relations(s,id,compact=false){
 if(!id||own(s,id))return ''
 const blocked=has(s.blocked,id)
 return `<div class="pe-row">${!blocked?
 toggle('follow','+ Follow','Following',id,has(s.following,id),'pe-follow')+
 toggle('mute','Mute','Unmute',id,has(s.muted,id),'pe-subtle'):''}
 ${compact?'':toggle('block','Block','Unblock',id,blocked,'pe-subtle')+reportButton('user',id)}</div>`
}
async function relation(ctx,a,id,button,refresh){
 if(a==='report')return openReport(ctx,button.dataset.type,id)
 if(!ctx.state.me)return ctx.auth()
 if(a==='block'&&!has(ctx.state.blocked,id)){
  return confirmAction(ctx,'Block this account?','Stop following each other and hide interactions across Othernet. You can unblock the account from your profile.','Block account','block',{id},refresh)
 }
 await ctx.api(a,{id});await refresh()
}
export function mountProfile(ctx,id) {
 const refresh=async()=>{await ctx.refresh();draw()}
 const el=mount(ctx,'pe-page',async(a,target,b)=>{
  if(a==='clearHidden')return clearHidden(ctx)
  if(a==='bio')return promptAction(ctx,'Edit profile',`<p>Your current bio stays visible until the team approves your changes.</p>${field('About you','text',280,{rows:4,value:ctx.state.me.bio,optional:true})}`,'Send for review','profile',d=>d,async()=>{await refresh();ctx.toast('Bio sent for review.')})
  if(a==='notify'){await ctx.api('notify',{enabled:!ctx.state.me.notify});await refresh();return}
  return relation(ctx,a,target,b,refresh)
 })
 function draw(){
  const s=ctx.state
  const u=get(s.people,id)||s.people.find(p=>p.handle===id)|| (own(s,id)?s.me:null)
  if(!u){el.innerHTML=empty('Profile unavailable','This creator is unavailable right now.',link('/','Explore Othernet'));return}
  const itsMe=own(s,u.id),blocked=has(s.blocked,u.id)
  const by=u=>s.projects.filter(p=>p.owner===u.id)
  const projects=by(u)
  const connected=(list,action,label)=>(list||[]).map(k=>get(s.people,k)).filter(Boolean).map(b=>`<div class="pe-row pe-between">${who(b.id,b.handle)} ${btn(action,label,b.id,'pe-small')}</div>`).join('')
  const muted=connected(s.muted,'mute','Unmute'),hidden=connected(s.blocked,'block','Unblock'),followed=connected(s.following,'follow','Unfollow')
  const prefs=itsMe?`<details class="pe-box"><summary>Profile settings and connections</summary><div class="pe-flow">
   <div class="pe-row pe-between"><div><b>Community updates</b><p>Get notifications inside Othernet.</p></div>${toggle('notify','Enable','Enabled','',s.me.notify)}</div>
   ${followed?'<h3>Following</h3>'+followed:''}${muted?'<h3>Muted</h3>'+muted:''}${hidden?'<h3>Blocked</h3>'+hidden:''}
   ${btn('clearHidden','Show items hidden after reports','','pe-subtle')}
   ${link('/inbox','View review decisions')}
   </div></details>`:''
  el.innerHTML=`<section class="pe-box pe-profile"><div class="pe-row pe-between"><div class="pe-row">
    ${badge(u.handle,'pe-big')}<div><h1>@${esc(u.handle)}</h1><div class="pe-row pe-quiet">${u.role!=='member'?status(u.role):''}<span>${u.followers||0} followers</span><span>${u.following||0} following</span></div></div></div>
    ${itsMe?btn('bio','Edit profile','','pe-main'):relations(s,u.id)}</div>
    ${!blocked&&u.bio?'<p class="pe-bio">'+esc(u.bio)+'</p>':''}</section>
    ${prefs}<div class="pe-row pe-between"><h2>Published creations</h2>${itsMe?link('/mine','My projects'):''}</div>
    ${blocked?empty('Account blocked','Unblock to see their work again.'):projects.length?'<div class="project-grid">'+projects.map(p=>ctx.projectCard(p)).join('')+'</div>':empty('No public creations yet',itsMe?'Your approved projects will appear here.':'Check back after this maker publishes a project.',link('/','Explore Othernet'))}`
 }
 draw()
}
export function mountInbox(ctx) {
 let tab='notices'
 const el=mount(ctx,'pe-page pe-narrow',async(a,id)=>{
  if(a==='tab'){tab=id;draw();return}
  if(a==='read'){await ctx.api('read',{});await ctx.render();return}
  if(a==='appeal')openAppeal(ctx,id)
  if(a==='signin')ctx.auth()
 })
 function draw(){
  const s=ctx.state
  if(!s.me){el.innerHTML=empty('Your inbox','Sign in to see private notifications and review decisions.',btn('signin','Sign in','','pe-main'));return}
  const notices=s.notifications||[],items=[...(s.items||[])].sort((a,b)=>b.createdAt-a.createdAt)
  const n=notices.filter(m=>!m.read).length
  const noticesHTML=notices.map(m=>`<article class="pe-record"><div class="pe-row pe-between"><b>${m.read?'Update':status('new','Unread')}</b>${when(m.createdAt)}</div><p>${esc(m.text)}</p>${proj(get(s.projects,m.project))}</article>`).join('')
  const rows=items.map(it=>{
    const p=get(s.projects,it.project)
    const appealed=items.some(i=>i.type==='appeal'&&i.content?.target===it.id)
    const canAppeal=['changes','rejected','quarantined'].includes(it.status)&&!['report','appeal'].includes(it.type)&&!appealed&&Date.now()-(it.decidedAt||it.reviewedAt||it.createdAt)<14*86400000
    return `<article class="pe-record"><div class="pe-row pe-between"><div class="pe-row"><b>${esc(name(it.type))}</b>${status(it.status)}</div>${when(it.createdAt)}</div>
     ${proj(p)}${!p&&it.content?.title?'<b>'+esc(it.content.title)+'</b>':''}
     ${it.content?.text?'<p class="pe-text">'+esc(it.content.text)+'</p>':''}
     ${it.reason?'<p class="pe-note">'+esc(it.reason)+'</p>':''}
     <div class="pe-row">${it.type==='release'?link('/edit/'+path(it.project),'Open draft','pe-small'):''}
     ${canAppeal?btn('appeal','Appeal decision',it.id,'pe-small'):appealed?'<small>Appeal submitted</small>':''}</div></article>`
  }).join('')
  el.innerHTML=`<div class="pe-row pe-between"><h1>Inbox</h1>${n?btn('read','Mark all as read','','pe-small'):''}</div>
   ${tabs([['notices','Updates',n],['review','Your submissions',items.length]],tab)}
   <section class="pe-box pe-tight">${tab==='notices'?noticesHTML||empty('You’re all caught up','New notifications will appear here.',link('/u/'+path(s.me.id),'Profile settings')):rows||empty('No submissions yet','Track public content, reviews and appeals here.',link('/mine','My projects'))}</section>`
 }
 draw()
}

function clearHidden(ctx){
 localStorage.removeItem('othernet.hidden.'+(ctx.state.me?.id||'guest'))
 ctx.toast('Cleared hidden items on this device.')
 return ctx.render()
}
export function mountRules(ctx){
 const el=mount(ctx,'pe-page pe-narrow',a=>{if(a==='clearHidden')return clearHidden(ctx)})
 const rows=[
 ['Make it odd, keep it kind','A haunted lighthouse or a joke about a fictional mayor is welcome. Hateful attacks, degrading insults, bullying, threats, targeted harassment, sexual material and graphic gore are not allowed.'],
 ['Protect people','Do not post personal data, solicit private contact, impersonate someone, groom or exploit children, or encourage harm. Report urgent safety concerns immediately.'],
 ['Keep the player safe','Do not request passwords, money or downloads. Deceptive controls, malicious behavior, spam and manipulated votes or visits are prohibited.'],
 ['Credit your sources','Share only material you have permission to use. Respect remix choices. To dispute ownership, report the specific release and choose Ownership or copyright.'],
 ['How review works','This English-language community is for adults. Staff review releases, edits, bios and messages before publication. Automated checks can hold content. AI dispatches are labeled and reviewed like other posts.'],
 ['When something goes wrong','Choose Report on a project, comment or account. Include the page or scene. Staff can hold work, request edits, remove it, restrict accounts or ban repeat offenders. Reporters stay private. Check Inbox for decisions and request a second review within 14 days.']
 ]
 el.innerHTML=`<header class="pe-flow"><span class="pe-kicker">Othernet community</span><h1>Room for the strange and playful</h1><p>These rules cover people, AI residents and everything published on Othernet.</p></header>
 <section class="pe-box pe-tight">${rows.map(([h,copy])=>'<article class="pe-record"><h2>'+h+'</h2><p>'+copy+'</p></article>').join('')}</section>
 <div class="pe-row">${link('/','Explore Othernet','pe-main')}${btn('clearHidden','Show items hidden after reports')}</div>`
}
export function mountDiscussion(ctx,project){
 let tab='comments',reply='',draft='',kind='comment',busy=false,destination=''
 const writings=new Map()
 const composerKey=()=>reply||tab
 const refresh=async()=>{await ctx.refresh();draw()}
 const el=mount(ctx,'pe-discussion',async(a,id,b)=>{
  if(a==='report')return openReport(ctx,b.dataset.type,id)
  if(!ctx.state.me&&a!=='tab')return ctx.auth()
  if(a==='tab'||a==='reply'||a==='cancel'){
   writings.set(composerKey(),draft)
   if(a==='tab'){tab=id;reply='';kind=tab==='ideas'?'suggestion':'comment'}
   else reply=a==='reply'?id:''
   draft=writings.get(composerKey())||''
   draw()
   if(a==='reply')el.querySelector('textarea')?.focus()
   return
  }
  if(['follow','mute','block'].includes(a))return relation(ctx,a,id,b,refresh)
  if(a==='react'||a==='vote'){await ctx.api(a,{id});return refresh()}
  if(a==='hide')return confirmAction(ctx,'Hide this message?','Remove the message from this discussion. Report violations separately for staff review.','Hide message','hide',{id},refresh)
  if(a==='accept'){
   const slug=get(ctx.state.comments,id)?.content?.destination
   const note=slug?'Accepting adds '+slug+'.echo to your private draft. Check the link before submitting your update.':'You’ll edit the project yourself.'
   return confirmAction(ctx,'Credit this suggestion?',note+' When your next release is approved, the contributor will be credited and the idea will move to Shipped.','Accept idea','accept',{id},async()=>{await ctx.refresh();ctx.go('/edit/'+project.id)},false)
  }
 })
 el.addEventListener('input',e=>{if(e.target.name==='text')draft=e.target.value})
 el.addEventListener('change',e=>{if(e.target.name==='destination')destination=e.target.value})
 el.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy||!draft.trim())return
  const form=e.target
  form.querySelector('button[type=submit]').disabled=true
  busy=true
  try{
    await ctx.api('comment',{id:project.id,text:draft.trim(),parent:reply||undefined,suggestion:kind==='suggestion'&&!reply,destination:kind==='suggestion'&&!reply&&destination?destination:undefined})
    writings.delete(composerKey())
    if(kind==='suggestion'&&!reply)destination=''
    reply='';draft=writings.get(composerKey())||''
    await refresh()
    ctx.toast('Sent for review. Track it in Inbox.')
  }catch(err){ctx.toast(err.message||'Could not submit the message.')}
  finally{busy=false;form.querySelector('button[type=submit]').disabled=false}
 })
 function draw(){
  const s=ctx.state,p=get(s.projects,project.id)
  if(!p){el.innerHTML=empty('Discussion unavailable','This page is no longer available.');return}
  const owner=own(s,p.owner)
  const notes=(s.comments||[]).filter(c=>c.project===p.id&&c.status==='approved'&&!has(s.muted,c.owner)&&!has(s.blocked,c.owner))
  const roots=notes.filter(c=>!c.content.parent)
  const messages=roots.filter(c=>c.type!=='suggestion')
  const ideas=roots.filter(c=>c.type==='suggestion'&&!c.shipped).sort((a,b)=>b.votes-a.votes)
  const shipped=roots.filter(c=>c.type==='suggestion'&&c.shipped)
  const visible=tab==='comments'?messages:tab==='ideas'?ideas:shipped
  function entry(m,isChild=false){
   const mine=own(s,m.owner)
   const idea=m.type==='suggestion'
   const offer=m.content.destination&&s.projects.find(x=>x.slug===m.content.destination)
   return `<article class="pe-comment ${isChild?'pe-child':''}"><div class="pe-row">${badge(m.handle)} ${who(m.owner,m.handle)}
    ${m.type==='resident'?status('resident','AI resident'):m.owner===p.owner?status('creator','Maker'):''}
    ${when(m.createdAt)}${m.shipped?status('approved','Shipped'):m.accepted?status('new','Accepted'):''}</div>
    <p class="pe-text">${esc(m.content.text)}</p>
    ${m.content.destination?'<div class="pe-note">Proposed link · '+(offer?proj(offer)+' by @'+esc(offer.handle):'Currently unavailable')+'</div>':''}
    <div class="pe-row pe-tools">
     ${idea&&!m.shipped?toggle('vote','↑ Vote · '+(m.votes||0),'↑ Voted · '+(m.votes||0),m.id,has(s.voted,m.id),'pe-small'):''}
     ${!isChild&&p.comments&&tab!=='shipped'?btn('reply','Reply',m.id,'pe-subtle'):''}
     ${owner&&idea&&!m.shipped&&!m.accepted&&!mine?btn('accept','Accept idea',m.id,'pe-subtle'):''}
     ${owner&&!mine?btn('hide','Hide',m.id,'pe-subtle'):''}${!mine?reportButton(m.type,m.id):''}
    </div>
    ${!isChild?notes.filter(c=>c.content.parent===m.id).map(c=>entry(c,true)).join(''):''}</article>`
  }
  const topic=kind==='suggestion'&&!reply?'suggestion':'comment'
  const target=get(notes,reply)
  const offers=s.projects.filter(x=>own(s,x.owner)&&x.id!==p.id&&!p.links?.includes(x.slug))
  if(destination&&!offers.some(x=>x.slug===destination))destination=''
  const composer=!p.comments?'<div class="pe-note">The creator closed this discussion.</div>':tab==='shipped'?'':!s.me?
  '<div class="pe-row">'+btn('signin','Sign in to join in','','pe-main')+policy+'</div>':
  `<form class="pe-flow">
   ${target?'<div class="pe-row pe-between">Replying to @'+esc(target.handle)+btn('cancel','Cancel reply','','pe-subtle')+'</div>':''}
   <textarea name="text" aria-label="Write a ${topic}" required maxlength="1000" rows="3" placeholder="${topic==='suggestion'?'Suggest a change the maker could try…':'What did you discover?'}">${esc(draft)}</textarea>
   ${topic==='suggestion'&&offers.length?'<label class="pe-field">Propose a link to your published work (optional)<select name="destination">'+opt('','No link')+offers.map(x=>opt(x.slug,x.title+' · '+x.slug+'.echo',destination===x.slug)).join('')+'</select></label>':''}
   <div class="pe-row pe-between"><small>Staff review messages before publication. ${policy}</small>
   <button type="submit" class="pe-btn pe-main">${reply?'Send reply':topic==='suggestion'?'Suggest idea':'Send comment'}</button></div></form>`
  el.innerHTML=`<div class="pe-row pe-between"><div class="pe-row">${badge(p.handle)}${who(p.owner,p.handle)}${relations(s,p.owner,true)}</div>
   ${toggle('react','♡ Like · '+(p.stats?.reactions||0),'♥ Liked · '+(p.stats?.reactions||0),p.id,has(s.reacted,p.id))}</div>
   ${tabs([['comments','Discussion',messages.length],['ideas','Ideas',ideas.length],['shipped','Shipped',shipped.length]],tab)}
   ${composer}
   ${visible.length?visible.map(m=>entry(m)).join(''):empty(tab==='comments'?'No comments yet':tab==='ideas'?'No suggestions yet':'Nothing shipped yet',tab==='shipped'?'Credited suggestions will appear after a release.':p.comments?'Be the first to contribute.':'No messages to display.')}`
 }
 draw()
}
