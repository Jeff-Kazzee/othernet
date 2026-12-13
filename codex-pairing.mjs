import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'

// The displayed ID identifies a browser. Only a local OS user can authorize it
// from the command line. Neither the browser cookie nor an OAuth token goes on disk.
const target=database=>join(dirname(resolve(database)),'codex-pairing.json')
export function pairBrowser(database,id){
 if(!/^[a-f0-9]{24}$/.test(id))throw Error('Use the browser ID shown under Models → ChatGPT.')
 writeFileSync(target(database),JSON.stringify({id,expires:Date.now()+7*86400000}),{mode:0o600})
}
export function createPairing(database,makeClient){
 const file=target(database)
 let device,client
 function identify(token){
  return token&&createHash('sha256').update('othernet-local-v1\0'+resolve(database)+'\0'+token).digest('hex').slice(0,24)
 }
 function close(){
  client?.close()
  client=device=undefined
 }
 function approved(token){
  let binding
  try{binding=JSON.parse(readFileSync(file,'utf8'))}catch{}
  if(!binding?.id||!Number.isFinite(binding.expires)||binding.expires<=Date.now()){close();return false}
  if(device&&device!==binding.id)close()
  return binding.id===identify(token)
 }
 return {
  identify,approved,close,
  get(token){
   if(!approved(token))throw Error('Pair this browser with Codex on this computer.')
   if(!client){
    device=identify(token)
    client=makeClient({home:join(dirname(file),'codex-local')})
   }
   return client
  },
  disconnect(token){
   if(!approved(token))return false
   close()
   writeFileSync(file,'{}',{mode:0o600})
   return true
  }
 }
}
