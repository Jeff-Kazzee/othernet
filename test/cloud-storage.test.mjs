import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {createCloudNetwork} from '../cloudflare/storage.mjs'
import {seeds} from '../places.mjs'

const digest=value=>createHash('sha256').update(value).digest('hex')
const credentials={handle:'orbit_maker',password:'test fixture only'}

// Exercise the Durable Object storage contract in the dependency-free Node
// suite. A new network with the same storage simulates object reactivation.
function fixture(t){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const storage={
    sql:{
      exec(query,...values){
        if(query.startsWith('CREATE TABLE'))return db.exec(query)
        if(!query.startsWith('SELECT'))assert(db.isTransaction,'Network writes must be atomic')
        const statement=db.prepare(query)
        const bound=values.map(value=>value instanceof ArrayBuffer?new Uint8Array(value):value)
        if(!query.startsWith('SELECT'))return {rowsWritten:statement.run(...bound).changes}
        const rows=statement.all(...bound)
        for(const row of rows)if(row.digest)row.digest=Uint8Array.from(row.digest).buffer
        return {toArray:()=>rows}
      }
    },
    transactionSync(callback){
      db.exec('BEGIN IMMEDIATE')
      try{
        const result=callback()
        assert(!(result instanceof Promise))
        db.exec('COMMIT')
        return result
      }catch(error){
        db.exec('ROLLBACK')
        throw error
      }
    }
  }
  return {db,open:hash=>createCloudNetwork({storage},{OPERATOR_HASH:hash},seeds)}
}

test('Cloudflare has no default administrator or usable setup code without a valid operator digest',async t=>{
  const {open,db}=fixture(t)
  for(const hash of [undefined,'',randomUUID(),'z'.repeat(64)]){
    const web=open(hash)
    assert.equal(web.bootstrapCode,undefined)
    const state=await web.action('state')
    assert.equal(state.setup,false)
    assert.equal(state.projects.length,seeds.length)
    await assert.rejects(web.action('register',{...credentials,code:'unknown'}),/unavailable/)
  }
  const web=open()
  const {me,token}=await web.action('register',{...credentials,join:true,agree:true,role:'admin'})
  assert.equal(me.role,'member')
  assert.equal(db.prepare('SELECT length(digest) AS n FROM credentials').get().n,64)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM invites').get().n,0)
  await assert.rejects(web.action('invite',{role:'moderator'},token),/Moderator/)
})

test('Cloudflare allows pre-claim rotation, consumes setup once and keeps sessions across activations',async t=>{
  const {open,db}=fixture(t)
  const old=randomUUID(),code=randomUUID(),next=randomUUID()
  open()
  const pending=await open(digest(old)).action('state')
  assert(pending.setup)
  assert(!JSON.stringify(pending).includes(digest(old)))
  const web=open(digest(code))
  await assert.rejects(web.action('register',{...credentials,code:old}),/unavailable/)
  const {me,token}=await web.action('register',{...credentials,code})
  assert.equal(me.role,'admin')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM invites').get().n,0)
  const other={...credentials,handle:'orbit_two'}
  await assert.rejects(web.action('register',{...other,code}),/unavailable/)
  const restarted=open(digest(next))
  assert.equal(restarted.actor(token).id,me.id)
  await assert.rejects(restarted.action('register',{...other,code:next}),/unavailable/)
  const state=await restarted.action('state',{},token)
  assert(!state.setup&&state.admin)
  assert.equal(state.projects.length,seeds.length)
  await restarted.action('logout',{},token)
  assert.equal(restarted.actor(token),null)
  assert(!(await restarted.action('state',{},token)).admin)
  await assert.rejects(restarted.action('login',{...credentials,password:'different fixture'}),/Check/)
  const admin=await restarted.action('login',credentials)
  assert.equal(me.id,admin.me.id)
  const invitation=await restarted.action('invite',{role:'moderator'},admin.token)
  await restarted.action('revoke',{id:invitation.id},admin.token)
  await assert.rejects(restarted.action('register',{...other,code:invitation.code}),/unavailable/)
})
