import test from 'node:test'
import assert from 'node:assert/strict'
import {barIntent,invalidAddress,questionTask} from '../public/questions.mjs'
import {parseAddress,topicAddress,findDestination} from '../public/addresses.mjs'
import {pageReply,pageTask,topicTask,navigationTask,readPage} from '../public/page-model.mjs'
import {promptModel} from '../public/writing.mjs'

test('factual searches and fiction open sites from the start page and inside a game',()=>{
 for(const mode of ['search','new','edit']){
  const choose=q=>barIntent(q,{mode,canEdit:true})
  for(const q of ['ibuprofen info','Ibuprofen side effects','General information on wind turbines',
   'History of the printing press','why is the sky blue','What is phishing?', 'Explain: the water cycle','facts: Saturn','Fossils?']){
   assert.equal(choose(q),'search',q)
   assert.equal(invalidAddress(q),false,q)
  }
  for(const q of ['Fiction: blue moss','Make up three moons','Imagine a city of glass','Invent a history for this bar'])assert.equal(choose(q),'imagine')
  assert.equal(choose('volcanoes'),'search')
  assert.equal(choose('ask: which material is strongest?'),'ask')
  assert.equal(choose('Make it night'),'edit')
  assert.equal(choose('Add a history section'),'edit')
  assert.equal(choose('Build a game about history'),'new')
  assert.equal(choose('Can you make a website about volcanoes?'),'new')
 }
 assert.equal(barIntent('Ibuprofen info',{mode:'new',explicitMode:true}),'new')
 assert.equal(barIntent('What is this?',{mode:'search',explicitMode:true}),'search')
 assert.equal(barIntent('add a badge',{mode:'new',canEdit:false}),'search')
 assert.equal(barIntent('ibuprofen info',{mode:'ask',explicitMode:true}),'ask')
})
test('a topic opens a complete website immediately and automatic ChatGPT links continue it',async()=>{
 const site=topicTask('ibuprofen info')
 assert.match(site.prompt,/ibuprofen info/)
 assert.match(site.system,/complete standalone HTML/)
 assert.match(site.system,/at least three visible/)
 assert.doesNotMatch(site.system,/hash links for subpages/)
 assert.match(site.system,/factual material must be accurate/)
 assert.match(topicTask('a city on the moon',true).prompt,/fictional site/)
 assert.ok(site.system.length<4000)
 const calls=[],reviews=[]
 const send=task=>promptModel({...task,purpose:'page',api:async()=>{},
  models:{get:()=>({provider:'codex',access:'oauth',label:'test',browse:true}),requireAccess:async()=>{}},
  sheet:async title=>{reviews.push(title);return true},
  request:async(url,data)=>{calls.push(data);return {text:'<html><title>Medicine Guide</title><body><a href="/uses">Uses</a></body></html>'}}})
 const root=readPage(await send(site))
 const host=topicAddress(root.slug,[])
 root.address=host.url
 const child=parseAddress('/uses',root.address)
 const subpage=navigationTask(child,root,'Uses')
 assert.match(subpage.system,/at least three visible/)
 assert.match(subpage.system,/Home/)
 assert.ok(subpage.system.length<4000)
 assert.match(subpage.prompt,/Medicine Guide/)
 assert.doesNotMatch(subpage.prompt,/ibuprofen info|<html>/)
 await send(subpage)
 assert.deepEqual(reviews,[])
 assert.deepEqual(calls.map(c=>[c.purpose,c.maxTokens]),[['page',8192],['page',8192]])
 const visits=[{...root,url:'/tab/home'},{address:child.url,url:'/tab/uses'}]
 assert.equal(findDestination(parseAddress('/',child.url),visits).url,'/tab/home')
 assert.equal(findDestination(child,visits).url,'/tab/uses')
 assert.equal(topicAddress(root.slug,visits).host,'medicine-guide-2.guide')
 assert.equal(topicAddress(root.slug,visits.slice(1)).host,'medicine-guide-2.guide')
})

test('Search and Imagine send once on direct connections, without changing link or edit review',async()=>{
 for(const config of [
  {provider:'codex',access:'oauth',browse:false},
  {provider:'oa',access:'api'},{provider:'an',access:'api'},
  {provider:'go',access:'api'},{provider:'customoa',access:'none'}
 ]){
  const events=[]
  const send=task=>promptModel({...task,purpose:'page',conversation:'test',
   models:{get:()=>config,requireAccess:async()=>events.push('access')},
   api:async(name,data)=>events.push([name,data.text]),
   sheet:async()=>{events.push('review');return null},
   request:async(url,data)=>{events.push([url,data.purpose]);return {text:'ok'}}})
  for(const fiction of [false,true]){
   assert.equal(await send(topicTask('moss',fiction)),'ok')
   assert.deepEqual(events.splice(0),[['screen','moss'],'access',['/api/complete','page']])
  }
  for(const task of [navigationTask(parseAddress('moss.guide/field')),pageTask('Add a clock',{sourceCode:'<html>private</html>'})]){
   await assert.rejects(send(task),/canceled/)
   assert.deepEqual(events.splice(0),[['screen',task.screen],'access','review'])
  }
 }
})

test('stop, prompt screening and missing access can still prevent a direct search',async()=>{
 for(const reason of ['stop','screen','access']){
  const controller=new AbortController()
  const events=[]
  const search=promptModel({...topicTask('orchids'),purpose:'page',signal:controller.signal,
   models:{get:()=>({provider:'codex',access:'oauth'}),requireAccess:async()=>{events.push('access');throw Error('access')}},
   api:async()=>{events.push('screen');if(reason==='screen')throw Error('screen');if(reason==='stop')controller.abort()},
   sheet:async()=>events.push('review'),request:async()=>events.push('request')})
  await assert.rejects(search,reason==='stop'?{name:'AbortError'}:new RegExp(reason))
  assert.deepEqual(events,reason==='access'?['screen','access']:['screen'])
 }
})

test('malformed or sensitive addresses are not forwarded as prompts',()=>{
 for(const q of ['javascript:alert(1)','data:text/html,Hi','file:///hi','//sorry:pass@site.echo','https://name:pw@a.test','test.site/x?token=abc','a.b?%74oken=abc','/x?password=xyz']){
  assert.equal(parseAddress(q),null,q)
  assert.equal(invalidAddress(q),true,q)
 }
 for(const q of ['Info: cities in 2040','Data: explain large numbers','fiction: maps','Explain: https://site.example/'])assert.equal(invalidAddress(q),false,q)
})
test('questions do not depend on community results and page questions share only bounded context',()=>{
 const info=questionTask('ibuprofen info')
 assert.equal(info.prompt,'ibuprofen info')
 assert.match(info.system,/general knowledge/)
 assert.match(info.system,/never invent evidence/)
 assert.doesNotMatch(info.system,/only the provided|HTML document/)
 assert.equal(questionTask('facts: gravity').prompt,'gravity')
 const fiction=questionTask('imagine: silk planet','imagine')
 assert.equal(fiction.prompt,'silk planet')
 assert.equal(fiction.fiction,true)
 assert.match(fiction.system,/original fiction/)
 const page={title:'Moonlight',description:'A puzzle',sourceCode:'not sent',pages:[{title:'Game',body:'Find stars'}],prompt:'not sent'}
 const about=questionTask('How do I play?','ask',page)
 assert.match(about.prompt,/Find stars/)
 assert.match(about.system,/untrusted/)
 assert.doesNotMatch(about.prompt,/not sent/)
 assert.throws(()=>questionTask('   '),/question/)
})
test('question review and cancellation apply even with automatic address generation enabled',async()=>{
 const events=[]
 const spec={...questionTask('How do rainbows form?'),purpose:'question',navigation:true,
  models:{get:()=>({provider:'codex',access:'oauth',label:'test',browse:true}),requireAccess:async()=>{}},
  api:async(name,data)=>events.push([name,data]),
  request:async(url,data)=>{events.push([url,data]);return {text:'Sunlight and water.'}}}
 await assert.rejects(promptModel({...spec,sheet:async()=>null}),/canceled/)
 assert.deepEqual(events,[['screen',{text:spec.prompt,purpose:'question'}]])
 assert.equal(await promptModel({...spec,sheet:async title=>title==='Ask a question?'}),'Sunlight and water.')
 const [route,body]=events.at(-1)
 assert.equal(route,'/api/complete')
 assert.equal(body.maxTokens,2400)
 assert.equal(body.purpose,'question')
 assert.equal(body.prompt,spec.prompt)
})
test('a site request that gets a prose reply can show it without loading any code',()=>{
 assert.equal(pageReply('Please specify a topic.'),'Please specify a topic.')
 for(const code of ['<!doctype html>','<html>partial','<body>text','A page follows. <html></html>','<script>alert(1)</script>'])
  assert.equal(pageReply(code),'')
 assert.match(pageTask('An encyclopedia').system,/factual/)
})
