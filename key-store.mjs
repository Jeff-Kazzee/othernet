import {randomUUID} from 'node:crypto'

const publicCatalog = new Set(['or','go'])
const week = 7*24*60*60*1000
const destination = config => JSON.stringify([config.provider,config.baseUrl||'',config.access])

export function createKeyStore(network,{timer=true}={}){
  const entries=new Map()
  function drop(owner){
    for(const [id,row] of entries)if(row.owner===owner)entries.delete(id)
  }
  function purge(){
    const now=Date.now()
    for(const [id,row] of entries){
      if(row.until<=now||(!row.owner.startsWith('guest-')&&network.actor(row.owner)?.status!=='active'))entries.delete(id)
    }
  }
  // Workers discard the in-memory store when the object goes idle.
  // Avoid holding an idle instance open for a background timer.
  const sweep=timer?setInterval(purge,60000):null
  sweep?.unref()
  function find(owner,config){
    const row=entries.get(config.keyId)
    if(row&&row.until>Date.now()&&row.owner===owner&&row.destination===destination(config))return row
  }
  return {
    drop,
    close(){if(sweep)clearInterval(sweep);entries.clear()},
    put(owner,config,key){
      if(!owner||config.access!=='api'||typeof key!=='string'||!/^[!-~]{1,4096}$/.test(key.trim()))
        throw Error('Check the access method and key.')
      purge()
      if(entries.size>=1024||[...entries.values()].filter(entry=>entry.owner===owner).length>=24)
        throw Error('Disconnect an unused key or sign out to clear your session keys.')
      const keyId=randomUUID()
      entries.set(keyId,{key:key.trim(),destination:destination(config),owner,until:Date.now()+week})
      return {keyId}
    },
    valid(owner,config){return !!find(owner,config)},
    forget(owner,config){
      if(find(owner,config))entries.delete(config.keyId)
    },
    authorize(owner,config,listing){
      delete config.key
      if(config.access==='plan')throw Error('Use the official client handoff for this subscription.')
      if(config.access==='api'){
        if(listing&&publicCatalog.has(config.provider)&&!config.keyId)return
        const entry=find(owner,config)
        if(!entry)throw Error('This connection needs its own session key. Reconnect in Models.')
        config.key=entry.key
      }
    }
  }
}
