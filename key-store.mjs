import {randomUUID} from 'node:crypto'
import {deviceSeconds} from './key-vault.mjs'

const publicCatalog = new Set(['or','go'])
const week = 7*24*60*60*1000
const destination = config => JSON.stringify([config.provider,config.baseUrl||'',config.access])
const accountChanged='Your account changed. Reopen Models before continuing.'
export function cookieValue(header,name){
  return (header||'').split(/;\s*/).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||''
}

// Do not let background revision checks, catalog updates or auth probes keep
// an abandoned session signed in. Only deliberate activity renews the cookie.
const passive=new Set(['revision','context','login','register','logout','poll','impression','release','progress','visit'])
export const canRenew=(action,path,data)=>action?!passive.has(action)&&data?.background!==true:path==='/api/key'||path==='/api/complete'

export function createKeyStore(network,{timer=true}={}){
  const entries=new Map()
  // A browser that rejects Set-Cookie can still roll back its own save.
  // This short-lived receipt permits deletion only, never decryption.
  const unconfirmed=new Map()
  const vault=network.keyVault
  function drop(owner){
    for(const [id,row] of entries)if(row.owner===owner)entries.delete(id)
    for(const [id,row] of unconfirmed)if(row.owner===owner)unconfirmed.delete(id)
  }
  function purge(){
    const now=Date.now()
    for(const [id,row] of unconfirmed)if(row.until<=now)unconfirmed.delete(id)
    for(const [id,row] of entries){
      if(row.until<=now||(!row.owner.startsWith('guest-')&&network.actor(row.owner)?.status!=='active'))entries.delete(id)
    }
  }
  // Workers discard the in-memory store when the object goes idle.
  // Avoid holding an idle instance open for a background timer.
  const sweep=timer?setInterval(purge,60000):null
  sweep?.unref()
  function temporary(owner,config){
    const row=entries.get(config.keyId)
    if(row&&row.until>Date.now()&&row.owner===owner&&row.destination===destination(config))return row
  }
  function find(owner,config,device){
    const entry=temporary(owner,config)
    if(entry||!device)return entry
    const actor=network.actor(owner)
    if(actor?.status==='active')return vault.read(actor.id,device,config.keyId,destination(config))
  }
  return {
    drop,
    close(){if(sweep)clearInterval(sweep);entries.clear();unconfirmed.clear()},
    handle(path,owner,device,data,config,setDevice){
      const actor=network.actor(owner)
      const account=actor?.status==='active'?actor.id:''
      if(data.expectedUserId!==undefined&&data.expectedUserId!==account)throw Error(accountChanged)
      if(path==='/api/key/status'){
        const entry=find(owner,config,device)
        if(entry?.remembered)unconfirmed.delete(config.keyId)
        return entry?{valid:true,remembered:!!entry.remembered,expiresAt:entry.until}:{valid:false}
      }
      if(path==='/api/key/forget'){
        const pending=unconfirmed.get(config.keyId)
        if(temporary(owner,config))entries.delete(config.keyId)
        else if(account&&pending?.owner===owner&&pending.until>Date.now()&&pending.destination===destination(config)){
          vault.discard(account,config.keyId)
          unconfirmed.delete(config.keyId)
        }
        else if(account)vault.forget(account,device,config.keyId,destination(config))
        return {ok:true}
      }
      if(path!=='/api/key')throw Error('Unknown key operation.')
      if(typeof config.provider!=='string'||!config.provider||config.provider.length>32||
         (config.baseUrl!=null&&(typeof config.baseUrl!=='string'||config.baseUrl.length>2048)))
        throw Error('Select a provider and endpoint.')
      const remember=data.remember===true
      if(remember&&!account)throw Error('Sign in before remembering a key.')
      const key=remember&&data.key===undefined?temporary(owner,config)?.key:data.key
      if(!owner||config.access!=='api'||typeof key!=='string'||!/^[!-~]{1,4096}$/.test(key.trim()))
        throw Error('Check the access method and key.')
      if(remember){
        const {device:secret,...info}=vault.save(account,device,destination(config),key.trim())
        if(unconfirmed.size>=1024)unconfirmed.delete(unconfirmed.keys().next().value)
        unconfirmed.set(info.keyId,{owner,until:Date.now()+120000,destination:destination(config)})
        setDevice(secret,deviceSeconds)
        return info
      }
      purge()
      if(entries.size>=1024||[...entries.values()].filter(entry=>entry.owner===owner).length>=24)
        throw Error('Disconnect an unused key or sign out to clear your session keys.')
      const keyId=randomUUID(),expiresAt=Date.now()+week
      entries.set(keyId,{key:key.trim(),destination:destination(config),owner,until:expiresAt})
      return {keyId,remembered:false,expiresAt}
    },
    devices(action,owner,device,data){
      const actor=network.actor(owner)
      if(actor?.status!=='active'||actor.id!==data.expectedUserId)throw Error(accountChanged)
      if(action==='devices'){
        vault.sweep()
        return {...vault.counts(actor.id,device),sessions:network.countOtherSessions(owner)}
      }
      if(action!=='disconnectOthers'||data.confirm!==true)throw Error('Confirm before disconnecting other devices.')
      const sessions=network.disconnectOtherSessions(owner,data.password,device)
      purge()
      return {ok:true,sessions}
    },
    authorize(owner,config,listing,device){
      delete config.key
      if(config.access==='plan')throw Error('Use the official client handoff for this subscription.')
      if(config.access==='api'){
        if(listing&&publicCatalog.has(config.provider)&&!config.keyId)return
        const entry=find(owner,config,device)
        if(!entry)throw Error('This connection needs its own session key. Reconnect in Models on this device.')
        config.key=entry.key
      }
    }
  }
}
