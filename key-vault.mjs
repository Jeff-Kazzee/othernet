// The database contains encrypted records, never the device secret. The
// browser keeps the latter in a separate HttpOnly cookie. An active account,
// that cookie and the exact destination are all needed to unwrap a key.
import {createCipheriv,createDecipheriv,createHash,hkdfSync,randomBytes,randomUUID} from 'node:crypto'
import {Buffer} from 'node:buffer'
import {assertApiKey} from './public/api-key.mjs'

export const deviceSeconds=365*86400
const confirmationWindow=120000
const fingerprint=device=>createHash('sha256').update(device).digest('hex')
// Only the originating session may cancel a pending key without the new
// device cookie. No session token or provider destination is stored.
const receipt=(session,id,destination)=>fingerprint(JSON.stringify([session,id,destination]))
const deviceOK=device=>typeof device==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(device)&&
  Buffer.from(device,'base64url').toString('base64url')===device
const context=(row,destination)=>Buffer.from(JSON.stringify([
  'othernet-key-v1',row.id,row.owner,row.device,row.expires,destination
]))
function derive(device,row){
  const secret=Buffer.from(device,'base64url')
  try{return Buffer.from(hkdfSync('sha256',secret,row.id,'othernet-key-v1:'+row.owner,32))}
  finally{secret.fill(0)}
}

export function createDeviceVault(db,transaction,now){
  const columns='id TEXT PRIMARY KEY,owner TEXT NOT NULL,device TEXT NOT NULL,expires INTEGER NOT NULL,iv TEXT NOT NULL,box TEXT NOT NULL,tag TEXT NOT NULL'
  db.exec('CREATE TABLE IF NOT EXISTS saved_keys('+columns+');'+
    'CREATE INDEX IF NOT EXISTS saved_key_owner ON saved_keys(owner,device);'+
    'CREATE INDEX IF NOT EXISTS saved_key_expiry ON saved_keys(expires);'+
    'CREATE TABLE IF NOT EXISTS pending_keys('+columns+',deadline INTEGER NOT NULL,receipt TEXT NOT NULL);'+
    'CREATE INDEX IF NOT EXISTS pending_key_owner ON pending_keys(owner,device);'+
    'CREATE INDEX IF NOT EXISTS pending_key_deadline ON pending_keys(deadline);')
  const saved=db.prepare('SELECT * FROM saved_keys WHERE id=? AND owner=?')
  const pending=db.prepare('SELECT * FROM pending_keys WHERE id=? AND owner=?')
  const count=db.prepare('SELECT COUNT(*) AS n FROM saved_keys WHERE owner=? AND expires>?')
  const countHere=db.prepare('SELECT COUNT(*) AS n FROM saved_keys WHERE owner=? AND device=? AND expires>?')
  const countPending=db.prepare('SELECT COUNT(*) AS n FROM pending_keys WHERE owner=?')
  function sweep(at){
    db.prepare('DELETE FROM pending_keys WHERE deadline<=?').run(at)
    db.prepare('DELETE FROM saved_keys WHERE expires<=?').run(at)
  }
  const insert=db.prepare('INSERT INTO saved_keys(id,owner,device,expires,iv,box,tag) VALUES(?,?,?,?,?,?,?)')
  const stage=db.prepare('INSERT INTO pending_keys(id,owner,device,expires,iv,box,tag,deadline,receipt) VALUES(?,?,?,?,?,?,?,?,?)')
  const cancel=db.prepare('DELETE FROM pending_keys WHERE id=? AND owner=?')
  const remove=db.prepare('DELETE FROM saved_keys WHERE id=? AND owner=?')
  function decrypt(row,device,destination){
    if(!deviceOK(device)||row.device!==fingerprint(device))return
    const key=derive(device,row)
    try{
      const cipher=createDecipheriv('aes-256-gcm',key,Buffer.from(row.iv,'base64url'),{authTagLength:16})
      cipher.setAAD(context(row,destination))
      cipher.setAuthTag(Buffer.from(row.tag,'base64url'))
      const clear=Buffer.concat([cipher.update(Buffer.from(row.box,'base64url')),cipher.final()])
      try{return {key:clear.toString('utf8'),until:row.expires,remembered:true}}
      finally{clear.fill(0)}
    }catch{return undefined} // A wrong destination and a corrupted row both fail closed.
    finally{key.fill(0)}
  }
  // Older installations may have accepted a sign-in token. Never activate
  // or use it, but leave forget() able to verify ownership and remove it.
  function readKey(row,device,destination){
    const entry=decrypt(row,device,destination)
    if(entry)assertApiKey(entry.key)
    return entry
  }
  function read(owner,device,id,destination,confirm=false){
    if(!owner||!deviceOK(device)||typeof id!=='string'||id.length!==36)return
    const row=saved.get(id,owner)
    if(row){
      if(row.expires>now())return readKey(row,device,destination)
      // An observed expiration must survive a later clock correction.
      transaction(()=>remove.run(id,owner))
      return
    }
    if(!confirm)return
    // Only a successful cookie round trip via /status may promote a pending
    // key. An interrupted save stays unusable, even after a server restart.
    return transaction(()=>{
      const candidate=pending.get(id,owner)
      if(!candidate)return
      if(candidate.deadline<=now()||candidate.expires<=now()){cancel.run(id,owner);return}
      const entry=readKey(candidate,device,destination)
      if(!entry)return
      insert.run(id,owner,candidate.device,candidate.expires,candidate.iv,candidate.box,candidate.tag)
      cancel.run(id,owner)
      return entry
    })
  }
  return {
    read,
    save(owner,device,destination,value,session){
      if(!owner)throw Error('Sign in before remembering a key.')
      if(!deviceOK(device))device=randomBytes(32).toString('base64url')
      const at=now(),row={id:randomUUID(),owner,device:fingerprint(device),expires:at+deviceSeconds*1000}
      const key=derive(device,row),iv=randomBytes(12)
      try{
        const cipher=createCipheriv('aes-256-gcm',key,iv,{authTagLength:16})
        cipher.setAAD(context(row,destination))
        const box=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
        transaction(()=>{
          sweep(at)
          if(count.get(owner,at).n+countPending.get(owner).n>=64)throw Error('Remove unused saved keys in Models or disconnect old devices in Account settings.')
          stage.run(row.id,owner,row.device,row.expires,iv.toString('base64url'),box.toString('base64url'),cipher.getAuthTag().toString('base64url'),at+confirmationWindow,receipt(session,row.id,destination))
        })
        return {device,keyId:row.id,expiresAt:row.expires,remembered:true}
      }finally{key.fill(0)}
    },
    forget(owner,device,id,destination,session){
      if(!owner||typeof id!=='string'||id.length!==36)return 'inaccessible'
      return transaction(()=>{
        const row=saved.get(id,owner)||pending.get(id,owner)
        if(!row)return 'absent'
        const rollback=session&&row.deadline>now()&&row.receipt===receipt(session,id,destination)
        if(!rollback&&!decrypt(row,device,destination))return 'inaccessible'
        const deletion=row.deadline===undefined?remove:cancel
        return deletion.run(id,owner).changes?'deleted':'inaccessible'
      })
    },
    // The caller has rechecked the password inside this transaction. Recovery
    // must work even when local preferences or the encrypted value are damaged.
    removeHere(owner,device){
      if(!deviceOK(device))throw Error('This browser has no device cookie. Review other devices instead.')
      const args=[owner,fingerprint(device)]
      const ids=db.prepare('SELECT id FROM saved_keys WHERE owner=? AND device=? UNION ALL SELECT id FROM pending_keys WHERE owner=? AND device=?').all(...args,...args)
      db.prepare('DELETE FROM pending_keys WHERE owner=? AND device=?').run(...args)
      db.prepare('DELETE FROM saved_keys WHERE owner=? AND device=?').run(...args)
      return ids.map(row=>row.id)
    },
    counts(owner,device){
      const at=now(),here=deviceOK(device)?countHere.get(owner,fingerprint(device),at).n:0
      return {here,elsewhere:count.get(owner,at).n-here}
    },
    // Runs within the same transaction as revoking the other sign-ins.
    removeOthers(owner,device){
      const keep=deviceOK(device)?fingerprint(device):''
      db.prepare('DELETE FROM pending_keys WHERE owner=? AND device<>?').run(owner,keep)
      return db.prepare('DELETE FROM saved_keys WHERE owner=? AND device<>?').run(owner,keep).changes
    },
    sweep(){transaction(()=>sweep(now()))}
  }
}
