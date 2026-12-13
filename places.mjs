import {makeDraft} from './public/studio-schema.mjs'

// Fiction authored for this edition. No activity, votes or visit totals are seeded.
const page=(title,body,image,layout='article',choices=[])=>({title,body,image,layout,choices})
const place=(slug,title,handle,template,cover,description,tags,links,custom={})=>({
  ...makeDraft({slug,title,description,template,cover,tags:tags.split(' '),links:links.split(' '),remix:true,residents:true,...custom}),
  id:'start-'+slug,handle,featured:slug==='midnight-ferry'
})
export const seeds=[
 place('midnight-ferry','Midnight Ferry','dockhand','ferry','ferry',
  'Guide the last boat through Port Echo by ringing the harbor bells in time.','rhythm night harbor','ferry-museum after-hours',{game:{levels:3,goal:7,difficulty:1,seconds:75,sprite:'boat'}}),
 place('orbit-express','Orbit Express','moonunit','arcade','orbit',
  'A speedy delivery run around a miniature solar system. Collect sparks before the next orbit.','space arcade stars','signal-garden cabinet',{theme:'#6d36b0',game:{sprite:'star',goal:9,levels:3,seconds:40,difficulty:2}}),
 place('signal-garden','Signal Garden','mossclub','museum','garden',
  'A pocket greenhouse of plants that tune in to the radio.','plants garden nature','after-hours field-notes',{pages:[
   page('A garden with good reception','Our first seedling picked up the weather report. By August the ferns were taking requests. Walk the collection and help us pick the next broadcast.','garden'),
   page('The plant register','Choose a print for a closer look. The air fern repeats the hourly chime, the violet hums the jazz service and the lily only plays static.','garden','gallery',['Chime fern','Shortwave violet','Static lily']),
   page('A song for the greenhouse','The leaves are turning toward the speakers. What should we play?','radio','poll',['Afternoon jazz','An ocean forecast','Five minutes of quiet'])]}),
 place('after-hours','After Hours FM','sleeptimer','radio','radio',
  'An all-night station broadcasting from an empty laundromat.','music radio chill','midnight-ferry field-notes',{pages:[
   page('88.3, after midnight','There is a radio behind the last dryer. You can hear it when the spin cycle stops. Choose a track from tonight’s tape.','radio','radio',['Eleven seconds','Spin cycle','The return trip']),
   page('Studio log','00:04. Two pencil taps, a voice and silence. Three callers think it was an old jingle. We are looking for the reel in a donation box.','zine'),
   page('Tomorrow’s set','The machines start at nine. What should we open with?','tide','poll',['Synths','Warm bells','Field recordings'])]}),
 place('fruit-match','Fruit Match','smallhours','puzzle','puzzle',
  'Match pairs against the clock in three increasingly busy rounds.','puzzle memory bright','cabinet sunset-run',{game:{difficulty:1,levels:3,seconds:50}}),
 place('ferry-museum','The Ferry Museum','lastboat','museum','museum',
  'A collection of tiny tickets, lost luggage and midnight crossings.','museum boats harbor','midnight-ferry tide-tables',{pages:[
   page('Admit one','The night boat once ran on a single brass token. The conductor dropped it in the bay, so tickets have been paper ever since. Open the collection, or follow the link to Midnight Ferry to take the wheel.','museum'),
   page('Objects from the crossing','Three donated prints from the logbook of Captain Ida Moss. The last was found inside a folded timetable.','ferry','gallery',['The night crossing','The landing','The old pier']),
   page('Lost and found','A single left glove has been here since May. Beside it sits a portable radio tuned to 88.3. Neither has an owner yet.','radio')]}),
 place('sunset-run','Sunset Run','dustbunny','arcade','canyon',
  'A sunbaked dash across the canyon with a very small traveling companion.','arcade cat canyon','night-train orbit-express',{theme:'#b34723',game:{sprite:'cat',goal:12,levels:2,seconds:55,difficulty:2}}),
 place('field-notes','Field Notes','leafpress','zine','zine',
  'A hand-printed journal of peculiar finds from the coast.','art nature zine','signal-garden tide-tables',{pages:[
   page('No. 1 · Found on a walk','A salt crystal on the ferry rail. A perfect circle of shells, all the same size. A paper kite with a tiny map stitched onto its tail. This issue is about small things.','zine'),
   page('The trail in the margin','The map leads to a red gate. The gate opens into the Signal Garden, where the night flowers keep time with the radio. Bring a pencil and mark the plants you hear.','garden'),
   page('Choose the next issue','What should we collect this winter?','atlas','poll',['Pressed leaves','Window signs','Found maps'])]}),
 place('night-train','The Night Train','inkrail','story','story',
  'Wake in an empty carriage with a ticket to a station that disappeared.','story adventure mystery','after-hours lost-map',{pages:[
   page('A station without a name','The train slows. Someone has punched a crescent into your ticket. A red lantern swings along the empty platform.','story','article',['Step onto the platform|2','Stay aboard|3']),
   page('Left luggage','Locker seven is open. There is a key, a roll of film and a picture of you sleeping in the carriage.','museum','article',['Take the key|4','Go back to the train|3']),
   page('The last carriage','In the last row you find the conductor asleep. The sign outside says Port Echo. The tracks carry on over the sea.','ferry','article',['Wake the conductor|5','Return to your seat|1']),
   page('Seven past midnight','The key fits the station clock. As you turn it the train vanishes. A sleepy town appears around you. You are home, a hundred years early.','atlas'),
   page('The next shift','The conductor takes your ticket and hands you a cap. “You’re just in time.” You have a whole sea to cross before morning.','tide')]}),
 place('lost-map','Map of Lost Things','northstar','atlas','atlas',
  'A walking route past some very unusual lost property.','atlas map walks','ferry-museum field-notes',{pages:[
   page('The harbor walk','Start at the old wharf. Follow the pins and keep an eye out for your own missing things.','atlas','map'),
   page('Ticket shed','Someone left a drawer of unclaimed names. The clerk lets you borrow one until the last boat.','museum'),
   page('West pier','A trail of blue shoelaces leads to a stack of suitcases. All the labels are addressed to tomorrow.','tide'),
   page('The observatory','The astronomer is looking for a star she dropped somewhere along this very path.','orbit')]}),
 place('cabinet','Cabinet of Curiosities','smallhours','puzzle','arcade',
  'Find matching treasures in an ever-changing drawer of tiny oddities.','memory cabinet puzzle','fruit-match lost-map',{theme:'#214ebb',game:{levels:4,seconds:65,difficulty:2}}),
 place('tide-tables','Low Tide Club','lastboat','atlas','tide',
  'An illustrated guide to the places you can only reach at low tide.','ocean beach map','lost-map midnight-ferry',{pages:[
   page('A guide to the shallows','For twenty minutes each day the sea uncovers a chain of stepping stones. Choose a pin to see what lies beyond the harbor.','tide','map'),
   page('The blue room','A cave where the waves sound like cathedral bells. A ferry captain once tuned the harbor chimes from here.','ferry'),
   page('Pocket island','There is space for one deckchair, one reader and one cup of tea. The library opens when the sun reaches the rock.','zine')]})
]
