import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as flush} from 'node:timers/promises'
import {initModels} from '../public/models.mjs'

const day=24*60*60*1000
const key=id=>'othernet:connections:2:'+id
// Give the actual picker an unopened dialog and a controllable tab clock.
// Only the catalog scheduler should do any work in the background.
function tab(t){
  const store=new Map(),page=new EventTarget()
  const element={setAttribute(){},querySelector:()=>({}),querySelectorAll:()=>[],addEventListener(){}}
  Object.assign(page,{visibilityState:'visible',createElement:()=>element,body:{append(){}}})
  const values={document:page,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}}
  for(const [name,value] of Object.entries(values)){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{configurable:true,value})
    t.after(()=>descriptor?Object.defineProperty(globalThis,name,descriptor):Reflect.deleteProperty(globalThis,name))
  }
  let tick,now=Date.now()
  t.mock.method(globalThis,'setInterval',(fn,ms)=>{assert.equal(ms,3600000);tick=fn})
  t.mock.method(Date,'now',()=>now)
  const profile={id:'test',provider:'ds',format:'chat',access:'api',keyId:'opaque',model:'my-choice'}
  function setup(id,override={}){
    store.set(key(id),JSON.stringify({profiles:[{...profile,...override}],human:'test',cast:'test'}))
  }
  const saved=id=>JSON.parse(store.get(key(id)+':lists')||'{}')
  return {page,setup,saved,advance:async ms=>{now+=ms;tick();await flush()}}
}

test('active connections share one daily check, keep stale lists on failure and never switch models',async t=>{
  const {page,setup,saved,advance}=tab(t)
  const calls=[]
  setup('one')
  const picker=initModels({request:async(path,{config})=>{
    calls.push([path,config.keyId])
    if(calls.length===2)throw Error('simulated outage')
    return {models:['new-id','new-id','bad id','sk-invalid','oc_sk_invalid']}
  }})
  assert.equal(calls.length,0)
  picker.setContext({userId:'one'})
  await flush()
  assert.deepEqual(calls,[['/api/models','opaque']])
  const cached=saved('one')
  assert.deepEqual(Object.values(cached)[0].ids,['new-id'])
  assert.equal(picker.get('human').model,'my-choice')
  await advance(day-1)
  assert.equal(calls.length,1)
  page.visibilityState='hidden'
  await advance(1)
  assert.equal(calls.length,1)
  page.visibilityState='visible'
  page.dispatchEvent(new Event('visibilitychange'))
  await flush()
  assert.equal(calls.length,2)
  assert.deepEqual(saved('one'),cached)
  await advance(60000)
  assert.equal(calls.length,2)
  await advance(240000)
  assert.equal(calls.length,3)
  assert(calls.every(([path])=>path==='/api/models'))
  assert.equal(picker.get('cast').model,'my-choice')
})

test('custom discovery requires opt-in and a late reply cannot cross accounts',async t=>{
  const {setup,saved}=tab(t)
  const custom={provider:'customoa',baseUrl:'https://example.org/v1'}
  setup('manual',custom)
  setup('auto',{...custom,auto:'yes'})
  setup('handoff',{provider:'cc',format:'messages',access:'plan',keyId:''})
  let count=0,finish
  const picker=initModels({request:()=>{count++;return new Promise(resolve=>{finish=resolve})}})
  picker.setContext({userId:'manual'})
  picker.setContext({userId:'handoff'})
  assert.equal(count,0)
  picker.setContext({userId:'auto'})
  assert.equal(count,1)
  picker.setContext({userId:'other'})
  finish({models:['private-model']})
  await flush()
  assert.deepEqual(saved('other'),{})
  assert.deepEqual(saved('auto'),{})
  assert.equal(picker.get('human').provider,'offline')
})
