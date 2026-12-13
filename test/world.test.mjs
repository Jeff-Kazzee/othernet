import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, search, answer, simulate } from '../public/world.mjs';

const resident = (w,id) => w.people.find(r=>r.id===id);
const ids = posts => posts.map(p=>p.id);
function validate(w) {
  const pageIds = new Set();
  const people = new Set(ids(w.people));
  const sites = new Set(ids(w.sites));
  assert.equal(people.size,w.people.length);
  assert.equal(sites.size,w.sites.length);
  assert.equal(new Set(w.sites.map(s=>s.domain)).size,sites.size);
  for (const p of w.posts) {
    assert(sites.has(p.site));
    assert(people.has(p.author));
    assert(p.title && p.body);
    assert(!pageIds.has(p.id));
    assert(p.time<=w.time);
    for (const ref of p.links) assert(pageIds.has(ref),p.id+' links to '+ref);
    if (p.parent) {
      assert(p.links.includes(p.parent));
      assert.equal(p.site,w.posts.find(q=>q.id===p.parent).site);
    }
    pageIds.add(p.id);
  }
  for (const p of w.people) {
    assert(sites.has(p.site));
    assert(p.voice && p.goal && p.bio);
    for (const id of p.friends) assert(resident(w,id).friends.includes(p.id));
  }
}

test('Port Echo opens with a complete graph of earlier sources and distinct voices',()=>{
  const w=seed();
  assert.equal(w.people.length,12);
  assert.equal(w.sites.length,3);
  assert(w.posts.length>=30);
  assert.equal(w.time,16);
  validate(w);
  w.people[0].friends.push('x');
  assert(!seed().people[0].friends.includes('x'));
});

test('search and private questions read public pages without moving the clock',()=>{
  const w=seed();
  assert.deepEqual(ids(search(w,'Midnight SONG')),['kit','ivo','nell']);
  assert.deepEqual(ids(search(w,'Port Echo midnight song')),['kit','ivo','nell']);
  assert.deepEqual(ids(search(w,'site:sideb.echo @splicegirl Box 14')),['nell']);
  assert.equal(search(w,'')[0].id,'ivo');
  assert.equal(search(w,'Port Echo roller derby').length,0);
  assert.deepEqual(answer(w,'Who actually heard it?','kit').sources,['kit','ivo']);
  assert.match(answer(w,'Who sang it?').text,/Nobody/);
  assert.equal(answer(w,'levitating tricycle').sources.length,0);
  assert.deepEqual(w,seed());
});

test('a lead for Nell reaches Kit after Nell publishes. The DJ knows nothing',()=>{
  const w=seed(), first=structuredClone(w);
  const event={id:'a',kind:'lead',person:'nell',post:'kit',minutes:60,text:'check Box 14 for the two taps'};
  assert.equal(simulate(w,event),w);
  assert.equal(w.time,76);
  const [a,b]=w.posts.slice(first.posts.length);
  assert.equal(a.author,'nell');
  assert.equal(a.time,48);
  assert.equal(b.author,'kit');
  assert(b.links.includes(a.id));
  assert.match(answer(w,'Who sang the song?').text,/mother/);
  assert.deepEqual(resident(w,'ivo'),resident(first,'ivo'));
  assert(resident(w,'kit').memories.length>0);
  assert.deepEqual(w.posts.slice(0,first.posts.length),first.posts);
  const state=structuredClone(w);
  simulate(w,event);
  assert.deepEqual(w,state);
  simulate(w,{id:'b',kind:'lead',person:'ivo',post:a.id,text:'Pass this on'});
  assert.match(w.posts.at(-1).title,/Correction/);
  assert(w.posts.at(-1).links.includes(a.id));
  validate(w);
});

test('the station and second recording paths leave different evidence',()=>{
  const deck=simulate(seed(),{kind:'lead',id:'deck',person:'ivo',post:'kit',text:'Check the studio deck.'});
  assert.match(answer(deck,'Why did it play in Studio B?').text,/timer/);
  assert.match(answer(deck,'Who sang it?').text,/Nobody/);
  assert.deepEqual(resident(deck,'nell').memories,[]);
  const tape=simulate(seed(),{kind:'event',id:'tape',text:'A second recording turns up.'});
  assert.match(tape.posts.at(-1).title,/bell/);
  assert(!tape.posts.some(p=>p.body.includes('midnight timer')));
  validate(deck);
  validate(tape);
});

test('the bar recognizes a clue without a menu target and publishes only the reaction',()=>{
  const plain=simulate(seed(),{kind:'event',text:'Check the two taps against Box 14.'});
  assert.equal(plain.posts.at(-2).author,'nell');
  const instruction='Introduce a long blackout in Port Echo tonight';
  const blackout=simulate(seed(),{kind:'event',person:'bee',text:instruction});
  const reactions=blackout.posts.slice(seed().posts.length);
  assert.match(reactions[0].title,/Lights out/);
  assert.equal(reactions[0].author,'bee');
  assert(!JSON.stringify(reactions).includes(instruction));
  assert(reactions[1].links.includes(reactions[0].id));
  assert(answer(blackout,'Who linked this page?',reactions[0].id).sources.includes(reactions[1].id));
  validate(blackout);
});

test('goals stay private, introductions are mutual, and replies stay on the source site',()=>{
  const w=seed();
  const secret='locate the indigo dictionary';
  simulate(w,{kind:'goal',person:'sol',text:secret,minutes:30});
  assert.equal(resident(w,'sol').goal,secret);
  assert(!JSON.stringify(w.posts).includes(secret));
  assert.equal(search(w,'indigo').length,0);
  simulate(w,{kind:'introduce',person:'nell',other:'sol'});
  assert(resident(w,'nell').friends.includes('sol'));
  simulate(w,{kind:'reply',person:'sol',post:'rain',text:'Invite a reply'});
  assert.equal(w.posts.at(-1).parent,'rain');
  assert.equal(w.posts.at(-1).site,'forum');
  simulate(w,{kind:'thread',person:'ada',site:'archive',text:'A new storm warning'});
  assert.equal(w.posts.at(-2).site,'archive');
  assert.equal(w.time,226);
  validate(w);
});

test('a new community has its own people, threaded pages, and links from the existing web',()=>{
  const w=seed();
  for (const id of ['a','b']) {
    simulate(w,{id,kind:'community',name:'Port Echo roller derby',person:'tess',minutes:1});
  }
  assert.equal(w.people.length,16);
  assert.equal(w.sites.length,5);
  assert(search(w,'Port Echo roller derby').length>=4);
  assert.equal(w.posts.at(-1).author,'tess');
  validate(w);
});

test('the clock gives every resident an independent turn and replay stays deterministic',()=>{
  const a=seed(),b=seed();
  for(let i=0;i<42;i++){
    const step={id:'tick'+i,kind:'tick',minutes:60};
    simulate(a,step);
    simulate(b,step);
  }
  validate(a);
  assert.equal(new Set(a.posts.filter(p=>p.event).slice(0,12).map(p=>p.author)).size,12);
  assert.deepEqual(a,b);
});

test('a silent scheduled resident yields the next turn, including in an older save',()=>{
  const w=simulate(seed(),{kind:'tick',id:'t1'});
  delete w.clockTurns;
  simulate(w,{kind:'tick',id:'t2'});
  assert.equal(w.clockTurns,2);
  const silent=w.posts.pop();
  simulate(w,{kind:'tick',id:'t3'});
  assert.equal(w.clockTurns,3);
  assert.notEqual(w.posts.at(-1).author,silent.author);
  validate(w);
});

test('a targeted reply stays in the source thread and a site event starts there',()=>{
  for(const actor of ['nell','ivo']) {
    const reply=simulate(seed(),{kind:'reply',post:'kit',person:actor,text:'Reply with what you know about this.'});
    assert.equal(reply.posts.at(-1).site,'forum');
    assert.equal(reply.posts.at(-1).author,actor);
    assert.equal(reply.posts.at(-1).parent,'kit');
    const local=simulate(seed(),{kind:'event',site:'forum',person:actor,text:'A second recording of the midnight song turns up.'});
    assert.equal(local.posts.at(-2).author,actor);
    assert.equal(local.posts.at(-2).site,'forum');
    validate(reply);
    validate(local);
  }
});

test('an offline question quotes live evidence and a second lead cannot resurrect the scripted answer',()=>{
  const event={kind:'lead',person:'nell',post:'kit',text:'Check Box 14.'};
  const w=simulate(seed(),event);
  const [first,reply]=w.posts.slice(-2);
  Object.assign(first,{origin:'model',title:'It’s Rose!',body:'Rose sang it on the pier.',tags:['midnight song']});
  Object.assign(reply,{origin:'model',title:'Following',body:'I’ll check again.',tags:['midnight song']});
  const answerNow=answer(w,'Who sang it?');
  assert.match(answerNow.text,/Rose sang/);
  assert.doesNotMatch(answerNow.text,/Nobody|Orbit Laundry/);
  assert(answerNow.sources.includes(first.id));
  simulate(w,event);
  assert(!w.posts.some(p=>p.body.includes('Orbit Laundry')));
  assert.match(answer(w,'Who sang it?').text,/Rose sang/);
  validate(w);
});
