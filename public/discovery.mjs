const rank=['score','score7','score30']
const day=86400000
const prompts=[
 'Build a place that only opens at midnight.',
 'Make a walking map of a city built inside a tree.',
 'Create a puzzle game about postcards from the moon.',
 'Make a radio station for the last ferry home.',
 'Write a branching story about a cat who inherits a hotel.',
 'Make an arcade game about catching lost stars.',
 'Create a zine about the things found under a boardwalk.',
 'Build a museum of inventions that almost worked.'
]
export const weekly=(now=Date.now())=>prompts[Math.abs(Math.floor((now-Date.UTC(2026,11,7))/(7*day)))%prompts.length]
const seedOrder=['orbit','garden','radio','puzzle','museum','canyon','zine','story','atlas','arcade','tide','ferry']
const byMaker=(list,limit=Infinity)=>{
 const picked=[],seen=new Set()
 for(const p of list)if(!seen.has(p.owner)&&picked.length<limit){seen.add(p.owner);picked.push(p)}
 return picked
}
export function catalog(projects,window=0){
 const regular=projects.filter(p=>p.promote)
 const staff=regular.filter(p=>p.seed).sort((a,b)=>seedOrder.indexOf(a.cover)-seedOrder.indexOf(b.cover))
 const featured=regular.find(p=>p.spotlight)||regular.find(p=>p.seed&&p.cover==='ferry')||staff[0]||regular[0]
 const key=rank[window]||'score'
 const favorites=byMaker(regular.filter(p=>p.stats[key]>0).sort((a,b)=>b.stats[key]-a.stats[key]||a.stats.impressions-b.stats.impressions),4)
 return {regular,featured,staff,favorites}
}
export function firstPlaces(regular,limit=4,now=Date.now()){
 const eligible=regular.filter(p=>!p.seed&&!p.spotlight&&p.publishedAt>=now-7*day).sort((a,b)=>a.stats.impressions-b.stats.impressions||a.publishedAt-b.publishedAt)
 const first=eligible.filter(p=>regular.every(other=>other===p||other.owner!==p.owner||other.publishedAt>=p.publishedAt))
 return byMaker([...byMaker(first,Math.ceil(limit/2)),...eligible],limit)
}
export function chooseTrail(items,n=0){
 const paths=[]
 for(const a of items)for(const b of items.filter(b=>b.id!==a.id&&a.links.includes(b.slug))){
   const c=items.find(c=>a.id!==c.id&&b.id!==c.id&&b.links.includes(c.slug)&&(a.owner!==b.owner||c.owner!==b.owner))
   if(c)paths.push([a,b,c])
 }
 if(!paths.length)return items.slice(0,3)
 paths.sort((a,b)=>Number(b[0].slug==='after-hours')-Number(a[0].slug==='after-hours'))
 return paths[n%paths.length]
}
export function matchSearch(projects,people,term='',filter='all'){
 const q=term.trim().toLowerCase(),words=q.replace(/^@/,'').split(/[^a-z0-9]+/).filter(Boolean)
 if(/\.echo(?:\/|$)/.test(q)){
   const [address,path]=q.split('/')
   const p=projects.find(p=>p.slug+'.echo'===address)
   const index=p&&path?p.pages.findIndex((pg,i)=>String(i+1)===path||pg.title.toLowerCase().replace(/[^a-z0-9]+/g,'-')===path):0
   const ok=p&&index>=0&&filter!=='people'&&(!['sites','games'].includes(filter)||p.type+'s'===filter)
   return {found:ok?[p]:[],hits:ok?[{p,index,score:100}]:[],users:[]}
 }
 const users=['all','people'].includes(filter)?people.filter(u=>(q||filter==='people')&&u.handle.toLowerCase().includes(q.replace(/^@/,''))):[]
 const order=[]
 for(const p of projects){
   if(filter==='people'||filter==='sites'&&p.type!=='site'||filter==='games'&&p.type!=='game')continue
   const title=p.title.toLowerCase(),full=[title,p.slug+'.echo','@'+p.handle,...p.tags,p.description].join(' ').toLowerCase()
   const index=p.pages.findIndex(pg=>(pg.title+' '+pg.body).toLowerCase().includes(q))
   const score=(title===q||q===p.slug+'.echo'?100:0)+(full.includes(q)?35:0)+(index>=0?8:0)+words.filter(t=>t.length>2&&full.includes(t)).length
   if(score)order.push({p,index,score})
 }
 order.sort((a,b)=>filter==='new'?b.p.publishedAt-a.p.publishedAt:b.score-a.score)
 return {found:order.map(v=>v.p),users,hits:order}
}
