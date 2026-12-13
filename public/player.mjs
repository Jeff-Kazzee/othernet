// The renderer only interprets a small declarative catalog of pages and games.
(()=>{
'use strict'
const nonce=location.hash.slice(1),root=document.querySelector('#stage')
const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const series=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const signal=(event,d={})=>parent.postMessage({nonce,event,...d},'*')
let d,index,progress,g,frame,run=null,audio=null,muted=true,trackTimer,polls={},canVote=false,canInvite=false
const btn=(what,label,extra='')=>'<button type="button" data-action="'+what+'" '+extra+'>'+label+'</button>'
const title=()=>esc(d.title||'Untitled')
const hex=(value,fallback='#254a7a')=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback
const bright=c=>parseInt(c.slice(1,3),16)*.299+parseInt(c.slice(3,5),16)*.587+parseInt(c.slice(5,7),16)*.114>160
const dark='#17213c'
const starts=(color,kind)=>'<svg class="print" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" role="img" aria-label="'+esc(kind)+' illustration"><rect width="640" height="360" fill="'+color+'"/>'
// Original spot illustrations for the four site themes. All geometry is local
// and fixed. Project data can select a motif, a color and its own 16px stamp.
function folio(kind){
 const glints=series(23,i=>'<path transform="translate('+(29+(i*149)%544)+' '+(32+i*i*23%386)+') scale('+(i%4*.22+.35)+')" d="M0 -9Q0 0 8 0Q0 0 0 9Q0 0 -8 0Q0 0 0 -9" fill="#fff0ba"/>')
 const paper='<rect width="600" height="500" fill="var(--accent)"/>'
 const band=(y,color)=>'<rect width="600" y="'+y+'" height="'+(500-y)+'" fill="'+color+'"/>'
 const inks=['#ffdf87','#ff9278','#fff5c4','#ffbad1']
 let body=''
 if(kind==='garden'){
  const bloom=(x,y,size,turn,n)=>'<g transform="translate('+x+' '+y+') rotate('+turn+') scale('+size+')">'+
   series(10,i=>'<g transform="rotate('+(i*36)+')"><path fill="'+inks[n]+'" d="M0 12C-17 41 -36 87 -20 105Q-7 121 0 108Q9 121 21 106C37 87 15 36 0 12Z"/><path d="M0 17 1 93M-8 30 -13 81M8 30 13 81" stroke="#843927" stroke-opacity=".27" stroke-width="1.4"/></g>')+
   '<circle r="29" fill="#f8ae3b"/><circle r="21" fill="#5a302a"/><circle r="15" fill="none" stroke="#ffd98c" stroke-width="5" stroke-dasharray="2 6"/><circle r="5" fill="#ffba54"/></g>'
  const leaf=(x,y,a,k,c)=>'<g transform="translate('+x+' '+y+') rotate('+a+') scale('+k+')"><path d="M0 0Q-33 -74 14 -169Q93 -37 0 0" fill="'+c+'"/><path d="M0 0 14 -153M5 -44 32 -68M9 -79 -5 -100" stroke="#133e34" stroke-width="3" fill="none" opacity=".6"/></g>'
  body=paper+'<rect width="600" height="500" fill="#06281e" opacity=".62"/>'+glints+
   '<g stroke="#e3efba" opacity=".38" fill="none"><circle cx="297" cy="249" r="229" stroke-dasharray="1 5"/><circle cx="297" cy="249" r="211"/><path d="M300 0V500M0 250H600" stroke-dasharray="4 7"/></g>'+
   series(22,i=>leaf((i*131)%630-15,530-i%3*42,i*37%133-65,.62+i%4*.25,['#35846a','#97ae52','#71ad80','#25654d'][i%4]))+
   '<g fill="none" stroke="#8dc678" stroke-width="6"><path d="M302 520Q367 324 323 128M188 520Q126 348 142 245M420 520Q535 315 474 283M286 514Q243 390 253 357"/></g>'+
   leaf(315,438,-18,1.2,'#589d58')+leaf(322,310,26,.72,'#83b868')+leaf(148,405,-44,.91,'#a5c862')+leaf(467,467,-42,.76,'#b4ce70')+
   bloom(319,149,1.12,12,3)+bloom(139,228,.81,-8,2)+bloom(467,266,.93,6,1)+bloom(254,365,.6,-18,0)
 }else if(kind==='museum'){
  body=paper+'<circle cx="377" cy="167" r="137" fill="#ffcf70"/>'+glints+
   '<path d="M0 217Q120 150 233 211T600 188V500H0" fill="#a9bd96"/><path d="M0 254Q153 194 329 255T600 212V500H0" fill="#598873"/>'+
   band(377,'#2b514c')+'<g fill="#14383c">'+[47,77,541,569].map((x,i)=>'<ellipse cx="'+x+'" cy="'+(290+i%2*21)+'" rx="21" ry="'+(113-i%2*18)+'"/>').join('')+'</g>'+
   '<path fill="#172f36" d="M101 202H499V385H101Z"/><path d="M78 190 300 72 522 190V207H78Z" fill="#fff0bc"/><path d="M123 180 300 88 477 180Z" fill="#d07d4d"/><circle cx="300" cy="142" r="22" fill="#ffe6a7"/><path d="M78 201H522M94 216H506" stroke="#cf8d60" stroke-width="7"/>'+
   series(6,i=>'<g transform="translate('+(106+i*70)+' 218)"><path fill="#ffe3a6" d="M0 0H39V13H34V142H39V154H0V142H5V13H0Z"/><path d="M12 14V140M20 14V140M28 14V140" stroke="#cf8b60" stroke-width="3"/></g>')+
   series(5,i=>'<rect x="'+(86-i*11)+'" y="'+(372+i*12)+'" width="'+(428+i*22)+'" height="10" fill="'+(i%2?'#d28e65':'#ffeac0')+'"/>')+
   '<path d="M150 500 221 432H379L450 500" fill="#d69464"/>'
 }else if(kind==='radio'){
  body=paper+'<rect width="600" height="500" fill="#130c24" opacity=".65"/>'+
   series(25,i=>'<path d="M-10 '+(78+i*14)+'Q152 '+(4+i*18)+' 308 '+(94+i*13)+'T640 '+(55+i*14)+'" fill="none" stroke="#ffd59b" stroke-width="2" opacity=".4"/>')+
   '<g transform="rotate(-12 300 250)"><rect x="76" y="120" width="470" height="302" rx="22" fill="#0b0b1e" opacity=".55"/><rect x="65" y="99" width="470" height="302" rx="22" fill="#292b40" stroke="#080920" stroke-width="6"/>'+
   '<rect x="86" y="116" width="428" height="203" rx="12" fill="#fceab6"/><path d="M86 185H514V280H86Z" fill="#f3694d"/><path d="M86 268H514" stroke="#ffaf4e" stroke-width="13"/><path d="M111 139H486M111 159H365" stroke="#ba9464" stroke-width="3"/>'+
   '<rect x="141" y="193" width="318" height="81" rx="40" fill="#151427"/><path d="M237 213H363V254H237Z" fill="#7a5453"/>'+
   [183,417].map(x=>'<g transform="translate('+x+' 233)"><circle r="29" fill="#dedac1"/><circle r="21" fill="#16182b" stroke="#16182b" stroke-width="11" stroke-dasharray="6 16"/></g>').join('')+
   '<path d="M136 399 163 332H437L464 399Z" fill="#3a4255" stroke="#0b0c1e" stroke-width="5"/>'+
   series(17,i=>'<rect x="'+(191+i*13)+'" y="344" width="6" height="7" rx="3" fill="#757688"/>')+
   '<path d="M96 370H122M478 370H505" stroke="#72717d" stroke-width="9"/><circle cx="192" cy="378" r="10" fill="#101124"/><circle cx="408" cy="378" r="10" fill="#101124"/></g>'
 }else if(kind==='atlas'||kind==='tide'){
  const land='M0 0H600V112Q507 114 495 184T422 251Q302 250 332 318T249 399Q143 402 106 500H0Z'
  body=paper+'<rect width="600" height="500" fill="#7dbace" opacity=".59"/>'+
   series(12,i=>'<path transform="translate('+(367+i*137%235)+' '+(288+i*19%220)+')" d="M0 0q8 8 16 0q8 8 16 0" stroke="#ddf4eb" fill="none" stroke-width="2"/>')+
   ['#e6f5da44','#c3eedb','#f7ebbe'].map((color,i)=>'<path transform="translate('+(22-i*11)+' '+(28-i*14)+')" d="'+land+'" fill="'+color+'"/>').join('')+
   '<path d="M0 80Q100 51 155 93T294 65L301 0H0Z M0 196Q73 156 68 261T0 387 M221 391Q172 302 265 273L307 327Q301 389 221 391" fill="#a4c88d"/>'+
   '<path d="M-30 380 288 -15M-8 158 240 406M86 -30 383 293M-15 260 620 4M-40 433 348 90 489 176M152 523 438 -18" stroke="#e1c787" stroke-width="17" fill="none"/><path d="M-30 380 288 -15M-8 158 240 406M86 -30 383 293M-15 260 620 4M-40 433 348 90 489 176M152 523 438 -18" stroke="#fffdf0" stroke-width="11" fill="none"/>'+
   '<path d="M-18 410Q127 429 139 330T228 207Q313 217 333 167T467 82Q511 20 612 47" stroke="#b94f35" stroke-width="5" stroke-dasharray="9 7" fill="none"/>'+
   series(19,i=>'<path transform="translate('+(12+i*67%275)+' '+(12+i*i*43%72)+')" d="M0 0V10" stroke="#957952" stroke-width="3"/><circle cx="'+(12+i*67%275)+'" cy="'+(12+i*i*43%72)+'" r="7" fill="#508464"/>')+
   '<g transform="translate(512 405)"><circle r="49" fill="#fff9e5" stroke="#224b50" stroke-width="3"/><circle r="42" fill="none" stroke="#224b50" stroke-dasharray="2 5"/><path d="M0 -33 12 0 0 33 -12 0Z" fill="#184451"/><path d="M0 -33 12 0H-12Z" fill="#cb512e"/></g>'
 }else if(kind==='zine'){
  body=paper+'<path d="M0 0H600V500H0Z" fill="#ffc369" opacity=".3"/>'+series(33,i=>'<path d="M0 '+(i*16)+'H600" stroke="#562724" opacity=".19"/>')+
   '<g transform="rotate(9 300 250)"><rect x="137" y="54" width="397" height="390" fill="#391e22" opacity=".4"/><rect x="126" y="42" width="397" height="390" fill="#f5dfa3"/>'+
   series(12,i=>'<circle cx="143" cy="'+(58+32*i)+'" r="6" fill="#53352a"/><path d="M153 '+(64+32*i)+'H517" stroke="#c7ad79" stroke-width="1.6"/>')+'</g>'+
   '<g transform="rotate(-13 293 250)"><rect x="76" y="73" width="344" height="361" fill="#162530" opacity=".4"/><rect x="69" y="66" width="344" height="361" fill="#fff6d5"/><rect x="86" y="83" width="310" height="289" fill="#244969"/><path d="M220 342Q230 225 278 105" stroke="#f7efce" stroke-width="3" fill="none"/>'+
   series(7,i=>'<g transform="translate('+(222+i*i*1.13)+' '+(329-i*32)+')"><path d="M0 0Q-56 0 -84 -74Q-25 -74 0 0" fill="#dce1b6"/><path d="M0 0Q71 0 89 -62Q28 -58 0 0" fill="#f7efce"/></g>')+
   '<path d="M91 393H195M209 393H278" stroke="#534536" stroke-width="6"/></g>'+
   '<path d="M205 47 378 55 373 97 203 84Z" fill="#ffcb73" opacity=".8"/><g transform="translate(441 337) rotate(14)"><circle r="69" fill="#ffcc66" stroke="#feeba9" stroke-width="4"/>'+series(11,i=>'<path transform="rotate('+(i*360/11)+')" d="M0 8V51" stroke="#b73b2a" stroke-width="11"/>')+'</g>'
 }else return ''
 return '<svg class="print" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="'+esc(kind)+' illustration">'+body+'</svg>'
}
function print(kind){
 if(d.type==='site'){
  const illustration=folio(kind)
  if(illustration)return illustration
 }
 const a=hex(d.theme),ink=bright(a)?dark:'#FFF1C1'
 const sky=series(46,i=>'<circle cx="'+(i*47%640)+'" cy="'+(i*i*23%258)+'" r="'+(i%3*.6+.6)+'" fill="#fffde9" opacity=".8"/>')
 let content=''
 if(kind==='radio'){
  content='<g transform="rotate(-8 300 180)"><rect x="162" y="70" width="320" height="225" rx="15" fill="#0f1b3a" stroke="#fdead0" stroke-width="4"/><rect x="180" y="88" width="284" height="132" rx="7" fill="#fae8c1"/><path d="M180 130h284v60H180z" fill="#e56247"/><rect x="217" y="144" width="208" height="36" rx="18" fill="#121b36"/>'+[245,390].map(x=>'<circle cx="'+x+'" cy="162" r="14" fill="#222" stroke="#f5e5b9" stroke-width="9" stroke-dasharray="4 4"/>').join('')+'<path d="M215 290l20-56h170l21 56z" fill="#303e57"/><path d="M205 110h110m-110 10h145" stroke="#222b38" stroke-width="4"/></g>'
 }else if(kind==='garden'){
  content=series(20,i=>'<g transform="translate('+(i*79%660)+' '+(120+i*73%230)+') rotate('+(i*27%74-32)+') scale('+(1+i%3*.25)+')"><path d="M0 0q27 70 0 255M0 110Q-70 88-54 45Q-12 50 0 110" fill="#183f3b" stroke="#183f3b" stroke-width="6"/>'+series(7,j=>'<ellipse transform="rotate('+(j*360/7)+')" cx="0" cy="24" rx="13" ry="28" fill="'+['#f6c9ce','#fe8a49','#fff0c9','#d0bfee'][i%4]+'"/>')+'<circle r="15" fill="#ffc452"/></g>')
 }else if(kind==='orbit'||kind==='arcade'||kind==='puzzle'){
  content='<g transform="rotate(-18 320 180)"><ellipse cx="320" cy="181" rx="273" ry="45" fill="none" stroke="#ffe0b8" stroke-width="14"/><circle cx="320" cy="180" r="111" fill="#ffbc85"/><path d="M245 102Q380 171 423 149M217 213Q310 264 412 244" fill="none" stroke="#ef785e" stroke-width="24"/><path d="M47 181a273 45 0 0 0 546 0" stroke="#ffe0b8" stroke-width="14" fill="none"/><circle cx="535" cy="301" r="22" fill="#e4ebff"/></g>'
 }else if(kind==='museum'||kind==='zine'){
  content='<path d="M88 132L320 37L555 132Z" fill="#fff1d3"/><path d="M150 126L320 60L490 126Z" fill="#c3936c"/><rect x="118" y="146" width="405" height="176" fill="#17233c"/>'+series(6,i=>'<path d="M'+(116+74*i)+' 144h41v14h-7v138h7v12h-41v-12h7V158h-7z" fill="#ffdfae"/>')+'<path d="M98 310h443v13H98zM77 327h483v14H77z" fill="#fff1d3"/>'
 }else{
  content='<circle cx="410" cy="106" r="68" fill="#ffe4a1"/><path d="M0 135 78 63l133 119 63-33 104 44 104-54 65 35 93-67v253H0z" fill="#62557c"/><path d="M0 195l155-67 122 80 93 10 135-29 135-44v215H0z" fill="#252e5b"/><path d="M0 221h640v139H0z" fill="'+(kind==='canyon'?'#ba6545':'#276087')+'"/>'+series(33,i=>'<rect x="'+(31*i%590)+'" y="'+(230+i*17%120)+'" width="'+(12+i*19%65)+'" height="2.5" fill="'+ink+'" opacity=".35"/>')+'<path d="M394 294h135l-21 22H415Z" fill="#151933"/><path fill="#ffeed4" d="M422 267h81v27h-81z"/><path d="M412 260h98v8h-98z" fill="#f3875b"/>'+series(5,i=>'<rect x="'+(429+i*15)+'" y="274" width="9" height="10" fill="#263254"/>')+'<path d="M0 294L71 206 152 185l61 56 13 52 63 67H0z" fill="#161f3e"/><path d="M121 199l8-87h14l8 87z" fill="#FFF6D6"/><path d="M125 154h22l2 18h-26Z" fill="#ed674c"/><path d="M124 106h24v15h-24z" fill="#ffe996"/><path d="M118 106l18-13 18 13z" fill="#181f37"/>'
 }
 return starts(a,kind)+sky+content+'</svg>'
}
function tone(freq,len=.3){
 if(muted)return
 try{
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
  const osc=audio.createOscillator(),amp=audio.createGain(),t=audio.currentTime
  osc.type='sine';osc.frequency.value=freq
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.11,t+.012);amp.gain.exponentialRampToValueAtTime(.0001,t+len)
  osc.connect(amp);amp.connect(audio.destination);osc.start(t);osc.stop(t+len+.01)
 }catch{}
}
function quiet(){
 clearInterval(trackTimer);trackTimer=null
 if(audio)audio.suspend().catch(()=>{})
}
function save(p){progress={...progress,...p};signal('progress',{data:progress})}
function links(){return d.links.length?'<footer><b>Elsewhere</b>'+d.links.map((s,i)=>btn('link:'+i,esc(s)+'.echo ↗')).join('')+'</footer>':''}
let inks=[]
function stamp(p){
 if(typeof p?.pixels!=='string'||!/^[0-9a-f]{256}$/.test(p.pixels)||!/[1-9a-f]/.test(p.pixels))return ''
 return '<svg class="pixel-layer" viewBox="0 0 16 16" role="img" aria-label="Pixel drawing" shape-rendering="crispEdges">'+series(256,i=>{
  const k=parseInt(p.pixels[i],16)
  return k?'<rect x="'+(i%16)+'" y="'+Math.floor(i/16)+'" width="1" height="1" fill="'+hex(inks[k])+'"/>':''
 })+'</svg>'
}
function image(p){
 const art=print(p?.image||d.cover)
 const layer=d.type==='site'||d.template==='story'?stamp(p):''
 return layer?'<figure class="print pixel-poster">'+art.replace('class="print"','class="backdrop"')+layer+'</figure>':art
}
const pageName=p=>esc(p?.title||'Untitled')
function go(i){
 if(!d.pages[i])return
 index=i
 quiet()
 signal('page',{page:i})
 save({page:i})
 render()
 scrollTo(0,0)
}
function exhibit(p){
 const choices=p.choices, result=polls[index],current=canVote?result?.choice:progress.polls?.[index]
 switch(p.layout){
 case 'gallery':
  return '<section class="gallery" aria-label="Open a print">'+(choices.length?choices:['First light','Afternoon','Dusk']).map((s,i)=>btn('zoom:'+i,(i?print(['garden','tide','orbit','museum','radio','zine'].filter(name=>name!==(p.image||d.cover))[i-1]):image(p))+'<span>'+esc(s)+'</span>')).join('')+'</section><dialog class="zoom" aria-label="Print preview"><div></div>'+btn('close','Close')+'</dialog>'
 case 'map':
  return '<section class="map" aria-label="Visit a stop">'+destinations().map(({page,i},n)=>btn('page:'+i,'<b>'+(n+1)+'</b><span>'+pageName(page)+'</span>')).join('')+'</section>'
 case 'invite':
  return '<section class="poll"><strong>Open to proposals</strong><p>Make a place to fill this page. Once approved, share its Othernet address in the project suggestions so the creator can link it here.</p>'+(canInvite?btn('invite','Open suggestions →','class="primary"'):'')+'</section>'
 case 'poll':
  return '<section class="poll"><strong>'+(Number.isInteger(current)?'Your pick · change anytime':'Choose a favorite')+'</strong>'+choices.map((s,i)=>btn('poll:'+i,(current===i?'✓ ':'')+esc(s)+(result?' · '+result.counts[i]:''),'aria-pressed="'+(current===i)+'"')).join('')+'<span role="status">'+(canVote?'One vote per member':'Your selection is a private preview.')+'</span></section>'
 case 'radio':
  return '<section class="radio" aria-label="Select a loop">'+(choices.length?choices:['Low tide','After hours','Shells']).map((s,i)=>btn('track:'+i,'<span aria-hidden="true">▶</span><strong>'+esc(s)+'</strong><small>Loop 0'+(i+1)+'</small>','aria-pressed="false"')).join('')+'</section>'
 default:return ''
 }
}
const destinations=()=>d.pages.map((page,i)=>({page,i})).filter(item=>item.i!==index)
const siteSymbols={
 museum:'M3 10 16 3 29 10Z M4 14H28M7 14V25M13 14V25M19 14V25M25 14V25M3 28H29',
 atlas:'M4 7 12 4 20 7 28 4V25L20 28 12 25 4 28Z M12 4V25M20 7V28',
 radio:'M4 13V19M10 8V24M16 3V29M22 9V23M28 13V19',
 zine:'M3 16H29M16 3V29M7 7 25 25M7 25 25 7'
}
function siteArt(p){
 if(p.layout==='gallery')return exhibit(p)
 const points=[[23,65],[38,42],[54,35],[77,17],[65,68],[31,17]]
 const pins=p.layout==='map'?destinations().slice(0,points.length).map(({page,i},n)=>{
  const [x,y]=points[n]
  return btn('page:'+i,String(n+1),'class="pin" style="left:'+x+'%;top:'+y+'%" aria-label="'+pageName(page)+'"')
 }).join(''):''
 return '<div class="site-art">'+image(p)+pins+'</div>'
}
function site(){
 const p=d.pages[index]||{title:d.title,body:d.description,layout:'article',choices:[]}
 const symbol='<svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+siteSymbols[d.template]+'"/></svg>'
 const nav='<nav aria-label="Site pages">'+d.pages.map((q,i)=>btn('page:'+i,i?pageName(q):'Home','aria-current="'+(i===index)+'"')).join('')+'</nav>'
 const many=d.pages.length>5||d.pages.reduce((n,q)=>n+q.title.length,0)>132
 const menu=many?'<details class="page-list"><summary>Pages · '+(index+1)+' / '+d.pages.length+'</summary>'+nav+'</details>':nav
 const head='<header>'+btn('page:0',symbol+'<b>'+title()+'</b>','class="site-name"')+(d.pages.length>1?menu:'')+'</header>'
 const next=(index+1)%d.pages.length
 const forward=d.pages.length>1&&p.layout==='article'?btn('page:'+next,'<span>'+(next?pageName(d.pages[next]):'Back to the start')+'</span><span aria-hidden="true">→</span>','class="primary"'):''
 const issue={museum:'Exhibit',atlas:'Guide',radio:'Side',zine:'Page'}[d.template]+' '+String(index+1).padStart(2,'0')
 const meta='<small class="issue"><span>'+issue+'</span>'+(d.tags.length?' / '+d.tags.map(esc).join(' · '):'')+'</small>'
 const text='<div class="copy">'+meta+'<h1>'+pageName(p)+'</h1><p>'+esc(p.body)+'</p>'+forward+(p.layout!=='gallery'?exhibit(p):'')+'</div>'
 root.innerHTML='<article class="site '+d.template+'">'+head+'<section class="feature">'+text+siteArt(p)+'</section>'+links()+'</article>'
}
function story(){
 const p=d.pages[index]
 if(!p){root.textContent='Add a first scene to begin.';return}
 root.innerHTML='<article class="tale"><header><b>'+title()+'</b>'+btn('page:0','Start over')+'</header><section>'+image(p)+'<div><small>Scene '+(index+1)+' · '+d.pages.length+'</small><h1>'+pageName(p)+'</h1><p>'+esc(p.body)+'</p><div class="choices">'+(p.choices.length?p.choices.map(c=>{const [l,n]=c.split('|');return Number.isInteger(+n)&&d.pages[n-1]?btn('page:'+(n-1),esc(l)+' →'):btn('none',esc(l)+' · Missing scene','disabled')}).join(''):'<b>The end</b>'+btn('page:0','Read again'))+'</div></div></section>'+links()+'</article>'
}
function track(i,target){
 const active=target.matches('.active')
 quiet();document.querySelectorAll('section.radio button').forEach(b=>{b.className='';b.firstChild.textContent='▶';b.setAttribute('aria-pressed','false')})
 if(active)return
 muted=false
 target.className='active';target.firstChild.textContent='Ⅱ';target.setAttribute('aria-pressed','true')
 let n=0
 const play=()=>{const notes=[0,7,12,14,16,19,24,26];tone((132+i*25)*2**(notes[(n*(3+i)+Math.floor(n/4))%8]/12),.73);n++}
 play();trackTimer=setInterval(play,280+i*37)
}

const artSprites={cat:'<path d="M-13 8v-20l9 6h8l9-6V8L4 13h-8Z" fill="#f6ab74"/><circle cx="-6" r="2"/><circle cx="6" r="2"/><path d="M-2 4h4l-2 2z"/>',
 star:'<path fill="#fffbd0" stroke="#ffb967" d="M0-17 5-5 17-3 8 5 10 16 0 10-11 16-8 5-17-3-5-5Z"/>',
 boat:'<path d="M-18 0h36L9 10H-9z" fill="#fc7f67"/><path d="M-12 0v-9h22V0Z" fill="#fff3bf"/><path d="M-8-4h15" stroke="#123047" stroke-width="3" stroke-dasharray="3"/>',
 orb:'<circle r="13" fill="#68ebc6"/><ellipse rx="17" ry="7" transform="rotate(25)" fill="none" stroke="#fff8de" stroke-width="2"/>'}
const gameInfo={
 ferry:'Ring the matching bell when the marker reaches the gold line. Tap a side or press A and D. Miss three and you turn back.',
 arcade:'Steer with the arrow keys, WASD or drag. Catch the golden sparks and avoid the coral spikes. Three hits end a run.',
 puzzle:'Flip two tiles at a time. Find every matching pair before the clock runs out. Use Tab and Enter or tap a tile.'
}
function planet(){return starts(hex(d.theme),d.cover)+'<defs><linearGradient id="sea" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#0b1035" stop-opacity=".67"/><stop offset=".6" stop-color="#201644" stop-opacity=".2"/><stop offset="1" stop-color="#171236" stop-opacity=".72"/></linearGradient></defs><path d="M0 0h640v360H0z" fill="url(#sea)"/>'+series(84,i=>'<circle cx="'+(i*47%640)+'" cy="'+(i*i*13%360)+'" r="'+(i%3*.6+.6)+'" fill="#fffde9" opacity=".6"/>')+'<circle cx="485" cy="80" r="57" fill="#f3b58b"/><path d="M356 85q120 60 253-9" stroke="#ffdac8" stroke-width="7" fill="none"/><path d="M0 322 69 267l49 29 96-26 47 65 58-31 55 18 117-46 40 38 50-20 58 35v40H0Z" fill="#151f4c" opacity=".8"/></svg>'}
function game(){
 const next=run?.won&&run.level<g.levels
 const current=run?.level||clamp(+progress.level||1,1,g.levels)
 const heading=run?(run.won?(next?'Level complete':'You made it!'):'Try another run'):title()
 const feedback=run?esc(run.message)+' · '+run.score+' points':esc(d.description)
 root.innerHTML='<article class="game"><section class="splash">'+(d.template==='arcade'?planet():image(d.pages[0]))+stamp(d.pages[0])+'<div><small>'+(run?'Level '+current+' / '+g.levels:'Best '+(progress.best||0)+' pts　·　'+g.levels+' level'+(g.levels===1?'':'s'))+'</small><h1>'+heading+'</h1><p>'+feedback+'</p><div class="row">'+btn('start:'+(next?current+1:run?.won?1:current),next?'Next level':run?'Play again':current>1?'Resume level '+current:'Play','class="start"')+(d.template==='ferry'?btn('practice','Practice'):'')+(current>1&&!run?.won?btn('start:1','Start over'):'')+'</div></div></section><p class="instructions">'+gameInfo[d.template]+'</p>'+links()+'</article>'
}
function render(){
 if(d.type==='site')site()
 else if(d.template==='story')story()
 else game()
}
function finish(won,message){
 if(!run?.playing)return
 run.won=won;run.message=message;run.playing=false
 cancelAnimationFrame(frame)
 if(!run.practice){
  const advance=won?run.level<g.levels?run.level+1:1:run.level
  save({level:advance,best:Math.max(progress.best||0,run.score)})
 }
 tone(won?880:120,.7)
 game()
}
function start(level,practice=false){
 cancelAnimationFrame(frame)
 run={level,practice,playing:true,time:0,points:0,score:0,lives:3,keys:new Set(),paused:false,last:performance.now(),cooldown:0}
 const puzzle=d.template==='puzzle',ferry=d.template==='ferry'
 const s=run
 s.diff=g.difficulty+level*.45
 s.target=g.goal+2*(level-1)
 s.limit=g.seconds+(ferry?Math.max(0,s.target*1.6-g.seconds+5):0)
 root.innerHTML='<article class="game active-game"><div class="hud"><strong id="count"></strong><span id="timer"></span><span id="lives"></span>'+btn('sound',muted?'Sound off':'Sound on')+btn('pause','Pause')+'</div><div class="field">'+(puzzle?'<div class="board"></div>':'<svg id="stage-svg" viewBox="0 0 640 360" role="img" aria-label="'+(ferry?'Bell lanes':'Collect the sparks')+'"></svg>')+'<div id="veil" hidden><h2>Paused</h2>'+btn('pause','Resume')+btn('exit','Quit run')+'</div></div>'+(ferry?'<div class="bells">'+btn('ring:0','A · Low bell')+btn('ring:1','D · High bell')+'</div>':'')+'<div class="help"><span id="live" aria-live="polite">'+(ferry?'Ring on the gold line':puzzle?'Match two of a kind':'Drag to move or use the arrow keys')+'</span>'+btn('exit','Quit')+'</div></article>'
 if(puzzle)buildPuzzle()
 else if(ferry)buildFerry()
 else buildArcade()
 updateHud();frame=requestAnimationFrame(loop)
}
function updateHud(){
 const s=run
 $('#count').textContent=(s.practice?'Practice':'L'+s.level)+' · '+s.points+' / '+s.target
 $('#timer').textContent=s.practice?'':Math.ceil(s.limit-s.time)+'s'
 $('#lives').textContent=d.template==='puzzle'||s.practice?'':('♥'.repeat(Math.max(0,s.lives)))
}
function pause(value=true){
 if(!run?.playing){quiet();return}
 if(run.paused===value)return
 run.paused=value
 $('#veil').hidden=!value
 $('.hud button[data-action=pause]').textContent=value?'Resume':'Pause'
 $('.board')?.toggleAttribute('inert',value)
 if(value){cancelAnimationFrame(frame);run.keys.clear();quiet()}
 else{run.last=performance.now();frame=requestAnimationFrame(loop)}
}
function loop(stamp){
 const s=run
 if(!s?.playing||s.paused)return
 const dt=Math.max(0,Math.min(.07,(stamp-s.last)/1000));s.last=stamp;s.time+=dt
 if(!s.practice&&s.time>=s.limit){finish(false,'Time is up');return}
 if(d.template==='ferry')stepFerry()
 else if(d.template==='arcade')stepArcade(dt)
 else if(s.clear&&s.clear<s.time){
  s.clear=null
  for(const b of s.open){b.classList.remove('flipped');b.setAttribute('aria-label','Hidden tile '+(+b.dataset.action.split(':')[1]+1))}
  s.open=[]
 }
 if(s.playing){updateHud();frame=requestAnimationFrame(loop)}
}
const glyphs=['✦','♧','✿','★','♢','♛','♫','●','✚','✧','☼','☂']
function buildPuzzle(){
 const s=run
 s.target=clamp(Math.round(g.goal*.65)+g.difficulty-1+s.level-1,3,12)
 const cards=[...glyphs.slice(0,s.target),...glyphs.slice(0,s.target)]
 for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]]}
 s.cards=cards;s.open=[]
 $('.board').style.setProperty('--cols',s.target<=3?3:s.target<=8?4:6)
 $('.board').innerHTML=cards.map((c,i)=>btn('flip:'+i,'<span aria-hidden="true">'+c+'</span>','aria-label="Hidden tile '+(i+1)+'"')).join('')
}
function flip(b,i){
 const s=run
 if(!s?.playing||s.paused||s.open.length===2||b.disabled||s.open.includes(b))return
 b.classList.add('flipped');b.setAttribute('aria-label',s.cards[i]);s.open.push(b);tone(325)
 if(s.open.length===2){
  const [a]=s.open
  if(a.textContent===b.textContent){
   s.open.forEach(n=>n.disabled=true);s.open=[]
   s.points++;s.score+=100;$('#live').textContent='A match!';tone(660)
   if(s.points===s.target)finish(true,'Every pair found')
  }else{s.clear=s.time+.68;$('#live').textContent='Try another pair'}
 }
}
function hit(message){
 const s=run
 if(!s.practice)s.lives--
 tone(148);$('#live').textContent=message
 if(s.lives===0)finish(false,message)
}
function buildFerry(){
 const s=run
 s.gap=s.practice?1.65:1.49-s.diff*.15
 s.travel=2.7-.25*s.diff;s.window=s.practice?.57:.4-.045*s.diff
 s.notes=Array.from({length:Math.max(32,s.target+10)},(_,i)=>({t:2.4+i*s.gap,side:Math.random()>.5?1:0}))
 s.next=0
 $('#stage-svg').innerHTML='<g>'+image({image:'ferry'}).replace('<svg ','<svg width="640" height="360" ')+'</g><rect width="640" height="360" fill="#0f1746" opacity=".3"/><path fill="#0a1136" opacity=".65" d="M115 0h165v360H115zM360 0h165v360H360z"/><path stroke="#ffe29f" stroke-width="6" d="M96 282h448"/><g fill="#ffecba" text-anchor="middle" font-family="system-ui" font-size="26" font-weight="700"><text x="198" y="329">A</text><text x="442" y="329">D</text></g><g id="notes"></g>'
}
function stepFerry(){
 const s=run,first=s.notes[s.next]
 if(s.time>first.t+s.window){s.next++;hit('Missed the beat');if(!s.playing)return}
 if(s.next>s.notes.length-5)s.notes.push({t:s.notes.at(-1).t+s.gap,side:Math.random()>.5?1:0})
 $('#notes').innerHTML=s.notes.slice(s.next,s.next+5).map(note=>{
  const y=282-(note.t-s.time)*300/s.travel
  return '<g transform="translate('+(note.side?442:198)+' '+y+')"><circle r="24" fill="'+(note.side?'#9df3e7':'#ffc28a')+'" stroke="#fff" stroke-width="3"/><text y="9" font-size="25" fill="#132039" font-family="system-ui" font-weight="700" text-anchor="middle">'+(note.side?'D':'A')+'</text></g>'
 }).join('')
}
function ring(side){
 const s=run
 if(!s?.playing||s.paused||s.time<s.cooldown)return
 s.cooldown=s.time+.18
 const note=s.notes[s.next],distance=Math.abs(note.t-s.time)
 if(distance>s.window){hit('Too early');return}
 s.next++
 if(note.side!==side){hit('Wrong bell');return}
 s.points++;s.score+=distance<.1?150:100
 tone(side?660:440,.45)
 $('#live').textContent=distance<.1?'Perfect!':'On beat!'
 if(s.points>=s.target)finish(true,'Docked in Port Echo')
}
function buildArcade(){
 const s=run
 s.pos={x:320,y:296};s.spawn=.1;s.items=[];s.spawnCount=0
 const svg=$('#stage-svg')
 svg.innerHTML=planet().replace('<svg ','<svg width="640" height="360" ')+'<g id="stars"></g><g id="hero">'+artSprites[g.sprite]+'</g>'
 function steer(e){
  if(s.paused)return
  const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  s.touch={x:clamp(v.x,18,622),y:clamp(v.y,15,345)}
 }
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);steer(e)}
 svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))steer(e)}
}
function stepArcade(dt){
 const s=run,p=s.pos,move=dt*310
 if(s.touch){
  const dx=s.touch.x-p.x,dy=s.touch.y-p.y
  const r=Math.min(1,move/Math.max(.001,Math.hypot(dx,dy)))
  p.x+=dx*r;p.y+=dy*r
 }else{
  const dir=(a,b)=>+(s.keys.has(a)||s.keys.has(b))
  p.x=clamp(p.x+move*(dir('d','arrowright')-dir('a','arrowleft')),18,622)
  p.y=clamp(p.y+move*(dir('s','arrowdown')-dir('w','arrowup')),15,345)
 }
 $('#hero').setAttribute('transform','translate('+p.x+' '+p.y+')')
 if(s.time>=s.spawn){
  const hazard=s.spawnCount++%3===2
  s.items.push({x:20+Math.random()*600,y:-20,hazard,v:(hazard?104:74)+s.diff*22})
  s.spawn=s.time+Math.max(.32,.8-s.diff*.08)
 }
 const sprites=[]
 for(const o of s.items){
  o.y+=dt*o.v
  if(Math.hypot(o.x-p.x,o.y-p.y)<26){
   o.y=400
   if(o.hazard)hit('Hit a spike')
   else{s.score+=100;s.points++;tone(580);$('#live').textContent='Spark collected!'}
   if(!s.playing)return
   if(s.points>=s.target){finish(true,'All sparks collected');return}
  }
  sprites.push('<g transform="translate('+o.x+' '+o.y+')">'+(o.hazard?'<path d="M0 -17l5 8 10-2-3 10 7 7-12 1-7 12-7-12-12-1 7-7-3-10 10 2Z" fill="#fa634e" stroke="#ffc9b6" stroke-width="2"/><circle r="6" fill="#722940"/>':'<path d="M0-14L10 0 0 14-10 0Z" fill="#ffcf52" stroke="#fff0ba" stroke-width="3"/>')+'</g>')
 }
 s.items=s.items.filter(o=>o.y<382)
 $('#stars').innerHTML=sprites.join('')
}
root.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b)return
 const [a,n]=b.dataset.action.split(':'),i=Number(n)
 if(a==='link')signal('link',{slug:d.links[i]})
 if(a==='page')go(i)
 if(a==='zoom'){$('.zoom div').innerHTML=b.innerHTML;$('.zoom').showModal()}
 if(a==='close')$('.zoom').close()
 if(a==='invite')signal('invite')
 if(a==='poll'){
  if(canVote){
   document.querySelectorAll('.poll button').forEach(n=>n.disabled=true)
   $('.poll [role=status]').textContent='Saving vote…'
   signal('vote',{page:index,choice:i})
  }else{save({polls:{...progress.polls,[index]:i}});site()}
 }
 if(a==='track')track(i,b)
 if(a==='start')start(i)
 if(a==='practice')start(1,true)
 if(a==='sound'){muted=!muted;b.textContent=muted?'Sound off':'Sound on';tone(500)}
 if(a==='pause')pause(!run.paused)
 if(a==='exit'){cancelAnimationFrame(frame);run=null;game()}
 if(a==='flip')flip(b,i)
 if(a==='ring')ring(i)
})
window.addEventListener('keydown',e=>{
 if(!run?.playing)return
 const k=e.key.toLowerCase()
 if(k==='escape'||k==='p'){pause(!run.paused);return}
 if(run.paused||d.template==='puzzle')return
 if(['a','s','d','w','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
  e.preventDefault()
  if(d.template==='ferry'){
   if(!e.repeat&&['a','d','arrowleft','arrowright'].includes(k))ring(k==='a'||k==='arrowleft'?0:1)
  }else{run.keys.add(k);run.touch=null}
 }
})
window.addEventListener('keyup',e=>run?.keys.delete(e.key.toLowerCase()))
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('blur',()=>{if(run?.playing)pause()})
window.addEventListener('message',e=>{
 if(e.source!==parent||!e.data||e.data.nonce!==nonce)return
 if(e.data.action==='pause'){pause();return}
 if(e.data.action==='poll'){
  if(e.data.poll)polls[e.data.page]=e.data.poll
  if(index===e.data.page&&d.pages[index]?.layout==='poll'){
   site()
   if(e.data.error)$('.poll [role=status]').textContent='Your vote was not saved. Please try again.'
  }
  return
 }
 if(e.data.action!=='show')return
 quiet();cancelAnimationFrame(frame);run=null
 d=e.data.project;g=d.game;progress=e.data.progress||{};inks=e.data.inks||[]
 polls=e.data.polls||{};canVote=e.data.canVote;canInvite=e.data.canInvite;canMenu=!!e.data.canMenu
 const requested=e.data.page??progress.page??0
 index=Number.isInteger(requested)&&d.pages[requested]?requested:0
 root.style.setProperty('--accent',hex(d.theme))
 root.style.setProperty('--contrast',bright(hex(d.theme))?dark:'#fff')
 render();scrollTo(0,0)
})
let canMenu=false
document.addEventListener('contextmenu',e=>{
 if(!canMenu)return
 e.preventDefault()
 signal('context',{x:e.clientX,y:e.clientY,selection:window.getSelection()?.toString().slice(0,400)||''})
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!document.querySelector('dialog[open]'))signal('escape')
})
if(parent!==window&&nonce)signal('ready')
})()
