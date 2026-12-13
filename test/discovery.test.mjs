import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,firstPlaces,chooseTrail,matchSearch} from '../public/discovery.mjs'
import {seeds} from '../places.mjs'
import {validateDraft} from '../public/studio-schema.mjs'

const places=seeds.map((p,i)=>({...p,owner:p.handle,seed:true,publishedAt:10,spotlight:i===0?'Team pick':'',stats:{impressions:i,score:0}}))
test('every starter works and its outgoing trail stays in the web',()=>{
  assert.equal(places.length,12)
  assert.equal(new Set(places.map(p=>p.template)).size,8)
  for(const p of places){
    assert.deepEqual(validateDraft(p),[])
    assert(p.links.length>0&&p.links.every(link=>places.some(peer=>link===peer.slug)))
  }
  for(let i=0;i<8;i++){
    const trail=chooseTrail(places,i)
    assert.equal(trail.length,3)
    assert(new Set(trail.map(p=>p.owner)).size>=2)
    assert(trail[0].links.includes(trail[1].slug))
    assert(trail[1].links.includes(trail[2].slug))
  }
})
test('a missing address or unbuilt subpage never silently resolves to page one',()=>{
  const search=q=>matchSearch(places,[],q)
  for(const q of ['moonmuseum.echo','harbor.echo/details','signal-garden.echo/unbuilt']){
    assert.equal(search(q).found.length,0)
  }
  assert.equal(search('signal-garden.echo/2').hits[0].index,1)
  assert.equal(search('ferry-museum.echo').found.length,1)
  assert.equal(search('After hours').found[0].slug,'after-hours')
  assert.equal(search('').found.length,12)
})
test('front page honors visibility, one slot per maker and a new-maker rotation',()=>{
  const projects=places.map((p,i)=>({...p,promote:i!==0,seed:false,spotlight:i===1?'Selected':'',stats:{score:i+1,score7:14-i,impressions:i}}))
  const c=catalog(projects)
  assert(!c.regular.includes(projects[0]))
  assert.equal(c.featured,projects[1])
  assert.equal(c.favorites[0],projects.at(-1))
  assert.equal(catalog(projects,1).favorites[0],projects[1])
  const picks=firstPlaces(c.regular,4,100)
  assert.equal(new Set(picks.map(p=>p.owner)).size,4)
  assert.equal(picks[0],projects[2])
  assert.equal(firstPlaces(c.regular,4,10*86400000).length,0)
})
