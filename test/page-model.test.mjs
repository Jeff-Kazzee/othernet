import test from 'node:test'
import assert from 'node:assert/strict'
import {readPage,pageTask} from '../public/page-model.mjs'
import {parseAddress} from '../public/addresses.mjs'
import {promptModel} from '../public/writing.mjs'

const html='<!DOCTYPE html><html><head><title>Marble &amp; Sand</title><meta content="game" name="othernet-type"><meta name="description" content="A rolling marble"></head><body><button>Add</button><script>let n=0;document.querySelector("button").onclick=e=>e.target.textContent=++n</script></body></html>'
test('a new arbitrary game and edits keep executable markup isolated from metadata',()=>{
 const a=readPage('\x60\x60\x60html\n'+html+'\n\x60\x60\x60',{address:'marbles'})
 assert.equal(a.sourceCode,html)
 assert.equal(a.type,'game')
 assert.equal(a.slug,'marbles')
 assert.equal(a.title,'Marble & Sand')
 assert.equal(a.description,'A rolling marble')
 const b=readPage(html.replace('Marble &amp; Sand','Glass'),{base:a})
 assert.equal(b.slug,'marbles')
 assert.equal(b.title,'Glass')
 const fork=readPage(html,{base:a,remix:true})
 assert.equal(fork.slug,'marbles-remix')
 assert.equal(fork.remix,false)
 assert.throws(()=>readPage('<html><button>'),/incomplete/)
 assert.throws(()=>readPage(html.replace('++n','fetch("abc")')),/network/)
})
test('only the active document and recent instructions go to a page model',()=>{
 const draft=readPage(html)
 const result=pageTask('Add a score',{...draft,account:'hidden',key:'hidden'},['forgotten','second','third','fourth','fifth','sixth'])
 assert.ok(result.prompt.includes(html))
 assert.match(result.prompt,/sixth/)
 assert.doesNotMatch(result.prompt,/hidden|forgotten/)
 assert.equal(result.screen,'Add a score')
 assert.ok(result.prompt.endsWith('Add a score'))
 assert.ok(result.system.length<4000)
 assert.ok(pageTask('a'.repeat(2000),{sourceCode:'b'.repeat(36000)},Array(8).fill('t'.repeat(900))).prompt.length<48000)
 assert.equal(pageTask('A tea garden').prompt.includes(html),false)
})
test('the special .echo routing stays scoped to valid Othernet names',()=>{
 assert.equal(parseAddress('HTTPS://TEA-GARDEN.echo/About').echo,'tea-garden')
 for(const invalid of ['echo','a.echo.example','a.echo:8080','user@a.echo','../a.echo','Make a page','a-.echo','a'.repeat(49)+'.echo'])assert.ok(!parseAddress(invalid)?.echo)
})
test('ChatGPT and API navigation require independent opt-ins and never skip edit review',async()=>{
 const direct={provider:'codex',access:'oauth',browse:true,label:'plan'}
 const api={provider:'oa',access:'api',apiBrowse:true}
 for(const [config,navigation,expected] of [[direct,true,0],[direct,false,1],[{...direct,browse:false},true,1],[{...direct,access:'api'},true,1],[api,true,0],[api,false,1],[{...api,apiBrowse:false},true,1]]){
  let reviews=0
  const reply=await promptModel({...pageTask('Invent a radio'),navigation,purpose:'page',
   models:{get:()=>config,requireAccess:async()=>{}},api:async()=>{},sheet:async()=>{reviews++;return true},request:async()=>({text:'ok'})})
  assert.equal(reply,'ok')
  assert.equal(reviews,expected)
 }
})
test('model consent gates each generation and edits screen the request separately',async()=>{
 const events=[]
 const spec={...pageTask('Add a score',readPage(html)),purpose:'page',conversation:'one',
  models:{get:()=>({provider:'go',model:'fixture',label:'fixture'}),requireAccess:async()=>{}},
  api:async(name,data)=>events.push([name,data.text]),
  request:async(url,body)=>{events.push([url,body]);return {text:html}}}
 await assert.rejects(promptModel({...spec,sheet:async()=>null}),/canceled/)
 assert.deepEqual(events,[['screen','Add a score']])
 assert.equal(await promptModel({...spec,sheet:async()=>true}),html)
 const [url,body]=events.at(-1)
 assert.equal(url,'/api/complete')
 assert.equal(body.purpose,'page')
 assert.equal(body.maxTokens,8192)
 assert.equal(body.config.conversation,'one')
 assert.ok(body.prompt.includes(html))
})
