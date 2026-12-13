import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {makeServer} from '../server.mjs'
import {makeDraft} from '../public/studio-schema.mjs'
import {seeds} from '../places.mjs'

test('the HTTP boundary keeps setup one-use, sessions private and guests out of the review desk',async t=>{
  let setupCode
  const server=makeServer(undefined,{onBootstrap:code=>{setupCode=code}})
  assert(typeof setupCode==='string'&&setupCode.length>=24)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(async()=>{
    const done=once(server,'close')
    server.closeAllConnections()
    server.close()
    await done
  })
  const origin='http://127.0.0.1:'+server.address().port
  async function post(action,body={},cookie='',status=200){
    const response=await fetch(origin+'/api/'+action,{
      method:'POST',
      headers:{origin,'content-type':'application/json','x-othernet':'1',cookie},
      body:JSON.stringify(body)
    })
    assert.equal(response.status,status,'unexpected status for '+action)
    const result=await response.json()
    const header=response.headers.get('set-cookie')
    assert(!JSON.stringify(result).includes(setupCode))
    assert(!Object.hasOwn(result,'token'),'session tokens stay in HttpOnly cookies')
    if(header){
      assert(header.includes('HttpOnly')&&header.includes('SameSite=Strict')&&header.includes('Path=/api/'))
    }
    return {result,cookie:header?.split(';')[0]||''}
  }
  const api=(...args)=>post('network/'+args.shift(),...args)
  const state=async cookie=>(await api('state',{},cookie)).result
  const original=await state()
  assert.equal(original.setup,true)
  assert.equal(original.me,null)
  assert.equal(original.admin,null)
  assert.equal((await fetch(origin+'/.othernet/world.sqlite.operator.txt')).status,404)
  const operator={handle:'team_lead',password:'private fixture'}
  await api('register',operator,'',400)
  await api('register',{...operator,code:'wrong code'},'',400)
  await api('invite',{role:'moderator'},'',400)
  assert((await state()).setup)
  const {cookie:admin}=await api('register',{...operator,code:setupCode})
  assert(admin)
  assert.equal((await state(admin)).me.role,'admin')
  assert.equal((await state()).setup,false)
  assert.equal((await state()).admin,null)
  await api('register',{...operator,handle:'someone_else',code:setupCode},'',400)
  await post('stop',{confirm:true},'',400)
  const invitation=(await api('invite',{role:'member'},admin)).result
  assert(!JSON.stringify(await state(admin)).includes(invitation.code))
  const maker={handle:'maker_person',password:'separate fixture',code:invitation.code,role:'admin'}
  const {cookie:member}=await api('register',maker)
  assert(member&&member!==admin)
  const view=await state(member)
  assert.equal(view.me.role,'member')
  assert.equal(view.admin,null)
  assert(!JSON.stringify(view).includes(maker.password))
  await api('invite',{role:'member'},member,400)
  await post('stop',{confirm:true},member,400)
  const draft=makeDraft({title:'Personal sky journal',template:'zine',links:[seeds[0].slug]})
  const {result:saved}=await api('save',{draft},member)
  assert(!JSON.stringify(await state(admin)).includes(draft.title))
  const {result:item}=await api('submit',{id:saved.id,rev:saved.rev,rights:true},member)
  await api('decide',{id:item.id,decision:'approve'},member,400)
  assert(!JSON.stringify(await state()).includes(draft.title))
  assert((await state(admin)).admin.items.some(i=>i.id===item.id))
  await api('decide',{id:item.id,decision:'approve'},admin)
  assert((await state()).projects.some(p=>p.title===draft.title))
  await api('logout',{},member)
  assert.equal((await state(member)).me,null)
  await api('save',{draft},member,400)
  const {cookie:again}=await api('login',{handle:maker.handle,password:maker.password})
  assert(again!==member)
  assert.equal((await state(again)).mine[0].id,saved.id)
  await api('decide',{id:item.id,decision:'quarantine',reason:'Review requested'},admin)
  await api('release',{id:saved.id,release:item.id},'',400)
  assert(!(await state()).projects.some(p=>p.id===saved.id))
})
