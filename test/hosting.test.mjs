import {test} from 'node:test'
import assert from 'node:assert/strict'
import {request} from 'node:http'
import {once} from 'node:events'
import {makeServer} from '../server.mjs'

const appOrigin='https://web.example',playerOrigin='https://play.example'
function invoke(port,host,path,body,cookie=''){
 return new Promise((resolve,reject)=>{
  const r=request({hostname:'127.0.0.1',port,path,method:body?'POST':'GET',
    headers:{host,origin:appOrigin,'content-type':'application/json','x-othernet':'1',cookie}},response=>{
     let data=''
     response.on('data',b=>data+=b)
     response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,data}))
    })
  r.once('error',reject)
  r.end(body?JSON.stringify(body):undefined)
 })
}
test('separate hosted origins require HTTPS and a distinct player host',()=>{
 for(const options of [{appOrigin},{appOrigin,playerOrigin:appOrigin},{appOrigin,playerOrigin:'http://play.example'}]){
  assert.throws(()=>makeServer(undefined,options))
 }
})
test('private hosting separates the player, requires invitations and disables local-only model routes',async t=>{
 let code,playerPort
 const s=makeServer(undefined,{appOrigin,playerOrigin,onBootstrap:c=>code=c,onPlayerPort:p=>playerPort=p})
 s.listen(0,'127.0.0.1')
 await once(s,'listening')
 t.after(()=>{s.closeAllConnections();s.close()})
 const port=s.address().port,site=(path,body,cookie)=>invoke(port,'web.example',path,body,cookie)
 const guest=await site('/api/network/state',{})
 const state=JSON.parse(guest.data)
 assert.equal(state.playerUrl,playerOrigin+'/player.html')
 assert(state.locked&&state.projects.length===0)
 assert.equal((await site('/api/complete',{})).status,403)
 assert.equal((await site('/api/stop',{confirm:true})).status,403)
 assert.equal((await site('/player.html')).status,404)
 assert.equal((await invoke(playerPort,'play.example','/api/network/state',{})).status,404)
 const player=await invoke(playerPort,'play.example','/player.html')
 assert.equal(player.status,200)
 assert.match(player.headers['content-security-policy'],/frame-ancestors https:\/\/web.example/)
 const reg=await site('/api/network/register',{handle:'hostfixture',password:'fiction-only',code})
 const cookie=reg.headers['set-cookie'][0]
 assert.match(cookie,/HttpOnly; SameSite=Strict; Secure/)
 const signed=JSON.parse((await site('/api/network/state',{},cookie.split(';')[0])).data)
 assert(signed.me.role==='admin'&&!signed.locked&&signed.projects.length===12)
 assert.equal((await invoke(port,'play.example','/')).status,403)
})
