import {inks,pixelArt,validPixels} from './studio-schema.mjs'

const colors=['Eraser','Ink','White','Stone','Violet','Blue','Sky','Pine','Leaf','Lemon','Orange','Cherry','Rose','Orchid','Chestnut','Sand']
const empty='0'.repeat(256)
export function drawPixels({dialog,modal,initial,apply,button}){
 let art=validPixels(initial)?initial:empty,ink=1,stroke=null,pos=0
 const undo=[],redo=[]
 modal('Draw a stamp',
  '<div class="st-dot-editor"><div class="st-dot-preview"><div class="st-pixels"></div><p>16 × 16 pixels · transparent background<br>Draw over the illustration on this page.</p></div>'+
  '<div class="st-dot-colors">'+inks.map((hex,i)=>'<button type="button" aria-label="'+colors[i]+'" title="'+colors[i]+'" data-ink="'+i+'" style="background:'+(hex||'#f6f7f9')+'">'+(i?'':'×')+'</button>').join('')+'</div>'+
  '<div class="st-dot-canvas"><canvas role="application" aria-label="Drawing grid. Use arrows to move, Space to paint, Delete to erase." width="16" height="16" tabindex="0"></canvas><i hidden></i></div>'+
  '<div class="st-between"><div class="st-row"><button type="button" data-drawing="undo">Undo</button><button type="button" data-drawing="redo">Redo</button></div><button type="button" data-drawing="clear">Clear</button></div>'+
  '<small role="status"></small></div>',
  button('close','Cancel','st-line')+'<button type="button" class="st-primary" data-drawing="apply">Apply drawing</button>')
 const el=dialog.querySelector('.st-dot-editor')
 const grid=el.querySelector('canvas'),cursor=el.querySelector('i'),pen=grid.getContext('2d')
 const action=s=>dialog.querySelector('[data-drawing="'+s+'"]')
 function status(){
  el.querySelector('small').textContent=colors[ink]+' · Column '+(pos%16+1)+', row '+(Math.floor(pos/16)+1)+' · Arrows move, Space paints.'
  cursor.style.left=(pos%16)*6.25+'%';cursor.style.top=Math.floor(pos/16)*6.25+'%'
 }
 function redraw(){
  pen.clearRect(0,0,16,16)
  for(let i=0;i<256;i++){
   if(art[i]==='0')continue
   pen.fillStyle=inks[parseInt(art[i],16)]
   pen.fillRect(i%16,Math.floor(i/16),1,1)
  }
  el.querySelector('.st-pixels').innerHTML=pixelArt(art)
  for(const b of el.querySelectorAll('[data-ink]'))b.setAttribute('aria-pressed',String(+b.dataset.ink===ink))
  action('undo').disabled=undo.length===0
  action('redo').disabled=redo.length===0
  action('clear').disabled=art===empty
  status()
 }
 function remember(){
  if(art!==undo.at(-1))undo.push(art)
  if(undo.length>80)undo.shift()
  redo.length=0
 }
 function paint(i,v=ink){
  if(i<0||i>255)return
  art=art.slice(0,i)+v.toString(16)+art.slice(i+1)
 }
 function index(e){
  const bounds=grid.getBoundingClientRect()
  const x=Math.floor((e.clientX-bounds.left)*16/bounds.width)
  const y=Math.floor((e.clientY-bounds.top)*16/bounds.height)
  return x<0||y<0||x>15||y>15?null:x+y*16
 }
 grid.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  const start=index(e)
  if(start===null)return
  e.preventDefault()
  remember();cursor.hidden=true
  grid.setPointerCapture(e.pointerId)
  stroke=e.pointerId;pos=start;paint(pos);redraw()
 }
 grid.onpointermove=e=>{
  if(stroke!==e.pointerId)return
  const next=index(e)
  if(next===null||next===pos)return
  const x=pos%16,y=Math.floor(pos/16),dx=next%16-x,dy=Math.floor(next/16)-y
  const n=Math.max(Math.abs(dx),Math.abs(dy))
  for(let step=1;step<=n;step++)paint(Math.round(x+dx*step/n)+16*Math.round(y+dy*step/n))
  pos=next;redraw()
 }
 grid.onlostpointercapture=()=>{stroke=null}
 grid.onfocus=()=>{cursor.hidden=false;status()}
 grid.onblur=()=>{cursor.hidden=true}
 grid.onkeydown=e=>{
  if(stroke!==null)return
  const offsets={ArrowLeft:pos%16?-1:0,ArrowRight:pos%16===15?0:1,ArrowUp:pos>=16?-16:0,ArrowDown:pos<240?16:0}
  if(Object.hasOwn(offsets,e.key)){pos+=offsets[e.key];cursor.hidden=false;status()}
  else if(['Enter',' ','Backspace','Delete'].includes(e.key)){remember();paint(pos,e.key==='Backspace'||e.key==='Delete'?0:ink);redraw()}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')action(e.shiftKey?'redo':'undo').click()
  else return
  e.preventDefault()
 }
 for(const item of el.querySelectorAll('[data-ink]'))item.onclick=()=>{ink=+item.dataset.ink;redraw()}
 for(const k of ['undo','redo'])action(k).onclick=()=>{
  const [from,to]=k==='undo'?[undo,redo]:[redo,undo]
  if(from.length){to.push(art);art=from.pop();redraw()}
 }
 action('clear').onclick=()=>{remember();art=empty;redraw()}
 action('apply').onclick=()=>{dialog.close();apply(art===empty?'':art)}
 redraw()
}
