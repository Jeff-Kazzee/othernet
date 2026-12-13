import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {request} from 'node:http'
import {makeServer} from '../server.mjs'
import {createNetwork} from '../network.mjs'
import {makeDraft} from '../public/studio-schema.mjs'
import {seeds} from '../places.mjs'

const signup={handle:'dusk_garden',password:'fictional fixture',role:'admin'}
const project=()=>makeDraft({title:'Moonlit gardens',template:'museum',description:'Explore the garden.',links:[seeds[0].slug],promote:true})
function environment(t,settings){
 const net=createNetwork({seeds,...settings})
 t.after(()=>net.close())
 const client=key=>(action,body={})=>net.action(action,body,key)
 const guest=client()
 const account=async options=>client((await guest('register',{...signup,...options})).token)
 return {guest,account,admin:()=>account({handle:'owl_desk',code:net.bootstrapCode})}
}

test('personal profiles own private libraries without consuming the setup code or granting staff access',async t=>{
 const {guest,account,admin}=environment(t,{personal:true})
 const maker=await account({personal:true})
 const state=await maker('state')
 assert(state.setup&&state.me.role==='member'&&!state.admin)
 await assert.rejects(maker('invite',{role:'moderator'}))
 await maker('save',{draft:project()})
 assert.equal((await maker('state')).mine.length,1)
 assert.equal((await guest('state')).mine.length,0)
 const operator=await admin()
 assert.equal((await operator('state')).me.role,'admin')
 assert(!JSON.stringify(await operator('state')).includes('Moonlit gardens'))
})

test('only personal and explicitly open servers permit self-registration',async t=>{
 const privateWeb=environment(t,{})
 await assert.rejects(privateWeb.account({personal:true,join:true,agree:true}))
 const publicWeb=environment(t,{publicWeb:true})
 await assert.rejects(publicWeb.account({personal:true}))
 await assert.rejects(publicWeb.account({join:true}),/rules/)
 const maker=await publicWeb.account({join:true,agree:true})
 const state=await maker('state')
 assert.equal(state.me.role,'member')
 assert(!state.admin)
 assert(!(await publicWeb.guest('state')).people.some(u=>u.id===state.me.id))
})

test('transferred creations stay private through review, credit a real source, and resist duplicate submissions',async t=>{
 const {account,admin,guest}=environment(t,{publicWeb:true})
 const reviewer=await admin(),maker=await account({join:true,agree:true})
 const me=(await maker('state')).me
 const origin=(await guest('state')).projects.find(p=>p.remix)
 const draft=project()
 const input={draft,submit:true,rights:true,expectedOwner:me.id,sourceSlug:origin.slug}
 for(const invalid of [
   {expectedOwner:'changed'}, {sourceSlug:'missing-place'}, {draft:{...draft,links:[]}},
   {draft:{...draft,html:'invalid'}},{settings:{provider:'custom'}},{rights:false},
 ]){
   await assert.rejects(maker('importProject',{...input,...invalid}))
 }
 await assert.rejects(guest('importProject',input))
 assert.equal((await maker('state')).mine.length,0)
 const saved=await maker('importProject',{...input,submit:false,rights:false})
 const other=await maker('importProject',{...input,submit:false})
 assert.equal(saved.id,other.id)
 assert(!(await reviewer('state')).admin.items.some(i=>i.project===saved.id))
 const result=await maker('importProject',input)
 assert.equal(result.id,saved.id)
 assert.equal(result.item,(await maker('importProject',input)).item)
 const before=await guest('state')
 assert.equal(before.projects.length,seeds.length)
 assert(!JSON.stringify(before).includes(draft.title))
 const entry=(await maker('state')).mine[0]
 assert.equal(entry.source.id,origin.id)
 assert.equal(entry.sourceSlug,origin.slug)
 assert.equal(entry.history.length,1)
 await assert.rejects(maker('decide',{id:result.item,decision:'approve'}))
 await reviewer('decide',{id:result.item,decision:'approve'})
 const publicCopy=(await guest('state')).projects.find(p=>p.id===result.id)
 assert(publicCopy.promote&&publicCopy.title===draft.title&&publicCopy.source.id===origin.id)
 await assert.rejects(maker('importProject',input),/already sent/)
 await reviewer('decide',{id:result.item,decision:'quarantine',reason:'Test hold'})
 assert(!(await guest('state')).projects.some(p=>p.id===result.id))
})

test('public HTTP mode exposes approved releases to guests and reserves publishing and credentials for members',async t=>{
 const appOrigin='https://sites.example',playerOrigin='https://player.example'
 const host=makeServer(undefined,{publicWeb:true,appOrigin,playerOrigin})
 host.listen(0,'127.0.0.1')
 await once(host,'listening')
 t.after(()=>{host.closeAllConnections();host.close()})
 const post=(path,body={},cookie='')=>new Promise((resolve,reject)=>{
   const req=request({hostname:'127.0.0.1',port:host.address().port,path:'/api/'+path,method:'POST',
    headers:{host:'sites.example',origin:appOrigin,cookie,'content-type':'application/json','x-othernet':'1'}},async r=>{
     let data=''
     for await(const part of r)data+=part
     resolve({status:r.statusCode,cookie:r.headers['set-cookie']?.[0].split(';')[0],...JSON.parse(data)})
   })
   req.on('error',reject)
   req.end(JSON.stringify(body))
 })
 const view=await post('network/state')
 assert(view.publicWeb&&view.shared&&!view.personal&&!view.locked&&!view.setup&&!view.localAI)
 assert.equal(view.projects.length,seeds.length)
 const {id,release}=view.projects[0]
 assert.equal((await post('network/release',{id,release})).status,200)
 const key={key:'fixture-value',config:{provider:'oa',access:'api'}}
 assert.equal((await post('key',key)).status,403)
 assert.equal((await post('network/register',{...signup,personal:true})).status,400)
 const member=await post('network/register',{...signup,join:true,agree:true})
 assert(member.cookie&&member.me.role==='member')
 assert.equal((await post('key',key,member.cookie)).status,200)
 assert.equal((await post('codex/status',{},member.cookie)).status,403)
 assert.equal((await post('network/importProject',{draft:project(),submit:true,rights:true,expectedOwner:member.me.id},member.cookie)).status,200)
 assert.equal((await post('network/state')).projects.length,seeds.length)
})
