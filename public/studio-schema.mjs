// Shared by the browser and server. Treat sourceCode as text everywhere except
// the dedicated sandbox. These checks are triage, never a JavaScript sandbox.
import {parseAddress} from './addresses.mjs'

export const sourceLimit=36000
// Only navigation targets have synthetic meaning. Leave resource URLs, scripts,
// attribute text, link labels and query values available to the usual checks.
export function reviewAddress(address){
 const target=address.replace(/^(?:https?:\/\/)?(?:www\.)?/i,'')
 try{return decodeURIComponent(target)}catch{return target}
}
function reviewAnchor(tag){
 return tag.replace(/\s([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/g,(attr,name,dq,sq,bare)=>{
  if(name.toLowerCase()!=='href')return attr
  const value=(dq??sq??bare).trim()
  if(!/^(?:https?:\/\/|www\.)/i.test(value)||!parseAddress(value))return attr
  return attr.replace(value,()=>reviewAddress(value))
 })
}
export function sourceForReview(source){
 return source.normalize('NFKC')
  .replace(/&#(x[0-9a-f]{1,6}|\d{1,7});?|\\(?:u\{([a-f\d]{1,6})\}|u([a-f\d]{4})|x([a-f\d]{2}))/gi,(_,html,u,v,x)=>{
   const n=html?/^x/i.test(html)?parseInt(html.slice(1),16):+html:parseInt(u||v||x,16)
   return n<=0x10ffff?String.fromCodePoint(n):'\ufffd'
  })
  .replace(/&colon;/gi,':').replace(/&sol;/gi,'/').replace(/&(?:nbsp|tab|newline);/gi,' ')
  .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'')
  .replace(/https?:\/\/www\.w3\.org\/(?:2000\/svg|1999\/xlink)(?=["'\s>])/gi,'')
  .replace(/<(?:a|area)\s[^<>]*>/gi,reviewAnchor)
}
export function sourceIssue(source){
 if(typeof source!=='string'||!source.trim()||source.length>sourceLimit)return 'Use an HTML document of up to 36,000 characters.'
 if(!/^\s*(?:<!doctype\s+html\s*>\s*)?<html(?:\s[^>]*)?>[\s\S]*<\/html\s*>\s*$/i.test(source))return 'Return a complete document with opening and closing html tags.'
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/.test(source))return 'Remove hidden control characters from the document.'
 const code=sourceForReview(source)
 if(/<\s*(?:base|link|iframe|frame|frameset|object|embed|portal|fencedframe)\b|<meta\b[^<>]*http-equiv/i.test(code)
  ||/<[a-z][^<>]*\s(?:formaction|action|srcdoc|srcset|src|ping)\s*=/i.test(code))
  return 'Use only self-contained content. Remove frames, redirects, linked files and form actions.'
 if(/<input\b[^<>]*\btype\s*=\s*["']?\s*(?:password|file)\b/i.test(code)
  ||/\b(?:api[_ -]?key|password|authorization|secret)\s*[:=]\s*\S{6,}|\b(?:sk-|oc_sk_)[a-z0-9_-]{12,}/i.test(code))
  return 'Remove passwords, file inputs or possible API keys before running this page.'
 if(/\b(?:https?|ftp|file|wss?)\s*:\s*\/\/|\b(?:javascript|vbscript|mailto|blob)\s*:|\bdata\s*:\s*[a-z]+\//i.test(code)
  ||/\bhref\s*=\s*["']?\s*\/\/|@import\b/i.test(code))
  return 'Use inline resources and Othernet links only.'
 if(/\b(?:fetch|import|eval|Function|open|postMessage|sendBeacon|showOpenFilePicker)\s*\(/.test(code)
  ||/\b(?:XMLHttpRequest|WebSocket|WebTransport|EventSource|RTCPeerConnection|RTCDataChannel|Worker|SharedWorker|serviceWorker|localStorage|sessionStorage|indexedDB|cookieStore|BroadcastChannel)\b/.test(code)
  ||/\b(?:window|document|self|globalThis)\s*\.\s*(?:parent|top|opener|location|cookie|write|writeln)\b/.test(code)
  ||/\blocation\s*(?:=(?!=)|\.\s*(?:href|replace|assign|reload)\b)/.test(code))
  return 'Remove network, browser navigation, storage, dynamic code or messaging features.'
 return ''
}
export const covers=['ferry','museum','radio','orbit','canyon','arcade','garden','puzzle','story','atlas','zine','tide']
export const layouts=['article','gallery','map','radio','poll','invite']
export const sprites=['boat','star','orb','cat']
// Transparent + fifteen fixed inks. Each character is a row-major cell.
export const inks=Object.freeze(['','#15213e','#ffffff','#959fbb','#4c3eb5','#345fdb','#74d3fa','#127c64','#8dd769','#ffe371','#f49748','#d83b49','#fd8eb8','#a968cf','#975739','#f4d6b5'])
export const validPixels=value=>typeof value==='string'&&/^[0-9a-f]{256}$/.test(value)
export function pixelArt(pixels){
 if(!validPixels(pixels)||!/[1-9a-f]/.test(pixels))return ''
 const cells=Array.from(pixels,(c,i)=>c==='0'?'':'<rect x="'+(i%16)+'" y="'+Math.floor(i/16)+'" width="1" height="1" fill="'+inks[parseInt(c,16)]+'"/>').join('')
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" role="img" aria-label="Pixel drawing" shape-rendering="crispEdges">'+cells+'</svg>'
}
export const templates={
 museum:{type:'site',name:'Exhibition',description:'Lead visitors through a collection, from the front desk to a gallery.',color:'#1c675d'},
 zine:{type:'site',name:'Field notes',description:'Publish a cover story, a second feature and a reader ballot.',color:'#b13742'},
 atlas:{type:'site',name:'Walking map',description:'Link illustrated places with a map and clickable stops.',color:'#316f99'},
 radio:{type:'site',name:'Listening room',description:'Share original instrumental loops and notes from the booth.',color:'#843699'},
 ferry:{type:'game',name:'Bell crossing',description:'Dock by ringing the right bell on each beat. Use A and D or tap.',color:'#5252be'},
 arcade:{type:'game',name:'Starlight run',description:'Collect sparks and dodge hazards. Use arrows, WASD or drag.',color:'#305bac'},
 puzzle:{type:'game',name:'Matching pairs',description:'Find the matching illustrations before time runs out.',color:'#a13d65'},
 story:{type:'game',name:'Branching tale',description:'Write scenes that lead to new choices and alternate endings.',color:'#904529'}
}
const text=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,n).trim():''
const array=s=>Array.isArray(s)?s:[]
const bounded=(n,min,max,d)=>Number.isFinite(+n)?Math.min(max,Math.max(min,Math.round(+n))):d
export function slugify(value){
 return text(value,200).toLowerCase().replace(/\.echo(?:\/.*)?$/,'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,48).replace(/^-+|-+$/g,'')
}
export function normalizeContent(project={}){
 const template=typeof project.template==='string'&&Object.hasOwn(templates,project.template)?project.template:project.type==='game'?'arcade':'museum'
 const g=project.game||{}
 const game={difficulty:bounded(g.difficulty,1,3,2),levels:bounded(g.levels,1,5,2),seconds:bounded(g.seconds,15,180,60),sprite:sprites.includes(g.sprite)?g.sprite:template==='ferry'?'boat':'star',goal:bounded(g.goal,3,30,8)}
 const pages=array(project.pages).slice(0,20).map(p=>({
   title:text(p?.title,80),body:text(p?.body,3000),
   layout:layouts.includes(p?.layout)?p.layout:'article',image:covers.includes(p?.image)?p.image:'',
   choices:array(p?.choices).slice(0,6).map(c=>text(c,100)).filter(Boolean),
   ...(validPixels(p?.pixels)&&/[1-9a-f]/.test(p.pixels)?{pixels:p.pixels}:{})
 }))
 return {template,pages,game}
}
export function cleanDraft(project={}){
 const {template,pages,game}=normalizeContent(project)
 const hasSource=Object.hasOwn(project,'sourceCode')
 let address
 if(project.address!==undefined&&project.address!==''){
  if(hasSource&&typeof project.address==='string')address=parseAddress(project.address)?.url
  if(!address)throw Error('Enter a valid synthetic address for an interactive page.')
 }
 if(hasSource){
  const issue=sourceIssue(project.sourceCode)
  if(issue)throw Error(issue)
 }
 return {
  ...(hasSource?{sourceCode:project.sourceCode}:{}),
  ...(address?{address}:{}),
  title:text(project.title,80),description:text(project.description,300),slug:slugify(project.slug),
  type:templates[template].type,template,pages,game,
  cover:covers.includes(project.cover)?project.cover:template,
  theme:typeof project.theme==='string'&&/^#[0-9a-f]{6}$/i.test(project.theme)?project.theme:'#2846bf',
  comments:project.comments===true,remix:project.remix===true,residents:project.residents===true,promote:project.promote===true,
  tags:[...new Set(array(project.tags).map(t=>text(t,24).toLowerCase()).filter(Boolean))].slice(0,6),
  links:[...new Set(array(project.links).map(slugify).filter(Boolean))].slice(0,12)
 }
}
export function makeDraft(spec={}){
 const {template}=normalizeContent(spec), t=templates[template],title=text(spec.title,80)||t.name
 const cover=covers.includes(spec.cover)?spec.cover:template
 const intro=spec.description||t.description
 const page=(title,body,image=cover,layout='article',choices=[])=>({title,body,image,layout,choices})
 const stock={
  museum:[page(title,intro),page('The collection','Three pieces, three stories. Open a print to inspect the details.',cover,'gallery',['Opening night','Across the bay','The last light']),page('Guest book','Which keepsake should stay on display?','tide','poll',['The opening print','The panorama','The final sketch'])],
  zine:[page(title,intro),page('From the editor','This issue began as a pile of clippings on a kitchen table. One by one, the scraps found their match.','garden'),page('Next issue','Choose our next cover story.','canyon','poll',['Field recordings','Creative rituals','Tiny museums'])],
  atlas:[page(title,intro,'atlas','map'),page('First stop','Take a minute here to look back at the town lights. Watch for a flash across the water.','ferry'),page('The garden','Walk the quiet path under the old glass roof. The night flowers open just before the last ferry.','garden')],
  radio:[page(title,intro,cover,'radio',['Harbor lights','Sea glass','Night bus']),page('Liner notes','This set was recorded in the small hours. Listen on headphones for the low notes.','tide'),page('Request line','Which mood should start the next show?','radio','poll',['Dreamy','Bright','Restless'])],
  story:[page(title,intro,cover,'article',['Follow the glow|2','Take the stairs|3']),page('The silver thread','A tiny light moves above the waves. There is just enough rope for one more crossing.','tide','article',['Cross the water|4','Head back|1']),page('The locked door','A voice from the other side says the key was here all along. You find it in your coat pocket.','museum','article',['Open the door|5','Return to the shore|2']),page('Across the bay','You reach the opposite shore as dawn breaks. There are two sets of footprints in the sand. One of them is yours.','ferry'),page('A different sky','The old observatory comes to life. For one night you have the entire sky to yourself.','orbit')]
 }
 return cleanDraft({title,description:intro,theme:t.color,comments:true,promote:true,tags:[template],...spec,
  slug:spec.slug||slugify(title),template,cover,pages:spec.pages??((!spec.sourceCode&&stock[template])||[page(title,intro)])})
}
export function validateDraft(draft){
 const issues=[]
 if(Object.hasOwn(draft,'sourceCode')){
  const issue=sourceIssue(draft.sourceCode)
  if(issue)issues.push(issue)
 }
 if(!draft.title||!draft.slug||!draft.description)issues.push('Add a title, address and description.')
 if(!draft.pages.length||draft.pages.some(p=>!p.title||!p.body))issues.push('Give every page a title and some text.')
 if(draft.type==='site'&&draft.pages.some(p=>p.layout==='poll'&&new Set(p.choices).size<2))issues.push('Each poll needs at least two distinct options.')
 if(draft.template==='story'&&draft.pages.length){
  const seen=new Set(),queue=[0]
  let ending=false
  while(queue.length){
   const i=queue.shift()
   if(seen.has(i))continue
   seen.add(i)
   if(!draft.pages[i].choices.length)ending=true
   for(const c of draft.pages[i].choices){
    const m=c.match(/^([^|]+)\|([1-9]\d?)$/)
    if(!m||!m[1].trim()||+m[2]>draft.pages.length)return [...issues,'Write each story choice as Label|2, using a page that exists.']
    queue.push(+m[2]-1)
   }
  }
  if(!ending||seen.size!==draft.pages.length||seen.size<2)issues.push('Connect all scenes and leave at least one ending without choices.')
 }
 return issues
}
