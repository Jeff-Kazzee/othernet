import test from 'node:test'
import assert from 'node:assert/strict'
import {createNetwork} from '../network.mjs'
import {makeDraft} from '../public/studio-schema.mjs'

function network(t,options={personal:true}){
  const net=createNetwork(options)
  t.after(()=>net.close())
  return net
}

const cases=[
  ['question','What is the history of laws against hate speech?'],
  ['question','Explain the difference between phishing and malware.'],
  ['question','How do <form> and <input> work?'],
  ['page','https://weird-fiction.example/fucking-awesome'],
  ['studio','Write a fictional zine about a death threat at a haunted hotel.']
]

test('personal prompts allow educational questions, fiction, markup and made-up URLs',async t=>{
  const net=network(t)
  for(const [purpose,text] of cases){
    assert.deepEqual(await net.action('screen',{purpose,text}),{ok:true,flags:[]})
    await assert.rejects(net.action('screen',{text}),/needs changes/)
  }
  for(const purpose of ['unknown',true,['question']]){
    await assert.rejects(net.action('screen',{purpose,text:cases[0][1]}),/needs changes/)
  }
})

test('the client cannot opt a shared installation into personal screening',async t=>{
  for(const options of [{},{publicWeb:true},{personal:true,publicWeb:true}]){
    const net=network(t,options)
    for(const [purpose,text] of cases){
      await assert.rejects(net.action('screen',{purpose,text,personal:true}),/needs changes/)
    }
  }
})

test('personal screening still validates input and catches pasted credentials without echoing them',async t=>{
  const net=network(t)
  for(const purpose of ['question','page','studio']){
    for(const text of [null,{},'  ','a'.repeat(23001)]){
      await assert.rejects(net.action('screen',{purpose,text}),/23000/)
    }
    for(const text of [
      'sk-fixture123456789','oc_sk_fixture123456789','pa\u200bssword=fixture123',
      'API key: fixture123','PROVIDER_API_KEY=fixture123','secret=fixture123',
      '{"access_token":"fixture123"}','Authorization: Bearer fixture123456789'
    ]){
      await assert.rejects(net.action('screen',{purpose,text}),error=>{
        assert.match(error.message,/Othernet.*credential/)
        assert.doesNotMatch(error.message,/fixture/)
        return true
      })
    }
  }
})

test('a private draft is screened again for publication even when purpose is supplied',async t=>{
  const net=network(t)
  const {token:reviewer}=await net.action('register',{handle:'desk',code:net.bootstrapCode,password:'test fixture'})
  const {token:maker}=await net.action('register',{handle:'maker',personal:true,password:'test fixture'})
  const [purpose,text]=cases[0]
  await net.action('screen',{purpose,text},maker)
  const draft=makeDraft({template:'zine',title:'History',description:text,sourceCode:'<html><body><p>History</p></body></html>'})
  const saved=await net.action('save',{draft},maker)
  const {id}=await net.action('submit',{...saved,rights:true,purpose},maker)
  const {admin}=await net.action('state',{},reviewer)
  const item=admin.items.find(i=>i.id===id)
  assert.ok(item.flags.some(f=>f.startsWith('Hold')))
  await assert.rejects(net.action('decide',{id,decision:'approve',reviewedSource:true,reason:'Checked'},reviewer),/requires changes/)
})
