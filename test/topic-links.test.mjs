import test from 'node:test'
import assert from 'node:assert/strict'
import {parseAddress} from '../public/addresses.mjs'
import {ensureTopicLinks} from '../public/topic-links.mjs'
import {sourceIssue,sourceLimit} from '../public/studio-schema.mjs'

const root=parseAddress('moon-atlas.echo')
const child=parseAddress('/planets?view=private',root.url)
const page=content=>'<html><body>'+content+'</body></html>'
const links='<a href="/a">Alpha</a><A HREF=\'/b\'>Beta</A><a href=/c>Gamma</a>'

test('a complete topic site is unchanged, including relative links and existing Home',()=>{
 const html=page(links)
 assert.equal(ensureTopicLinks(html,root),html)
 const full=page(links+'<a class="logo" href="./">Home</a>')
 assert.equal(ensureTopicLinks(full,child),full)
 const partial=ensureTopicLinks(html,child)
 assert.ok(partial.includes(links))
 assert.equal(partial.match(/<a\s/gi).length,4)
 assert.match(partial,/<a href="\/"[^>]*>Home/)
})

test('a missing menu gets three native paths with deeper destinations on subsequent clicks',()=>{
 const html=page('<h1>Moon Atlas</h1>')
 for(const current of [root,child]){
  const result=ensureTopicLinks(html,current)
  assert.equal(sourceIssue(result),'')
  assert.equal(ensureTopicLinks(result,current),result)
  assert.doesNotMatch(result,/private|view=|<script/)
  assert.match(result,/<\/nav><\/body>/)
  const paths=[...result.matchAll(/href="([^"]+)"/g)].map(([,path])=>parseAddress(path,current.url).path)
  assert.equal(paths.includes('/'),current===child)
  assert.equal(new Set(paths.filter(p=>p!=='/'&&p!==current.path)).size,3)
  const destination=parseAddress(paths.at(-1),current.url)
  const deeper=ensureTopicLinks(html,destination)
  assert.ok(deeper.includes('href="'+destination.path+'/background"'))
 }
})

test('ignore fragments, duplicate paths, self links, hidden links and markup outside the page',()=>{
 const html=page('<!-- '+links+' --><script>const unused = "<a href=\'/fake\'>Fake</a>"</script>'+
  '<a href="/empty"> </a><a title="text href=\'/bogus\'">No link</a>'+
  '<template>'+links+'</template><textarea>'+links+'</textarea><a href="#part">Part</a>'+
  '<a href="/planets">Self</a><a href="/a">Alpha</a><a href="/a#same">Same</a>'+
  '<a data-href="/b">Beta</a><a hidden href="/">Home</a><a href="/c" style="display:none">Gamma</a>')
 const nav=ensureTopicLinks(html,child).split('<nav').at(-1)
 assert.equal(nav.match(/<a\s/gi).length,3)
 assert.match(nav,/>Home<\/a>/)
})

test('a tight document budget uses compact links or leaves the original intact',()=>{
 const fill=spare=>page('x'.repeat(sourceLimit-spare-page('').length))
 const result=ensureTopicLinks(fill(300),root)
 assert.match(result,/<nav/)
 assert.equal(sourceIssue(result),'')
 assert.equal(ensureTopicLinks(fill(5),child),fill(5))
})
