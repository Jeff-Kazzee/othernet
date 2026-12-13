// Short original instrumental reconstructions for the town's tape collection.
import {icon} from './art.mjs'
const tracks={
  kit:['Midnight fragment',11],
  tunnel:['Underpass in F',8],
  mix:['Door and gangway',9],
  nell:['Count-in from Box 14',6]
}
let playing
export function player(id){
 if(!Object.hasOwn(tracks,id))return ''
 const [title,duration]=tracks[id]
 const lines=Array.from({length:68},(_,i)=>{
   const h=Math.round(4+28*Math.abs(Math.sin((i+duration)*4.7)*Math.cos(i*.35)))
   return '<path d="M'+(i*4)+' '+(18-h/2)+'v'+h+'"/>'
 }).join('')
 return '<button type="button" class="tape" data-do="listen:'+id+'" aria-label="Play '+title+'">'+icon('play')+
  '<span><b>'+title+'</b><small>Instrumental reconstruction</small></span><svg class="trace" viewBox="0 0 272 36" aria-hidden="true">'+lines+'</svg><time>0:'+String(duration).padStart(2,'0')+'</time></button>'
}
export function stopAudio(){
 if(!playing)return
 const {audio,button,id}=playing
 playing=null
 audio.close().catch(()=>{})
 if(button.isConnected)button.outerHTML=player(id)
}
export async function listen(button,id){
 const same=playing?.button===button
 stopAudio()
 if(same)return
 const audio=new AudioContext()
 playing={audio,button,id}
 await audio.resume()
 if(playing?.audio!==audio)return
 const [title,duration]=tracks[id]
 button.setAttribute('aria-label','Stop '+title)
 button.querySelector('.ic').outerHTML=icon('pause')
 const main=audio.createGain(),filter=audio.createBiquadFilter()
 filter.type='lowpass';filter.frequency.value=2900
 filter.connect(main);main.connect(audio.destination)
 const t=audio.currentTime+.05
 main.gain.setValueAtTime(.48,t)
 main.gain.setValueAtTime(.48,t+duration-.55)
 main.gain.linearRampToValueAtTime(0,t+duration)
 function tone(at,f,len,g=.13,type='sine',slide=1){
   const o=audio.createOscillator(),v=audio.createGain()
   o.type=type;o.frequency.setValueAtTime(f,t+at)
   o.frequency.exponentialRampToValueAtTime(f*slide,t+at+len)
   v.gain.setValueAtTime(0,t+at);v.gain.linearRampToValueAtTime(g,t+at+Math.min(.05,len*.1))
   v.gain.exponentialRampToValueAtTime(.0001,t+at+len)
   o.connect(v);v.connect(filter);o.start(t+at);o.stop(t+at+len+.01)
 }
 function bell(at,f){
   for(const [ratio,strength] of [[1,.23],[2.01,.10],[2.98,.07],[4.1,.04]])tone(at,f*ratio,2.1/Math.sqrt(ratio),strength)
 }
 if(id==='tunnel'||id==='mix'){
  if(id==='mix'){bell(0,622);bell(.48,784);bell(7.2,622)}
  for(const f of [174.61,174.86,349.22,523.83])tone(id==='mix'?1:0,f,duration,.13,'triangle',id==='mix'?1.12:1)
 }else{
  for(const at of [0,.43]){
    tone(at,975,.07,.49,'triangle',.4);tone(at,1860,.043,.35,'sine',.66)
  }
  const notes=id==='kit'?[5,9,12,14,16,14,12,9,7,5,7,9,2,4,5]:[5,9,12,14,16,14]
  for(const [i,n] of notes.entries()){
    const f=261.63*2**(n/12)
    tone(.94+i*.59,f,1.22,.19,'triangle',.995)
    tone(1.12+i*.59,f,1.14,.04)
    if(i%3===0){tone(.94+i*.59,f/4,2.6,.22);tone(.94+i*.59,f*.75,2,.11)}
  }
 }
 const frame=()=>{
  if(playing?.audio!==audio)return
  const elapsed=Math.max(0,audio.currentTime-t)
  if(elapsed>=duration||!button.isConnected)return stopAudio()
  button.querySelector('time').textContent='0:'+String(Math.ceil(duration-elapsed)).padStart(2,'0')
  button.querySelector('.trace').style.setProperty('--progress',(100*elapsed/duration)+'%')
  requestAnimationFrame(frame)
 }
 frame()
}
