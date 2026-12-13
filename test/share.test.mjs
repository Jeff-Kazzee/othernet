import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDraft,templates} from '../public/studio-schema.mjs'
import {snapshot,unpack,destination,getGalleryOrigin,setGalleryOrigin,mountReceive} from '../public/share.mjs'

const project=()=>makeDraft({title:'Cloud charts',template:'atlas',links:['midnight-ferry']})

test('transfer files contain only playable project content and the public remix address',()=>{
 for(const template of Object.keys(templates)){
  const draft=makeDraft({template,links:['midnight-ferry']})
  const secret='private-profile-fixture'
  const dirty={...draft,id:secret,owner:secret,handle:secret,prompt:secret,model:secret,key:secret,notes:secret,versions:[secret],
   pages:draft.pages.map(p=>({...p,author:secret,ticket:secret})),game:{...draft.game,account:secret}}
  const item=snapshot({draft:dirty,sourceSlug:'midnight-ferry',profile:secret})
  assert.deepEqual(item,{format:'othernet.project',version:1,draft,sourceSlug:'midnight-ferry'})
  assert(!JSON.stringify(item).includes(secret))
  assert.deepEqual(unpack(JSON.stringify(item,null,2)),item)
  dirty.pages[0].body='Later edit'
  assert.notEqual(item.draft.pages[0].body,'Later edit')
 }
})

test('invalid or expanded project packets never reach the receiver',()=>{
 const item=snapshot({draft:project()})
 assert.throws(()=>unpack('broken'))
 assert.throws(()=>unpack(' '.repeat(600001)))
 assert.throws(()=>unpack(JSON.stringify({...item,version:2})))
 assert.throws(()=>unpack(JSON.stringify({...item,sourceSlug:'https://outside.example'})))
 assert.throws(()=>unpack(JSON.stringify({...item,credentials:'hidden'})))
 for(const patch of [{pages:[]},{game:{extra:true}},{template:'unlisted'},{pages:[{...item.draft.pages[0],markup:'extra'}]}])
  assert.throws(()=>unpack(JSON.stringify({...item,draft:{...item.draft,...patch}})))
 for(const body of ['sk-test-fixture-only-0000','oc_sk_test-fixture-only-0000','password=fictional']){
  const draft=project()
  draft.pages[0].body=body
  assert.throws(()=>snapshot({draft}),/passwords or API keys/)
 }
})

test('gallery preferences accept explicit HTTPS or loopback origins and no credential-bearing URLs',t=>{
 const storage=new Map()
 for(const [key,value] of Object.entries({
  location:{origin:'http://127.0.0.1:5454'},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}
 })){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>previous?Object.defineProperty(globalThis,key,previous):Reflect.deleteProperty(globalThis,key))
 }
 assert.equal(destination(' https://Web.example:443/ '),'https://web.example')
 assert.equal(destination('http://127.0.0.1:4545/'),'http://127.0.0.1:4545')
 for(const invalid of ['','http://web.example','https://web.example/#/receive','https://user@web.example','https://web.example?secret=x','https://web.example/path','ftp://example','null'])
  assert.throws(()=>destination(invalid))
 assert.throws(()=>setGalleryOrigin(location.origin))
 assert.equal(setGalleryOrigin('https://Web.example/'),'https://web.example')
 assert.equal(getGalleryOrigin(),'https://web.example')
 assert.equal(setGalleryOrigin(''),'')
 assert.equal(storage.size,0)
})

test('only an exact local sender, origin and handshake deliver one preview, then a member must authorize review',async t=>{
 const window=new EventTarget(),location={origin:'https://web.example',hash:'#/receive'}
 for(const [key,value] of Object.entries({window,location})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>previous?Object.defineProperty(globalThis,key,previous):Reflect.deleteProperty(globalThis,key))
 }
 const nodes=new Map()
 const root={querySelector:selector=>{
  if(!nodes.has(selector))nodes.set(selector,{focus(){}})
  return nodes.get(selector)
 }}
 let calls=0
 const ctx={root,state:{},cover:()=>'',api:()=>{calls++}}
 const messages=[],sender={postMessage:(value,origin)=>messages.push({value,origin})}
 const id=crypto.randomUUID(),local='http://127.0.0.1:5454'
 const raw=JSON.stringify(snapshot({draft:project()}))
 const dispatch=(type,origin=local,source=sender,nonce=id)=>{
  window.dispatchEvent(Object.assign(new Event('message'),{origin,source,data:{type,id:nonce,raw}}))
 }
 const hello='othernet:hello',send='othernet:project'
 let teardown=mountReceive(ctx)
 dispatch(send)
 dispatch(hello,'https://outside.example')
 dispatch(hello,'null')
 assert.equal(messages.length,0)
 dispatch(hello)
 dispatch(send,local,{})
 dispatch(send,'http://127.0.0.1:5453')
 dispatch(send,local,sender,crypto.randomUUID())
 assert.deepEqual(messages,[{value:{type:'othernet:ready',id},origin:local}])
 dispatch(send)
 dispatch(send)
 assert.equal(messages.length,2)
 assert.equal(messages[1].value.type,'othernet:received')
 assert.match(root.innerHTML,/Cloud charts/)
 teardown()
 const profile={id:'destination-member',handle:'localAuthor',status:'active'}
 ctx.state={me:profile,projects:[{title:'Midnight Ferry',slug:'midnight-ferry'}]}
 let submitted
 ctx.api=async (name,data)=>{
  calls++
  submitted={name,data}
  return {id:'copy',rev:1,item:'queue'}
 }
 root.querySelector('#sh-slug').value='cloud-charts'
 teardown=mountReceive(ctx)
 assert.match(root.innerHTML,/Cloud charts/)
 const submit=root.querySelector('#sh-submit')
 const rights=root.querySelector('#sh-rights')
 assert(submit.disabled)
 await submit.onclick()
 assert.equal(calls,0)
 rights.checked=true
 rights.onchange()
 assert(!submit.disabled)
 await Promise.all([submit.onclick(),submit.onclick()])
 assert.deepEqual(submitted,{name:'importProject',data:{draft:project(),sourceSlug:'',submit:true,rights:true,expectedOwner:profile.id}})
 assert.equal(calls,1)
 assert.match(root.querySelector('.sh-panel').innerHTML,/Submitted for review/)
 location.hash='#/'
 teardown()
 location.hash='#/receive'
 teardown=mountReceive(ctx)
 assert.doesNotMatch(root.innerHTML,/Cloud charts/)
 assert.equal(calls,1)
 teardown()
})
