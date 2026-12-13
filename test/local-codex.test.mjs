import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { join,resolve } from 'node:path'
import { createInstalledCodex } from '../codex-bridge.mjs'

const home=resolve('fake-paired-codex')
const config={model:'gpt-fixture'}
const task={prompt:'Draw a maze',system:'Use a canvas.',maxTokens:800}
const model={slug:'gpt-fixture',visibility:'list',input_modalities:['text']}
const final=text=>({type:'item.completed',item:{type:'agent_message',text}})
const finished={type:'turn.completed'}

function paired(t,opts={}){
 const calls=[]
 function launch(args,options){
  const child=new EventEmitter()
  child.stdin=new PassThrough()
  child.stdout=new PassThrough()
  child.stderr=new PassThrough()
  child.kill=()=>{child.killed=true}
  const call={args,options,child,input:''}
  calls.push(call)
  child.stdin.on('data',buffer=>{call.input+=buffer})
  child.stdin.on('finish',()=>{
   if(child.killed)return
   if(args.includes('login')){
    child.stderr.write(opts.login??'Logged in using ChatGPT\n')
   }else if(args.includes('debug')){
    child.stdout.write(JSON.stringify({models:opts.models??[model]}))
   }else{
    for(const event of opts.events??[final('maze'),finished]){
     child.stdout.write(JSON.stringify(event)+'\n')
    }
    if(opts.pause)return opts.pause()
   }
   child.stdout.end()
   child.emit('close',args.includes('exec')?opts.exit??0:0)
  })
  return child
 }
 const client=createInstalledCodex({home,launch})
 t.after(()=>client.close())
 return {calls,client}
}

test('installed Codex uses a verified ChatGPT session and a visible text model with restricted CLI options',async t=>{
 const {client,calls}=paired(t,{models:[model,model,{...model,visibility:'hide',slug:'hidden'},
  {...model,input_modalities:['audio'],slug:'audio'},{...model,slug:'--not-an-option'},{...model,slug:'sk-private'}]})
 assert.deepEqual(await client.status(),{connected:true,pending:false})
 assert.deepEqual(await client.models(),[config.model])
 assert.deepEqual(await client.complete(config,task),{text:'maze'})
 const {args,input,options}=calls.at(-1)
 assert.deepEqual(calls.filter(c=>c.args.includes('login')).map(c=>c.args),Array(3).fill(['login','status']))
 assert.equal(calls.filter(c=>c.args.includes('debug')).length,1)
 assert.deepEqual(args.slice(0,2),['-a','never'])
 assert.deepEqual(args.slice(args.indexOf('exec')),['exec','--ignore-user-config','--ephemeral',
  '--skip-git-repo-check','--sandbox','read-only','--json','--model',config.model,'-'])
 for(const flag of ['forced_login_method="chatgpt"','model_provider="openai"','project_doc_max_bytes=0',
  'features.hooks=false','features.plugins=false','features.shell_tool=false','features.apps=false',
  'features.computer_use=false','features.image_generation=false','web_search="disabled"','mcp_servers={}']){
  assert.ok(args.includes(flag),flag)
 }
 assert.equal(options.cwd,join(home,'empty'))
 assert.notEqual(options.env.CODEX_HOME,home)
 assert.ok(!options.shell)
 for(const key of ['OPENAI_API_KEY','CODEX_API_KEY','NODE_OPTIONS','CODEX_ACCESS_TOKEN'])assert.equal(options.env[key],undefined)
 assert.match(input,/Use a canvas\.\n\nDraw a maze/)
 assert.ok(!args.join(' ').includes(task.prompt))
 assert.equal(client.login,undefined)
 assert.equal(client.logout,undefined)
})

test('known disabled-feature diagnostics before the turn are not tool calls',async t=>{
 const note=message=>({type:'item.completed',item:{type:'error',message}})
 const notices=[note('Under-development features enabled: skip_host_skill_discovery.'),note('Code Mode is unavailable because code-mode host is disabled.')]
 const start={type:'turn.started'}
 const {client}=paired(t,{events:[...notices,start,final('maze'),finished]})
 assert.equal((await client.complete(config,task)).text,'maze')
 for(const events of [[start,...notices],[note('unrelated error')]]){
  await assert.rejects(paired(t,{events:[...events,final('maze'),finished]}).client.complete(config,task),/stopped/)
 }
})

test('an API key or missing ChatGPT login never reaches generation, and every model is validated',async t=>{
 const {client,calls}=paired(t,{login:'Logged in using an API key - private'})
 assert.equal((await client.status()).connected,false)
 await assert.rejects(client.models(),/sign in/i)
 await assert.rejects(client.complete(config,task),/sign in/i)
 assert.ok(calls.every(c=>c.args.includes('login')))
 const other=paired(t)
 await assert.rejects(other.client.complete({model:'unexpected'},task),/current Codex list/)
 assert.ok(!other.calls.some(c=>c.args.includes('exec')))
})

test('only a successful, complete text answer crosses from Codex into the app',async t=>{
 for(const options of [
  {events:[{type:'item.started',item:{type:'command_execution'}},final('private'),finished]},
  {events:[{type:'item.completed',item:{type:'mcp_tool_call'}},final('private'),finished]},
  {events:[{type:'turn.failed',message:'private'}]},
  {events:[{type:'error',message:'private'}]},
  {events:[final('private')]},
  {events:[final('x'.repeat(36001)),finished]},
  {exit:1},
 ]){
  const {client}=paired(t,options)
  await assert.rejects(client.complete(config,task),e=>!e.message.includes('private'))
 }
})

test('installed Codex separates explicit errors from interruptions without exposing raw messages',async t=>{
 for(const [event,pattern] of [
  [{type:'error',code:'content_filter',message:'private'},/content filter or refusal/],
  [{type:'item.completed',item:{type:'refusal',message:'private'}},/content filter or refusal/],
  [{type:'turn.failed',error:{code:'rate_limit_exceeded',message:'private'}},/usage or rate limit/],
  [{type:'turn.failed',error:{message:'private refusal'}},/stopped before finishing/],
  [{type:'model.rerouted'},/different model/],
  [final('x'.repeat(36001)),/size limit/],
  [final(''),/complete text answer/],
 ]){
  const {client,calls}=paired(t,{events:[event,finished]})
  await assert.rejects(client.complete(config,task),e=>pattern.test(e.message)&&!e.message.includes('private'))
  assert.equal(calls.filter(c=>c.args.includes('exec')).length,1)
 }
})

test('a slow Codex turn reports a timeout and releases the child',async t=>{
 const controller=new AbortController()
 const {client,calls}=paired(t,{events:[],pause:()=>controller.abort(new DOMException('private','TimeoutError'))})
 await assert.rejects(client.complete(config,{...task,signal:controller.signal}),/ran out of time/)
 assert.equal(calls.at(-1).child.killed,true)
})

test('the CLI may recover a transient connection within a single turn',async t=>{
 const reconnect={type:'error',message:'Reconnecting... 1/5'}
 const {client,calls}=paired(t,{events:[reconnect,final('delivered'),finished]})
 assert.equal((await client.complete(config,task)).text,'delivered')
 assert.equal(calls.filter(c=>c.args.includes('exec')).length,1)
 const incomplete=paired(t,{events:[reconnect,final('unfinished')]})
 await assert.rejects(incomplete.client.complete(config,task),/complete text answer/)
})

test('aborting a request and closing a pairing stop active processes and prevent unsafe re-use',async t=>{
 for(const action of ['cancel','disconnect']){
  const controller=new AbortController()
  let started
  const waiting=new Promise(resolve=>{started=resolve})
  const {client,calls}=paired(t,{events:[],pause:started})
  const result=client.complete(config,{...task,signal:controller.signal})
  await waiting
  await assert.rejects(client.complete(config,task),/Wait/)
  if(action==='cancel')controller.abort()
  else client.close()
  await assert.rejects(result,/stopped/)
  assert.equal(calls.at(-1).child.killed,true)
  if(action==='disconnect')await assert.rejects(client.status(),/stopped/)
 }
})
