import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {worlds,findWorld,editWorld} from '../public/worlds.mjs'
import {readPage} from '../public/page-model.mjs'
import {sourceIssue} from '../public/studio-schema.mjs'
import {createNetwork} from '../network.mjs'

test('local destinations are linked, complete pages with a working sample and editable defaults',()=>{
 const slugs=new Set(worlds.map(w=>w.slug))
 assert.equal(slugs.size,worlds.length)
 const links=new Map()
 for(const world of worlds){
  const {slug,sourceCode,prompt,followup}=world
  assert.equal(findWorld(prompt),world)
  assert.equal(findWorld(slug+'.echo'),world)
  const draft=readPage(sourceCode,{address:slug})
  for(const key of ['slug','type','title','description','sourceCode'])assert.equal(draft[key],world[key])
  const scripts=[...sourceCode.matchAll(/<script>([\s\S]*?)<\/script>/gi)]
  assert.equal(scripts.length,1)
  // Parse only our local authored scripts. Do not run page code on the host.
  assert.doesNotThrow(()=>new Script(scripts[0][1]))
  const destinations=[...sourceCode.matchAll(/href="https:\/\/([a-z-]+)\.echo\/"/g)].map(m=>m[1])
  assert.ok(destinations.length>0)
  for(const dest of destinations)assert.ok(slugs.has(dest)&&dest!==slug)
  links.set(slug,destinations)
  const revision=editWorld(sourceCode,followup)
  assert.ok(revision&&revision!==sourceCode)
  assert.equal(sourceIssue(revision),'')
 }
 for(const slug of slugs){
  const reached=new Set([slug])
  for(const s of reached)for(const target of links.get(s))reached.add(target)
  assert.deepEqual(reached,slugs)
 }
})

test('offline refinements preserve the document, bound numeric changes and never inject the request',()=>{
 assert.equal(findWorld('Invent a bakery on a comet'),undefined)
 assert.equal(editWorld('<html><body>My new page</body></html>','Make it blue'),undefined)
 for(const {sourceCode} of worlds){
  const first=editWorld(sourceCode,'Make it blue <script>notPageCode()</script>')
  assert.ok(first.includes('data-color="blue"'))
  assert.ok(!first.includes('notPageCode'))
  assert.equal(editWorld(first,'add a train schedule'),undefined)
  const second=editWorld(first,'make it night')
  assert.match(second,/data-period="night" data-color="blue"/)
  assert.equal(editWorld(second,'reset theme'),sourceCode)
 }
 const music=findWorld('music sequencer').sourceCode
 assert.match(editWorld(music,'set tempo to 300 bpm'),/data-tempo="200"/)
 assert.match(editWorld(music,'Tempo 12'),/data-tempo="55"/)
 const game=findWorld('skateboarding').sourceCode
 const fast=editWorld(game,'increase the speed')
 assert.match(fast,/data-speed="120"/)
 assert.equal(editWorld(fast,'slower'),game)
})

test('edited worlds pass the same moderation check as new generated releases',async t=>{
 const network=createNetwork({publicWeb:true})
 t.after(()=>network.close())
 const register=async(handle,code)=>(await network.action('register',{handle,password:'local fixture login',code,join:!code,agree:true})).token
 const desk=await register('desk',network.bootstrapCode)
 for(const w of worlds){
  const maker=await register('local_'+w.slug)
  const draft=readPage(editWorld(w.sourceCode,w.followup),{address:w.slug+'-copy'})
  const saved=await network.action('save',{draft},maker)
  const pending=await network.action('submit',{...saved,rights:true},maker)
  const state=await network.action('state',{},desk)
  const review=state.admin.items.find(i=>i.id===pending.id)
  assert.deepEqual(review.flags,[],w.slug)
  assert.equal(review.content.sourceCode,draft.sourceCode)
 }
})
