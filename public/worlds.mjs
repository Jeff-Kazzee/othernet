// These small local pages run in the same isolated player as a generated page.
// Assemble complete, editable documents. Never insert prompt text into source.
function page({slug,title,type,description,body,css,run,settings=''}) {
 return `<!doctype html>
<html lang="en" data-world="${slug}" data-period="sunset" data-color="original" ${settings}>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="othernet-type" content="${type}"><meta name="description" content="${description}">
<style>
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif}
button,select,input{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
button{border:0}
a{color:inherit;text-decoration:none}
a:hover{text-decoration:underline}
:focus-visible{outline:3px solid currentColor;outline-offset:3px}
[data-color=blue]{--tint:215}
[data-color=green]{--tint:149}
[data-color=pink]{--tint:322}
[data-color=purple]{--tint:268}
[data-color=orange]{--tint:24}
[data-color=red]{--tint:354}
[data-color=yellow]{--tint:49}
[data-color=teal]{--tint:177}
${css}
</style></head>
<body>${body}
<script>
(${run.toString()})(document.documentElement.dataset)
</script>
</body></html>`
}

const afterglow={
 slug:'afterglow',title:'Afterglow',type:'site',
 prompt:'Build a music sequencer',followup:'Set the tempo to 144 bpm',
 description:'Compose a loop over a mountain lake with a pocket synthesizer and drum machine.',
 settings:'data-tempo="104"',
 body:`
<header>
 <canvas id="lake" aria-hidden="true"></canvas>
 <div class="top">
  <h1><i aria-hidden="true"></i>Afterglow</h1>
  <nav><a href="https://kickflip.echo/">Skate park ↗</a> <a href="https://fernery.echo/">Garden ↗</a></nav>
 </div>
</header>
<main>
 <div class="desk">
  <section aria-label="Playback">
   <button id="play"><b aria-hidden="true"></b><span>Play</span></button>
   <label><output for="tempo"></output> BPM <input id="tempo" type="range" min="55" max="200" aria-label="Tempo"></label>
   <select aria-label="Choose a loop"><option>Sun flare</option><option>Night bus</option><option>Slow orbit</option><option disabled>Custom</option></select>
   <button id="mix" title="Generate a new loop"><span aria-hidden="true">✦</span> Shuffle</button>
   <button id="clear">Clear</button>
  </section>
  <div id="grid" role="group" aria-label="16 step pattern"></div>
  <footer><small>Tap a pad to edit your loop</small><button id="half">Steps 1–8 ⇄</button><small class="pc">Space to play or pause</small></footer>
 </div>
 <p id="notice" role="status"></p>
</main>`,
 css:`
:root{color-scheme:dark;--accent:hsl(var(--tint,17) 100% 69%);--key:hsl(var(--tint,20) 100% 74%);--mid:hsl(calc(var(--tint,15) - 52) 86% 72%);--low:hsl(calc(var(--tint,15) - 115) 100% 79%);--pad:#312e40}
body{background:#100e1a;color:#fff7f4}
header{height:clamp(172px,36vh,480px);position:relative;overflow:hidden}
#lake{position:absolute;width:100%;height:100%;image-rendering:pixelated}
.top,main{width:min(92vw,1180px);margin:auto;position:relative}
.top{display:flex;justify-content:space-between;align-items:center;padding-top:clamp(20px,4.5vh,60px)}
h1{display:flex;gap:.32em;align-items:center;margin:0;letter-spacing:-.072em;font:italic 900 clamp(35px,4.4vw,75px)/1 Arial,sans-serif;text-shadow:1px 3px 14px #210f4350}
h1 i{width:.94em;height:.88em;border-radius:50%;background:linear-gradient(#ffedb1,#ff9a6c 55%,#ff669e);mask-image:linear-gradient(#000 49%,transparent 49% 56%,#000 56% 65%,transparent 65% 72%,#000 72% 80%,transparent 80% 87%,#000 87%)}
nav{display:flex;gap:1.6em;font-size:14px;font-weight:bold;text-shadow:0 2px 5px #20142f}
main{margin-top:clamp(-82px,-6vh,-28px)}
.desk{background:linear-gradient(158deg,#242031,#191622 72%);border:1px solid #494157;border-top-color:#73627a;padding:clamp(16px,2.1vw,34px);border-radius:24px;box-shadow:0 6px #0b0911,0 15px 44px #06030b55}
section,footer,label,button{display:flex;align-items:center}
section{gap:12px;flex-wrap:wrap}
button,select{color:#f3edf8;border:1px solid #494254;background:#312c40;border-radius:10px;padding:0 16px;height:44px;font-size:14px;gap:.65em;font-weight:bold}
button:hover,select:hover{filter:brightness(1.2)}
#mix span{font-size:1.4em;color:var(--key)}
#play{background:var(--accent);border:none;color:#281423;min-width:120px;justify-content:center;font-size:16px;border-radius:99px}
#play b{width:14px;height:15px;background:currentColor;clip-path:polygon(5% 0,100% 50%,5% 100%)}
#play.on b{clip-path:polygon(0 0,36% 0,36% 100%,63% 100%,63% 0,99% 0,99% 100%,0 100%)}
label{margin:0 auto 0 12px;gap:8px;font:700 12px monospace;letter-spacing:.06em;color:#beb6cd}
output{font:700 20px monospace;color:#fff5f1;min-width:3ch;text-align:right}
input{width:clamp(78px,11vw,170px);margin-left:8px;accent-color:var(--accent)}
#grid{display:grid;grid-template-columns:52px repeat(16,1fr);gap:clamp(4px,.56vw,9px);margin:clamp(10px,2.6vh,32px) 0 0}
#grid span{display:grid;align-items:center;color:var(--row,#afa4c5);font:600 14px monospace}
#grid .beat{text-align:center;font:12px monospace;padding:.3em 0}
#grid .beat:nth-child(4n+2){color:#fff;font-weight:bold}
#grid .beat.active{color:var(--accent);background:#463143;border-radius:6px}
#grid button{border:none;padding:0;display:block;height:clamp(25px,4.4vh,70px);background:var(--pad);border-radius:6px;box-shadow:inset 0 1px #ffffff0b,0 3px 0 #0f0c19}
#grid button.down{background:#40394d}
#grid button[aria-pressed=true]{background:var(--row);box-shadow:0 0 15px color-mix(in srgb,var(--row),transparent 77%),inset 0 2px #ffffff50,0 3px 0 #100d19}
#grid button.active{filter:brightness(1.5)}
#grid button:active{transform:translateY(2px)}
footer{justify-content:space-between;margin-top:20px;color:#bfb8d0;gap:10px}
#half{display:none}
#notice{font-size:14px;text-align:center}
@media(max-width:850px){
 section{gap:8px}button,select{padding:0 10px;font-size:13px}#play{min-width:96px}
 label{margin-left:0}input{margin:0}
 .desk{padding:16px}#grid{grid-template-columns:40px repeat(16,1fr)}
}
@media(max-width:680px){
 header{height:clamp(140px,28vh,230px)}
 .top{padding-top:21px}nav{font-size:12px}nav a:last-child{display:none}
 main{width:96vw}.desk{border-radius:17px;padding:12px}
 section{justify-content:space-between}
 select{flex:1;max-width:55%}button,select{height:38px;padding:0 9px}
 label{width:calc(100% - 108px)}input{flex:1;min-width:40px}
 #grid{grid-template-columns:35px repeat(8,1fr);margin-top:12px;gap:5px}
 #grid button{height:clamp(28px,4.7vh,55px)}
 #grid span{font-size:12px}
 #grid:not(.later) [data-half="2"],#grid.later [data-half="1"],.pc{display:none}
 #half{display:flex;font-size:12px;height:33px}footer{font-size:14px;margin-top:15px}
}`,
 run:function sequencer(config){
  const $=q=>document.querySelector(q),play=$('#play'),tempo=$('#tempo'),grid=$('#grid'),select=$('select')
  function draw(){
   const canvas=$('#lake'),w=canvas.width=Math.round(canvas.clientWidth/2),h=canvas.height=Math.round(canvas.clientHeight/2)
   const c=canvas.getContext('2d'),night=config.period==='night',day=config.period==='day'
   const tint=config.color==='original'?0:Number(getComputedStyle(document.documentElement).getPropertyValue('--tint'))-18
   canvas.style.filter='hue-rotate('+tint+'deg)'
   let seed=27
   function rnd(){seed=seed*16807%(2**31-1);return seed/(2**31-1)}
   function paint(y,size,colors){
    const grad=c.createLinearGradient(0,y,0,y+size)
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v))
    c.fillStyle=grad;c.fillRect(0,y,w,size)
   }
   const sea=Math.floor(h*.7),sun=Math.round(w*.66),sy=Math.round(sea*.74),radius=Math.round(h*.19)
   paint(0,sea,night?['#070c24','#10214a','#4655a1','#bc8dc4']:day?['#294782','#4b98cb','#ffa498','#ffe9a9']:['#201a43','#533872','#a34b89','#ff796e','#ffbe78'])
   for(let i=0;i<w*.35;i++){
    const x=Math.floor(rnd()*w),y=Math.floor(rnd()*sea*.76)
    c.fillStyle=rnd()>.6?'#fee0bfa0':'#efcff56a'
    c.fillRect(x,y,1,1)
    if(rnd()>.95){c.fillRect(x-1,y,3,1);c.fillRect(x,y-1,1,3)}
   }
   const halo=c.createRadialGradient(sun,sy,0,sun,sy,radius*3.8)
   halo.addColorStop(0,night?'#9ccfff77':'#ffb462dd');halo.addColorStop(1,'#ffd06000')
   c.fillStyle=halo;c.fillRect(0,0,w,sea)
   for(let i=-radius;i<=radius;i++){
    const span=Math.round(Math.sqrt(radius*radius-i*i))
    if(!night&&i>0&&i%5===3)continue
    c.fillStyle=night?'#eef8ff':'hsl('+(47-i*.5)+' 100% '+(82-i*.5)+'%)'
    c.fillRect(sun-span,sy+i,2*span,1)
   }
   for(let i=0;i<62;i++){
    const x=rnd()*w,y=sea*(.49+rnd()*.45)
    c.fillStyle=night?'#a0ceff2b':'#ffcb9c3a';c.fillRect(Math.round(x),Math.round(y),Math.round(5+rnd()*w*.12),1)
   }
   paint(sea,h-sea,night?['#694d8a','#191735','#100e1a']:['#cc6695','#492b66','#100e1a'])
   for(let i=0;i<w*.43;i++){
    const y=Math.floor(rnd()*(h-sea)),x=sun+(rnd()-.5)*(radius*1.65+y*2)
    c.fillStyle=night?'#8eb7ec77':'#ffd584a0';c.fillRect(Math.round(x),sea+y,Math.floor(rnd()*13+1),1)
   }
   ;['#874681','#532e64','#302044','#18152c'].forEach((color,j)=>{
    c.fillStyle=night?['#443873','#262343','#161b38','#0d1022'][j]:color
    let drift=0
    for(let x=0;x<w;x++){
     drift=.9*drift+(rnd()-.5)*2.1
     const a=Math.min(1,Math.abs(x-sun)/(w*.34))
     const elevation=(Math.sin(x*.027+j*7)+Math.sin(x*.068+j*9)*.57+Math.cos(x*.148+j*2)*.25)*h*.053
     const top=Math.floor(sea+h*(j*.078-.067)-(a*h*.29+elevation+drift)*(.24+.76*a))
     const edge=sea+Math.floor(h*j*.046)
     if(top>=edge)continue
     const base=j===3?h:edge
     c.fillRect(x,top,1,base-top)
     if(j>1&&rnd()>.78){
      const size=Math.round((3+rnd()*10)*j/3)
      for(let i=0;i<size;i++){const b=Math.floor(i/5);c.fillRect(x-b,top-size+i,b*2+1,1)}
     }
    }
   })
  }
  draw();addEventListener('resize',draw)
  const names=['E5','D5','B4','A4','G4','E4','Bass','Kick']
  const freq=[659.25,587.33,493.88,440,392,329.63,82.41,54]
  const loops=[
   [[6,14],[3,12],[0,8,11],[2,10],[4,15],[0,7,13],[0,3,6,8,12],[0,4,8,10,12]],
   [[11,14],[4,9],[3,6,13],[7,15],[0,8],[1,4,9],[0,4,6,10,12,14],[0,3,6,8,13]],
   [[7],[2,9],[5,11],[4,12],[0,3,8],[0,14],[0,7,10],[0,8]]
  ]
  let audio,task,step=0
  const cells=[],beats=[]
  function sound(row){
   if(!audio)return
   const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain(),kick=row===7
   o.type=row===6?'triangle':'sine'
   o.frequency.value=freq[row]
   if(kick){o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(45,t+.13)}
   g.gain.setValueAtTime(0,t)
   g.gain.linearRampToValueAtTime(kick?.26:row===6?.16:.105,t+.012)
   g.gain.exponentialRampToValueAtTime(.0001,t+(row>=6?.36:1.25))
   o.connect(g);g.connect(audio.destination)
   o.start(t);o.stop(t+1.3)
  }
  function custom(){select.selectedIndex=3}
  function span(text){
   const s=document.createElement('span')
   s.textContent=text;grid.append(s);return s
  }
  span('')
  for(let i=0;i<16;i++){
   const caption=span(i+1);caption.className='beat';caption.dataset.half=i<8?1:2;beats.push(caption)
  }
  names.forEach((name,r)=>{
   const tint=r<3?'var(--key)':r<6?'var(--mid)':'var(--low)'
   span(name).style.setProperty('--row',tint)
   cells[r]=beats.map((_,i)=>{
    const pad=document.createElement('button')
    pad.setAttribute('aria-label',name+' step '+(i+1));pad.dataset.half=i<8?1:2
    pad.style.setProperty('--row',tint)
    if(i%4===0)pad.className='down'
    pad.addEventListener('click',()=>{
     pad.ariaPressed=pad.ariaPressed!=='true';custom()
     if(pad.ariaPressed==='true'&&task===undefined)sound(r)
    })
    grid.append(pad);return pad
   })
  })
  function fill(fn){cells.forEach((row,r)=>row.forEach((pad,i)=>pad.ariaPressed=fn(r,i)))}
  function preset(){fill((r,i)=>loops[select.selectedIndex][r].includes(i))}
  preset();select.addEventListener('change',preset)
  $('#clear').addEventListener('click',()=>{fill(()=>false);custom()})
  $('#mix').addEventListener('click',()=>{fill((r,i)=>r===7?i%4===0:Math.random()<(r===6?.31:.15));custom()})
  $('#half').addEventListener('click',e=>{e.currentTarget.textContent=grid.classList.toggle('later')?'Steps 9–16 ⇄':'Steps 1–8 ⇄'})
  tempo.value=config.tempo
  function tempoChange(){$('output').textContent=tempo.value}
  tempoChange();tempo.addEventListener('input',tempoChange)
  function light(n){
   beats.forEach((caption,i)=>{
    caption.classList.toggle('active',i===n)
    cells.forEach(row=>row[i].classList.toggle('active',i===n))
   })
  }
  function tick(){
   light(step)
   cells.forEach((row,r)=>{if(row[step].ariaPressed==='true')sound(r)})
   step=(step+1)%16
   task=setTimeout(tick,15000/+tempo.value)
  }
  function stop(){
   clearTimeout(task);task=undefined;light(-1)
   play.classList.remove('on');$('button span').textContent='Play'
  }
  play.addEventListener('click',async()=>{
   if(task!==undefined)return stop()
   play.disabled=true
   try{
    audio??=new AudioContext()
    await audio.resume()
    $('#notice').textContent=''
    play.classList.add('on');$('button span').textContent='Pause';tick()
   }catch{stop();$('#notice').textContent='Allow sound in your browser to hear this loop.'}
   finally{play.disabled=false}
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  addEventListener('keydown',e=>{
   if(e.code==='Space'&&!e.repeat&&!e.target.closest('select,input,button')){e.preventDefault();play.click()}
  })
 }
}

const kickflip={
 slug:'kickflip',title:'Kickflip',type:'game',
 prompt:'Make a sunset skateboarding game',followup:'Make it faster',
 description:'Catch stars and jump the cones on a sunset ride through the city.',
 settings:'data-speed="100"',
 body:`
 <canvas id="park" aria-label="Skate park. Tap or press Space to jump."></canvas>
 <header><div><h1>Kickflip</h1><span>PALM BEACH &nbsp; • &nbsp; ARCADE</span></div>
 <div class="counter"><output>00000</output><small>BEST <b>0</b></small></div>
 <button id="pause" aria-label="Pause" disabled>Ⅱ</button></header>
 <section><button id="ride">▶ &nbsp;Start ride</button><p role="status">Tap or press Space to jump the cones</p></section>
 <footer><a href="https://afterglow.echo/">♫ Afterglow</a><a href="https://risograph.echo/">Poster shop ↗</a></footer>`,
 css:`
 :root{--ink:#211735;--sun:hsl(var(--tint,48) 100% 70%)}
 body{background:var(--ink);color:white;overflow:hidden;font:bold 14px 'Courier New',monospace}
 canvas{display:block;height:100dvh;width:100vw;image-rendering:pixelated;touch-action:none}
 h1{font:italic 1000 clamp(38px,7.2vw,96px)/.95 Arial;margin:0;color:var(--sun);text-transform:uppercase;letter-spacing:-.075em;-webkit-text-stroke:1px var(--ink);text-shadow:3px 4px var(--ink),5px 6px #ff487e}
 header,footer{position:absolute;display:flex;align-items:center;gap:1.5em;left:4vw;right:4vw;top:5vh;text-shadow:1px 2px var(--ink)}
 header span{display:block;margin:12px 0 0 5px;letter-spacing:.12em;font-size:clamp(10px,1.5vw,16px)}
 .counter{margin-left:auto;text-align:right;display:grid}
 output{font-size:clamp(24px,4vw,44px)}small{font-size:14px;letter-spacing:.08em}
 button{padding:.6em 1.3em;background:var(--sun);box-shadow:inset 0 -4px #ec813e,0 4px var(--ink);border:3px solid var(--ink);color:var(--ink);font-weight:900;text-transform:uppercase;border-radius:5px}
 button:hover{filter:brightness(1.13)}
 button:active{transform:translateY(3px)}
 #pause{font-size:18px;padding:9px;width:46px}
 #pause:disabled{display:none}
 section{position:absolute;left:0;right:0;text-align:center;top:46%;transform:translateY(-50%);pointer-events:none}
 #ride{font-size:clamp(18px,3vw,28px);pointer-events:auto}
 p{width:fit-content;max-width:94vw;padding:7px 12px;margin:14px auto;background:#211735de}
 footer{top:auto;bottom:4vh;justify-content:space-between;font-size:clamp(12px,2vw,16px)}
 @media(max-width:540px){header{gap:10px}h1{font-size:34px}header span{font-size:9px}small{font-size:12px}}
 @media(max-height:420px){header{top:2vh}header span{display:none}h1{font-size:30px}footer{bottom:2vh}}
 `,
 run:function skate(settings){
  const $=q=>document.querySelector(q),canvas=$('canvas'),c=canvas.getContext('2d'),ride=$('#ride'),pause=$('#pause')
  const night=settings.period==='night',day=settings.period==='day'
  let w,h,ground,x,speed,road=0,y=0,vy=0,points=0,best=0,state='ready',last=0,obstacles=[],sparks=[]
  function resize(){
   const scale=Math.max(1,Math.min(canvas.clientHeight/205,canvas.clientWidth/195))
   w=canvas.width=Math.floor(canvas.clientWidth/scale);h=canvas.height=Math.floor(canvas.clientHeight/scale)
   ground=Math.floor(h*.76);x=Math.round(w*.22)
   speed=Math.min(w*.67,166)*settings.speed/100
   if(settings.color!=='original')canvas.style.filter='hue-rotate('+(Number(getComputedStyle(document.documentElement).getPropertyValue('--tint'))-20)+'deg)'
  }
  resize();addEventListener('resize',resize)
  function score(){return Math.floor(points)}
  function hud(){
   $('output').textContent=String(score()).padStart(5,'0')
   pause.disabled=state==='ready'||state==='lost'
   pause.textContent=state==='pause'?'▶':'Ⅱ'
   pause.setAttribute('aria-label',state==='pause'?'Resume':'Pause')
   $('section').hidden=state==='run'
   ride.textContent=state==='pause'?'▶ Resume':state==='lost'?'↻ Try again':'▶ Start ride'
   $('p').textContent=state==='lost'?score()+' points · Best '+best:'Tap or press Space to jump the cones'
   $('small b').textContent=best
  }
  function action(){
   if(state==='run'){
    if(y===0)vy=225
    return
   }
   if(state!=='pause'){
    y=vy=points=road=0;sparks=[];obstacles=[{x:w+10}]
   }
   state='run';hud()
  }
  function toggle(){if(state==='pause')action();else if(state==='run'){state='pause';hud()}}
  ride.addEventListener('click',action)
  canvas.addEventListener('pointerdown',e=>{if(e.button===0)action()})
  pause.addEventListener('click',()=>{pause.blur();toggle()})
  addEventListener('keydown',e=>{
   if(e.repeat||e.target.closest('a,#pause'))return
   if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();action()}
   if(e.code==='KeyP')toggle()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='run')toggle()})
  function advance(dt){
   const v=speed*(1+Math.min(.35,points/900))
   points+=12*dt;road+=v*dt
   vy-=600*dt;y=Math.max(0,y+vy*dt)
   if(y===0)vy=0
   for(const obj of obstacles){
    obj.x-=v*dt
    if(Math.abs(obj.x-x)<12&&y<11){state='lost';best=Math.max(best,score());hud();return}
    if(!obj.got&&Math.abs(obj.x-x)<14&&y>28){
     points+=25;obj.got=true
     for(let i=0;i<10;i++)sparks.push({x:obj.x,y:ground-44,vx:Math.cos(i*1.7)*40,vy:Math.sin(i*1.7)*40,age:.45})
    }
   }
   const tail=obstacles.at(-1)
   if(tail.x<w+25&&!tail.gap)tail.gap=v*(1.08+Math.random()*.65)
   if(tail.x+tail.gap<w+25)obstacles.push({x:tail.x+tail.gap})
   obstacles=obstacles.filter(o=>o.x>-50||o===obstacles.at(-1))
   for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.age-=dt}
   sparks=sparks.filter(p=>p.age>0)
   $('output').textContent=String(score()).padStart(5,'0')
  }
  const ink='#231c40',white='#fff1ce'
  function box(a,b,width,height,color){
   c.fillStyle=color;c.fillRect(Math.round(a),Math.round(b),Math.round(width),Math.round(height))
  }
  function scene(t){
   const sky=c.createLinearGradient(0,0,0,ground)
   const colors=night?['#0a1034','#373a82','#99528b']:day?['#356bcd','#68deeb','#fff4b8']:['#7350ab','#ff7392','#ffcc72']
   colors.forEach((col,i)=>sky.addColorStop(i/2,col));box(0,0,w,h,sky)
   let s=333
   function rand(){s=s*16807%(2**31-1);return s/(2**31-1)}
   for(let i=0;i<w*.17;i++)box(rand()*w,rand()*h*.45,1,1,white)
   const r=Math.round(Math.min(h*.215,w*.19)),sun=w*.75
   for(let i=-r;i<r;i++){
    const dx=Math.sqrt(r*r-i*i)
    if(i<0||i%5!==0)box(sun-dx,h*.41+i,dx*2,1,night?'#dbf6ff':'#fff19c')
   }
   for(let i=0;i<w*.04;i++)box((rand()*w-t*2%(w+75)+w+75)%(w+75)-72,h*(.19+rand()*.31),72*rand()+9,1+rand()*2,'#ffe7c846')
   for(let layer=0;layer<2;layer++){
    const size=layer===0?18:26
    for(let j=-1;j<w/size+2;j++){
     const n=j+Math.floor(road*(layer+1)*.13/size)
     const left=j*size-road*(layer+1)*.13%size
     const top=h*(.45+.08*layer+.09*Math.sin(n*22.32)+.045*Math.sin(n*6.49))
     const tint=night?['#2a2a57','#211d45'][layer]:['#a54d88','#5b3978'][layer]
     box(left,top,size-1,ground-top,tint);box(left+4,top-4,size-9,6,tint)
     if(n%5===2)box(left+9,top-17,1,17,tint)
     for(let a=3;a<size-3;a+=5)for(let b=4;b<ground-top;b+=6){
      if(Math.sin(n+a*b)>.1)box(left+a,top+b,2,2,night?'#ffc488':'#ffb795')
     }
    }
   }
   for(let j=-1;j<=w/140+1;j++){
    const a=j*140+25-road*.55%140,b=ground-h*.34
    for(let k=0;k<=ground-b;k++)box(a+Math.sin(k*.03)*6,b+k,3,2,ink)
    for(let k=-1;k<=1;k+=2){
     for(let angle=0;angle<4;angle++)for(let d=0;d<26;d++){
      const len=d*(.5+angle*.23)
      box(a+len*k,b+len*(angle*.31-1)+len*len*.03,3,2+d%3,ink)
     }
    }
   }
   for(let i=-1;i<w/22+2;i++)box(i*22-road%22,ground-16,2,16,ink)
   box(0,ground-17,w,2,ink);box(0,ground-13,w,1,ink)
   box(0,ground,w,h,ink);box(0,ground,w,2,'#ffdd93');box(0,ground+2,w,6,'#a36891')
   for(let i=-1;i<w/26+2;i++){const a=i*26-road%26;box(a,ground+2,1,6,ink);box(a-7,ground+11,11,2,'#634872')}
  }
  function skater(t){
   const b=ground-y-3,jump=y>0
   box(x-12,ground+1,24,2,'#190e31aa')
   const bob=jump?0:Math.sin(10*t)
   box(x-10,b-2,21,3,ink);box(x-11,b-3,23,2,'#55f5ce')
   box(x-7,b,3,3,ink);box(x+6,b,3,3,ink)
   box(x-6,b-13,5,10,ink);box(x+2,b-12,5,9,ink);box(x-6,b-13,12,5,ink)
   box(x-7,b-5,7,2,white);box(x+2,b-5,7,2,white)
   box(x-6,b-23+bob,11,12,ink);box(x-5,b-22+bob,9,10,'#ff5750');box(x-5,b-17+bob,9,2,'#ffdc63')
   box(x-11,b-21+bob,8,3,ink);box(x+5,b-19+bob,5,3,ink)
   box(x-4,b-32+bob,10,11,ink);box(x,b-29+bob,6,6,'#ffbe83');box(x+4,b-28+bob,1,2,ink)
   box(x-6,b-34+bob,11,6,ink);box(x-5,b-33+bob,9,4,'#5ef6d1');box(x-5,b-30+bob,14,2,'#5ef6d1')
   if(jump){box(x-18,b-14,7,1,white);box(x-21,b-9,9,1,white)}
  }
  function paint(t){
   const dt=Math.min(.035,(t-last)/1000)
   last=t
   if(state==='run')advance(dt)
   scene(t/1000)
   for(const o of obstacles){
    for(let i=1;i<=6;i++)box(o.x-i,ground-14+i*2,i*2,2,i===4?white:'#ff6737')
    box(o.x-8,ground-3,16,3,'#ff9c2d')
    if(!o.got){
     const a=ground-45+Math.sin(t/170)*2
     for(let i=-6;i<=6;i++){const n=Math.floor(5/(Math.abs(i)+1));box(o.x-n,a+i,n*2+1,1,'#fff491')}
     box(o.x-1,a-1,3,3,white)
    }
   }
   for(const p of sparks)box(p.x,p.y,2,2,white)
   skater(t/1000)
   requestAnimationFrame(paint)
  }
  requestAnimationFrame(paint)
 }
}

const risograph={
 slug:'risograph',title:'Risograph',type:'site',
 prompt:'Make a poster designer',followup:'Make it pink',
 description:'Type a headline and experiment with two inks, bold forms and overlapping prints.',
 body:`
 <header><strong>Riso<span>!</span></strong><b>Print studio</b>
 <nav><a href="https://fernery.echo/">Greenhouse ↗</a><a href="https://kickflip.echo/">Skate park ↗</a></nav></header>
 <main>
 <div class="paper"><canvas width="800" height="1020" aria-label="A live two-ink art print"></canvas></div>
 <section>
  <h1>Make a print.</h1>
  <label>Headline<input type="text" maxlength="18" value="Soft shapes" id="title"></label>
  <label>Caption<input type="text" maxlength="42" value="Port Echo • Open Studio • No. 07" id="caption"></label>
  <div class="colors"><label>First ink<input type="color" id="ink" value="#fe4e26"></label>
  <label>Second ink<input type="color" id="shadow" value="#3627ef"></label></div>
  <label>Composition<select><option>In bloom</option><option>Sun dial</option><option>Sideways</option></select></label>
  <label>Rotation<input id="angle" type="range" min="-90" max="90" value="-13"></label>
  <div class="actions"><button id="shuffle">Shuffle</button><button id="focus">Full print</button></div>
 </section>
 </main>
 <button id="back" hidden>← Back to tools</button>`,
 css:`
 :root{--ink:#1b1a15;--stock:#ebe8dc;--paper:#faf9ef;--highlight:#fd502c}
 [data-period=night]{--ink:#faf9ef;--stock:#191a21;--paper:#24262d}
 [data-period=day]{--stock:#feffe9;--paper:white}
 body{color:var(--ink);background-color:var(--stock);background-image:radial-gradient(#78726d40 1px,transparent 1px);background-size:13px 13px}
 header{background:var(--paper);border-bottom:2px solid;display:flex;align-items:center;gap:17px;padding:12px 4vw}
 strong{font:1000 italic 42px/1 Arial;letter-spacing:-.1em}
 strong span{color:var(--highlight)}
 header b{font:700 13px monospace;text-transform:uppercase;border-left:1px solid;padding-left:18px}
 nav{margin-left:auto;display:flex;gap:2em;font:bold 14px Arial}
 main{min-height:calc(100dvh - 70px);display:flex;align-items:center;justify-content:center;gap:clamp(24px,7vw,130px);padding:36px 5vw}
 .paper{position:relative;transform:rotate(-3deg);width:min(47vw,62vh,660px);box-shadow:2px 5px 12px #14100a23,10px 18px 40px #14100a18;background:#faf6df}
 canvas{width:100%;display:block}
 section{background:var(--paper);border:2px solid;padding:clamp(18px,2.2vw,36px);width:clamp(290px,33vw,418px);box-shadow:6px 6px var(--ink);display:grid;gap:clamp(12px,2vh,22px)}
 h1{font:900 clamp(27px,3.1vw,46px)/.97 Arial;letter-spacing:-.065em;margin:0 0 4px}
 label{display:grid;gap:6px;font:700 12px monospace;text-transform:uppercase;letter-spacing:.05em;min-width:0}
 input,button,select{border:1.5px solid var(--ink);font:600 16px Arial;padding:10px;background:var(--paper);color:var(--ink);width:100%;min-width:0}
 input[type=text]{cursor:text}
 input[type=range]{padding:0;accent-color:var(--highlight)}
 input[type=color]{padding:2px;height:38px}
 .actions,.colors{display:grid;grid-template-columns:1fr 1fr;gap:12px}
 button{font-weight:800;border:2px solid var(--ink);padding:13px}
 #focus,#back{background:var(--ink);color:var(--paper)}
 button:hover{box-shadow:3px 3px var(--highlight);transform:translate(-1px,-1px)}
 #back{position:absolute;right:16px;top:16px;width:auto}
 .full header,.full section{display:none}
 .full main{min-height:100dvh;padding:0}
 .full .paper{width:min(100vw,78.43dvh);transform:none}
 @media(max-width:700px){
 header b,nav a:last-child{display:none}header{padding:9px 5vw}strong{font-size:34px}
 main{flex-direction:column;gap:28px;padding:24px 14px 32px}
 .paper{width:min(79vw,36vh)}
 section{width:min(94vw,430px);gap:11px}
 .full main{padding-top:60px}.full .paper{width:min(100vw,calc((100dvh - 60px)*.7843))}
 }`,
 run:function printStudio(cfg){
  const $=q=>document.querySelector(q),canvas=$('canvas'),c=canvas.getContext('2d')
  const options={pink:'#f448af',purple:'#9939f6',red:'#fa221a',blue:'#155bfa',green:'#009b66',yellow:'#ffcc1b',orange:'#ff7326',teal:'#00b7b5'}
  const first=$('#ink'),second=$('#shadow'),angle=$('#angle'),layout=$('select')
  if(options[cfg.color])first.value=options[cfg.color]
  if(['blue','purple'].includes(cfg.color))second.value='#f94d4a'
  const grain=document.createElement('canvas')
  grain.width=grain.height=174
  const g=grain.getContext('2d'),pixels=g.createImageData(174,174)
  for(let i=0;i<pixels.data.length;i+=4){
   const shade=Math.random()<.5?20:255
   pixels.data.set([shade,shade,shade,Math.random()*39],i)
  }
  g.putImageData(pixels,0,0)
  function ellipse(x,y,a,b,angle=0){
   c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fill()
  }
  function text(value,y,size,font){
   c.font=font+' '+size+'px Arial'
   const m=c.measureText(value)
   if(!m.width)return
   c.save();c.translate(400,y);c.scale(724/m.width,1)
   c.fillText(value,-m.width/2,0);c.restore()
  }
  function draw(){
   const a=first.value,b=second.value
   document.documentElement.style.setProperty('--highlight',a)
   c.fillStyle='#fff8dd';c.fillRect(0,0,800,1020)
   c.save()
   c.globalCompositeOperation='multiply'
   c.translate(398,550);c.rotate(angle.value*Math.PI/180)
   c.fillStyle=a
   if(layout.selectedIndex===0){
    for(let i=0;i<8;i++){
     c.rotate(Math.PI/4);ellipse(205,0,156,80)
    }
    ellipse(0,0,155,155)
    c.fillStyle=b
    for(let i=0;i<26;i++){
     c.rotate(Math.PI/13);c.fillRect(-12,62,24,207)
    }
    ellipse(0,0,91,91)
   }else if(layout.selectedIndex===1){
    ellipse(-50,-22,288,288)
    c.fillStyle=b
    for(let i=-300;i<=300;i+=18){
     const width=Math.sqrt(300*300-i*i)
     c.fillRect(44-width,i+32,width*2,10)
    }
   }else{
    for(let i=0;i<9;i++){
     c.fillStyle=a;c.fillRect(-324+i*71,-250,37,540)
     c.fillStyle=b;ellipse(i%2===1?44:-44,-240+i*60,272,37)
    }
   }
   c.restore()
   c.fillStyle=b
   text($('#title').value.toUpperCase(),177,193,'900')
   c.fillRect(38,205,724,7);c.fillRect(38,898,724,7)
   text($('#caption').value.toUpperCase(),965,47,'700')
   c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,800,1020)
  }
  document.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',draw))
  $('#shuffle').addEventListener('click',()=>{
   const colors=Object.values(options),pick=()=>colors.splice(Math.floor(Math.random()*colors.length),1)[0]
   first.value=pick();second.value=pick()
   layout.selectedIndex=Math.floor(Math.random()*3)
   angle.value=Math.floor(Math.random()*181)-90;draw()
  })
  function focus(active){
   document.body.classList.toggle('full',active);$('#back').hidden=!active
   $(active?'#back':'#focus').focus()
  }
  $('#focus').addEventListener('click',()=>focus(true))
  $('#back').addEventListener('click',()=>focus(false))
  draw()
 }
}

const fernery={
 slug:'fernery',title:'The Fernery',type:'game',
 prompt:'Grow a little garden',followup:'Make it night',
 description:'Water three windowsill seedlings, collect blossoms and try to grow all six varieties.',
 body:`
 <header><a href="https://risograph.echo/">← Print studio</a><button id="sun">Moonlight</button><a href="https://afterglow.echo/">Music room ↗</a></header>
 <main>
  <h1>The <i>Fernery</i></h1>
  <p>Tap a pot to water it. Pick each flower when it blooms.</p>
  <div id="house">
   <canvas width="1344" height="656" aria-hidden="true"></canvas>
   <button class="pot"></button><button class="pot"></button><button class="pot"></button>
  </div>
  <section><strong>Flower book</strong><output></output><div id="book"></div></section>
  <p role="status" id="log">Six flowers to discover</p>
 </main>`,
 css:`
 :root{--paper:#f7efd9;--ink:#163e34;--line:#afad91;--table:#c58459;--shadow:#945c46}
 [data-period=night]{--paper:#142d37;--ink:#f5e5bd;--line:#53727a;--table:#845141;--shadow:#4d3541}
 [data-period=day]{--paper:#f7f8e7;--ink:#28544b}
 body{color:var(--ink);background:var(--paper);text-align:center;min-height:100dvh}
 header{display:flex;align-items:center;justify-content:space-between;padding:18px 0;border-bottom:1px solid var(--line);margin:auto;width:91%;font:bold 14px Arial}
 button{font-weight:600;font-size:14px}
 #sun{background:none;border:1px solid var(--line);border-radius:99px;padding:9px 17px}
 #sun:hover{background:var(--ink);color:var(--paper)}
 h1{font:400 clamp(50px,8vh,94px)/1 Georgia;letter-spacing:-.06em;margin:.35em 0 .12em}
 p{font:italic 18px/1.4 Georgia;margin:0 auto 1.45em;width:90vw}
 #house{position:relative;width:min(90vw,92vh,970px);margin:0 auto clamp(76px,10vh,112px);display:flex}
 #house:before{content:"";position:absolute;top:98%;left:-2%;background:var(--table);width:104%;height:4%;border-radius:6px;box-shadow:0 5px var(--shadow),0 14px 30px #543b2720}
 canvas{display:block;width:100%;border:6px double var(--ink);border-radius:50% 50% 0 0 / 60% 60% 0 0;position:relative}
 .pot{position:absolute;top:18%;width:29%;height:84%;display:flex;justify-content:center;align-items:end;background:transparent;transform:translateY(10%)}
 .pot:nth-child(2){left:5.5%}.pot:nth-child(3){left:35.5%}.pot:nth-child(4){left:65.5%}
 .pot span{transform:translateY(85%);display:block;color:var(--paper);background:var(--ink);padding:.62em 1.35em;border-radius:99px;white-space:nowrap}
 .pot:hover span,.pot:focus-visible span{box-shadow:0 0 0 3px var(--paper),0 0 0 4px var(--ink)}
 section,#book{display:flex;justify-content:center;align-items:center;gap:13px}
 strong{font:italic 700 21px Georgia}output{font:600 14px monospace}
 #book span{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;font-size:22px;border:1px dashed var(--line)}
 #book .found{background:var(--ink);border-style:solid}
 #log{font-size:16px;margin:12px auto}
 @media(max-width:610px){
 header{font-size:12px}#sun{padding:8px 11px;font-size:12px}
 h1{margin-top:.65em}
 p{font-size:16px;max-width:273px}
 section{flex-wrap:wrap;gap:8px}#book{width:100%}
 .pot span{font-size:12px;padding:.66em .92em;transform:translateY(115%)}
 canvas{border-width:4px}
 }`,
 run:function greenhouse(cfg){
  const $=q=>document.querySelector(q),canvas=$('canvas'),c=canvas.getContext('2d')
  const flowers=['Poppy','Daisy','Aster','Cosmos','Buttercup','Flax']
  const tone=getComputedStyle(document.documentElement).getPropertyValue('--tint')
  const colors=tone?flowers.map((_,i)=>'hsl('+(+tone+i*11-21)+' 82% 69%)'):['#fa6750','#fff8d9','#ae9fee','#f785a6','#ffc443','#7faaf9']
  const pots=Array.from(document.querySelectorAll('.pot'))
  const found=new Set(),growth=[2,4,1],variety=[0,1,2],size=[...growth],rain=[-2,-2,-2]
  let night=cfg.period==='night',start=0
  function book(){
   $('#book').replaceChildren()
   flowers.forEach((name,i)=>{
    const badge=document.createElement('span')
    badge.title=found.has(i)?name:'Undiscovered'
    badge.textContent=found.has(i)?'✿':'·'
    if(found.has(i)){badge.style.color=colors[i];badge.className='found'}
    $('#book').append(badge)
   })
   $('output').textContent=found.size+' / '+flowers.length
  }
  book()
  function label(p,i){
   const text=growth[i]<4?'Water '+growth[i]+'/4':'Pick ✿'
   p.setAttribute('aria-label',text+' · Pot '+(i+1))
   const span=document.createElement('span')
   span.textContent=text;p.replaceChildren(span)
  }
  pots.forEach((p,i)=>{
   label(p,i)
   p.addEventListener('click',()=>{
    const f=variety[i]
    if(growth[i]===4){
     found.add(f);book()
     variety[i]=(f+3)%6;size[i]=growth[i]=0
     $('#log').textContent=found.size===6?'A full flower book! You found all six varieties.':flowers[f]+' picked. A new seed is sprouting.'
    }else{
     growth[i]++;rain[i]=performance.now()/1000
     $('#log').textContent=growth[i]===4?'Your '+flowers[f].toLowerCase()+' is ready to pick.':['','A tiny sprout!','The first leaves unfurl.','Look, a bud!'][growth[i]]
    }
    label(p,i);animate()
   })
  })
  const original=cfg.period==='day'?'day':'sunset'
  function light(){
   cfg.period=night?'night':original
   $('#sun').textContent=night?'Sunshine':'Moonlight';animate()
  }
  $('#sun').addEventListener('click',()=>{night=!night;light()})
  function oval(x,y,rx,ry,tint,a=0){
   c.fillStyle=tint;c.beginPath();c.ellipse(x,y,rx,ry,a,0,Math.PI*2);c.fill()
  }
  function path(tint,points){
   c.fillStyle=tint;c.beginPath()
   points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()
  }
  function garden(t){
   const sky=c.createLinearGradient(0,0,0,560)
   sky.addColorStop(0,night?'#20335f':cfg.period==='day'?'#9fd1ec':'#efaa8a')
   sky.addColorStop(1,night?'#b68aaf':'#fff0b5')
   c.fillStyle=sky;c.fillRect(0,0,1344,656)
   oval(952,172,88,88,night?'#ffefc9':'#fff9c3')
   if(night){
    oval(983,142,78,78,'#40456f')
    for(let i=0;i<80;i++)oval((i*417)%1344,(i*i*71)%420,2,2,'#ffecab')
   }
   for(let i=0;i<4;i++){
    const color=night?['#77688d','#5e6181','#424c6c','#273d53'][i]:['#c8b38a','#9eba8a','#66987b','#417e67'][i]
    oval(325+i*320,540+i*23,630,230-i*19,color,i%2?.13:-.13)
   }
   c.fillStyle=night?'#b2d7ce88':'#fff6d5be'
   c.fillRect(0,287,1344,12);c.fillRect(454,0,14,640);c.fillRect(874,0,14,640)
   c.fillStyle=night?'#9a735f':'#dbab78';c.fillRect(0,538,1344,118)
   pots.forEach((_,i)=>{
    const x=269+i*403,f=variety[i],a=size[i],base=471
    oval(x+7,607,141,20,'#52283045')
    path(['#c76744','#347975','#ac674d'][i],[[x-113,base],[x+113,base],[x+85,608],[x-85,608]])
    path('#4b2d3845',[[x+73,base],[x+113,base],[x+85,608],[x+40,608]])
    c.fillStyle=['#f38e65','#66a9a0','#d99d71'][i];c.fillRect(x-131,base-16,262,50)
    oval(x,base-14,131,17,c.fillStyle)
    oval(x,base-14,117,11,'#563c38')
    for(let j=-2;j<=2;j++)oval(x+j*32,558,8,14,'#f7dfa5',j*.2)
    c.save();c.translate(x,base-13)
    c.scale(.13+a*.22,.13+a*.22)
    c.rotate(Math.sin(5*t+i)*.022*Math.max(0,1-(t-rain[i])))
    c.strokeStyle='#215541';c.lineWidth=12;c.beginPath();c.moveTo(0,1)
    c.bezierCurveTo(50,-144,-42,-156,0,-286);c.stroke()
    for(let j=0;j<5;j++){
     const side=j%2?1:-1
     const b=-56-j*41
     c.save();c.translate((j-2)*-5,b);c.rotate(side*.86)
     c.fillStyle=j%2?'#12664c':'#23553c'
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-64,-63,0,-134);c.quadraticCurveTo(54,-62,0,0);c.fill()
     c.fillStyle=j%2?'#479f63':'#62954e';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-64,-63,0,-134);c.fill()
     c.restore()
    }
    if(a>2.3){
     c.translate(0,-286)
     const s=Math.min(1,(a-2.3)/1.7)
     c.scale(s,s)
     const n=[6,13,20,8,5,5][f]
     for(let k=0;k<n;k++){
      c.rotate(2*Math.PI/n)
      oval(0,60,Math.min(52,280/n),48,colors[f])
     }
     oval(0,0,38,38,'#523633')
     for(let j=0;j<8;j++){c.rotate(Math.PI/4);oval(0,24,6,6,'#ffb548')}
     oval(0,0,11,11,'#ffd274')
    }
    c.restore()
    const elapsed=t-rain[i]
    if(elapsed<.75)for(let j=0;j<12;j++){
     const y=((elapsed*720+j*81)%440)
     if(y<450)oval(x-100+(j*57)%200,y,5,14,'#c0f8ff',.23)
    }
   })
  }
  let frame
  function animate(){
   start=performance.now()
   if(!frame)frame=requestAnimationFrame(step)
  }
  function step(time){
   frame=0
   size.forEach((v,i)=>size[i]=v+(growth[i]-v)*.19)
   garden(time/1000)
   if(time-start<900)frame=requestAnimationFrame(step)
   else {size.splice(0,3,...growth);garden(time/1000)}
  }
  light()
 }
}

// Matches the local examples explicitly. Unknown ideas need a connected writer.
const interests={
 afterglow:/\b(?:afterglow|beats?|beatmaker|drum machine|music(?:al)? (?:maker|sequencer|synth|loop|studio)|sequencer|synth(?:esiz(?:er|ers))?|loop maker)\b/i,
 kickflip:/\b(?:kickflip|skate|skater|skateboard(?:er|ing)?|skating|endless runner|jumping game)\b/i,
 fernery:/\b(?:fernery|(?:grow|plant) (?:a |my )?(?:little |tiny )?(?:garden|plant|flower|seed)|gardens?|gardening|greenhouse|flowers?)\b/i,
 risograph:/\b(?:risograph|poster(?:s)?|design tool|art print|print studio|printmaker)\b/i
}
export function findWorld(prompt){
 return worlds.find(w=>interests[w.slug].test(prompt))
}

export function editWorld(sourceCode,prompt){
 const id=sourceCode.match(/<html lang="en" data-world="([a-z]+)"/)?.[1]
 if(!id||!Object.hasOwn(interests,id))return
 let next=sourceCode
 function set(key,value){next=next.replace(new RegExp('data-'+key+'="[^"]*"'),'data-'+key+'="'+value+'"')}
 const color=prompt.toLowerCase().match(/\b(blue|green|pink|purple|orange|red|yellow|teal)\b/)?.[1]
 if(color)set('color',color)
 if(/\b(night|nighttime|midnight|moonlight|dark|darker)\b/i.test(prompt))set('period','night')
 else if(/\b(light|bright|brighter|day|daytime|morning|sunrise)\b/i.test(prompt))set('period','day')
 else if(/\b(dusk|sunset|evening)\b/i.test(prompt))set('period','sunset')
 if(/\b(original|reset|default) (?:theme|colou?rs?)\b/i.test(prompt)){set('period','sunset');set('color','original')}
 const adjust=/\b(faster|speed up|quicker|harder|increase (?:the )?(?:tempo|speed))\b/i.test(prompt)?1:/\b(slower|slow down|easier|decrease (?:the )?(?:tempo|speed))\b/i.test(prompt)?-1:0
 if(id==='afterglow'){
  const n=prompt.match(/\b(\d{2,3})\s*bpm\b/i)?.[1]||prompt.match(/\b(?:tempo|bpm)\s*(?:to |of |is )?(\d{2,3})\b/i)?.[1]
  const current=Number(sourceCode.match(/data-tempo="(\d+)"/)?.[1])
  if(n||adjust)set('tempo',Math.min(200,Math.max(55,n?Number(n):current+16*adjust)))
 }
 if(id==='kickflip'&&adjust){
  const speed=Number(sourceCode.match(/data-speed="(\d+)"/)?.[1])
  set('speed',Math.min(160,Math.max(60,speed+20*adjust)))
 }
 return next!==sourceCode?next:undefined
}

export const worlds=[afterglow,kickflip,risograph,fernery].map(spec=>{
 const {slug,title,description,type,prompt,followup}=spec
 return {slug,title,description,type,prompt,followup,sourceCode:page(spec)}
})
