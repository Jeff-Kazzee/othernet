import test from 'node:test'
import assert from 'node:assert/strict'
import {parseAddress,addressFor,findDestination} from '../public/addresses.mjs'
import {navigationTask,readPage} from '../public/page-model.mjs'

test('invented domains and relative links become stable local addresses',()=>{
 const base=parseAddress('http://Music.Fictional/art/record/')
 assert.equal(base.url,'https://music.fictional/art/record/')
 assert.equal(parseAddress('../poster?ink=blue#top',base.url).url,'https://music.fictional/art/poster?ink=blue')
 assert.equal(parseAddress('tickets.html',base.url).path,'/art/record/tickets.html')
 assert.equal(parseAddress('/concerts',base.url).host,base.host)
 assert.equal(parseAddress('map.echo',base.url).host,'map.echo')
 assert.equal(parseAddress('https://moonlit-arcade.dream').url,parseAddress('moonlit-arcade.dream/').url)
 for(const raw of ['#map','mailto:site','data:text/html,Hi','javascript:void(0)','https://a:123@b.madeup','127.0.0.1','https://a.site/?token=example'])
  assert.equal(parseAddress(raw,base.url),null,raw)
 assert.equal(parseAddress('make a music room'),null)
})
test('paths are independent, with an existing address preferred to a second generation',()=>{
 const home={title:'Radio',slug:'radio',address:'https://radio.town/',url:'/tab/1'}
 const page={...home,address:home.address+'artists',url:'/tab/2'}
 const live={...home,url:'/p/radio',release:'public'}
 assert.equal(findDestination(parseAddress('radio.town/artists'),[home,page]),page)
 assert.equal(findDestination(parseAddress('radio.town/artists/tuesday'),[home,page]),undefined)
 assert.equal(findDestination(parseAddress('radio.town'),[live]),undefined)
 assert.equal(findDestination(parseAddress('radio.echo'),[live]),live)
 assert.equal(findDestination(parseAddress('radio.echo/path'),[live]),undefined)
 assert.equal(addressFor(home).display,'radio.town')
})
test('navigation includes continuity hints without handing the model the previous document or private prompts',()=>{
 const prior={address:'https://coffee.moon/',title:'Moon Coffee',description:'All-night café',sourceCode:'<html>private note #056fea</html>',prompt:'another secret'}
 const next=parseAddress('/beans',prior.address)
 const spec=navigationTask(next,prior,'Bean shop')
 assert.ok(spec.navigation)
 assert.match(spec.prompt,/Bean shop/)
 assert.match(spec.prompt,/#056fea/)
 assert.doesNotMatch(spec.prompt,/private note|another secret/)
 assert.equal(spec.screen,'coffee.moon/beans Bean shop')
 const doc='<html><title>Bean shop</title><a href="/">Home</a></html>'
 assert.equal(readPage(doc,{base:{...prior,sourceCode:doc}}).address,prior.address)
})
