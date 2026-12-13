import {cleanDraft,inks} from './studio-schema.mjs'
// Opaque sandbox. Only support declared links, page indices, approved ballots,
// suggestion invitations and small progress records. Never transfer app state.
export function mountPlayer(container,{project,playerUrl,onLink,onNavigate,onProgress,progress,page=0,preview=false,onPage,onVote,onInvite,onMenu,onEscape,onError}){
 const frame=document.createElement('iframe')
 frame.className='othernet-player'
 frame.setAttribute('sandbox','allow-scripts')
 frame.setAttribute('referrerpolicy','no-referrer')
 frame.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; clipboard-write 'none'")
 frame.title=project.title||'Othernet player'
 Object.assign(frame.style,{display:'block',width:'100%',height:'100%',border:'none'})
 if(Object.hasOwn(project,'sourceCode')){
  return mountDocument(container,frame,{project,playerUrl,onLink,onNavigate,onMenu,onEscape,onError})
 }
 const nonce=crypto.randomUUID()
 let data=cleanDraft(project),ready=false,closed=false
 const polls={}
 const totals=(p,r)=>({
  choice:Number.isInteger(r?.choice)&&p.choices[r.choice]?r.choice:null,
  counts:p.choices.map((_,i)=>Number.isSafeInteger(r?.counts?.[i])?Math.max(0,r.counts[i]):0)
 })
 if(!preview)data.pages.forEach((p,i)=>{
  if(p.layout==='poll'&&project.polls?.[i])polls[i]=totals(p,project.polls[i])
 })
 function send(action){
  if(closed||!ready)return
  const msg={nonce,action}
  if(action==='show')Object.assign(msg,{project:data,inks,progress,page,preview,polls,canVote:!!onVote,canInvite:!!onInvite,canMenu:!!onMenu})
  frame.contentWindow?.postMessage(msg,'*')
 }
 function receive(e){
  const m=e.data
  if(closed||e.source!==frame.contentWindow||!m||m.nonce!==nonce)return
  if(m.event==='ready'){ready=true;send('show')}
  if(m.event==='escape')onEscape?.()
  if(m.event==='context'&&onMenu&&Number.isFinite(m.x)&&Number.isFinite(m.y)){
    const box=frame.getBoundingClientRect()
    onMenu(box.left+Math.max(0,Math.min(m.x,box.width)),box.top+Math.max(0,Math.min(m.y,box.height)),typeof m.selection==='string'?m.selection.slice(0,400):'')
  }
  if(m.event==='page'&&Number.isInteger(m.page)&&data.pages[m.page]){page=m.page;onPage?.(page)}
  if(m.event==='invite'&&data.pages[page]?.layout==='invite')onInvite?.(page)
  if(m.event==='vote'&&onVote&&m.page===page&&Number.isInteger(m.choice)){
   const at=page,p=data.pages[at]
   if(p?.layout!=='poll'||!p.choices[m.choice])return
   const finish=error=>{
    if(!closed)frame.contentWindow?.postMessage({nonce,action:'poll',page:at,poll:polls[at],error},'*')
   }
   Promise.resolve().then(()=>onVote(at,m.choice)).then(result=>{
    if(!result?.counts)throw Error('Missing ballot totals')
    polls[at]=totals(p,result)
    finish(false)
   }).catch(()=>finish(true))
  }
  if(m.event==='link'&&data.links.includes(m.slug))onLink?.(m.slug)
  if(m.event==='progress'&&m.data&&typeof m.data==='object'&&JSON.stringify(m.data).length<1500){
   progress=m.data;onProgress?.(progress)
  }
 }
 window.addEventListener('message',receive)
 frame.src=(playerUrl||'/player.html').split('#')[0]+'#'+nonce
 container.replaceChildren(frame)
 return {
  frame,
  destroy(){closed=true;window.removeEventListener('message',receive);frame.remove()},
  update(next,index=page){data=cleanDraft(next);page=index;progress=null;send('show')},
  pause(){send('pause')},
  restart(){page=0;progress=null;onPage?.(0);send('show')}
 }
}

// Freeform pages have no access to the structured player's ballot, progress,
// invitation or navigation messages. A private port goes to our static wrapper,
// never to the document it displays. Don't transfer project or visitor metadata.
function mountDocument(container,frame,{project,playerUrl,onLink,onNavigate,onMenu,onEscape,onError}){
 const runtime=new URL('/runtime.html',playerUrl)
 if(runtime.origin===location.origin||!/^https?:$/.test(runtime.protocol))throw Error('The player needs its own origin.')
 let source=cleanDraft(project).sourceCode,version=0,ready=false,closed=false,paused=false
 let last=-Infinity,reported=false
 const {port1,port2}=new MessageChannel()
 const timeout=setTimeout(()=>problem('The page player could not start. Check the player connection.'),8000)
 function problem(message){
  if(!reported&&!closed){reported=true;onError?.(message)}
 }
 function draw(){
  reported=false
  version++
  if(ready&&!closed)port1.postMessage({source:paused?null:source,version,menu:!!onMenu,escape:!!onEscape})
 }
 port1.onmessage=({data:m})=>{
  if(closed||!m)return
  if(!ready&&m.event==='ready'){
   ready=true;clearTimeout(timeout);draw();return
  }
  if(!ready||m.version!==version)return
  if(m.event==='error'&&typeof m.message==='string')return problem(m.message.slice(0,240))
  if(!['resume','escape','link','navigate','context'].includes(m.event))return
  if(m.event==='navigate'){
   if(typeof m.href!=='string'||!m.href||m.href.length>2000||m.href!==m.href.trim()||
      /^[#]|[\u0000-\u001f\u007f\\]/.test(m.href)||typeof m.label!=='string'||m.label.length>160)return
   if(/^[a-z][a-z0-9+.-]*:/i.test(m.href)&&!/^https?:\/\//i.test(m.href))return
  }
  const now=performance.now()
  if(now-last<100)return
  last=now
  if(m.event==='resume'&&paused){paused=false;draw();return}
  if(paused)return
  if(m.event==='escape')onEscape?.()
  if(m.event==='navigate'){
   if(onNavigate)return onNavigate(m.href,m.label)
   const match=/^(?:https?:\/\/)?([a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?)\.echo\/?$/i.exec(m.href)
   if(match)onLink?.(match[1].toLowerCase())
  }
  if(m.event==='link'&&typeof m.slug==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(m.slug))onLink?.(m.slug)
  if(m.event==='context'&&onMenu&&Number.isFinite(m.x)&&Number.isFinite(m.y)){
   const box=frame.getBoundingClientRect()
   onMenu(box.left+Math.max(0,Math.min(m.x,box.width)),box.top+Math.max(0,Math.min(m.y,box.height)),typeof m.selection==='string'?m.selection.slice(0,400):'')
  }
 }
 frame.credentialless=true
 frame.addEventListener('load',()=>{
  if(!closed)frame.contentWindow?.postMessage('othernet:runtime','*',[port2])
 },{once:true})
 frame.src=runtime.href
 container.replaceChildren(frame)
 return {
  frame,
  destroy(){closed=true;clearTimeout(timeout);port1.close();frame.remove()},
  update(next){
   const clean=cleanDraft(next)
   if(!clean.sourceCode)throw Error('A complete document is required.')
   frame.title=clean.title||'Othernet player'
   if(source!==clean.sourceCode||paused){source=clean.sourceCode;paused=false;draw()}
  },
  pause(){paused=true;draw()},
  restart(){paused=false;draw()}
 }
}
