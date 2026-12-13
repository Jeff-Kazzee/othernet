// The database contains encrypted records, never the device secret. The
// browser keeps the latter in a separate HttpOnly cookie. An active account,
// that cookie and the exact destination are all needed to unwrap a key.
import {createCipheriv,createDecipheriv,createHash,hkdfSync,randomBytes,randomUUID} from 'node:crypto'
import {Buffer} from 'node:buffer'

export const deviceSeconds=365*86400
const fingerprint=device=>createHash('sha256').update(device).digest('hex')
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
  db.exec('CREATE TABLE IF NOT EXISTS saved_keys(id TEXT PRIMARY KEY,owner TEXT NOT NULL,device TEXT NOT NULL,expires INTEGER NOT NULL,iv TEXT NOT NULL,box TEXT NOT NULL,tag TEXT NOT NULL);'+
    'CREATE INDEX IF NOT EXISTS saved_key_owner ON saved_keys(owner,device);'+
    'CREATE INDEX IF NOT EXISTS saved_key_expiry ON saved_keys(expires);')
  const remove=db.prepare('DELETE FROM saved_keys WHERE id=? AND owner=? AND device=?')
  const lookup=db.prepare('SELECT * FROM saved_keys WHERE id=? AND owner=? AND device=? AND expires>?')
  const count=db.prepare('SELECT COUNT(*) AS n FROM saved_keys WHERE owner=? AND expires>?')
  const countHere=db.prepare('SELECT COUNT(*) AS n FROM saved_keys WHERE owner=? AND device=? AND expires>?')
  const expired=db.prepare('DELETE FROM saved_keys WHERE expires<=?')
  const insert=db.prepare('INSERT INTO saved_keys(id,owner,device,expires,iv,box,tag) VALUES(?,?,?,?,?,?,?)')
  function read(owner,device,id,destination){
    if(!owner||!deviceOK(device)||typeof id!=='string'||id.length!==36)return
    const row=lookup.get(id,owner,fingerprint(device),now())
    if(!row)return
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
  return {
    read,
    save(owner,device,destination,value){
      if(!owner)throw Error('Sign in before remembering a key.')
      if(!deviceOK(device))device=randomBytes(32).toString('base64url')
      const at=now(),row={id:randomUUID(),owner,device:fingerprint(device),expires:at+deviceSeconds*1000}
      const key=derive(device,row),iv=randomBytes(12)
      try{
        const cipher=createCipheriv('aes-256-gcm',key,iv,{authTagLength:16})
        cipher.setAAD(context(row,destination))
        const box=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
        transaction(()=>{
          expired.run(at)
          if(count.get(owner,at).n>=64)throw Error('Remove unused saved keys in Models or disconnect old devices in Account settings.')
          insert.run(row.id,owner,row.device,row.expires,iv.toString('base64url'),box.toString('base64url'),cipher.getAuthTag().toString('base64url'))
        })
        return {device,keyId:row.id,expiresAt:row.expires,remembered:true}
      }finally{key.fill(0)}
    },
    forget(owner,device,id,destination){
      if(read(owner,device,id,destination))transaction(()=>remove.run(id,owner,fingerprint(device)))
    },
    discard(owner,id){
      transaction(()=>db.prepare('DELETE FROM saved_keys WHERE id=? AND owner=?').run(id,owner))
    },
    counts(owner,device){
      const at=now(),here=deviceOK(device)?countHere.get(owner,fingerprint(device),at).n:0
      return {here,elsewhere:count.get(owner,at).n-here}
    },
    // Runs within the same transaction as revoking the other sign-ins.
    removeOthers(owner,device){
      const keep=deviceOK(device)?fingerprint(device):''
      return db.prepare('DELETE FROM saved_keys WHERE owner=? AND device<>?').run(owner,keep).changes
    },
    sweep(){transaction(()=>expired.run(now()))}
  }
}
