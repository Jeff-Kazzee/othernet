// Each committed world has exactly one parent. Rewinding moves the cursor only.
import {seed} from './world.mjs'
const read=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
})
export async function openJournal(){
  const start=indexedDB.open('othernet.ports',1)
  start.onupgradeneeded=()=>{
    for(const name of ['worlds','heads','meta'])start.result.createObjectStore(name)
  }
  const db=await read(start)
  const load=(store,id)=>read(db.transaction(store).objectStore(store).get(id))
  const list=()=>read(db.transaction('heads').objectStore('heads').getAll())
  const state={current:'',world:null}
  async function commit(id,parent,label,world,records=[]){
    const tx=db.transaction(['worlds','heads','meta'],'readwrite')
    const settled=new Promise((resolve,reject)=>{
      tx.oncomplete=resolve
      tx.onabort=()=>reject(new Error('Could not save this turn. Check available browser storage or reopen History.'))
    })
    const parentHead=parent&&await read(tx.objectStore('heads').get(parent))
    const head={id,parent,label,records,time:world.time,at:Date.now(),depth:parent?parentHead.depth+1:0,
      count:world.posts.length,added:parent?world.posts.slice(parentHead.count).map(p=>p.id):[]}
    tx.objectStore('heads').add(head,id)
    tx.objectStore('worlds').add(world,id)
    tx.objectStore('meta').put(id,'current')
    await settled
    Object.assign(state,{current:id,world})
    return head
  }
  async function visit(id){
    const world=await load('worlds',id)
    if(!world)throw Error('That timeline is unavailable in this browser.')
    await read(db.transaction('meta','readwrite').objectStore('meta').put(id,'current'))
    Object.assign(state,{current:id,world})
  }
  const current=await load('meta','current')
  if(current)await visit(current)
  else await commit('port-echo',null,'Port Echo opens',seed())
  return {state,commit,visit,list,head:id=>load('heads',id),snapshot:id=>load('worlds',id)}
}
