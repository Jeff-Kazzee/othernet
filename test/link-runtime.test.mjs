import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {mountPlayer} from '../public/studio-bridge.mjs'

// Run only the trusted bootstrap shipped in runtime.html, never project code.
const runtime=readFileSync(new URL('../public/runtime.html',import.meta.url),'utf8')
const bootstrap=runtime.slice(runtime.indexOf('function install('),runtime.lastIndexOf('</script>'))
function clicks(){
 const handlers={},sent=[],location={}
 class Element{
  closest(){return this.anchor}
  getAttribute(name){return this[name]}
  get innerText(){return this.rendered}
 }
 class Click{
  preventDefault(){this.prevented=true}
 }
 runInNewContext(bootstrap+'\ninstall(false,false)',{
  window:{},parent:{postMessage(){}},document:{currentScript:{remove(){}}},
  Element,HTMLElement:Element,Event:Click,location,
  addEventListener:(k,fn)=>handlers[k]=fn,
  MessageChannel:class{port1={postMessage:m=>sent.push({...m})}}
 })
 return {sent,location,click(href,overrides={}){
  const anchor=Object.assign(new Element(),{href,rendered:'  View\n   the sky  ',textContent:'hidden markup'})
  const target=Object.assign(new Element(),{anchor})
  const e=Object.assign(new Click(),{target,type:'click',isTrusted:true,button:0},overrides)
  handlers[e.type](e)
  assert.equal(e.prevented,true)
 }}
}

test('only deliberate link clicks produce a raw reference and visible label, with no native navigation',()=>{
 const {sent,location,click}=clicks()
 click('https://example.moon/auto',{isTrusted:false})
 click('/new-window',{type:'auxclick',button:1})
 click('#notes')
 assert.equal(location.hash,'#notes')
 click('a'.repeat(2001))
 click('x\npage')
 assert.deepEqual(sent,[])
 for(const href of ['../sky/maps?color=red#orbit','?filter=red','/about','https://Orbit.moon/Blue','sky.echo']){
  click(' '+href+' ')
  assert.deepEqual(sent.shift(),{event:'navigate',href,label:'View the sky'})
 }
})

async function bridge(t,callbacks){
 const frame=Object.assign(new EventTarget(),{
  style:{},setAttribute(){},remove(){},
  contentWindow:{postMessage(name,target,[endpoint]){port=endpoint}}
 })
 let port
 globalThis.document={createElement:()=>frame}
 globalThis.location={origin:'https://app.example'}
 const player=mountPlayer({replaceChildren(){}},{
  project:{sourceCode:'<html><body>Sample</body></html>'},
  playerUrl:'https://play.example/player.html',...callbacks
 })
 t.after(()=>{player.destroy();port.close();delete globalThis.document;delete globalThis.location})
 frame.dispatchEvent(new Event('load'))
 port.postMessage({event:'ready'})
 const [{version}]=await once(port,'message')
 return (href,extra={})=>port.postMessage({version,event:'navigate',href,label:'Star catalog',...extra})
}
test('the host forwards typed references only for the active page, ahead of the legacy fallback',{timeout:3000},async t=>{
 const done=Promise.withResolvers(),calls=[]
 const send=await bridge(t,{
  onNavigate:(href,label)=>{calls.push([href,label]);done.resolve()},
  onLink:slug=>calls.push(['legacy',slug])
 })
 for(const bad of ['javascript:alert(1)','file:///test','mailto:x','vbscript:1','\\server','data:,x','#home','',4])send(bad)
 send('/old',{version:0})
 send('/invalid',{label:{}})
 send('/long',{label:'x'.repeat(161)})
 send('../catalog?type=star')
 await done.promise
 assert.deepEqual(calls,[['../catalog?type=star','Star catalog']])
})
test('a preview without a navigator can still open ordinary .echo addresses',{timeout:3000},async t=>{
 const done=Promise.withResolvers()
 const send=await bridge(t,{onLink:done.resolve})
 send('https://Legacy-Book.echo/')
 assert.equal(await done.promise,'legacy-book')
})
