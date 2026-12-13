import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as flush} from 'node:timers/promises'
import {initModels} from '../public/models.mjs'

const preferences='othernet:connections:2:one'

// Exercise the real dialog handlers without a browser dependency. Each tab
// owns its controls. The origin shares storage, a cookie jar and Web Locks.
function origin(t,{locks=true}={}){
  const store=new Map(),queue=new Map(),records=new Map(),promotions=[]
  const server={records,promotions,store,device:'',forget:null,failSave:false}
  const manager={request(name,{signal},fn){
    const next=(queue.get(name)||Promise.resolve()).then(()=>{
      signal.throwIfAborted()
      return fn()
    })
    queue.set(name,next.catch(()=>{}))
    return next
  }}
  let nodes
  function element(){
    const controls=nodes
    const listeners={}
    const el={
      value:'',checked:false,hidden:false,dataset:{},children:[],
      classList:{toggle(){},add(){},remove(){}},focus(){},setAttribute(){},removeAttribute(){},
      add(){},append(child){this.children.push(child)},replaceChildren(...items){this.children=items},
      addEventListener(k,fn){listeners[k]=fn},
      showModal(){this.open=true},close(){this.open=false;listeners.close?.()},
      querySelectorAll:()=>[],querySelector:s=>controls.get(s),
      set innerHTML(markup){
        for(const [,id] of markup.matchAll(/id="([^"]+)"/g)){
          const child=element()
          child.parentElement=this
          // The consent label and the retention paragraph are independent.
          if(id.endsWith('-remember'))child.parentElement=element()
          controls.set('#'+id,child)
        }
      }
    }
    return el
  }
  const document={createElement:element,visibilityState:'hidden',body:{append(){}},addEventListener(){}}
  const localStorage={getItem:k=>store.get(k)??null,setItem(k,v){
    if(k===preferences&&server.failSave)throw Error('Storage blocked')
    store.set(k,v)
  }}
  const globals={document,localStorage,navigator:{locks:locks?manager:undefined},Option:class{}}
  for(const [name,value] of Object.entries(globals)){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{configurable:true,value})
    t.after(()=>descriptor?Object.defineProperty(globalThis,name,descriptor):Reflect.deleteProperty(globalThis,name))
  }
  t.mock.method(globalThis,'setInterval',()=>{})
  async function request(path,{key,remember,config,expectedUserId,verifyKey}){
    if(path==='/api/models'&&verifyKey&&server.reject)throw Object.assign(Error('Model list unavailable.'),{code:server.reject})
    if(path==='/api/models')return {models:[config.model]}
    assert.equal(expectedUserId,'one')
    const device=server.device,record=records.get(config.keyId)
    await flush()
    if(path==='/api/key'){
      const keyId=crypto.randomUUID()
      if(remember){
        promotions.push(record.key)
        server.device=device||crypto.randomUUID()
        records.set(keyId,{key:record.key,device:server.device})
      }else records.set(keyId,{key})
      return {keyId}
    }
    if(path==='/api/key/status')return {
      valid:!!record&&(!record.device||record.device===device),remembered:!!record?.device
    }
    assert.equal(path,'/api/key/forget')
    if(server.forget)return server.forget
    return {ok:true,status:records.delete(config.keyId)?'deleted':'absent'}
  }
  server.tab=()=>{
    const controls=nodes=new Map()
    for(const s of ['.om-saved','.om-saved summary','.om-view','.om-pair','.om-save','footer'])controls.set(s,element())
    const models=initModels({request})
    models.setContext({userId:'one',deviceKeys:true})
    models.open()
    const get=id=>controls.get('#oe-'+id)
    function type(id,value){const field=get(id);field.value=value;field.oninput()}
    function provider(role){const field=get(role);field.value='ds';field.onchange()}
    function consent(role){const box=get(role+'-remember');assert(!box.disabled);box.checked=true;box.onchange()}
    function setup(value){provider('human');type('human-secret',value);consent('human')}
    return {models,controls,get,type,provider,consent,setup,
      save:()=>controls.get('.om-save').onclick(),error:()=>controls.get('#om-error').textContent}
  }
  return server
}

test('provider rejections cannot overwrite or promote a remembered key, even on repeated saves',async t=>{
  const server=origin(t)
  const first=server.tab()
  first.setup('fixture-good')
  await first.save()
  const old=first.models.get('human').keyId
  const second=server.tab()
  second.type('human-secret','fixture-rejected')
  second.consent('human')
  server.reject='credential'
  for(let i=0;i<2;i++){
    await second.save()
    assert.match(second.error(),/rejected this API key/)
    assert.equal(second.models.get('human').keyId,old)
    assert.deepEqual(server.promotions,['fixture-good'])
  }
})

test('a restricted model list needs an explicit second save to retain the unverified credential',async t=>{
  const server=origin(t),a=server.tab()
  server.reject='permission'
  a.setup('fixture-restricted')
  await a.save()
  assert.match(a.error(),/unverified/)
  assert.deepEqual(server.promotions,[])
  await a.save()
  assert.deepEqual(server.promotions,['fixture-restricted'])
})

test('copying Prompt then typing a temporary Character key cannot transfer consent',async t=>{
  const {tab,records,promotions,store}=origin(t)
  const a=tab()
  a.setup('fixture-prompt')
  await a.get('both').onclick()
  a.type('cast-secret','fixture-cast')
  await a.save()
  assert.match(a.error(),/different names/)
  assert.deepEqual(promotions,[])
  a.type('cast-name','Characters')
  await a.save()
  assert.equal(a.error(),'')
  const human=a.models.get('human'),cast=a.models.get('cast')
  assert.deepEqual(promotions,['fixture-prompt'])
  assert.equal(records.get(human.keyId).key,'fixture-prompt')
  assert.equal(records.get(cast.keyId).key,'fixture-cast')
  assert.doesNotMatch(store.get(preferences),/fixture-/)
  for(const [id,row] of records)if(!row.device)records.delete(id) // sign out
  assert(records.has(human.keyId))
  assert(!records.has(cast.keyId))
})

test('editing even an unstaged key cancels the prior Remember choice',async t=>{
  const {tab,promotions}=origin(t)
  const a=tab()
  a.setup('fixture-a')
  a.type('human-secret','fixture-b')
  assert.equal(a.get('human-remember').checked,false)
  await a.save()
  assert.equal(a.error(),'')
  assert.deepEqual(promotions,[])
})

test('an unchanged shared credential is promoted once and forgotten across both roles',async t=>{
  const s=origin(t),a=s.tab()
  a.setup('fixture-shared')
  await a.get('both').onclick()
  await a.save()
  assert.equal(a.error(),'')
  assert.deepEqual(s.promotions,['fixture-shared'])
  const b=s.tab(),id=b.models.get('human').keyId
  assert(id&&id===b.models.get('cast').keyId)
  b.type('cast-secret','fixture-replacement')
  assert.equal(b.get('cast-forget').textContent,'Discard replacement')
  await b.get('cast-forget').onclick()
  assert(s.records.has(id))
  await b.get('cast-forget').onclick()
  assert.equal(b.error(),'')
  assert(!s.records.has(id))
  assert.equal(b.models.get('human').provider,'offline')
  assert.equal(b.models.get('cast').provider,'offline')
})

test('discard restores the original key and failed Forget keeps its reference',async t=>{
  const s=origin(t)
  const a=s.tab()
  a.setup('fixture-a')
  await a.save()
  const original=a.models.get('human').keyId
  const b=s.tab()
  b.type('human-secret','fixture-b')
  b.consent('human')
  await flush()
  assert.equal(b.get('human-remember').checked,true,'late status must respect the new choice')
  await b.get('human-refresh').onclick()
  assert.equal(b.get('human-forget').textContent,'Discard replacement')
  await b.get('human-forget').onclick()
  assert.deepEqual([...s.records.keys()],[original])
  assert.equal(b.get('human-forget').textContent,'Forget key')
  for(const failure of [{ok:false,status:'inaccessible'},{ok:true}]){
    s.forget=failure
    await b.get('human-forget').onclick()
    assert.match(b.error(),/Could not confirm/)
    assert.equal(b.models.get('human').keyId,original)
    assert(s.store.get(preferences).includes(original))
    const remove=b.controls.get('#om-library').children[0].children.at(-1)
    await remove.onclick()
    assert.match(b.error(),/Could not confirm/)
    assert(s.store.get(preferences).includes(original))
  }
  s.records.delete(original)
  s.forget=null
  await b.get('human-forget').onclick()
  assert.match(b.error(),/already absent/)
  assert(!s.store.get(preferences).includes(original))
})

for(const first of [0,1])test('first save in tab '+(first+1)+' survives a concurrent stale save',async t=>{
  const s=origin(t),tabs=[s.tab(),s.tab()]
  tabs.forEach((tab,i)=>tab.setup('fixture-'+i))
  const [a,b]=[tabs[first],tabs[1-first]]
  await Promise.all([a.save(),b.save()])
  assert.equal(a.error(),'')
  assert.match(b.error(),/another tab/)
  assert.deepEqual(s.promotions,['fixture-'+first])
  const winner=s.tab().models.get('human').keyId
  assert.equal(s.records.get(winner).device,s.device)
  assert.equal(s.records.get(winner).key,'fixture-'+first)
})

test('failed preferences write rolls back the promotion and permits retry',async t=>{
  const s=origin(t),a=s.tab()
  a.setup('fixture-a')
  s.failSave=true
  await a.save()
  assert.match(a.error(),/browser storage/)
  assert(![...s.records.values()].some(row=>row.device))
  s.failSave=false
  await a.save()
  assert.equal(a.error(),'')
  assert.equal(s.records.size,1)
  assert.equal(s.records.get(a.models.get('human').keyId).device,s.device)
})

test('device cleanup preserves temporary credentials and never restores lost settings',async t=>{
  const s=origin(t),a=s.tab()
  a.setup('fixture-a')
  a.provider('cast')
  a.type('cast-secret','fixture-b')
  a.type('cast-name','Characters')
  await a.save()
  const stored=a.models.get('human').keyId,temporary=a.models.get('cast').keyId
  assert(stored&&temporary&&stored!==temporary)
  const remove=async()=>({ok:true,deletedIds:[stored]})
  await a.models.forgetDeviceKeys(remove)
  assert.equal(a.models.get('human').provider,'offline')
  assert.equal(a.models.get('cast').keyId,temporary)
  assert(!s.store.get(preferences).includes(stored))
  s.store.delete(preferences)
  await a.models.forgetDeviceKeys(remove)
  assert(!s.store.has(preferences))
  assert.equal(a.models.get('cast').provider,'offline')
})

test('without Web Locks only temporary access is offered',async t=>{
  const s=origin(t,{locks:false}),a=s.tab()
  a.provider('human')
  a.type('human-secret','fixture-a')
  assert(a.get('human-remember').parentElement.hidden)
  assert.match(a.get('human-retention').textContent,/Web Locks/)
  await a.save()
  assert.equal(a.error(),'')
  assert.deepEqual(s.promotions,[])
  assert.equal(s.records.get(a.models.get('human').keyId).key,'fixture-a')
})
