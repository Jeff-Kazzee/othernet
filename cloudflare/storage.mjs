import {createHash,timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'
import {createNetwork} from '../network.mjs'

// Durable Objects accept ArrayBuffers for BLOBs. A Node Buffer can be a
// small slice of a larger backing store, so copy only the specified bytes.
const bind=value=>ArrayBuffer.isView(value)
  ?value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength)
  :value

function databaseFor(storage){
  const {sql}=storage
  return {
    exec(query){sql.exec(query)},
    prepare(query){
      const execute=args=>sql.exec(query,...args.map(bind))
      return {
        get(...args){return execute(args).toArray()[0]},
        all(...args){return execute(args).toArray()},
        run(...args){return {changes:execute(args).rowsWritten}}
      }
    },
    transactionSync(callback){return storage.transactionSync(callback)},
    close(){} // The Durable Object owns its database.
  }
}

function operatorFor(hash){
  if(typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash))return null
  const expected=Buffer.from(hash,'hex')
  return code=>timingSafeEqual(expected,createHash('sha256').update(code).digest())
}

// The optional bootstrap digest may be set or rotated after first deployment.
// Only the consumed flag persists. No secret or hash enters the invitations table.
export function createCloudNetwork(ctx,env,seeds){
  return createNetwork({
    database:databaseFor(ctx.storage),operator:operatorFor(env.OPERATOR_HASH),
    seeds,publicWeb:true
  })
}
