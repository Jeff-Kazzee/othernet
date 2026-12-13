// Times are minutes relative to Port Echo's first midnight. Only public fields
// participate in search. A resident's goal and memories belong to that resident.
const words = s => s ? s.split(' ') : [];
const find = (items, id) => items.find(item => item.id === id);
const fold = text => String(text ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const byTime = (a, b) => b.time - a.time;
const songTag = 'midnight song';

function resident(id, name, handle, site, bio, voice, goal, friends) {
  return {id, name, handle, site, bio, voice, goal, friends: words(friends), memories: []};
}

export function seed() {
  const sites = [
    {id: 'forum', name: 'Nightwire', domain: 'nightwire.echo', description: 'The town noticeboard for people who are still awake.'},
    {id: 'radio', name: 'Echo 88.3', domain: 'echo883.echo', description: 'Studio logs, dedication slips and the sound of the bay.'},
    {id: 'archive', name: 'Side B', domain: 'sideb.echo', description: 'A volunteer archive of tapes, photographs and lost local history.'}
  ];
  const people = [
    resident('kit','Kit','ferrykid','forum','I work the late ticket window. My brother and I share a tape recorder.','Warm, impatient, funny about your own mistakes.','Recognize the voice in the recording.','nell sol bee'),
    resident('ivo','Ivo','studio_b','radio','Last voice on the air each night. I keep the studio keys on a fishing float.','Precise times, short sentences, a dry aside.','Account for every second on the transmitter.','ada moss rafi'),
    resident('nell','Nell','splicegirl','archive','Reel collector. Ask me about local ads or lend me a pencil.','Describe the small physical clues first. Be tender about family.','Identify the six unmarked reels in Box 14.','kit paz oz'),
    resident('sol','Sol','sternlight','forum','I steer the water taxi between both piers. Dogs travel free.','Weather first. Affectionate about regular passengers.','Win back a late crossing for night workers.','kit june rafi'),
    resident('june','June','bunrun','forum','Baker on the uphill side of the bridge. I take requests on the backs of receipts.','Express time in batches and people in portions.','Keep the first batch warm until the fishermen get in.','sol tess oz'),
    resident('bee','Bee','f8andwait','forum','Photographer. I develop film in the bathroom at the old cinema.','Visual details, exact colors, unexpected cropping.','Photograph every illuminated sign before winter.','kit paz ada'),
    resident('moss','Moss','benchtest','archive','Repair desk on Wednesdays. Bring the original screws.','Short practical observations, reluctant to make promises.','Get one working player into every school.','ivo oz tess'),
    resident('rafi','Rafi','ebbchart','radio','I read the tides before breakfast. My balcony looks straight down the slipway.','Give a bearing or a measured comparison.','Find out where the harbor bell went.','ivo sol paz'),
    resident('ada','Ada','roomtone','radio','I make the Sunday sound collage out of noises you send me.','Hear rhythms everywhere. Invite listeners to contribute.','Collect a minute of sound from every street.','ivo bee tess'),
    resident('paz','Paz','saltglass','archive','I catalogue glass negatives. The white cotton gloves are always too big.','Check the dates and admit where an image is ambiguous.','Rebuild the lost pier from family photographs.','bee nell rafi'),
    resident('tess','Tess','backrow','radio','I run the request hour from a folding chair in Studio A.','Write like a note to a friend listening alone.','Get the youth orchestra back on the station.','ada june moss'),
    resident('oz','Oz','foundobjects','forum','Keeper of the lost property cupboard at the baths. Please describe the missing item.','Inventory numbers, practical questions, comic dignity.','Return a green suitcase to its owner.','june nell moss')
  ];
  const posts = [];
  function post(id, time, author, title, body, links = '', parent = '', tags = []) {
    const site = parent ? find(posts, parent).site : find(people, author).site;
    posts.push({id, time, site, author, title, body, tags,
      links: [...new Set([...words(links), ...words(parent)])], ...(parent && {parent})});
  }

  post('pier',-16020,'paz','The pier before they put the roof on',
    'Plate 01. On the far left a child is halfway up the ladder to the bell. The date penciled on the sleeve is 1962, but the amusement arcade is already standing. Can anyone date the striped awning?');
  post('bell-log',-14521,'rafi','One strike short at the slipway',
    'First tide at 06:14. A listener asked why the harbor bell stopped marking the half hour. The bracket is still there, eleven feet above the landing. The bell is gone.','pier');
  post('cabinet',-14021,'oz','In the cupboard this week',
    'One green suitcase with brass feet. A pair of red fins, both left. A paper packet marked “BELL” containing a tiny screw. Please claim before the spring swimming gala.','bell-log');
  post('screw',-13931,'moss','That screw belongs in a camera',
    'Look under the head. If it has three little dots in a triangle it came from a Bell folding camera. Nothing to do with the slipway.','pier','cabinet');
  post('swifts',-12582,'bee','Thirty swifts on the Rialto sign',
    'I got the shutter open just as the T went dark. You can still read RIAL O in the reflection on the pavement. Does anyone have a picture of the old awning?','pier');
  post('stripes',-12100,'paz','The awning is in a wedding photo',
    'Plate 02, August 1965. Two pale stripes to every wide dark stripe. The bridal party is laughing at a dog just out of frame. My first plate must be at least three years newer than the sleeve.','pier swifts');
  post('lost-hour',-11050,'tess','A request from the last row',
    'For the person who sat through the Rialto credits on Tuesday. Yes, I heard you whistling. The waltz is on tonight at nine.','swifts');
  post('door',-10840,'ada','Open call for one minute of street noise',
    'I have the projection room fan and twelve seconds of rain on the Rialto canopy. Still missing the bakery door and the little motor that lifts the gangway. Leave the silences in.','lost-hour');
  post('bell-bake',-10110,'june','How to record a bakery door',
    'Come at four when the delivery truck backs in. The first bell is the shop door. The answering bell is the timer. I have kept one currant bun for whoever brings a microphone.','door');
  post('ferry',-9300,'sol','Who needs a later ferry?',
    'The last boat goes at ten. Half the night shift walks three miles around the inlet. If we can fill eight seats I can make a case for another crossing. Leave your stop below.','bell-bake');
  post('window',-9284,'kit','Two seats from East Steps',
    'Me and my brother. I can sell people a ticket home all evening and still have to walk it myself.','', 'ferry');
  post('loaves',-9220,'june','One seat and a very wide basket',
    'West Steps, please. The basket has its own life jacket.','bell-bake','ferry');
  post('interview',-8950,'tess','Eight empty seats, one extra crossing',
    'Tonight Sol will take questions about the proposed late ferry. The station phone has a six-second delay. Give it a moment before you say hello again.','ferry window loaves');
  post('belt',-8125,'moss','Repair desk 07 · A player that runs fast',
    'A stretched drive belt sounds like a singer walking uphill. I swapped the belt and the pitch settled. If the voice still wobbles, check the wheel before blaming the tape.','door');
  post('school',-7860,'nell','Donated · Three blue classroom players',
    'One still has a sticker asking children to rewind to the beginning. Someone wrote “the beginning of what?” in immaculate green ink. Two need new belts.','belt');
  post('test',-7400,'ivo','Studio A reference tone restored',
    '09:10. Left channel back within tolerance. If the school players can hold this tone for a full minute I will take them off Moss’s hands.','school belt');
  post('tunnel',-7011,'ada','Field tape 03 · The underpass hums in F',
    'I held the reference note against the tunnel fan. They beat against each other once every four seconds. Best heard beside the tile with a painted fish.','door test');
  post('sign',-6190,'bee','WHO painted the fish?',
    'Twelve blue tiles and one tiny orange fish on each side of the tunnel. The eastern fish has a name written in the glaze. I can make out “Lo”.','tunnel');
  post('tiles',-5750,'paz','The tile works kept a pattern book',
    'Plate 03. The fish came in pairs, Low and High. The workers put them at opposite ends of the path so a child could remember the way home.','sign tunnel');
  post('suitcase',-5399,'oz','Update on the green suitcase',
    'The lock fell open when I moved the cupboard. Inside are eleven blue tiles, a tea towel and a receipt for a one-way ferry ticket dated June 2. I will keep it another week.','tiles cabinet');
  post('ticket',-5240,'sol','I remember that passenger',
    'The tea towel was tied around the handle. A woman with a yellow coat took a bicycle off at East Steps and left the case on the bench.','ferry','suitcase');
  post('fog',-4465,'rafi','Visibility at East Steps',
    'Seventy yards and falling. The orange buoy is invisible from the steps but you can hear its chain pulling on the turn. The water taxi is waiting for daylight.','ferry');
  post('late-shift',-4080,'kit','Eight signatures for the late ferry',
    'I counted nine at first. Somebody put their dog down as a shift worker. Sol says a dog takes a whole seat so I kept the name on the sheet.','interview fog','ferry');
  post('ovens',-3748,'june','The night shift gets its own loaf',
    'Black sesame and lemon peel. Eight slices, one small heel for the dog. If the boat runs this week I’ll have them wrapped by the time it docks.','late-shift');
  post('ledger',-3280,'nell','The station ledger is back from the bindery',
    'Years 1991 to 1996. The advertising reels are indexed by the color of the cardboard box. Whoever did the filing used five different words for brown.','school');
  post('studio',-2694,'ivo','Studio B goes quiet for repairs',
    'The live desk moves upstairs until Friday. The old tape machine stays where it is. Please leave its mains cable alone until Moss has a chance to visit.','test ledger');
  post('mix',-2082,'ada','Sunday cut · The door and the gangway',
    'Three minutes of Port Echo. The bakery door rings twice, the gangway rises in the key of F, and a small voice asks if a dog needs a ticket. I saved that bit for the end.','bell-bake tunnel late-shift');
  post('concert',-1572,'tess','A chair for every instrument',
    'The youth orchestra is too big for the upstairs studio. Will the old cinema let us set up in the aisle? The cellists are willing to bring cushions.','studio lost-hour');
  post('rain',-945,'bee','Contact sheet · After the rain',
    'The neon fish above the baths has one green eye again. Look closely at the corner of the photograph and you can see someone in a yellow coat carrying a bicycle wheel.','swifts suitcase');
  post('receipt',-602,'oz','A letter through the baths door',
    '“Please keep the tiles dry.” No return address. The paper matches the ticket in the green case, right down to the blue edge.','rain ticket','suitcase');
  post('harbor',-371,'rafi','Evening tide · Pier open again',
    'The fog lifted at 17:45. The crew has left one amber light on the handrail. Keep your bicycle on the shore side of the rope.','fog');
  post('wheel',-219,'moss','A brass wheel from the Rialto',
    'A stage pulley, still oily enough to turn. The projectionist says the orchestra can use the hall on Thursday if we can get the curtain up.','concert swifts');
  post('nell',-83,'nell','Box 14 · Local radio ads, 1994',
    'Six unmarked reels from the old station. I promised myself I’d stop taking these home. Requests welcome.\n\nThe engineer used to mark a good take with two pencil taps. I can usually pick him out in the first second.','ledger','',[songTag,'box 14']);
  post('kit',4,'kit','Did anyone record the midnight song?',
    'Two taps on the mic, a woman singing “leave a light on,” then dead air. I only caught the last eleven seconds.\n\nMy brother thinks it was an ad. I think I would remember an ad that made me cry.','studio','',[songTag]);
  post('ivo',7,'ivo','47 seconds of unidentified audio',
    'We signed off at midnight. The meter jumped anyway. No track listed, no one in Studio B.\n\nI checked the studio schedule twice. The only thing plugged into that desk is the old tape deck.','kit studio','',[songTag]);
  return {time:16, clockTurns:0, sites, people, posts};
}

const fillers = new Set(words('a an the is it was to of on in at for from who where what when why how are do does did any anyone about which can could i me give tell find show this that my'));
function terms(input) {
  let tokens = words(fold(input)).filter(w => !fillers.has(w));
  if (tokens.length > 2 && tokens.includes('port') && tokens.includes('echo')) {
    tokens = tokens.filter(w => w !== 'port' && w !== 'echo');
  }
  return [...new Set(tokens)];
}

export function search(world, query = '') {
  let site = '', author = '';
  const raw = String(query).replace(/(?:^|\s)(site:|by:|@)(\S+)/gi, (_, prefix, value) => {
    if (prefix.toLowerCase() === 'site:') site = fold(value);
    else author = fold(value);
    return ' ';
  });
  const tokens = terms(raw);
  if (raw.trim() && !tokens.length) return [];
  const sites = new Map(world.sites.map(s => [s.id,fold([s.name,s.domain,s.id,'Port Echo'].join(' '))]));
  const people = new Map(world.people.map(p => [p.id,fold([p.name,p.handle].join(' '))]));
  const matches = [];
  for (const p of world.posts) {
    const origin = sites.get(p.site) || '';
    const by = people.get(p.author) || '';
    if ((site && !origin.includes(site)) || (author && !by.includes(author))) continue;
    const headline = fold(p.title), body = fold(p.body), tags = fold(p.tags?.join(' '));
    const combined = [headline,body,by,origin,tags].join(' ');
    if (!tokens.every(token => combined.includes(token))) continue;
    const score = tokens.reduce((sum,t) => sum + (headline.includes(t) ? 5 : by.includes(t) ? 4 : tags.includes(t) ? 3 : body.includes(t) ? 2 : 1), 0);
    const song = tokens.length===2 && tokens.includes('midnight') && tokens.includes('song');
    const weight = song ? (p.event ? 100 : p.id==='kit' ? 30 : p.id==='ivo' ? 20 : p.id==='nell' ? 10 : 0) : score;
    matches.push({p,weight});
  }
  return matches.sort((a,b) => b.weight-a.weight || byTime(a.p,b.p)).map(m => m.p);
}

const isSong = post => post?.tags?.includes(songTag);
const marked = (world, tag) => world.posts.find(p => p.origin!=='model' && p.tags?.includes(tag));
const firstLine = p => p.body.split('\n')[0].slice(0,240);
export function answer(world, query = '', targetId) {
  const target = find(world.posts,targetId);
  const q = fold(query);
  const result = (text, ...sources) => ({text, sources: [...new Set(sources.filter(Boolean))]});
  const singer = marked(world,'voice identified'), timer = marked(world,'timer found');
  const extra = marked(world,'second copy'), bell = marked(world,'signoff bell');
  const matches = search(world,query);
  if (/first mention|who first|earliest|trace|source|link/.test(q) && target) {
    const incoming = world.posts.filter(p => p.links.includes(target.id)).sort((a,b) => a.time-b.time);
    const first = incoming[0];
    if (first) return result(find(world.people,first.author).name+' linked this page first in “'+first.title+'”.',targetId,...incoming.map(p=>p.id));
    return result('No other page links here yet.',targetId,...target.links);
  }
  // Model-authored accounts can disagree with the built-in story. Quote the
  // actual evidence instead of treating an intended plot beat as a fact.
  const boxQuestion = /box 14|two taps|pencil taps/.test(q);
  const songQuestion = /singer|who sang|singing|voice|song|midnight|studio b|recording|heard it|hear it|the station|tape deck|why did it play/.test(q) ||
    (isSong(target)&&/happen|evidence|know|heard|playing|tape|broadcast|what is/.test(q));
  if (boxQuestion||songQuestion) {
    const updates = world.posts.filter(p=>isSong(p)&&p.event).sort(byTime);
    const live = updates.find(p=>p.origin==='model');
    if (live) {
      const by = boxQuestion||/singer|who sang|singing|voice/.test(q) ? 'nell' :
        /station|studio|deck|why did/.test(q) ? 'ivo' : 'kit';
      const direct = updates.find(p=>p.author===by&&p.origin==='model') ||
        (by==='nell'?singer:by==='ivo'?timer:extra) || updates.find(p=>p.author===by);
      const evidence = [...new Set([direct,live,...updates].filter(Boolean))].slice(0,2);
      return result(evidence.map(p=>find(world.people,p.author).name+' wrote “'+firstLine(p)+'”').join(' '),
        ...evidence.map(p=>p.id), by);
    }
  }
  if (boxQuestion) return singer
    ? result(firstLine(singer),singer.id,'nell','kit')
    : result('Nell has six unmarked reels of local radio ads from 1994. She says an engineer used to tap a pencil twice. Kit heard two taps too, but nobody has matched them yet.','nell','kit');
  if (songQuestion) {
    if (/heard|hear it|listen/.test(q)) return extra
      ? result('Kit has a longer copy. Ivo recognized the station bell in it.',extra.id,bell?.id)
      : result('Kit reports hearing the voice. Ivo saw a meter jump. That doesn’t tell us whether he heard the song.','kit','ivo');
    if (/singer|who sang|singing|voice|artist/.test(q)) return singer
      ? result('Nell identifies the singer as her mother on a 1994 ad for Orbit Laundry.',singer.id,'nell')
      : result('Nobody has identified the singer yet. Kit heard a woman. The studio log gives no name.','kit','ivo');
    if (/why|how|studio b|deck|cause/.test(q)) return timer
      ? result('Ivo found a midnight timer on the old tape deck in Studio B.',timer.id,'ivo')
      : result('Ivo recorded a meter jump after sign-off. The studio log gives no cause.','ivo','studio');
    if (singer||timer||extra) return result([
      singer && 'Nell says her mother sang the Orbit Laundry ad.',
      timer && 'Ivo found a midnight timer on the deck.',
      extra && 'A second recording includes the station bell.'
    ].filter(Boolean).join(' '),singer?.id,timer?.id,extra?.id,bell?.id);
    return result('Kit heard two taps and a woman singing. Echo 88.3 logged 47 seconds after sign-off. Nell’s tape archive has a possible lead, but there is no confirmed match.','kit','ivo','nell');
  }
  const person = world.people.find(p=>words(q).includes(fold(p.name))||words(q).includes(fold(p.handle))) ||
    (!target && find(world.people,targetId));
  const site = !target && find(world.sites,targetId);
  const relevant = person ? world.posts.filter(p=>p.author===person.id).sort(byTime) :
    site ? world.posts.filter(p=>p.site===site.id).sort(byTime) : matches;
  const source = target || relevant[0];
  if (!source) return result('I couldn’t find a public page that answers this. Try a name, a shorter phrase or a specific post.');
  const author = find(world.people,source.author).name;
  const linked = world.posts.filter(p=>p.links.includes(source.id)).sort(byTime);
  const about = person && person.id===source.author ? person.bio+' ' : site ? site.description+' ' : '';
  return result(about+author+' wrote “'+firstLine(source)+'”'+
    (linked.length ? ' A later page links back here, “'+linked[0].title+'”.' : ''),
    source.id, ...linked.slice(0,1).map(p=>p.id), ...source.links.slice(0,2));
}

// A rotating schedule lets quieter residents carry on their own stories.
const dispatches = [
  ['sol','late-shift','Room for two more on the trial run','Nine signatures got us one test crossing on Friday. I need someone at East Steps with a watch and a loud voice.'],
  ['paz','rain','I found the missing blue tile','In the corner of Bee’s photograph, the woman in yellow has a square package strapped to the wheel. The same width as the gap at the east end of the tunnel.'],
  ['tess','wheel','Thursday at the Rialto','The curtain moves. The orchestra has a room. Now I need twenty feet of cable and someone to sit still beside the microphone.'],
  ['june','ovens','The dog has a standing order','A child brought in a paw print on a receipt this morning. I have added one plain roll to the ferry batch.'],
  ['rafi','bell-log','Listen south of the bracket','There’s a metallic knock under the landing at low water. Three paces south of the missing bell. Bring a light.'],
  ['bee','swifts','The T is back','A single green tube in a row of pink letters. I used the last exposure in the roll on the reflection.'],
  ['moss','school','Two players ready for pickup','The third one works if I hold it at a funny angle. I’m going to give it another day on the bench.'],
  ['ada','mix','The last sound on the tape','I left the recorder running after everyone went home. For twenty seconds all you can hear is someone folding the chairs. I like it better than the interview.'],
  ['oz','receipt','Claim number 73','The woman with the bicycle has described every tile in the case. She says the twelfth one was a present for the driver.'],
  ['kit','window','A spare ticket for the crossing','My brother pulled the early shift. Anyone want his seat? You might need to share it with a dog.'],
  ['nell','ledger','The blank page between ads','A shopping list fell out of the binding. Half a lemon, a light bulb, twenty yards of blue ribbon. I’ve put it in a sleeve of its own.'],
  ['ivo','test','Upstairs desk ready','Both channels on the recording desk are working again. If you hear a click every sixteen seconds, it’s the clock behind my chair.']
];
const leads = [
  [/storm|lightning|blackout|power|electric/, 'Lights out above the water', 'From the bridge I could see the dark windows spread up the hill, a block at a time. The only light left was a bicycle going the other way.'],
  [/fog|mist|cloud/, 'The other shore has disappeared', 'I can hear the sound of a bicycle bell across the inlet. Even the nearest mooring is hidden in the fog.'],
  [/ferry|crossing|boat/, 'An extra crossing?', 'There’s a new line on the timetable in blue pencil. The ink is still wet. Has anybody actually bought a ticket?'],
  [/lighthouse|beacon|signal/, 'Three flashes from the point', 'The lighthouse has been dark for years. Tonight I counted three flashes, a pause and three more. Can someone on the other side of the bay check?'],
  [/concert|band|orchestra|festival|party/, 'Music in the square', 'I followed a bass line down to the market and found a row of chairs facing the fountain. People are arriving with instruments.'],
  [/sky|meteor|stars|alien|ufo/, 'A streak of green over the pier', 'The water went bright green for a second. When I looked up there was a white line in the sky all the way from the pier to the tower.'],
  [/treasure|map|secret|hidden/, 'Under the tide chart', 'Someone left a map behind the tide chart in the ferry shelter. The pencil mark sits offshore until the water goes out. Who’s coming down to look?'],
  [/photo|picture|camera|portrait/, 'A face at the edge of the frame', 'There’s a reflection in the shop window that didn’t show up in the small print. I’ve left the enlargement at the baths for people to look at.'],
  [/election|mayor|council|vote/, 'A ballot box on the bar', 'The council ran out of chairs before the doors even opened. Someone’s passing round slips of paper in the café next door.'],
  [/race|match|derby|tournament|contest/, 'Scores chalked on the sea wall', 'One side has crossed a number out and written it again a foot higher. I’d like to hear from someone who kept their own score.'],
  [/rain|flood|tsunami|wave/, 'Water at the market door', 'The lower road is under water and the fruit sellers have moved their crates up to the bandstand. There are oranges floating past the kiosk.'],
  [/dream|ghost|haunt|spooky|strange/, 'Footprints in the empty hall', 'The doors have been chained since Tuesday. This morning a row of wet footprints led from the piano to the stage. I counted them twice.'],
  [/animal|dog|cat|bird|whale|dolphin/, 'A visitor on the slipway', 'The crowd by the nets has been standing very still for the last ten minutes. Someone’s gone to fetch a camera. I hope they come back in time.'],
  [/music|record|tape|song|voice|radio|broadcast/, 'Waiting for the opening bars', 'I can hum the middle bit, but every time I try to remember the beginning I end up with a different tune. Does anyone have a cleaner copy?'],
  [/lost|missing|vanish|disappear/, 'A gap in the inventory', 'I checked the photograph from yesterday against the room this morning. Something has been moved. I’m asking around before I jump to conclusions.']
];

// A private direction can change the next step without appearing on a page.
const followUps = {
  kit: 'I’m on the late shift again. I’ve put a note in the ticket window so everyone who gets off at East Steps can tell me if they remember it differently.',
  ivo: 'I’ve marked the time in the studio diary. There’s a ten-minute gap in the log we can check against the copy upstairs.',
  nell: 'I’ve taken a pencil rubbing of the label on the oldest box. There’s a second set of letters underneath. I’ll compare them with the ledger.',
  sol: 'I’ll ask the regulars on the next trip across. Most of them know the waterfront well enough to draw it with their eyes closed.',
  june: 'Two people came in for the first batch with two different versions of this. I’ve written them down on the backs of their receipts.',
  bee: 'I’m working backwards through the contact sheets. There’s a detail in the bottom right corner that needs a closer look.',
  moss: 'I’d like a second look at the original before anybody tries to fix it. Bring it to the desk on Wednesday.',
  rafi: 'From my balcony I have a clear view of the lower half of the pier. I’ll keep a watch from there when the tide turns.',
  ada: 'If you can get me a minute of room sound, I can compare it with the tapes I have here. Please leave the silences in.',
  paz: 'I’ve put two plates side by side on the light table. The shadow of the clock tower is pointing the wrong way in one of them.',
  tess: 'I’m keeping the first five minutes of the request hour free for anyone who can help. Tell the operator you want the chair in the back row.',
  oz: 'I’ve opened an entry in the lost property book. The description will stay under the counter until somebody can supply the missing detail.'
};
const names = ['Luz','Fin','Robin','Jo','Lin','Nico','Wynn','Dara','Sam','Val','Noor','Toni','Eli','Koa','Mae','Ren'];
const remember = (who, text) => {
  if (!who.memories.includes(text)) who.memories.push(text);
};
const befriend = (a,b) => {
  if (!a.friends.includes(b.id)) a.friends.push(b.id);
  if (!b.friends.includes(a.id)) b.friends.push(a.id);
};

// Mutate only the caller-supplied draft. Replaying an already-applied event is a no-op.
export function simulate(world,event={}) {
  const {people,posts,sites} = world;
  const kind = event.kind || 'event';
  const id = String(event.id || 'turn-'+posts.length);
  if (posts.some(p=>p.event===id)) return world;
  const step = Number.isFinite(Number(event.minutes)) ? Math.max(1,Math.round(Number(event.minutes))) : 60;
  const start = world.time;
  world.time += step;
  const text = fold(event.text);
  const source = find(posts,event.post);
  const recipient = find(people,event.person);
  const lookup = key => find(people,key);
  const toSite = find(sites,event.site);
  let serial = 0;
  function publish(who,title,body,refs=[], {parent,site,tags=[],offset=30}={}) {
    const links = [...new Set([...refs,parent].filter(ref=>ref && find(posts,ref)))];
    const post = {id:'p-'+id+'-'+(++serial), event:id, author:who.id, site:site||who.site, title, body, tags, links,
      time:start+Math.max(1,Math.round(step*offset/60)),...(parent&&{parent})};
    for (const ref of links) remember(who,'Read “'+find(posts,ref).title+'”.');
    remember(who,'Published “'+title+'”.');
    posts.push(post);
    return post;
  }

  if (kind==='community') {
    const title = String(event.name||'').replace(/[<>\n\r]/g,' ').trim().slice(0,65)||'Port Echo Club '+(sites.length-2);
    const slug = fold(title).replaceAll(' ','-').slice(0,40)||'club';
    let domain = slug+'.echo';
    for(let n=2;sites.some(s=>s.domain===domain);n++)domain=slug+'-'+n+'.echo';
    const site = 'site-'+id;
    const derby = /skate|derby|roller/.test(fold(title)+' '+text);
    sites.push({id:site, name:title, domain, description:derby?'Track notes, match reports and a loud corner for the home crowd.':'Meeting notes and dispatches from the old assembly hall.'});
    function join(job,bio,voice,goal){
      const n=people.length-12, name=names[n%names.length]+(n>=names.length?' '+Math.floor(n/names.length+1):'');
      const member=resident(job+'-'+id,name,fold(name).replaceAll(' ','')+'_'+(n+1),site,bio,voice,goal,'');
      people.push(member);
      return member;
    }
    const host=join('host',derby?'Captain of the home team.':'Keeper of the hall keys.','Direct invitations with practical details.','Fill every seat at the first meeting.');
    const reporter=join('press',derby?'Volunteer scorekeeper.':'Editor of the neighborhood bulletin.','Find the human detail in the margins.','Keep an independent account of every gathering.');
    const witness=recipient||lookup('tess');
    befriend(host,reporter);befriend(reporter,witness);
    const first=publish(host,derby?'First bout on Friday':'Doors open on Thursday',
      derby?'The team across the bay says we can’t skate a full lap without leaning on the rail. We’ve invited them over to prove it. Bring your loudest friends.':
      'The sign is up for '+title+'. We have the hall above the baths from seven until nine. Take the side stairs. The front door still sticks.',
      [source?.id||'concert'],{offset:12});
    const second=publish(reporter,derby?'A point missing from the scorebook':'The list on the back of the door',
      derby?'They still owe us a point from last season. I’ve kept the slip with both captains’ signatures. I’ll bring it to the match.':
      'There are already nine names on the list. If you’re bringing a friend, leave a mark beside yours so we can put out enough chairs.',
      [],{parent:first.id,offset:31});
    publish(witness,title+' has a new home',derby?'The scorekeeper sent me a copy of the disputed result. I’m saving a seat by the track.':
      'I’ve just had an invitation to the hall above the baths. The meeting details are up on their own page now.',[second.id],{offset:50});
    return world;
  }

  if (kind==='tick') {
    // A scheduled author may decline to publish. The turn still happened.
    const turns=world.clockTurns??posts.filter(p=>p.tags?.includes('town clock')).length;
    world.clockTurns=turns+1;
    const [author,link,title,body]=dispatches[turns%dispatches.length];
    if(turns<dispatches.length){
      publish(lookup(author),title,body,[link],{tags:['town clock'],offset:40});
    } else {
      const actor=people[(turns-dispatches.length)%people.length];
      const friend=actor.friends[Math.floor(turns/people.length)%actor.friends.length];
      const prior=posts.findLast(p=>p.author===friend)||find(posts,link);
      const n=Math.floor(turns/people.length);
      const notes=['I left a copy in the window at East Steps. Someone came back with a correction in pencil.',
        'This came up at the market today. Three people remembered it differently. I’m keeping the original account here.',
        'The library asked for a copy for the local shelf. I wrote the date on the back before I forgot.',
        'I walked down to the landing to check. A small crowd had already gathered around the noticeboard.'];
      publish(actor,'Town notebook '+(turns+1)+' · '+lookup(prior.author).name+'’s update',notes[(n+turns)%notes.length],[prior.id],{tags:['town clock'],offset:40});
    }
    return world;
  }

  const kit=lookup('kit'), nell=lookup('nell'), ivo=lookup('ivo');
  const singer=marked(world,'voice identified'), deck=marked(world,'timer found');
  const named=people.find(p=>words(text).includes(fold(p.name)));
  const clue=/box 14|two taps|old ads|six reels/.test(text)?nell:/studio b|tape deck|timer/.test(text)?ivo:null;
  const actor=recipient||named||clue||(toSite&&people.find(p=>p.site===toSite.id))||kit;
  const song=isSong(source)||/midnight|box 14|two taps|studio b|singer|tape deck|recording|song/.test(text);
  if (source) remember(actor,'Read “'+source.title+'”.');
  if (kind==='lead') remember(actor,'Received a private lead'+(source?' about “'+source.title+'”':'')+'.');
  if (kind==='goal') {
    actor.goal=String(event.text||'').trim().slice(0,280)||actor.goal;
    remember(actor,'Set a new personal goal.');
  }
  if (kind==='introduce') {
    const other=find(people,event.other);
    if (other && other!==actor) {
      befriend(actor,other);
      remember(actor,'Met '+other.name+'.');remember(other,'Met '+actor.name+'.');
      const a=publish(actor,'A table for two at East Steps','I finally met '+other.name+' this afternoon. We sketched a plan on the back of a ferry ticket. I kept the half with the date.',[source?.id]);
      publish(other,'I have the other half','It’s got the address and the time. '+actor.name+', meet me by the ticket window and we’ll put the two halves together.',[a.id],{offset:49});
      return world;
    }
  }
  // A requested reply belongs in the original thread. Site-specific events
  // also take precedence over the curated cross-site lead sequences.
  const promptTurn = kind==='lead'||(kind==='event'&&!toSite);
  const modelUpdates=posts.filter(p=>p.origin==='model'&&isSong(p));
  const scripted=promptTurn && source?.origin!=='model' &&
    !modelUpdates.some(p=>p.author===actor.id || source?.links.includes(p.id));
  const secondCopy=/second (recording|tape|copy)|another recording|brother/.test(text);
  if (scripted && song && actor===nell && !singer && !secondCopy) {
    const a=publish(nell,'I know that voice. It’s my mum.',
      'Two pencil taps, then Mum singing “leave a light on” for Orbit Laundry. Box 14, reel six. She was nineteen.\n\nI nearly taped over this. Kit, the copy you caught on the radio runs a little fast.',
      ['kit','nell',source?.id],{tags:[songTag,'voice identified'],offset:32});
    publish(kit,'Solved, and I owe Nell a blank tape',
      'Nell put the whole thing up on Side B. The last line is “we’ll leave a light on for your laundry.” I’m crying again.\n\nThe station still has it down as unidentified. Someone tell the DJ.',
      [a.id],{parent:'kit',tags:[songTag],offset:47});
    return world;
  }
  if (scripted && actor===ivo && singer && (source?.links.includes(singer.id)||source===singer||/orbit|nelly|nell|laundry/.test(text))) {
    publish(ivo,'Correction · The unidentified track','Nell has matched our overnight tape to an Orbit Laundry spot recorded in 1994. I’ve appended her identification to the log. The original entry stays on file.',[singer.id,source?.id],{parent:'ivo',tags:[songTag]});
    return world;
  }
  if (scripted && song && actor===ivo && !deck && !secondCopy) {
    const a=publish(ivo,'Studio B has been starting itself',
      'The old deck still has a midnight timer. I found the two taps on the cue monitor. The label on the reel is blank.\n\nI’m leaving the desk alone tonight. We’ll see if it does it again.',
      ['kit','ivo',source?.id],{tags:[songTag,'timer found'],offset:25});
    publish(kit,'Same time tomorrow, then?',singer||modelUpdates.length?'Ivo found the timer. I’m setting up to catch the whole recording this time.':
      'Ivo found the timer. I’ve got a fresh tape in and a whole night to wonder who the singer is.\n\nOne mystery down. Can somebody who knows old ads give this a listen?',
      [a.id,singer?.id],{parent:'kit',tags:[songTag],offset:41});
    return world;
  }
  if (scripted && secondCopy && !marked(world,'second copy')) {
    const a=publish(actor,'I found a second recording',actor===kit?
      'My brother left his radio on while he taped a birthday message. You can hear the whole song under the candles.\n\nThere’s a bell at the very end. Or maybe that’s one of the kids with a spoon.':
      'A birthday tape turned up with the radio playing under the sound of kids singing. There’s a bell at the very end.',
      ['kit',source?.id],{tags:[songTag,'second copy'],offset:13});
    publish(ivo,'That bell is the sign-off tone',actor.name+'’s second recording has our old station bell on it. We retired that sound in 1996. This tape is at least that old.\n\nThe host used to ring it by hand. You can hear the second bounce.',
      [a.id,'ivo'],{tags:[songTag,'signoff bell'],offset:39});
    return world;
  }

  const topic=leads.find(([pattern])=>pattern.test(text));
  const prior=source||posts.findLast(p=>p.site===(toSite?.id||actor.site));
  const fallback = [
    'I’ve made a note in the margin. I want to check the dates against the old notices at the pier before I repeat this.',
    'I asked around at East Steps. Two people remembered the same detail, but neither of them could tell me where they heard it.',
    'There’s a reference to this in the library scrapbook. I’ll take another look when the reading room opens.'
  ];
  const personal=followUps[actor.id];
  const reaction=personal&&!posts.some(p=>p.author===actor.id&&p.body===personal)?personal:fallback[actor.memories.length%fallback.length];
  const subject=(prior?.title||'the noticeboard').slice(0,60);
  const title=topic?.[1]||(kind==='goal'?'A new project for the week':kind==='reply'?'Re · '+subject:'Following up on “'+subject+'”');
  const first=publish(actor,title,topic?.[2]||reaction,[prior?.id],{
    parent:kind==='reply'?source?.id:undefined,site:kind==='reply'?source?.site:toSite?.id||actor.site,
    tags:song?[songTag]:[],offset:21
  });
  if (kind==='thread'||kind==='event') {
    const other=lookup(actor.friends[posts.length%actor.friends.length]);
    if (other) publish(other,'A note for '+actor.name,'I saw your post on '+find(sites,first.site).name+'. I’ll bring it up at the next meeting by the baths. Can you come along?',[first.id],{offset:52});
  }
  return world;
}
