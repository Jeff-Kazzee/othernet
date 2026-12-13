import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cleanDraft,makeDraft,slugify,templates,validateDraft,pixelArt,validPixels,inks} from '../public/studio-schema.mjs'
import {inferTemplate,starter,proposeLocal,proposeExternal,unsupported} from '../public/studio-writer.mjs'
import {seeds} from '../places.mjs'

test('page drawings retain only bounded palette pixels and generate fixed SVG geometry',()=>{
 const blank='0'.repeat(256)
 const accepted='af'+blank.slice(2)
 const d=starter('museum')
 const withPixels=pixels=>cleanDraft({...d,pages:[{...d.pages[0],pixels}]})
 assert.equal(withPixels(accepted).pages[0].pixels,accepted)
 assert.equal(withPixels(blank).pages[0].pixels,undefined)
 const svg=pixelArt(accepted)
 assert.equal((svg.match(/<rect /g)||[]).length,2)
 assert.ok(svg.includes('viewBox="0 0 16 16"'))
 assert.ok(svg.includes(inks[10])&&svg.includes(inks[15]))
 assert.equal(pixelArt(blank),'')
 for(const invalid of [accepted+'0',accepted.slice(1),[accepted],accepted.toUpperCase(),'x'.repeat(256),'<script>',{},null]){
  assert.equal(validPixels(invalid),false)
  assert.equal(pixelArt(invalid),'')
  assert.equal(withPixels(invalid).pages[0].pixels,undefined)
 }
})

test('every template and launch destination has playable pages and canonical fields',()=>{
 const ids=Object.keys(templates)
 assert.equal(ids.length,8)
 for(const key of ids){
  const d=starter(key)
  assert.equal(d.type,templates[key].type)
  assert.deepEqual(validateDraft(d),[])
  assert.deepEqual(d,cleanDraft(d))
 }
 for(const p of seeds){
  assert.deepEqual(validateDraft(p),[],p.title)
  for(const target of p.links)assert.ok(seeds.some(s=>s.slug===target),target)
 }
})
test('draft normalization bounds reader input and discards unsupported capabilities',()=>{
 const d=cleanDraft({template:'arcade',theme:'url(unsupported)',title:'x'.repeat(300),code:'unavailable',game:{goal:500,difficulty:-5,levels:90,seconds:-8,sprite:'custom'},pages:Array(100).fill({title:'Test',body:'A'.repeat(3500),layout:'embed',image:'url',choices:['   ','B']})})
 assert.equal(d.title.length,80)
 assert.deepEqual(d.game,{goal:30,difficulty:1,levels:5,seconds:15,sprite:'star'})
 assert.equal(d.pages.length,20)
 assert.equal(d.pages[0].body.length,3000)
 assert.equal(d.pages[0].image,'')
 assert.equal(d.pages[0].layout,'article')
 assert.deepEqual(d.pages[0].choices,['B'])
 assert.equal(d.theme,'#2846bf')
 assert(!Object.hasOwn(d,'code'))
 assert.equal(d.remix,false)
 assert.equal(d.promote,false)
 assert.equal(d.description,'')
 assert.deepEqual(cleanDraft(d),d)
 assert.equal(slugify('Moon Palace.echo/path'),'moon-palace')
 assert.equal(slugify('Crème & Mint!'),'creme-mint')
})
test('branches need real choices, reachable pages and at least one ending',()=>{
 const d=starter('story')
 d.pages[0].choices=['Wrong|99']
 assert.ok(validateDraft(d).length)
 d.pages[0].choices=['Nowhere|1']
 assert.ok(validateDraft(d).length)
 d.pages=[{title:'One',body:'Test',choices:['Go|2']},{title:'Two',body:'Test',choices:[]}]
 assert.deepEqual(validateDraft(d),[])
 d.pages[1].choices=['Back|1']
 assert.ok(validateDraft(d).length)
 const poll=makeDraft({template:'museum',pages:[{title:'A',body:'B',layout:'poll',choices:['Yes','Yes']}]})
 assert.ok(validateDraft(poll).length)
})
test('prompting offers bounded local settings, selected-page edits, and undo-friendly snapshots',()=>{
 const original=starter('museum')
 original.links=['signal-garden']
 const d=proposeLocal(original,'Make an arcade game called "Sunbeam" with a cat, three stars, 4 levels and 45 seconds, green')
 assert.equal(d.title,'Sunbeam')
 assert.equal(d.template,'arcade')
 assert.deepEqual(d.links,['signal-garden'])
 assert.equal(d.game.sprite,'cat')
 assert.equal(d.game.levels,4)
 assert.equal(d.game.seconds,45)
 assert.equal(d.theme,'#237557')
 assert.equal(original.template,'museum')
 const edited=proposeLocal(original,'Write "New text"','page',1)
 assert.deepEqual(edited.pages[0],original.pages[0])
 assert.equal(edited.pages[1].body,'New text')
 assert.equal(inferTemplate('Give me a ferry game with two bells'),'ferry')
 assert.equal(unsupported('Use multiplayer'),true)
})
test('an external draft is untrusted, cannot publish, and has no authority over permissions or links',async()=>{
 const d=starter('story')
 d.links=['midnight-ferry']
 d.residents=true
 const copy=structuredClone(d)
 const generated=await proposeExternal(async(input,system)=>{
  assert.equal(JSON.parse(input).mode,'build')
  assert.ok(system.includes('JSON'))
  return JSON.stringify({...starter('puzzle'),remix:true,comments:false,residents:false,links:['another'],owner:'someone'})
 },d,'Make a puzzle','build',0)
 assert.equal(generated.template,'puzzle')
 assert.equal(generated.remix,false)
 assert.equal(generated.comments,true)
 assert.equal(generated.residents,true)
 assert.deepEqual(generated.links,d.links)
 assert(!Object.hasOwn(generated,'owner'))
 await assert.rejects(proposeExternal(async()=>'{broken',d,'Make a puzzle','build',0))
 await assert.rejects(proposeExternal(async()=>'{}',d,'Make a puzzle','page',1))
 assert.deepEqual(d,copy)
})
