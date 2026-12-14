// Optional mobile browser check after npm test. Requires Chrome and Playwright.
// All traffic is intercepted. Only the provider is simulated inside the Worker.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {targets} from '../pack.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const cfg=JSON.parse(readFileSync('./wrangler.jsonc','utf8'))
const app='https://app.othernet.test',player='https://player.othernet.test'
const results=Array.from({length:8},(_,i)=>({
  category:'Guide',slug:'moon'+i,name:'Moon '+i,title:'Moon hotel '+i,
  description:'Plan a visit to the lunar coast.',brief:'Make a lunar hotel directory.'
}))
let calls=0,blockSession=true
const worker=new Miniflare(convertV4MiniflareOptions({
  scriptPath:'.wrangler/release/worker.js',modules:true,
  compatibilityDate:cfg.compatibility_date,compatibilityFlags:cfg.compatibility_flags,
  bindings:{APP_ORIGIN:app,PLAYER_ORIGIN:player},
  durableObjects:{COMMUNITY:{className:'Community',useSQLite:true}},
  outboundService:async req=>{
    assert.equal(new URL(req.url).origin,'https://api.openai.com')
    if(req.headers.get('authorization')==='Bearer fixture-rejected')return new Response('',{status:401})
    assert.equal(req.headers.get('authorization'),'Bearer fixture-good')
    if(req.method==='GET')return Response.json({data:[{id:'fixture'}]})
    assert.equal((await req.json()).model,'fixture')
    calls++
    const output_text=calls===1?JSON.stringify({results}):'<!doctype html><html><head><title>Moon '+calls+'</title><meta name="description" content="Stay on the moon"></head><body><h1>Moon '+calls+'</h1><a href="/rooms">Rooms</a></body></html>'
    return Response.json({output_text,usage:{input_tokens:16,output_tokens:7}})
  }
}))
const browser=await chromium.launch({channel:'chrome'})
try{
  const ctx=await browser.newContext({viewport:{width:320,height:740},serviceWorkers:'block'})
  const errors=[]
  await ctx.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(![app,player].includes(url.origin))return route.abort()
    const headers=await req.allHeaders()
    const res=await worker.dispatchFetch(url.href,{method:req.method(),headers,body:req.postDataBuffer()})
    const responseHeaders=Object.fromEntries(res.headers)
    if(blockSession)delete responseHeaders['set-cookie']
    await route.fulfill({status:res.status,headers:responseHeaders,body:Buffer.from(await res.arrayBuffer())})
  })
  const page=await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(7000)
  const handle='moon_traveler',password=randomUUID(),query='moon hotels'
  const form=page.locator('.web-dialog[open]')
  async function logIn(join=false){
    await form.locator('[name=handle]').fill(handle)
    await form.locator('[name=password]').fill(password)
    if(join)await form.locator('[name=agree]').check()
    await form.locator('[type=submit]').click()
  }
  const find=page.locator('.ew-form input'),bar=page.locator('#address')
  const next=page.getByRole('button',{name:'Continue',exact:true})
  try{
    await page.goto(app+'/#/download')
    const downloads=page.locator('dialog.downloads')
    await downloads.waitFor()
    const urls=await downloads.locator('section a').evaluateAll(links=>links.map(a=>a.href))
    assert.deepEqual(urls.sort(),Object.keys(targets).map(key=>'https://github.com/Jeff-Kazzee/othernet/releases/latest/download/Othernet-'+key+'.zip').sort())
    assert(await downloads.evaluate(el=>el.scrollWidth<=el.clientWidth))
    await downloads.getByRole('button',{name:'Close'}).click()
    await page.goto(app+'/#/find')
    await find.waitFor()
    await page.locator('.net-menu').click()
    await page.locator('#surface .desktop-download').click()
    await downloads.waitFor()
    await page.keyboard.press('Escape')
    await find.fill(query)
    await find.press('Enter')
    await page.locator('.net-status [data-live=connect]').click()
    await form.getByText(/Sign in to Othernet to connect your own API key/).waitFor()
    assert.equal(await form.getByRole('link',{name:'Download Othernet'}).getAttribute('href'),'#/download')
    await form.locator('[data-switch=join]').click()
    await logIn(true)
    await form.getByText(/Allow cookies/).waitFor()
    assert.equal(await page.locator('#oe-models[open]').count(),0)
    blockSession=false
    await form.locator('[data-switch=login]').click()
    await logIn()
    await page.selectOption('#oe-human','oa')
    assert.equal(await page.locator('#oe-human option:is([value=codex],[value=cc])').count(),0)
    assert.equal(await page.locator('#om-intro a').getAttribute('href'),'https://othernet.jeffkazzee.dev/#/download')
    await page.fill('#oe-human-secret','fixture-rejected')
    await page.click('.om-save')
    await page.locator('#om-error').filter({hasText:'rejected'}).waitFor()
    await page.fill('#oe-human-secret','fixture-good')
    await page.check('#oe-human-remember')
    await page.check('#oe-api-browse')
    await page.click('.om-save')
    await page.locator('#om-error').filter({hasText:'updated list'}).waitFor()
    await page.selectOption('#oe-human-model','fixture')
    await page.click('.om-save')
    await next.waitFor()
    assert.equal(await bar.inputValue(),query)
    assert.equal(await find.inputValue(),query)
    assert.equal(calls,0)
    await next.click()
    await page.locator('.ew-hit').nth(7).waitFor()
    assert.equal(calls,1)
    await page.locator('[data-pick]').first().click()
    await page.waitForURL('**/#/tab/*')
    const rooms=page.frameLocator('#play-web iframe').frameLocator('iframe').getByText('Rooms')
    await rooms.waitFor()
    assert.equal(calls,2)
    await page.locator('.net-menu').click()
    await page.locator('[data-live=usage]').click()
    assert.equal(await form.getByText('Completed · 23 tokens',{exact:false}).count(),2)
    await form.getByText('Done').click()
    await ctx.clearCookies({name:'__Host-othernet'})
    await rooms.click()
    await page.locator('[data-live=signin]').click()
    await logIn()
    await next.waitFor()
    assert.match(await bar.inputValue(),/\/rooms$/)
    assert.equal(calls,2)
    await next.click()
    await page.frameLocator('#play-web iframe').frameLocator('iframe').getByText('Moon 3').waitFor()
    await page.reload()
    await page.frameLocator('#play-web iframe').frameLocator('iframe').getByText('Moon 3').waitFor()
    const id=await page.evaluate(async()=>{
      const res=await fetch('/api/network/state',{method:'POST',headers:{'content-type':'application/json','x-othernet':'1'},body:'{}'})
      return (await res.json()).mine[0].id
    })
    const oldBar=await bar.elementHandle()
    await page.goto(app+'/#/private/'+id)
    await page.waitForFunction(previous=>!previous.isConnected,oldBar)
    await bar.waitFor()
    await bar.fill('Make the sky purple')
    await ctx.clearCookies({name:'__Host-othernet'})
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await page.locator('main [data-cmd=auth]').click()
    await logIn()
    await bar.waitFor()
    assert.equal(await bar.inputValue(),'Make the sky purple')
    assert.equal(calls,3)
    assert.deepEqual(errors,[])
    console.log('Worker + Chrome passed. Cookie loss, login, key rejection, search, generated links, usage and reload.')
  }catch(e){
    console.error(errors,await page.locator('.issue,#om-error,.net-status').allTextContents(),calls)
    throw e
  }
}finally{await browser.close();await worker.dispose()}
