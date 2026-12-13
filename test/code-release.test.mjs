import test from 'node:test'
import assert from 'node:assert/strict'
import {createNetwork} from '../network.mjs'
import {cleanDraft,makeDraft,sourceIssue,sourceLimit} from '../public/studio-schema.mjs'
import {snapshot,unpack} from '../public/share.mjs'

const html=(extra='')=>'<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>Sound map</title>'+
 '<style>body {background:#fea} svg {width:40px}</style></head><body>'+
 '<a href="https://light-house.echo/">Continue</a><a href="port.echo">Port</a>'+
 '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>'+
 '<input type="range" min="1" max="5"><canvas></canvas><button>Play</button>'+
 '<script>document.querySelector("button").addEventListener("click",function(){this.textContent="Playing"})</script>'+
 extra+'</body></html>'
const draft=(extra='',template='zine')=>makeDraft({title:'Sound map',description:'Compose a track.',template,remix:true,sourceCode:html(extra)})
async function fixture(t,options={}){
 const net=createNetwork({publicWeb:true,...options})
 t.after(()=>net.close())
 const client=key=>(action,data={})=>net.action(action,data,key)
 const guest=client()
 const register=async(handle,code)=>client((await guest('register',{handle,password:'fictional fixture',code,join:!code,agree:true})).token)
 const reviewer=await register('desk',net.bootstrapCode)
 const maker=await register('sound_lab')
 return {guest,register,reviewer,maker}
}

test('complete pages survive normalization and share files without private author or model data',()=>{
 for(const template of ['zine','arcade']){
  const original=draft('',template)
  assert.equal(original.type,template==='zine'?'site':'game')
  assert.equal(original.pages.length,1)
  assert.equal(sourceIssue(original.sourceCode),'')
  assert.deepEqual(cleanDraft(original),original)
  const file=snapshot({draft:{...original,prompt:'private revision note',apiKey:'private setting'}})
  assert.deepEqual(unpack(JSON.stringify(file)).draft,original)
  assert.equal(file.draft.sourceCode,html())
  assert.throws(()=>unpack(JSON.stringify({...file,draft:{...original,sourceCode:html('<iframe>')}})))
 }
})

test('malformed, oversized, credential-bearing and network-dependent pages fail at the save and transfer boundaries',async t=>{
 const {maker}=await fixture(t)
 const expectedOwner=(await maker('state')).me.id
 const maximum=html('A'.repeat(sourceLimit-html().length))
 assert.equal(sourceIssue(maximum),'')
 for(const sourceCode of [null,3,'','<html>unfinished',maximum+' ',html('<meta http-equiv="refresh">'),
  html('<input type="password">'),html('<form action="/invalid">'),html('<script>fetch("/data")</script>'),
  html('<script src="/app.js"></script>'),html('<img src="/image.jpg">'),
  html('<script>window.location = "/"</script>'),html('<script>localStorage.clear()</script>'),
  html('<a href="https://external.example/" ping="/beacon">Link</a>'),html('<img src="https&#58;//external.example">'),
  html('<script>const apiKey="fictional"</script>'),html('<script>new Worker("other.js")</script>')]){
   const invalid={...draft(),sourceCode}
   assert.ok(sourceIssue(sourceCode))
   assert.throws(()=>snapshot({draft:invalid}))
   await assert.rejects(maker('save',{draft:invalid}))
   await assert.rejects(maker('importProject',{draft:invalid,expectedOwner,submit:false}))
 }
 assert.deepEqual((await maker('state')).mine,[])
})

test('every revision needs explicit code review, then only an open or remix fetches the live document',async t=>{
 const {maker,guest,register,reviewer}=await fixture(t)
 const first=draft('<p>Original loop</p><script>const pitch=123*16807%2147483647;</script>')
 const saved=await maker('save',{draft:first,checkpoint:true})
 const pending=await maker('submit',{...saved,rights:true})
 const next=draft('<p>New loop</p>')
 const revision=await maker('save',{...saved,draft:next})
 const [entry]=(await maker('state')).mine
 assert.equal(entry.checkpoints[0].draft.sourceCode,first.sourceCode)
 assert.equal(entry.draft.sourceCode,next.sourceCode)
 const review=(await reviewer('state')).admin.items.find(i=>i.id===pending.id)
 assert.equal(review.content.sourceCode,first.sourceCode)
 assert.deepEqual(review.flags,[])
 const ref={id:saved.id,release:pending.id}
 await assert.rejects(guest('release',ref))
 assert.deepEqual((await guest('state')).projects,[])
 const decision={id:pending.id,decision:'approve'}
 await assert.rejects(reviewer('decide',decision),/Review the source/)
 await reviewer('decide',{...decision,reviewedSource:true})
 const state=await guest('state')
 assert.equal(state.projects[0].slug,first.slug)
 assert.equal(state.projects[0].hasSource,true)
 assert.equal(JSON.stringify(state).includes('sourceCode'),false)
 const {project}=await guest('release',ref)
 assert.equal(project.sourceCode,first.sourceCode)
 const remixer=await register('remix_lab')
 await remixer('save',{draft:{...cleanDraft(project),slug:'loops'},source:project.id})
 const [copy]=(await remixer('state')).mine
 assert.equal(copy.draft.sourceCode,first.sourceCode)
 assert.equal(copy.source.release,ref.release)
 const update=await maker('submit',{...revision,rights:true})
 assert.equal((await guest('release',ref)).project.sourceCode,first.sourceCode)
 await reviewer('decide',{id:update.id,decision:'approve',reviewedSource:true})
 await assert.rejects(guest('release',ref),/changed/)
 assert.equal((await guest('release',{id:saved.id})).project.sourceCode,next.sourceCode)
 await reviewer('decide',{id:update.id,decision:'quarantine',reason:'Review hold'})
 await assert.rejects(guest('release',{id:saved.id}))
})

test('transfers use the same code review, including encoded text, split text, and scripted text',async t=>{
 const {maker,guest,reviewer}=await fixture(t)
 const expectedOwner=(await maker('state')).me.id
 for(const markup of ['<p>test&#45;unsafe</p>','<p>tes<span>t-</span>unsafe</p>','<script>const label="test-unsafe"</script>']){
  const file=snapshot({draft:draft(markup,'arcade')})
  const {draft:copy,sourceSlug}=unpack(JSON.stringify(file))
  const {item}=await maker('importProject',{draft:copy,sourceSlug,expectedOwner,rights:true,submit:true})
  const queued=(await reviewer('state')).admin.items.find(i=>i.id===item)
  assert.ok(queued.flags.some(f=>f.startsWith('Hold')))
  await assert.rejects(reviewer('decide',{id:item,decision:'approve',reviewedSource:true,reason:'Checked'}),/requires changes/)
 }
 assert.deepEqual((await guest('state')).projects,[])
})

test('arithmetic does not exempt phone numbers from source or document screening',async t=>{
 const {maker,reviewer}=await fixture(t)
 for(const markup of ['<p>Call 202-555-0199</p>','<script>const tip="Call 202-555-0199"</script>']){
  const saved=await maker('save',{draft:draft(markup)})
  const pending=await maker('submit',{...saved,rights:true})
  const review=(await reviewer('state')).admin.items.find(i=>i.id===pending.id)
  assert.ok(review.flags.some(flag=>flag.includes('personal data')))
 }
})

test('a transferred standalone game needs a second source review when a hold is appealed',async t=>{
 const {maker,guest,reviewer,register}=await fixture(t)
 const {code}=await reviewer('invite',{role:'moderator'})
 const backup=await register('other_desk',code)
 const expectedOwner=(await maker('state')).me.id
 const copy=draft('<p>Game</p>','arcade')
 const transfer={draft:copy,sourceSlug:'',expectedOwner,submit:true,rights:true}
 const saved=await maker('importProject',{...transfer,submit:false,rights:false})
 assert.equal((await maker('state')).mine[0].draft.sourceCode,copy.sourceCode)
 await assert.rejects(guest('release',{id:saved.id}))
 const {item,id}=await maker('importProject',transfer)
 assert.equal(id,saved.id)
 await reviewer('decide',{id:item,decision:'approve',reviewedSource:true})
 assert.equal((await guest('release',{id})).project.type,'game')
 await reviewer('decide',{id:item,decision:'quarantine',reason:'Review hold'})
 const appeal=await maker('appeal',{target:item,text:'Please check the controls.'})
 await assert.rejects(backup('decide',{id:appeal.id,decision:'approve'}),/Review the source/)
 await assert.rejects(guest('release',{id}))
 await backup('decide',{id:appeal.id,decision:'approve',reviewedSource:true})
 assert.equal((await guest('release',{id})).project.sourceCode,copy.sourceCode)
})
