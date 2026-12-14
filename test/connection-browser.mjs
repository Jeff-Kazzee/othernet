// Optional end-to-end checks. Run with Playwright and Chrome installed.
// Isolated profiles, in-memory databases and a fake provider only.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {makeServer} from '../server.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({channel:'chrome'})
const credentials={handle:'sky_garden',password:randomUUID()}
const keys=['fixture-prompt','fixture-character']
const errors=[]
const openModels=page=>page.locator('#mast [data-cmd=models]').click()
const save=page=>page.locator('.om-save').click()
const saved=page=>page.locator('.om-save').waitFor({state:'hidden'})
const submit=page=>page.locator('.web-act button[type=submit]').click()
const account=page=>page.getByRole('button',{name:'Account settings'}).click()
async function api(page,action,data={}){
  return page.evaluate(async({action,data})=>{
    const path=action.startsWith('/')?action:'/api/network/'+action
    const res=await fetch(path,{method:'POST',headers:{'content-type':'application/json','x-othernet':'1'},body:JSON.stringify(data)})
    if(!res.ok)throw Error(action+' failed '+res.status)
    return res.json()
  },{action,data})
}
async function run(test,options={}){
  const server=makeServer({async models({key,model}){
    assert(keys.includes(key))
    return [model,'source-'+keys.indexOf(key)]
  }},options)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const ctx=await browser.newContext()
  ctx.setDefaultTimeout(5500)
  ctx.on('page',page=>page.on('pageerror',err=>errors.push(err.message)))
  try{
    const page=await ctx.newPage()
    await page.goto(origin+'/#/discover')
    await page.locator('#mast [data-cmd=auth]').waitFor()
    const {me}=await api(page,'register',{...credentials,personal:true,staySignedIn:true})
    const storage='othernet:connections:2:'+me.id
    const settings=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storage)
    const devices=()=>api(page,'devices',{expectedUserId:me.id})
    await page.reload()
    await page.getByRole('button',{name:'Account settings'}).waitFor()
    await test({page,ctx,origin,settings,devices,storage,userId:me.id})
    assert.deepEqual(errors,[])
    console.log('Passed '+test.name)
  }finally{
    await ctx.close()
    server.closeAllConnections()
    server.close()
  }
}
async function enter(page,value){
  await openModels(page)
  await page.selectOption('#oe-human','oa')
  await page.fill('#oe-human-secret',value)
  await page.check('#oe-human-remember')
}
async function consentAndRecovery({page,settings,devices,storage}){
  await enter(page,keys[0])
  await page.click('#oe-both')
  await page.fill('#oe-cast-secret',keys[1])
  assert(!await page.isChecked('#oe-cast-remember'))
  await save(page)
  await page.locator('#om-error').filter({hasText:/different names/}).waitFor()
  assert.equal((await devices()).here,0)
  await page.locator('#oe-cast-fields summary').click()
  await page.fill('#oe-cast-name','Residents')
  await save(page)
  await saved(page)
  const data=await settings()
  for(const key of keys)assert(!JSON.stringify(data).includes(key))
  const cfg=role=>data.profiles.find(p=>p.id===data[role])
  const status=role=>api(page,'/api/key/status',{config:cfg(role)})
  assert.notEqual(cfg('human').keyId,cfg('cast').keyId)
  assert.equal((await status('human')).remembered,true)
  assert.equal((await status('cast')).remembered,false)
  for(const [index,role] of ['human','cast'].entries()){
    const {models}=await api(page,'/api/models',{config:cfg(role)})
    assert.equal(models[1],'source-'+index)
  }
  await api(page,'logout')
  await api(page,'login',credentials)
  assert((await status('human')).valid)
  assert(!(await status('cast')).valid)
  await page.reload()
  await openModels(page)
  await page.locator('#oe-human-status').filter({hasText:'Remembered here'}).waitFor()
  await page.fill('#oe-human-secret',keys[1])
  await page.click('#oe-human-refresh')
  await page.locator('#oe-human-forget').filter({hasText:/Discard/}).click()
  await page.locator('#oe-human-status').filter({hasText:'Remembered here'}).waitFor()
  assert((await status('human')).valid)
  await page.keyboard.press('Escape')
  await page.evaluate(k=>localStorage.removeItem(k),storage)
  await page.reload()
  await account(page)
  await page.click('#surface [data-cmd=devices]')
  await page.getByRole('button',{name:/Forget all keys here/}).click()
  await page.fill('input[name=password]','intentionally incorrect')
  await submit(page)
  await page.locator('dialog[open] .issue:not(:empty)').waitFor()
  assert.equal((await devices()).here,1)
  await page.fill('input[name=password]',credentials.password)
  await submit(page)
  await page.locator('.web-dialog').waitFor({state:'hidden'})
  assert.equal((await devices()).here,0)
  assert(!(await status('human')).valid)
}
async function blockedForget({page,ctx,settings,devices}){
  await enter(page,keys[0])
  await save(page)
  await saved(page)
  const original=await settings()
  const device=(await ctx.cookies()).find(c=>c.name.endsWith('_device'))
  await ctx.clearCookies({name:device.name})
  await openModels(page)
  await page.click('#oe-human-forget')
  await page.locator('#om-error').filter({hasText:/confirm key removal/}).waitFor()
  assert.deepEqual(await settings(),original)
  assert.equal((await devices()).elsewhere,1)
  await ctx.addCookies([device])
  await page.click('#oe-human-forget')
  await page.locator('#oe-human-forget').waitFor({state:'hidden'})
  assert.equal((await devices()).here,0)
}
function tabs(reverse){
  return async function simultaneousFirstSave({page,ctx,origin,settings,devices}){
    const other=await ctx.newPage()
    await other.goto(origin+'/#/discover')
    const [first,last]=reverse?[other,page]:[page,other]
    await enter(first,keys[0])
    await enter(last,keys[1])
    // Hold the winning tab's first save until the other tab tries to save.
    const gate=Promise.withResolvers(),started=Promise.withResolvers()
    let promotions=0
    await ctx.route('**/api/key',async route=>{
      if(route.request().postDataJSON().remember){
        promotions++
        started.resolve()
        await gate.promise
      }
      await route.continue()
    })
    try{
      await save(first)
      await Promise.race([started.promise,first.waitForSelector('#om-error:not([hidden])').then(()=>{throw Error('First save failed')})])
      await save(last)
      await last.waitForFunction(async()=> (await navigator.locks.query()).pending.some(l=>l.name==='othernet:connections:device'))
    }finally{gate.resolve()}
    await saved(first)
    await last.locator('#om-error').filter({hasText:/another tab/}).waitFor()
    assert.equal(promotions,1)
    assert.equal((await devices()).here,1)
    const data=await settings()
    const config=data.profiles.find(p=>p.id===data.human)
    assert((await api(page,'/api/key/status',{config})).remembered)
    assert.equal((await api(page,'/api/models',{config})).models[1],'source-0')
    await last.reload()
    await openModels(last)
    await last.locator('#oe-human-status').filter({hasText:'Remembered here'}).waitFor()
  }
}
async function idleRefresh({page}){
  const calls=[]
  let changed=false
  await page.route('**/api/network/revision',route=>route.fulfill({json:{revision:randomUUID()}}))
  await page.route('**/api/network/state',async route=>{
    calls.push(route.request().postDataJSON())
    const response=await route.fetch(),json=await response.json()
    if(changed)json.projects[0].spotlight=!json.projects[0].spotlight
    await route.fulfill({response,json})
  })
  for(changed of [false,true]){
    const updated=page.waitForResponse('**/api/network/state')
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await updated
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  }
  assert.deepEqual(calls,[{background:true},{background:true}])
}
async function claudeHandoff({page}){
  let submitted=0
  page.on('request',req=>{if(req.url().endsWith('/api/key')||req.url().includes('/api/codex/'))submitted++})
  await openModels(page)
  await page.selectOption('#oe-human','cc')
  await page.locator('#oe-human-notice').filter({hasText:'/login'}).waitFor()
  assert.equal(await page.locator('#oe-human-secret').count(),0)
  await page.locator('#oe-human-fields [data-value=api]').click()
  await page.fill('#oe-human-secret','sk-ant-oat01-fictional-test-only')
  await save(page)
  await page.locator('#om-error').filter({hasText:'Keep Claude sign-in tokens private'}).waitFor()
  assert.equal(submitted,0)
}
async function codexBrowser({page,ctx,userId,settings}){
  const calls=[]
  let connected=false,pending=false,failed=false,available=['codex-visible']
  await ctx.route('https://auth.openai.com/**',route=>route.fulfill({contentType:'text/html',body:'<p>Simulated sign-in</p>'}))
  await page.route('**/api/codex/*',route=>{
    const method=route.request().url().split('/').pop()
    const data=route.request().postDataJSON()
    calls.push({method,...data})
    if(method==='login'){
      pending=true;failed=false
      return route.fulfill({json:{authUrl:'https://auth.openai.com/simulated'}})
    }
    if(method==='cancel')pending=false
    if(method==='logout')connected=false
    return route.fulfill({json:{connected,pending,message:failed?'Sign-in failed. Try again.':''}})
  })
  await page.route('**/api/models',route=>route.fulfill({json:{models:available}}))
  await openModels(page)
  await page.selectOption('#oe-human','codex')
  const login=page.getByRole('button',{name:'Sign in with ChatGPT'})
  const model=page.locator('#oe-human-model')
  await login.waitFor()
  assert(await model.isHidden())
  const popupPromise=ctx.waitForEvent('page')
  await login.click()
  const popup=await popupPromise
  await popup.getByText('Simulated sign-in').waitFor()
  assert(await popup.evaluate(()=>window.opener===null))
  await popup.close()
  await page.getByRole('button',{name:'Cancel sign-in'}).click()
  await login.waitFor()
  assert(calls.some(c=>c.method==='cancel'))
  assert(!calls.some(c=>c.method==='logout'))
  await page.evaluate(()=>{window.open=()=>null})
  await login.click()
  const fallback=page.getByRole('link',{name:/Continue to ChatGPT/})
  await fallback.waitFor()
  failed=true;pending=false
  await page.locator('#oe-human-login').filter({hasText:'Sign-in failed'}).waitFor()
  await login.click()
  await fallback.waitFor()
  connected=true;pending=false
  await model.waitFor()
  assert.deepEqual(await model.locator('option').allTextContents(),available)
  await save(page)
  await saved(page)
  const savedState=await settings()
  assert.equal(savedState.profiles.find(p=>p.id===savedState.human).model,available[0])
  assert(!JSON.stringify(savedState).includes('auth.openai.com'))
  available=['second-visible']
  await openModels(page)
  await model.locator('option[value=second-visible]').waitFor({state:'attached'})
  await save(page)
  await page.locator('#om-error').filter({hasText:'current Codex account'}).waitFor()
  await page.getByRole('button',{name:'Sign out of ChatGPT here'}).click()
  await login.waitFor()
  assert.equal(calls.find(c=>c.method==='logout').installed,false)
  assert(calls.every(c=>c.expectedUserId===userId))
}
try{
  for(const test of [consentAndRecovery,blockedForget,tabs(false),tabs(true),idleRefresh])await run(test)
  await run(claudeHandoff)
  await run(codexBrowser,{codex:()=>{throw Error('Unexpected CLI access in simulated test')}})
}finally{await browser.close()}
