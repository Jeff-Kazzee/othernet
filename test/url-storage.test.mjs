import test from 'node:test'
import assert from 'node:assert/strict'
import {createNetwork} from '../network.mjs'
import {makeDraft,sourceIssue,cleanDraft} from '../public/studio-schema.mjs'
import {snapshot,unpack} from '../public/share.mjs'

const page=inside=>'<!DOCTYPE html><html><head><title>Train timetable</title></head><body>'+inside+'</body></html>'
const links='<a href="https://www.cloud-rail.example/tickets?day=sun">Book tickets</a>'+
 '<A class="t" HREF = \'http://cloud-rail.example/schedule\'>Schedule</A>'+
 '<area href=https://cloud-rail.example/map alt="Map"><a href="../history">History</a>'
const draft=(address,extra='')=>makeDraft({title:'Train timetable',template:'zine',address,sourceCode:page(links+extra)})

async function accounts(t){
 const db=createNetwork({publicWeb:true})
 t.after(()=>db.close())
 const client=key=>(method,data={})=>db.action(method,data,key)
 const guest=client()
 const user=async(handle,code)=>client((await guest('register',{handle,password:'local test only',code,join:!code,agree:true})).token)
 return {guest,desk:await user('station_desk',db.bootstrapCode),maker:await user('conductor')}
}

test('only synthetic navigation may use web addresses in a page',()=>{
 assert.equal(sourceIssue(page(links)),'')
 for(const partial of [
  '<img src="https://cloud-rail.example/art">',
  '<a href="https://cloud-rail.example/map" ping="/notify">Map</a>',
  '<style>main{background:url(https://cloud-rail.example/paper)}</style>',
  '<a data-href="https://cloud-rail.example/art">Image</a>',
  '<a title="View https://cloud-rail.example/art" href="/map">Map</a>',
  '<link rel="preload" href="https://cloud-rail.example/train">',
  '<script>fetch("https://cloud-rail.example/data")</script>',
  '<a href="javascript:alert(1)">Info</a>',
  '<a href="https://cloud-rail.example/?password=private123">Card</a>'
 ])assert.ok(sourceIssue(page(partial)),partial)
})

test('an address travels through drafts, transfers, review, and public metadata without changing .echo identity',async t=>{
 const {guest,desk,maker}=await accounts(t)
 const address='https://www.cloud-rail.example/stations/moon'
 const first=draft('http://WWW.Cloud-Rail.Example/stations/moon')
 assert.equal(first.address,address)
 assert.equal(cleanDraft(first).address,address)
 const incoming=unpack(JSON.stringify(snapshot({draft:first})))
 assert.equal(incoming.draft.address,address)
 const {me}=await maker('state')
 const result=await maker('importProject',{draft:incoming.draft,expectedOwner:me.id,submit:true,rights:true})
 const [entry]=(await maker('state')).mine
 assert.equal(entry.draft.address,address)
 assert.equal((await guest('state')).projects.length,0)
 const review=(await desk('state')).admin.items.find(i=>i.id===result.item)
 assert.equal(review.content.address,address)
 assert.deepEqual(review.flags,[])
 await desk('decide',{id:result.item,decision:'approve',reviewedSource:true})
 const [visible]=(await guest('state')).projects
 assert.equal(visible.slug,'train-timetable')
 assert.equal(visible.address,address)
 assert.equal(visible.sourceCode,undefined)
 assert.equal((await guest('release',{id:result.id})).project.sourceCode,first.sourceCode)
 const second=draft('https://www.cloud-rail.example/stations/sun')
 await maker('save',{draft:second,checkpoint:true})
 const {mine}=await maker('state')
 assert.deepEqual(new Set(mine.map(x=>x.draft.address)),new Set([address,second.address]))
 assert.equal(mine.find(x=>x.id!==result.id).checkpoints[0].draft.address,second.address)
 assert.equal((await guest('state')).projects[0].address,address)
})

test('synthetic address aliases reject unsafe values and retain screening of destinations and surrounding text',async t=>{
 const {maker,desk}=await accounts(t)
 for(const address of [null,[],{},'javascript:alert(1)','file:///C:/demo','https://alice:pass@example.org/']){
  await assert.rejects(maker('save',{draft:{...draft('cloud-rail.example'),address}}))
 }
 for(const [address,extra] of [
  ['cloud-rail.example/test%2Dunsafe',''],
  ['cloud-rail.example','<a href="https://cloud-rail.example/test-unsafe">Find</a>'],
  ['cloud-rail.example','<a href="https://cloud-rail.example">tes<span>t-</span>unsafe</a>']
 ]){
  const saved=await maker('save',{draft:draft(address,extra)})
  const pending=await maker('submit',{...saved,rights:true})
  const review=(await desk('state')).admin.items.find(i=>i.id===pending.id)
  assert.ok(review.flags.some(f=>f.startsWith('Hold')))
  await assert.rejects(desk('decide',{id:pending.id,decision:'approve',reviewedSource:true,reason:'Review checked'}),/requires changes/)
 }
})
