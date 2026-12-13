// Shared beta state is a transactional document store. No browser, environment,
// provider or local simulator state is imported. Credentials live in separate tables.
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createDeviceVault } from './key-vault.mjs'
import { cleanDraft, validateDraft, covers, sourceForReview, reviewAddress } from './public/studio-schema.mjs'

const uid=randomUUID
const token=()=>randomBytes(24).toString('base64url')
const hash=value=>createHash('sha256').update(value).digest('hex')
const day=86400000
const idleLimit=30*day
const absoluteLimit=90*day
export const initialSessionSeconds=staySignedIn=>(staySignedIn===true?idleLimit:7*day)/1000
const min=60000
const staff=u=>u?.role==='admin'||u?.role==='moderator'
const isMessage=i=>['comment','suggestion','resident'].includes(i?.type)
const unique=list=>[...new Set(list)]
const desc=(a,b)=>b.createdAt-a.createdAt
const die=message=>{throw new Error(message)}
function requireThat(condition,message='This operation is unavailable.'){
  if(!condition)die(message)
}
function text(value,max,required=true){
  requireThat(typeof value==='string'&&value.length<=max&&(!required||value.trim()),'Enter '+(required?'a value':'text')+' up to '+max+' characters.')
  return value.trim()
}
function isSlug(v){return typeof v==='string'&&v.length<=48&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)}
const reserved=/^(admin|administrator|moderator|mod|staff|official|othernet|system|support|operator|security|report|help|api|login|settings|account|echo|www)$/i
const signals=[
  ['Critical · private credentials',/\b(?:(?:sk-|oc_sk_)[a-z0-9_-]{12,}|(?:api[_ -]?key|password|authorization|secret)\s*[:=]\s*\S{6,})/i],
  ['Critical · personal data',/(?:\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|(?:\+?\d[\s().-]*){10,15}\b|(?:doxx?|doxxing|home address|private address)\b)/i],
  ['Critical · prohibited behavior',/(<\s*\/?\s*(?:script|iframe|object|embed|form|input|meta|link|svg)\b|(?:javascript|data|vbscript):|https?:\/\/|www\.|(?:enter|give|type|send).{0,20}(?:password|credit card|social security)|malware|phishing|credential theft)/i],
  ['Critical · exploitation or threat',/\b(?:grooming|child exploitation|csam|sexual (?:abuse|exploitation)|kill (?:you|yourself|him|her|them|all)|death threat|credible threat)\b/i],
  ['Hold · hate or degrading abuse',/\b(?:hate speech|hateful|racial slur|white supremac\w*|ethnic cleansing|hate (?:all|every)|go die|kys|harassment|bullying|offensive content)\b/i],
  ['Hold · general audience',/\b(?:porn\w*|nsfw|nudity|explicit sex|gore|fuck\w*|shit\w*|test[-_ ]?(?:unsafe|blocked|prohibited))\b/i],
  ['Hold · spam or impersonation',/\b(?:free money|free credits|guaranteed profit|official othernet|othernet staff|click here to win|buy followers)\b/i],
  ['Review · unfamiliar script',/[\p{Script=Han}\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Devanagari}]/u],
]
function normalizedText(value){
  return String(value).normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'')
}
// Private prompts can mention any review topic. Check for pasted credentials
// before sending a prompt to a model, including JSON fields and environment keys.
function containsCredential(value){
  const body=normalizedText(value)
  return /\b(?:sk-|oc_sk_)[a-z0-9_-]{12,}|\bbearer\s+[a-z0-9_.-]{16,}/i.test(body)||
    /(?:\b|_)(?:api[_ -]?key|password|authorization|secret|(?:access|refresh)[_ -]?token)["']?\s*[:=]\s*["']?[^\s"']{6,}/i.test(body)
}
// Triage hints, not the arbiter of acceptability. All public text still needs a reviewer.
export function screenText(value){
  const body=normalizedText(value)
  return signals.filter(([,re])=>re.test(body)).map(([name])=>name)
}
function strings(value){
  return typeof value==='string'?value:value&&typeof value==='object'?Object.keys(value).filter(k=>k!=='pixels').map(k=>strings(value[k])).join('\n'):''
}
function releaseText({sourceCode,address,...metadata}){
  // Only strip markup syntax the player permits. Preserve document text,
  // attributes and script strings. Check phrases split over inline tags too.
  const code=sourceForReview(sourceCode)
  const annotated=code.replace(/<script\b[^<>]*>[\s\S]*?<\/script\s*>/gi,script=>
    // Numeric constants used in arithmetic (e.g. random number generators)
    // resemble phone numbers. Keep phone checks on text and string literals.
    script.replace(/(["'\x60])(?:\\.|(?!\1)[^\\\n])*\1|[\w)]\s*[*/%]\s*\d{10,15}(?=\s*[;,)])/g,
      token=>/^["'\x60]/.test(token)?token:token.replace(/\d{10,15}$/,'N')))
    .replace(/<\s*\/?\s*(?:script|form|input|meta|svg)\b/gi,' ')
  const content=code.replace(/<(script|style)\b[^<>]*>[\s\S]*?<\/\1\s*>/gi,'')
    .replace(/<\/?(?:span|strong|em|i|b|u|small|mark|code)\b[^<>]*>/gi,'')
  // A row of adjacent link labels can run words together. Check each label
  // independently and still catch a phrase interrupted by an inline link.
  const labels=content.replace(/<\/?[a-z][^<>]*>/gi,' ')
  const visible=content.replace(/<\/?[a-z][^<>]*>/gi,tag=>/^<\/?a\b/i.test(tag)?'':' ')
  return [strings(metadata),address?reviewAddress(address):'',annotated,labels,visible].join('\n')
}
function sanitize(value){
  requireThat(value&&typeof value==='object'&&!Array.isArray(value),'A site or game is required.')
  requireThat(JSON.stringify(value).length<=150000,'Reduce the size of this draft.')
  requireThat(['site','game'].includes(value.type),'Choose Site or Game.')
  requireThat(!value.pages||Array.isArray(value.pages)&&value.pages.length<=20,'Use up to 20 pages.')
  const allowed=['title','slug','type','description','tags','links','cover','remix','comments','promote','residents','pages','game','theme','template','sourceCode','address']
  requireThat(!Object.keys(value).some(k=>!allowed.includes(k)),'Remove unsupported project fields before saving.')
  requireThat(!value.cover||covers.includes(value.cover),'Use an approved cover illustration.')
  for(const page of value.pages||[]){
    requireThat(page&&Object.keys(page).every(k=>['title','body','image','layout','choices','pixels'].includes(k)),'Remove unsupported page fields before saving.')
    requireThat(!Object.hasOwn(page,'pixels')||typeof page.pixels==='string'&&(page.pixels===''||/^[a-f0-9]{256}$/.test(page.pixels)),'Use a 16 by 16 drawing from the studio.')
    requireThat(!page.image||covers.includes(page.image),'Use approved page artwork.')
  }
  requireThat(!value.game||Object.keys(value.game).every(k=>['difficulty','levels','seconds','sprite','goal'].includes(k)),'Remove unsupported game rules before saving.')
  requireThat(!value.links||Array.isArray(value.links)&&value.links.length<=12&&value.links.every(isSlug),'Use up to 12 Othernet links.')
  const draft=cleanDraft(value)
  requireThat(isSlug(draft.cover)&&/^#[a-f0-9]{6}$/i.test(draft.theme),'Choose a supported cover and theme.')
  requireThat(draft.links.every(isSlug),'Use only Othernet addresses.')
  return draft
}

function localDatabase(path){
  // Only Node installations use the local filesystem and SQLite driver.
  const {DatabaseSync}=process.getBuiltinModule('node:sqlite')
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true})
  const db=new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;')
  return db
}
export function createNetwork({path=':memory:',seeds=[],scan=screenText,now=Date.now,personal=false,publicWeb=false,database,operator}={}){
  const db=database??localDatabase(path)
  db.exec('CREATE TABLE IF NOT EXISTS docs(kind TEXT NOT NULL,id TEXT NOT NULL,value TEXT NOT NULL,PRIMARY KEY(kind,id));'+
    'CREATE TABLE IF NOT EXISTS credentials(id TEXT PRIMARY KEY,handle TEXT UNIQUE,salt TEXT,digest BLOB);'+
    'CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,owner TEXT,expires INTEGER);'+
    'CREATE TABLE IF NOT EXISTS session_limits(hash TEXT PRIMARY KEY,deadline INTEGER NOT NULL);'+
    'CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY,hash TEXT UNIQUE,role TEXT,createdAt INTEGER,used INTEGER DEFAULT 0);')
  const read=db.prepare('SELECT value FROM docs WHERE kind=? AND id=?')
  const list=db.prepare('SELECT value FROM docs WHERE kind=? ORDER BY rowid')
  const write=db.prepare('INSERT OR REPLACE INTO docs(kind,id,value) VALUES(?,?,?)')
  const remove=db.prepare('DELETE FROM docs WHERE kind=? AND id=?')
  const get=(kind,id)=>typeof id==='string'?JSON.parse(read.get(kind,id)?.value||'null'):null
  const all=kind=>list.all(kind).map(row=>JSON.parse(row.value))
  const put=(kind,doc)=>{
    // Keep potentially large private drafts off the public catalog's read path.
    if(kind==='project'&&doc.draft){
      const {draft,checkpoints,...metadata}=doc
      write.run('draft',doc.id,JSON.stringify({draft,checkpoints}))
      write.run(kind,doc.id,JSON.stringify(metadata))
    }else write.run(kind,doc.id,JSON.stringify(doc))
    return doc
  }
  const update=(kind,doc,changes)=>put(kind,{...doc,...changes})
  const user=id=>get('user',id)
  const project=id=>get('project',id)
  const withDraft=p=>({...p,...get('draft',p.id)})
  const review=id=>get('review',id)
  const account=handle=>all('user').find(u=>u.handle.toLowerCase()===handle.toLowerCase())
  const config=()=>get('config','site')
  const warnIfClosed=()=>requireThat(!config().paused,'Submissions are paused. Your draft stays private.')
  const audit=(actor,action,target,reason='')=>put('audit',{id:uid(),actor:actor.handle,action,target,reason,createdAt:now()})
  const member=(handle,role,id=uid())=>put('user',{id,handle,bio:'',role,status:'active',createdAt:now(),notify:false})
  const seedMember=handle=>account(handle)||member(handle,'seed','seed:'+handle)
  const addInvite=(role,code)=>{const id=uid();db.prepare('INSERT INTO invites(id,hash,role,createdAt) VALUES(?,?,?,?)').run(id,hash(code),role,now());return id}
  const insertItem=(actor,type,content,p={},other={})=>put('review',{
    id:uid(),owner:actor?.id||'',handle:actor?.handle||'Guest',type,project:p.id||'',release:p.live||'',
    status:'pending',reason:'',flags:[],content,reviewer:'',createdAt:now(),votes:0,shipped:false,...other
  })
  const transaction=fn=>{
    if(db.transactionSync)return db.transactionSync(fn)
    db.exec('BEGIN IMMEDIATE')
    try{const result=fn();db.exec('COMMIT');return result}
    catch(err){db.exec('ROLLBACK');throw err}
  }
  let bootstrapCode
  try{
    transaction(()=>{
      if(!config()){
        put('config',{id:'site',setup:true,paused:false})
        if(!database){
          bootstrapCode=token()
          addInvite('admin',bootstrapCode)
        }
      }
      for(const p of all('project'))if(p.draft)put('project',p)
      for(const seed of seeds){
        if(project(seed.id))continue
        const {id,handle,featured,...content}=seed
        requireThat(isSlug(content.slug)&&id&&handle,'Invalid seed.')
        const actor=seedMember(handle)
        const item=insertItem(actor,'release',cleanDraft(content),{id},{status:'approved',reviewer:'system',decidedAt:now(),rights:true})
        put('project',{id,owner:actor.id,slug:content.slug,live:item.id,seed:true,rev:1,draft:item.content,source:null,credits:[],checkpoints:[],
          publishedAt:now(),updatedAt:now(),spotlight:featured?'A team pick from Port Echo':'',until:featured?now()+30*day:0})
      }
      for(const name of ['Kit','Ivo','Nell'])seedMember(name)
      if(bootstrapCode&&path!==':memory:')writeFileSync(path+'.operator.txt',bootstrapCode+'\n',{mode:0o600,flag:'wx'})
    })
  }catch(e){db.close();throw e}
  // Only an explicit opt-in adds a deadline. Existing sessions keep their
  // original expiry, including after an upgrade or a Worker reactivation.
  const revokeSession=id=>{
    db.prepare('DELETE FROM session_limits WHERE hash=?').run(id)
    db.prepare('DELETE FROM sessions WHERE hash=?').run(id)
  }
  const sessionRecord=(key,at,inAction=false)=>{
    if(typeof key!=='string'||!key)return null
    const id=hash(key)
    const row=db.prepare('SELECT s.owner,s.expires,l.deadline FROM sessions s LEFT JOIN session_limits l ON l.hash=s.hash WHERE s.hash=?').get(id)
    if(!row)return null
    if(row.expires>at&&(row.deadline===null||row.deadline>at))return row
    if(inAction)revokeSession(id)
    else transaction(()=>revokeSession(id))
    return null
  }
  const session=(key,inAction=false)=>{
    const row=sessionRecord(key,now(),inAction)
    return row?user(row.owner):null
  }
  function renewSession(key){
    const at=now()
    const row=sessionRecord(key,at)
    // Renew only after a full day, never from a clock rollback or beyond
    // the original deadline. Repeated polls must not extend a login.
    if(!row?.deadline||row.expires>=row.deadline||row.expires-at>idleLimit-day)return 0
    if(user(row.owner)?.status!=='active')return 0
    const expires=Math.min(at+idleLimit,row.deadline)
    const changed=transaction(()=>db.prepare('UPDATE sessions SET expires=? WHERE hash=? AND expires=?').run(expires,hash(key),row.expires).changes)
    return changed?Math.floor((expires-at)/1000):0
  }
  const links=(me,kind)=>all('edge').filter(e=>e.kind===kind&&e.owner===me).map(e=>e.target)
  const edgeId=(a,b,k)=>JSON.stringify([a,b,k])
  const has=(a,b,k)=>!!get('edge',edgeId(a,b,k))
  const blocked=(a,b)=>Boolean(a&&b&&(has(a,b,'block')||has(b,a,'block')))
  const privateActor=(viewer,who)=>blocked(viewer,who)||has(viewer,who,'mute')
  function notice(owner,text,project='',from='',essential=false){
    const u=user(owner)
    if(!u||u.role==='seed'||from===owner||privateActor(owner,from)||(!essential&&!u.notify))return
    if(!essential&&from&&all('notice').some(n=>n.owner===owner&&n.project===project&&n.from===from&&n.text===text&&n.createdAt>now()-5*min))return
    put('notice',{id:uid(),owner,text,project,from,createdAt:now(),read:false})
  }
  function live(p){
    if(!p?.live||p.quarantined||p.withdrawn||user(p.owner)?.status!=='active')return null
    const r=review(p.live)
    return r?.status==='approved'?r:null
  }
  function released(id,viewer){
    const p=project(id)
    requireThat(live(p)&&!blocked(viewer,p.owner),'This place is unavailable.')
    return p
  }
  function interaction(actor,id,kind,enable){
    const key=edgeId(actor,id,kind)
    const on=enable??!get('edge',key)
    if(on)put('edge',{id:key,owner:actor,target:id,kind,createdAt:now()})
    else remove.run('edge',key)
    return on
  }
  function flagsFor(value,type){
    // A reply's parent is a validated database UUID. Its digit runs sometimes
    // look like phone numbers. Screen the complete visitor-authored text.
    if(type==='comment')value=value.text
    let flags
    try{
      flags=scan(type==='release'&&value.sourceCode?releaseText(value):strings(value))
    }catch{}
    if(!Array.isArray(flags))return ['Critical · screening unavailable']
    return flags
  }
  const overdue=items=>items.some(i=>i.status==='pending'&&!['report','appeal'].includes(i.type)&&now()-i.createdAt>day)
  function enforceCapacity(kind,me){
    const items=all('review')
    if(!['appeal','report'].includes(kind)){
      warnIfClosed()
      requireThat(!overdue(items),'Reviews are overdue. New submissions are temporarily paused.')
      const releases=kind==='release'
      const submitted=items.filter(i=>i.createdAt>now()-day&&i.reviewer!=='system'&&!['report','appeal','account'].includes(i.type)&&(i.type==='release')===releases)
      requireThat(submitted.length<(releases?10:60),'Today’s review capacity is full. Please try again later.')
      const personal=submitted.filter(i=>i.owner===me.id).length
      if(releases)requireThat(personal<3,'Up to three releases per maker in 24 hours.')
      else requireThat(personal<15,'Up to 15 community submissions per person in 24 hours.')
    }
  }
  function queue(me,type,content,p,other={}){
    enforceCapacity(type,me)
    const flags=flagsFor(content,type)
    return insertItem(me,type,content,p,{...other,flags})
  }


  function stats(p,events,edges,active){
    const related=events.filter(e=>e.project===p.id&&active.has(e.owner))
    const visits=related.filter(e=>e.kind==='visit')
    const seen=related.filter(e=>e.kind==='impression')
    const saved=edges.filter(e=>e.kind==='bookmark'&&e.target===p.id&&active.has(e.owner))
    const score=days=>{
      const since=now()-days*day
      const sessions=new Map()
      for(const e of visits)if(e.createdAt>=since)sessions.set(e.owner,(sessions.get(e.owner)||0)+1)
      if(sessions.size<10)return 0
      return saved.filter(e=>sessions.has(e.owner)).length*2+[...sessions.values()].filter(n=>n>1).length
    }
    return {
      saves:saved.length,visits:visits.length,reactions:edges.filter(e=>e.target===p.id&&e.kind==='react').length,
      impressions:unique(seen.map(e=>e.owner)).length,qualified:unique(visits.map(e=>e.owner)).length,
      score:score(1),score7:score(7),score30:score(30)
    }
  }
  // Ballots contain no handles. The public response never includes voter keys.
  function ballots(users=all('user')){
    const eligible=new Set(users.filter(u=>u.role!=='seed'&&u.status==='active').map(u=>hash(u.id)))
    const byRelease=new Map()
    for(const vote of all('ballot')){
      if(!eligible.has(vote.voter))continue
      if(!byRelease.has(vote.release))byRelease.set(vote.release,[])
      byRelease.get(vote.release).push(vote)
    }
    return byRelease
  }
  function polls(release,viewer,byRelease){
    const result={}
    if(release.content.type!=='site')return result
    const mine=viewer?hash(viewer):null
    release.content.pages.forEach((page,index)=>{
      if(page.layout==='poll')result[index]={counts:page.choices.map(()=>0),choice:null}
    })
    for(const vote of byRelease.get(release.id)||[]){
      const poll=result[vote.page]
      if(!poll||!Object.hasOwn(poll.counts,vote.choice))continue
      poll.counts[vote.choice]++
      if(vote.voter===mine)poll.choice=vote.choice
    }
    return result
  }
  function castBallot(me,b){
    const p=released(b.id,me.id)
    requireThat(p.live===b.release,'This release changed. Reopen the project.')
    const release=live(p)
    const page=Number.isInteger(b.page)&&release.content.pages[b.page]
    requireThat(release.content.type==='site'&&page?.layout==='poll','Choose a live poll page.')
    requireThat(Number.isInteger(b.choice)&&b.choice>=0&&b.choice<page.choices.length,'Choose an available poll response.')
    const voter=hash(me.id)
    const id=hash(JSON.stringify([release.id,b.page,voter]))
    put('ballot',{id,release:release.id,page:b.page,choice:b.choice,voter})
    return polls(release,me.id,ballots())[b.page]
  }
  function publicProjects(viewer,single=null){
    const users=all('user'),events=all('event'),edges=all('edge')
    const byRelease=ballots(users)
    const active=new Set(users.filter(u=>u.role==='member'&&u.status==='active').map(u=>u.id))
    return (single?[single]:all('project')).flatMap(p=>{
      const r=live(p)
      if(!r)return []
      // Discovery, search and suggested links do not need executable source.
      // Fetch the current approved version by id on navigation or remix.
      const {sourceCode,...summary}=r.content
      return [{
        ...summary,...(sourceCode?{hasSource:true,...(single?{sourceCode}:{})}:{}),
        id:p.id,owner:p.owner,handle:r.handle,seed:!!p.seed,source:p.source,credits:p.credits,
        release:r.id,version:r.id,publishedAt:p.publishedAt,updatedAt:r.decidedAt,
        polls:polls(r,viewer,byRelease),
        spotlight:p.until>now()&&r.content.promote?p.spotlight:'',stats:stats(p,events,edges,active)
      }]
    }).sort((a,b)=>b.publishedAt-a.publishedAt)
  }
  function dashboard(users,projects,items){
    const pending=items.filter(i=>i.status==='pending')
    const week=now()-7*day
    const visits=all('event').filter(e=>e.kind==='visit'&&e.createdAt>=week)
    const opened=projects.filter(p=>!p.seed&&p.publishedAt>=week)
    return {
      open:pending.length,critical:pending.filter(i=>i.flags.some(f=>f.startsWith('Critical'))).length,
      users:users.filter(u=>u.role!=='seed').length,projects:projects.length,oldest:pending.at(-1)?.createdAt??null,
      reviews24:items.filter(i=>i.decidedAt>now()-day&&i.reviewer!=='system').length,
      submissions24:items.filter(i=>i.createdAt>now()-day&&i.reviewer!=='system').length,
      qualified7:unique(visits.map(e=>e.owner)).length,cross7:unique(visits.filter(e=>e.cross).map(e=>e.owner)).length,
      projects7:opened.length,makers7:unique(opened.map(p=>p.owner)).length,
      appeals7:items.filter(i=>i.type==='appeal'&&i.createdAt>=week).length,
      reversals7:items.filter(i=>i.type==='appeal'&&i.status==='approved'&&i.decidedAt>=week).length
    }
  }
  function state(me){
    const my=me?.id,edges=all('edge'),users=all('user')
    const withCounts=u=>({...u,followers:edges.filter(e=>e.kind==='follow'&&e.target===u.id).length,
      following:edges.filter(e=>e.kind==='follow'&&e.owner===u.id).length})
    // A new public account has no published identity until a reviewer has
    // approved a contribution. Private drafts never put a handle in search.
    const visibleOwners=new Set(publicWeb?all('review').filter(i=>i.status==='approved'&&
      ['profile','release','comment','suggestion','resident'].includes(i.type)).map(i=>i.owner):[])
    const people=users.filter(u=>(u.status==='active'||u.id===my)&&
      (!publicWeb||u.id===my||u.role==='seed'||visibleOwners.has(u.id))).map(u=>{
      const {id,handle,bio,role,followers,following}=withCounts(u)
      return {id,handle,bio,role,followers,following}
    })
    const items=all('review').reverse().sort(desc).map(i=>i.type==='suggestion'?{...i,votes:edges.filter(e=>e.target===i.id&&e.kind==='vote').length}:i)
    const catalog=publicProjects(my)
    const projects=catalog.filter(p=>!privateActor(my,p.owner))
    const mine=me?all('project').filter(p=>p.owner===my).map(p=>{
      const history=items.filter(i=>i.type==='release'&&i.project===p.id)
      return {...withDraft(p),sourceSlug:p.source?project(p.source.id)?.slug||'':'',last:history[0]||null,history}
    }):[]
    const comments=items.filter(i=>isMessage(i)&&i.status==='approved'&&!i.hidden&&
      projects.some(p=>p.id===i.project&&p.comments)&&people.some(u=>u.id===i.owner)&&!privateActor(my,i.owner))
    const visible=comments.filter(i=>!i.content.parent||comments.some(j=>j.id===i.content.parent))
      .map(({reviewer,requestedBy,decidedAt,reason,flags,...safe})=>safe)
    const unavailable=all('project').filter(p=>p.slug&&!projects.some(v=>v.slug===p.slug)).map(p=>p.slug)
    const notifications=me?all('notice').reverse().filter(n=>n.owner===my&&(!n.from||!privateActor(my,n.from))).slice(0,100):[]
    const progress=Object.fromEntries(all('progress').filter(p=>p.owner===my&&projects.some(v=>v.release===p.release)).map(p=>[p.project,p.data]))
    const admin=staff(me)&&me.status==='active'?{
      items,projects:catalog,users:users.map(withCounts),audit:all('audit').reverse().slice(0,500),paused:config().paused,
      invites:db.prepare("SELECT id,role,createdAt,used FROM invites WHERE role!='admin' ORDER BY rowid DESC").all().map(i=>({...i,used:!!i.used})),
      metrics:dashboard(users,catalog,items)
    }:null
    return {
      setup:config().setup&&(!database||!!operator),paused:config().paused||overdue(items),me:me?withCounts(me):null,projects,people,mine,comments:visible,
      notifications,admin,progress,unavailable,items:my?items.filter(i=>i.owner===my).map(({reviewer,...i})=>i):[],
      saved:links(my,'bookmark'),following:links(my,'follow'),blocked:links(my,'block'),muted:links(my,'mute'),
      reacted:links(my,'react'),voted:links(my,'vote')
    }
  }
  const failures=new Map()
  function validatePassword(password){
    requireThat(typeof password==='string'&&password.length>=8&&password.length<=128,'Use 8 to 128 characters for your password.')
  }
  function verifyPassword(name,password){
    validatePassword(password)
    const before=(failures.get(name)||[]).filter(at=>now()-at<min*5)
    requireThat(before.length<8,'Too many login attempts. Try again after five minutes.')
    const row=db.prepare('SELECT * FROM credentials WHERE handle=?').get(name)
    const supplied=scryptSync(password,row?.salt||'unavailable',64)
    if(!row||!timingSafeEqual(supplied,new Uint8Array(row.digest))){
      if(failures.size>=1024)failures.delete(failures.keys().next().value)
      failures.set(name,[...before,now()])
      die('Check your handle and password.')
    }
    failures.delete(name)
    return user(row.id)
  }
  const otherSessions=' FROM sessions WHERE owner=? AND hash<>?'
  const activeOthers=db.prepare('SELECT COUNT(*) AS n'+otherSessions+' AND expires>?')
  function countOtherSessions(key){
    const me=session(key)
    requireThat(me?.status==='active','Sign in with an active account.')
    return activeOthers.get(me.id,hash(key),now()).n
  }
  // Verify inside the same transaction as the deletion. All password checks
  // share one attempt budget and only login issues a token.
  const keyVault=createDeviceVault(db,transaction,now)
  function verifiedAccount(key,password){
    const me=session(key,true)
    requireThat(me?.status==='active','Sign in with an active account.')
    requireThat(verifyPassword(me.handle.toLowerCase(),password)?.id===me.id)
    return me
  }
  function forgetDeviceKeys(key,password,device){
    return transaction(()=>keyVault.removeHere(verifiedAccount(key,password).id,device))
  }
  function disconnectOtherSessions(key,password,device){
    return transaction(()=>{
      const me=verifiedAccount(key,password)
      const args=[me.id,hash(key)]
      // Report active logins only, but delete expired rows too. A clock
      // correction must never restore a disconnected session.
      const count=activeOthers.get(...args,now()).n
      db.prepare('DELETE FROM session_limits WHERE hash IN (SELECT hash'+otherSessions+')').run(...args)
      db.prepare('DELETE'+otherSessions).run(...args)
      keyVault.removeOthers(me.id,device)
      return count
    })
  }
  function authenticate(action,b){
    const handle=text(b.handle,24)
    requireThat(/^[a-zA-Z0-9_]{3,24}$/.test(handle),'Choose a handle of 3 to 24 letters, digits or underscores.')
    const name=handle.toLowerCase()
    const password=b.password
    let me
    if(action==='register'){
      validatePassword(password)
      const self=!b.code&&((personal&&b.personal===true)||(publicWeb&&b.join===true))
      if(self&&publicWeb)requireThat(b.agree===true,'Confirm your age and accept the community rules.')
      const code=self?'':text(b.code,128)
      const invite=self?{role:'member',createdAt:now()}:operator?.(code)?{role:'admin'}:
        db.prepare('SELECT * FROM invites WHERE hash=? AND used=0').get(hash(code))
      requireThat(invite&&(invite.role==='admin'?config().setup:invite.createdAt>now()-7*day),'This code is unavailable, used or expired.')
      const words=name.replaceAll('_',' ')
      requireThat(!reserved.test(name.replaceAll('_',''))&&!account(name)&&!flagsFor(words).length,'Choose a different handle.')
      requireThat(personal||publicWeb||invite.role!=='member'||all('user').filter(u=>u.role==='member').length<50,'The pilot is full.')
      const salt=token()
      me=member(handle,invite.role)
      db.prepare('INSERT INTO credentials(id,handle,salt,digest) VALUES(?,?,?,?)').run(me.id,name,salt,scryptSync(password,salt,64))
      if(invite.id)db.prepare('UPDATE invites SET used=1 WHERE id=?').run(invite.id)
      if(invite.role==='admin')update('config',config(),{setup:false})
      audit(me,'register',me.id)
    }else me=verifyPassword(name,password)
    const key=token(),id=hash(key),at=now()
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(at)
    db.prepare('DELETE FROM session_limits WHERE NOT EXISTS (SELECT 1 FROM sessions WHERE sessions.hash=session_limits.hash)').run()
    db.prepare('INSERT INTO sessions(hash,owner,expires) VALUES(?,?,?)').run(id,me.id,at+initialSessionSeconds(b.staySignedIn)*1000)
    if(b.staySignedIn===true)db.prepare('INSERT INTO session_limits(hash,deadline) VALUES(?,?)').run(id,at+absoluteLimit)
    return {token:key,me}
  }
  function save(me,b){
    if(b.expectedOwner!==undefined)requireThat(b.expectedOwner===me.id,'Account changed. Sign back in to save this draft.')
    const draft=sanitize(b.draft)
    let p=b.id?project(b.id):null
    if(b.id)requireThat(p?.owner===me.id,'This draft is private.')
    let source=p?.source||null
    const conflict=!!(p&&b.rev!==p.rev)
    if(conflict)p=null
    if(p)p=withDraft(p)
    if(!p){
      if(b.source&&!conflict){
        const original=released(b.source,me.id)
        const r=review(original.live)
        requireThat(r.content.remix,'The creator has disabled remixes.')
        source={id:original.id,handle:r.handle,release:r.id}
      }
      requireThat(all('project').filter(p=>p.owner===me.id).length<100,'The private library has reached 100 places.')
      p={id:uid(),owner:me.id,rev:0,live:null,source,credits:[],checkpoints:[],quarantined:false,createdAt:now()}
    }
    const checkpoints=b.checkpoint?[{id:uid(),draft,createdAt:now()},...p.checkpoints].slice(0,12):p.checkpoints
    update('project',p,{draft,checkpoints,rev:p.rev+1,updatedAt:now()})
    return {id:p.id,rev:p.rev+1,conflict}
  }
  function validateRelease(p,draft){
    const issues=validateDraft(draft)
    requireThat(!issues.length,issues[0])
    const peers=all('project').filter(q=>q.id!==p.id)
    requireThat(!reserved.test(draft.slug)&&!['afterglow','fernery','risograph','kickflip'].includes(draft.slug)&&!peers.some(q=>q.slug===draft.slug),'This address is reserved. Pick another one.')
    requireThat(!p.slug||p.slug===draft.slug,'Published addresses stay stable. Keep '+p.slug+'.echo.')
    requireThat((draft.sourceCode||draft.links.length)&&draft.links.every(slug=>peers.some(q=>q.slug===slug&&live(q))),'Link to a live Othernet destination. Replace missing or self links.')
    if(p.source&&!p.live){
      const origin=project(p.source.id)
      requireThat(live(origin)?.content.remix&&review(p.source.release)?.status==='approved','The source is unavailable or no longer allows new remixes.')
    }
  }
  // A transferred project is always a new copy in the recipient's account.
  // The same transaction covers validation, remix credit and optional review.
  function importProject(me,b){
    requireThat(b.expectedOwner===me.id,'Account changed. Reload and review your copy again.')
    requireThat(Object.keys(b).every(k=>['draft','submit','rights','sourceSlug','expectedOwner'].includes(k)),'Share the project snapshot only.')
    requireThat(typeof b.submit==='boolean','Choose a private copy or a submission for review.')
    const draft=sanitize(b.draft)
    const sourceSlug=b.sourceSlug??''
    requireThat(sourceSlug===''||isSlug(sourceSlug),'Invalid remix address.')
    const source=sourceSlug?all('project').find(p=>p.slug===sourceSlug&&live(p)):null
    if(sourceSlug)requireThat(source&&live(source).content.remix,'The original address is missing or closed to remixes on this web.')
    if(b.submit)requireThat(b.rights===true,'Confirm your publishing rights first.')
    const id=hash(JSON.stringify([me.id,draft,sourceSlug]))
    const earlier=get('transfer',id)
    if(earlier){
      const copy=project(earlier.project)
      requireThat(copy?.owner===me.id&&copy.rev===earlier.rev,'This copy was edited. Open it in My projects to continue.')
      const result={id:copy.id,rev:copy.rev}
      if(b.submit){
        const previous=review(earlier.item)
        if(previous)requireThat(previous.status==='pending','You already sent this version. Check My projects for its review.')
        result.item=previous?.id||submit(me,{...result,rights:true}).id
        if(!previous)update('transfer',earlier,{item:result.item})
      }
      return result
    }
    const result=save(me,{draft,source:source?.id})
    if(b.submit)result.item=submit(me,{...result,rights:true}).id
    put('transfer',{id,project:result.id,rev:result.rev,item:result.item})
    return result
  }
  function submit(me,b){
    const head=project(b.id)
    requireThat(head?.owner===me.id&&b.rev===head.rev,'Reload the latest saved version before submitting.')
    const p=withDraft(head)
    requireThat(!p.quarantined,'A moderator must clear this place before resubmission.')
    requireThat(b.rights===true,'Confirm the rights to your content.')
    const other=all('review').filter(i=>i.type==='release'&&i.project===p.id)
    const pending=other.find(i=>i.status==='pending')
    if(pending?.rev===p.rev)return {id:pending.id}
    requireThat(!pending,'A previous version is awaiting review.')
    validateRelease(p,p.draft)
    const digest=hash(JSON.stringify(['othernet-renderer-1',p.draft,p.source]))
    requireThat(!other.some(i=>i.digest===digest&&i.id===p.live&&i.status==='approved'&&!p.withdrawn),'This version is already live.')
    const accepts=all('review').filter(i=>i.type==='suggestion'&&i.project===p.id&&i.status==='approved'&&i.accepted&&!i.shipped&&
      (!i.content.destination||p.draft.links.includes(i.content.destination))).map(i=>i.id)
    const item=queue(me,'release',p.draft,p,{rev:p.rev,rights:true,digest,source:p.source,accepts})
    return {id:item.id}
  }
  function notifyBacklinks(p){
    for(const q of all('project'))if(live(q)?.content.links.includes(p.slug)){
      notice(q.owner,'An outgoing link on your project is now unavailable.',q.id,'',true)
    }
  }
  function publish(item){
    const p=project(item.project)
    requireThat(user(item.owner)?.status==='active','Restore this account before publishing.')
    validateRelease(p,item.content)
    requireThat(!p.quarantined||p.live===item.id,'A safety restriction is active.')
    const credits=[...p.credits]
    for(const id of item.accepts||[]){
      const suggestion=review(id)
      if(suggestion?.status!=='approved'||suggestion.hidden||suggestion.shipped)continue
      update('review',suggestion,{shipped:true})
      credits.push(suggestion.handle)
      notice(suggestion.owner,'Your suggestion shipped. You have contributor credit.',p.id,p.owner)
    }
    update('project',p,{live:item.id,withdrawn:false,quarantined:false,credits:unique(credits),
      publishedAt:p.publishedAt??now(),slug:item.content.slug,spotlight:'',until:0})
    for(const f of all('edge').filter(e=>e.kind==='follow'&&e.target===item.owner))
      notice(f.owner,'@'+item.handle+' has a new release.',p.id,p.owner)
  }


  function feature(p,days,reason){
    requireThat(Number.isInteger(days)&&days>=0&&days<=30,'Choose 0 to 30 days.')
    requireThat(!days||live(p)?.content.promote,'This release is ineligible for promotion.')
    const expires=days?now()+days*day:0
    if(days){
      requireThat(!flagsFor(reason).length,'Choose a front-page reason suitable for everyone.')
      for(const current of all('project'))if(current.id!==p.id&&current.until>now())
        update('project',current,{spotlight:'',until:0})
    }
    update('project',p,{spotlight:days?reason:'',until:expires})
  }
  function setAccount(me,target,status,reason){
    const u=user(target)
    requireThat(u&&u.id!==me.id&&(u.role==='member'||(me.role==='admin'&&u.role==='moderator')),'You cannot change this account.')
    requireThat(['active','suspended','banned','warn'].includes(status),'Invalid account action.')
    if(status!=='warn'){
      update('user',u,{status})
      for(const old of all('review').filter(i=>i.type==='account'&&i.owner===u.id&&i.status==='quarantined'))
        update('review',old,{status:'withdrawn'})
      if(status!=='active'){
        insertItem(u,'account',{text:'Account '+status},{},{status:'quarantined',reason,reviewer:me.id,decidedAt:now(),reviewedAt:now()})
        for(const p of all('project').filter(p=>p.owner===u.id&&p.live))notifyBacklinks(p)
      }
    }
    notice(u.id,'Account '+(status==='warn'?'warning':status)+'. '+reason,'','',true)
    audit(me,'account '+status,target,reason)
  }
  function restrict(me,item,reason){
    const p=project(item.project)
    if(item.type==='release'&&p?.live===item.id){
      update('project',p,{quarantined:true,spotlight:'',until:0})
      notifyBacklinks(p)
    }
    if(item.type==='profile'){
      const u=user(item.owner)
      if(u.profile===item.id)update('user',u,{bio:''})
    }
    if(item.type==='nomination'&&p?.live===item.release)feature(p,0,'')
    if(item.type==='report'){
      const target=item.content.target
      if(user(target))setAccount(me,target,'suspended',reason)
      else{
        const flagged=review(project(target)?item.release:target)
        requireThat(flagged?.status==='approved','That item has already been addressed.')
        decide(me,{id:flagged.id,decision:'quarantine',reason})
      }
    }
  }
  function approve(me,item,days,reason,restoring,reviewedSource){
    requireThat(!['release','profile','comment','suggestion','resident','nomination'].includes(item.type)||
      !flagsFor(item.content,item.type).some(f=>!f.startsWith('Review')),'This content requires changes before approval.')
    if(item.type==='release'){
      if(item.content.sourceCode)requireThat(reviewedSource===true,'Review the source and confirm the interactive preview first.')
      const p=project(item.project)
      if(item.digest)requireThat(hash(JSON.stringify(['othernet-renderer-1',item.content,p.source]))===item.digest,'Release no longer matches the reviewed version.')
      if(restoring&&p.live&&p.live!==item.id){
        const latest=review(p.live)
        requireThat(latest.createdAt<=item.createdAt,'A later release is live. Submit a new version instead.')
      }
      publish(item)
    }else if(item.type==='profile'){
      const u=user(item.owner)
      requireThat(!u.profile||review(u.profile)?.createdAt<=item.createdAt,'A newer profile is active.')
      update('user',u,{bio:item.content.text,profile:item.id})
    }else if(item.type==='account'){
      const u=user(item.owner)
      requireThat(u.status!=='active'&&(u.role==='member'||me.role==='admin'),'This account change needs an administrator.')
      update('user',u,{status:'active'})
    }else if(item.type==='nomination'){
      const p=released(item.project)
      requireThat(p.live===item.release,'The nominated release changed. Request a new nomination.')
      feature(p,days??7,reason||item.content.text)
    }else if(isMessage(item)){
      const p=released(item.project,item.owner)
      requireThat(user(item.owner)?.status==='active'&&live(p).content.comments,'Comments are closed.')
      if(item.type==='resident')requireThat(live(p).content.residents&&p.live===item.release,'The dispatch source changed.')
      if(item.content.destination)proposalTarget(p,item.content.destination,item.owner)
      const parent=review(item.content.parent)
      if(item.content.parent)requireThat(parent?.status==='approved'&&!parent.hidden&&!blocked(parent.owner,item.owner),'The parent comment is no longer available.')
      notice(p.owner,'A new '+(item.type==='resident'?'resident dispatch':item.type)+' is live.',p.id,item.owner)
      if(parent&&parent.owner!==p.owner)notice(parent.owner,'Someone replied to your comment.',p.id,item.owner)
    }else if(item.type==='appeal'){
      const original=review(item.content.target)
      requireThat(original&&original.reviewer!==me.id,'A different reviewer must decide this appeal.')
      decide(me,{id:original.id,decision:'restore',reason:reason||'Appeal granted.',reviewedSource})
    }
  }
  function decide(me,b){
    const item=review(b.id)
    requireThat(item&&item.owner!==me.id&&item.requestedBy!==me.id,'A different reviewer must review this submission.')
    const decision=b.decision
    const map={approve:'approved',changes:'changes',reject:'rejected',quarantine:'quarantined',restore:'approved'}
    requireThat(Object.hasOwn(map,decision),'Unknown decision.')
    const restoring=decision==='restore'
    const allowed=restoring?['changes','rejected','quarantined']:decision==='quarantine'?['pending','approved']:['pending']
    requireThat(allowed.includes(item.status),'This item was already reviewed. Refresh and check the current decision.')
    if(item.type==='report')requireThat(item.status==='pending'&&['approve','reject','quarantine'].includes(decision),'Choose resolve, dismiss or quarantine for a report.')
    if(item.type==='appeal'){
      requireThat(item.status==='pending'&&['approve','reject'].includes(decision),'Choose approve or reject for an appeal.')
      requireThat(review(item.content.target)?.reviewer!==me.id,'A different reviewer must decide this appeal.')
    }
    if(restoring)requireThat(me.id!==item.reviewer,'A different reviewer must reinstate this content.')
    const reason=text(b.reason??'',500,decision!=='approve'||!!item.flags.length)
    const status=map[decision]
    if(status==='approved')approve(me,item,b.days,reason,restoring,b.reviewedSource)
    if(status==='quarantined')restrict(me,item,reason)
    update('review',item,{reason,status,reviewer:me.id,decidedAt:now(),reviewedAt:now(),
      ...(status==='approved'&&item.type==='release'&&item.content.sourceCode?{reviewedSource:true}:{})})
    audit(me,decision+' '+item.type,item.id,reason)
    if(item.owner)notice(item.owner,'Your '+item.type+' was reviewed. Check your inbox for the decision.',item.project,'',true)
    return {id:item.id}
  }
  function report(me,b){
    const target=text(b.target,120)
    const p=project(target),item=review(target)
    const u=user(target)
    requireThat(live(p)||(isMessage(item)&&item.status==='approved'&&!item.hidden&&live(project(item.project)))||
      (item?.type==='release'&&project(item.project)?.live===item.id&&item.status==='approved')||u?.status==='active','This item is unavailable.')
    const category=text(b.category,80)
    const context=p||project(item?.project)||{}
    const duplicate=all('review').find(i=>i.type==='report'&&i.status==='pending'&&i.content.target===target&&
      i.content.category===category&&i.release===(context.live||''))
    if(duplicate){
      update('review',duplicate,{count:(duplicate.count||1)+1})
      return {id:duplicate.id}
    }
    const content={target,category,text:text(b.text??'',1000,false),scene:text(b.scene??'',120,false)}
    const flags=flagsFor(content)
    if(/child safety|immediate danger|private information|malicious/i.test(category))flags.unshift('Critical · urgent report')
    return {id:insertItem(me,'report',content,context,{flags,count:1}).id}
  }
  function moderation(me,cmd,b){
    requireThat(staff(me),'Moderator access is required.')
    switch(cmd){
      case 'pause':
        requireThat(typeof b.paused==='boolean')
        update('config',config(),{paused:b.paused})
        audit(me,b.paused?'pause':'resume','intake')
        break
      case 'decide':return decide(me,b)
      case 'feature':{
        const p=project(b.id)
        requireThat(p&&p.owner!==me.id,'Another staff member must select your project.')
        const reason=text(b.reason??'',500,b.days!==0)
        feature(p,b.days,reason);audit(me,b.days?'feature':'expire',p.id,reason)
        break
      }
      case 'account':setAccount(me,b.id,b.status,text(b.reason,500));break
      case 'invite':{
        requireThat(me.role==='admin'&&['member','moderator'].includes(b.role),'Administrators issue member and moderator invites.')
        const code=token()
        const id=addInvite(b.role,code)
        audit(me,'invite '+b.role,id)
        return {code,id}
      }
      case 'revoke':
        requireThat(me.role==='admin'&&typeof b.id==='string')
        requireThat(db.prepare("UPDATE invites SET used=1 WHERE id=? AND used=0 AND role!='admin'").run(b.id).changes>0,'Invite is already closed.')
        audit(me,'revoke',b.id);break
      case 'role':{
        const u=user(b.id)
        requireThat(me.role==='admin'&&['member','moderator'].includes(u?.role)&&['member','moderator'].includes(b.role),'Only administrators can grant moderation access.')
        update('user',u,{role:b.role});audit(me,'role '+b.role,u.id);break
      }
      case 'resident':{
        const p=released(b.id),content=live(p).content
        requireThat(b.release===undefined||b.release===p.live,'This release changed. Reopen the project.')
        requireThat(content.residents&&content.comments,'This release does not accept resident dispatches.')
        const key=b.resident
        const lines={Nell:'I filed this beside my old tapes. I keep coming back to the opening.',Kit:'I sent this around Nightwire after our midnight session. What did you notice first?',Ivo:'I’m putting this in the station notebook for the next late shift.'}
        requireThat(Object.hasOwn(lines,key),'Choose Kit, Nell or Ivo.')
        requireThat(!all('review').some(i=>i.type==='resident'&&i.project===p.id&&i.createdAt>=now()-7*day),'One dispatch per project per week.')
        const custom=text(b.text??'',800,false)
        const resident=seedMember(key)
        const message=(custom||lines[key])+'\n\nFrom “'+content.title+'” at '+p.slug+'.echo.'
        const r=queue(resident,'resident',{resident:key,residentId:resident.id,text:message},p,custom?{requestedBy:me.id}:{})
        audit(me,'request dispatch',r.id)
        return {id:r.id}
      }
      default:die('Unknown network action.')
    }
  }


  function record(me,cmd,b){
    const p=released(b.id,me?.id)
    if(b.release)requireThat(p.live===b.release,'This release changed. Reopen the project.')
    if(cmd==='release')return {project:publicProjects(me?.id,p)[0]}
    if(!me||me.status!=='active'||staff(me)||p.owner===me.id)return {}
    const time=now()
    const events=all('event').filter(e=>e.owner===me.id&&e.createdAt>=time-30*min)
    if(events.some(e=>e.kind===cmd&&e.project===p.id&&e.createdAt>time-30*min))return {}
    const from=events.findLast(e=>e.kind==='visit'&&(!b.from||e.project===b.from)&&e.project!==p.id)
    const source=project(from?.project)
    const cross=Boolean(source&&source.owner!==p.owner&&live(source)?.content.links.includes(p.slug))
    put('event',{id:uid(),kind:cmd,createdAt:time,owner:me.id,project:p.id,cross})
    return {}
  }
  function proposalTarget(p,value,viewer){
    const address=text(value,100)
    const destination=all('project').find(row=>row.slug===address)||project(address)
    requireThat(destination&&p.id!==destination.id&&live(destination)&&!blocked(viewer,destination.owner)&&!blocked(p.owner,destination.owner),'Offer a different, live Othernet destination.')
    return destination.slug
  }
  function post(me,b){
    const p=released(b.id,me.id)
    requireThat(live(p).content.comments,'Comments are closed.')
    const content={text:text(b.text,1000)}
    if(b.parent){
      const parent=review(b.parent)
      requireThat(parent&&isMessage(parent)&&parent.status==='approved'&&!parent.hidden&&parent.project===p.id&&
        !parent.content.parent&&!blocked(parent.owner,me.id),'Reply to an available top-level message.')
      content.parent=parent.id
    }
    const type=b.suggestion===true?'suggestion':'comment'
    if(type==='suggestion')requireThat(!content.parent,'Suggestions start a new conversation.')
    if(b.destination){
      requireThat(type==='suggestion','Offer a destination as a suggestion.')
      content.destination=proposalTarget(p,b.destination,me.id)
    }
    return {id:queue(me,type,content,p).id}
  }
  function route(cmd,b,key){
    const me=session(key,true)
    if(cmd==='state')return state(me)
    if(cmd==='register'||cmd==='login')return authenticate(cmd,b)
    if(cmd==='logout'){
      if(typeof key==='string')revokeSession(hash(key))
      return {}
    }
    if(cmd==='report')return report(me,b)
    if(cmd==='screen'){
      const prompt=text(b.text,23000)
      if(personal&&!publicWeb&&['question','page','studio'].includes(b.purpose)){
        requireThat(!containsCredential(prompt),'Othernet found a possible credential. Remove the key, password or token before sending this prompt.')
        return {flags:[]}
      }
      const flags=flagsFor(prompt)
      requireThat(!flags.some(f=>!f.startsWith('Review')),'This prompt needs changes. '+flags.join('. '))
      return {flags}
    }
    if(['release','visit','impression'].includes(cmd))return record(me,cmd,b)
    requireThat(me,'Sign in to continue.')
    if(cmd==='appeal'){
      const original=review(b.target)
      requireThat(original?.owner===me.id&&['changes','rejected','quarantined'].includes(original.status)&&
        !['report','appeal'].includes(original.type)&&original.decidedAt>now()-14*day,'This decision is not open to appeal.')
      requireThat(!all('review').some(i=>i.type==='appeal'&&i.content.target===original.id),'An appeal has already been filed.')
      return {id:insertItem(me,'appeal',{target:b.target,text:text(b.text,1000)},project(original.project)||{}).id}
    }
    if(cmd==='read'){
      for(const n of all('notice'))if(n.owner===me.id&&!n.read)update('notice',n,{read:true})
      return {}
    }
    requireThat(me.status==='active','Your account is restricted. See your inbox to appeal.')
    switch(cmd){
      case 'save':return save(me,b)
      case 'importProject':return importProject(me,b)
      case 'submit':return submit(me,b)
      case 'withdraw':{
        const p=project(b.id)
        requireThat(p?.owner===me.id&&!p.quarantined,'Only the maker may withdraw an unrestricted project.')
        if(p.live){
          update('review',review(p.live),{status:'withdrawn'})
          update('project',p,{withdrawn:true,spotlight:'',until:0})
          notifyBacklinks(p)
        }
        for(const r of all('review').filter(r=>r.type==='release'&&r.project===p.id&&r.status==='pending'))
          update('review',r,{status:'withdrawn'})
        audit(me,'withdraw',p.id)
        break
      }
      case 'poll':return castBallot(me,b)
      case 'progress':{
        const p=released(b.id,me.id)
        requireThat(b.release===p.live,'Reload the latest release.')
        requireThat(b.data!==undefined&&JSON.stringify(b.data).length<=8192,'Progress is too large to save.')
        const id=JSON.stringify([me.id,p.id])
        if(b.data===null)remove.run('progress',id)
        else put('progress',{id,owner:me.id,project:p.id,release:p.live,data:b.data})
        break
      }
      case 'nominate':{
        const p=released(b.id,me.id)
        requireThat(p.owner===me.id&&live(p).content.promote,'Only the maker may nominate eligible projects.')
        requireThat(!all('review').some(i=>i.type==='nomination'&&i.release===p.live),'This release already has a nomination.')
        return {id:queue(me,'nomination',{text:text(b.text,240)},p).id}
      }
      case 'profile':{
        requireThat(!all('review').some(i=>i.type==='profile'&&i.owner===me.id&&i.status==='pending'),'Your previous edit is awaiting review.')
        return {id:queue(me,'profile',{text:text(b.text,280,false)}).id}
      }
      case 'notify':
        requireThat(typeof b.enabled==='boolean')
        update('user',me,{notify:b.enabled})
        break
      case 'comment':return post(me,b)
      case 'bookmark':
      case 'react':{
        const p=released(b.id,me.id)
        const on=interaction(me.id,p.id,cmd)
        return {on}
      }
      case 'follow':
      case 'block':
      case 'mute':{
        const target=user(b.id)
        requireThat(target&&target.id!==me.id,'Choose another creator.')
        if(cmd==='follow')requireThat(target.status==='active'&&!blocked(me.id,target.id),'Following is disabled.')
        const on=interaction(me.id,target.id,cmd)
        if(cmd==='block'&&on){
          interaction(me.id,target.id,'follow',false)
          interaction(target.id,me.id,'follow',false)
        }
        if(cmd==='follow'&&on)notice(target.id,'@'+me.handle+' followed you.','',me.id)
        return {on}
      }
      case 'vote':
      case 'accept':
      case 'hide':{
        const i=review(b.id)
        requireThat(isMessage(i)&&i.status==='approved'&&!i.hidden,'This message is unavailable.')
        const p=released(i.project,me.id)
        if(cmd!=='hide'){
          requireThat(i.type==='suggestion'&&!blocked(i.owner,me.id)&&!i.shipped,'Choose an available suggestion.')
          if(cmd==='vote')return {on:interaction(me.id,i.id,'vote')}
        }
        requireThat(p.owner===me.id,'Only the maker can do that.')
        if(cmd==='hide'){
          update('review',i,{hidden:true});audit(me,'hide',i.id)
        }else{
          requireThat(!i.accepted,'This suggestion was already accepted.')
          if(i.content.destination){
            const slug=proposalTarget(p,i.content.destination,i.owner)
            const {draft,checkpoints}=withDraft(p)
            const links=unique([...draft.links,slug])
            requireThat(links.length<=12,'Your draft already contains 12 links. Make space first.')
            const before={id:uid(),draft,createdAt:now()}
            update('project',p,{draft:{...draft,links},rev:p.rev+1,updatedAt:now(),checkpoints:[before,...checkpoints].slice(0,12)})
          }
          update('review',i,{accepted:true})
          notice(i.owner,'Your suggestion was accepted for a future release.',p.id,me.id)
        }
        break
      }
      default:return moderation(me,cmd,b)
    }
    return {}
  }
  return {
    keyVault,
    get bootstrapCode(){return config().setup?bootstrapCode:undefined},
    renewSession,
    countOtherSessions,
    forgetDeviceKeys,
    disconnectOtherSessions,
    // Resolve permissions on every model request, including after a suspension.
    actor(key){
      const person=session(key)
      if(!person)return null
      const {id,handle,role,status}=person
      return {id,handle,role,status}
    },
    close(){db.close()},
    async action(cmd,b={},key){
      requireThat(b&&typeof b==='object'&&!Array.isArray(b),'Request body must be an object.')
      return transaction(()=>({ok:true,...route(cmd,b,key)}))
    }
  }
}
