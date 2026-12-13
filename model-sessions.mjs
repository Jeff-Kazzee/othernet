import {createHash} from 'node:crypto'
import {dirname,join,resolve} from 'node:path'
import {createCodexBridge} from './codex-bridge.mjs'

const preset = new Set(['oa','an','ds','or','go','codex','cc'])
export {createKeyStore} from './key-store.mjs'

// No browser-supplied URL, credential or local plan access in the shared pilot.
// These checks also run for status, disconnect and catalog requests.
export function allowedConnection(config,{remote,actor}){
  if(actor && actor.status!=='active')return false
  if(remote)return !!actor&&config.access==='api'&&preset.has(config.provider)&&!config.baseUrl
  if(config.access==='oauth')return config.provider==='codex'&&!config.baseUrl
  return true
}

// The bearer cookie identifies a guest. Members instead use their authenticated
// local account, so re-signing in restores their profile on this installation.
// Neither the caller nor a prompt can choose a directory or supply an account ID.
export function createLocalProfiles({path,codex}){
  const clients=new Map()
  const available=!!codex||!!(path&&path!==':memory:')
  const database=resolve(path||'fixture.sqlite')
  const factory=codex||createCodexBridge
  function identity(actor,token){
    const owner=actor?'member:'+actor.id:'visitor:'+token
    return createHash('sha256').update(database+'\0'+owner).digest('hex')
  }
  function drop(id){
    const record=clients.get(id)
    if(record){
      clients.delete(id)
      clearTimeout(record.idle)
      record.client.close()
    }
  }
  return {
    available,
    get(actor,token){
      if(!available)throw Error('Codex sign-in needs a private local data folder.')
      if(!token||actor&&actor.status!=='active')throw Error('Reconnect your personal session.')
      const id=identity(actor,token)
      let record=clients.get(id)
      if(!record){
        if(clients.size>=4)throw Error('Four local Codex profiles are open. Sign out of a profile or wait for an idle one to disconnect.')
        const home=join(dirname(database),'codex-profiles',id)
        record={client:factory({home})}
        clients.set(id,record)
      }
      // Keep enough time for a browser login or a pending turn to finish.
      clearTimeout(record.idle)
      record.idle=setTimeout(()=>drop(id),15*60*1000)
      record.idle.unref()
      return record.client
    },
    release(actor,token){if(token)drop(identity(actor,token))},
    close(){for(const id of clients.keys())drop(id)}
  }
}
