import {getGalleryOrigin,setGalleryOrigin,shareProject,importProject} from './share.mjs'
import {mountPlayer} from './studio-bridge.mjs'
import {esc} from './people-ui.mjs'

export function personalShelf({state,cover,icon}){
 if(!state.personal||!state.mine.length)return ''
 const items=state.mine.slice().sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,4)
 return '<section class="shelf private-shelf"><div class="web-head"><h2>On my internet</h2><a class="text-link" href="#/mine">My projects '+icon('arrow')+'</a></div>'+
 '<div class="project-grid">'+items.map(({id,draft})=>'<article class="towncard"><a class="poster" href="#/private/'+esc(id)+'">'+cover(draft.cover)+'</a>'+
  '<div class="card-info"><div><a class="card-name" href="#/private/'+esc(id)+'">'+esc(draft.title||'Untitled')+'</a><div class="by">'+icon('user')+' Private copy</div></div>'+
  '<a class="round" href="#/edit/'+esc(id)+'" title="Edit project" aria-label="Edit '+esc(draft.title)+'">'+icon('change')+'</a></div></article>').join('')+'</div></section>'
}

export function libraryIntro(ctx,cmd){
 const {state,icon}=ctx,personal=state.personal
 const origin=personal&&getGalleryOrigin()
 const actions=(state.shared?cmd('copy-address','Copy community address','chain','soft'):'')+cmd('import-project','Import file','book','outline-web')+'<a href="#/make" class="blue">'+icon('plus')+'New project</a>'
 const join=state.me?'':'<div class="local-join"><h2>'+(personal?'Keep a library on this computer':'Share a creation')+'</h2><p>'+
 (personal?'Create a local profile to save sites and games between visits. You can also try Studio and connect your AI as a guest.':'Sign in to save a private draft or submit a site or game for community review.')+'</p>'+
 '<div class="web-act">'+(personal||state.publicWeb?cmd('join',personal?'Create local profile':'Create an account','user','blue'):'')+cmd('auth','Sign in','','outline-web')+'</div></div>'
 return '<div class="web-head"><h1>'+(personal?'My internet':'My projects')+'</h1><div class="web-act">'+actions+'</div></div>'+
 (personal?'<section class="world-connect"><div class="world-emblem">'+icon('globe')+'</div><div><strong>'+(origin?'Your online community':'Take your creations online')+'</strong><p>'+
 (origin?esc(origin):'Keep projects here and send a copy to a community for review whenever you’re ready.')+'</p></div><div class="web-act">'+
 (origin?'<a href="'+esc(origin)+'/" target="_blank" rel="noopener noreferrer" class="blue">Visit community '+icon('arrow')+'</a>':'')+
 cmd('community',origin?'Change':'Connect a community','','outline-web')+'</div></section>':'')+join
}

export async function communitySettings({render,toast,sheet}){
 const current=getGalleryOrigin()
 const result=await sheet('Connect a community','<p>Enter the address of an Othernet server you trust. You can visit its front page or send a project for review. Connecting never uploads your library.</p>'+
 '<label>Community address<input type="url" name="origin" placeholder="https://community.example" autocomplete="off" maxlength="300" value="'+esc(current)+'"></label>'+
 (current?'<p>Clear the address to disconnect.</p>':''),'Save address',({origin})=>({origin:setGalleryOrigin(origin.trim())}))
 if(result){await render();toast(result.origin?'Community address saved.':'Community disconnected.')}
}

export function privateView(ctx,entry,{onContext,visit}={}){
 const {root,icon,playerUrl,state,go}=ctx,{draft,id}=entry
 document.body.classList.add('on-site')
 document.title=(draft.title||'Untitled')+' · Private copy'
 root.innerHTML='<div id="play-web"></div><button class="world-button" popovertarget="site-info" aria-label="Private project menu" title="Private project menu"><img alt="" src="/globe.svg"></button>'+
 '<aside id="site-info" popover aria-label="Private project"><div class="web-head"><h2>'+esc(draft.title||'Untitled')+'</h2><button popovertarget="site-info" class="round" aria-label="Close">'+icon('close')+'</button></div>'+
 '<p>Only you can open this working copy.</p><div class="web-act"><a href="#/edit/'+esc(id)+'" class="blue">'+icon('change')+'Edit</a>'+
 (state.personal?'<button id="private-share" class="outline-web">Share online</button>':'')+'<a href="#/mine" class="soft">My projects</a><a href="#/" class="soft">Discover</a></div></aside>'
 const panel=root.querySelector('#site-info')
 const player=mountPlayer(root.querySelector('#play-web'),{project:draft,playerUrl,preview:true,
  onLink:visit||(slug=>state.projects.some(p=>p.slug===slug)?go('/p/'+slug):ctx.toast('That destination is unavailable.')),
  onMenu:onContext||(()=>panel.showPopover()),onEscape:()=>panel.togglePopover()})
 const send=root.querySelector('#private-share')
 if(send)send.onclick=()=>{panel.hidePopover();shareProject(ctx,entry)}
 return ()=>{document.body.classList.remove('on-site');player.destroy()}
}
export {importProject,shareProject}
