// Fictional names never become fetch targets. URL is used only for normalization.
const scheme=/^[a-z][a-z0-9+.-]*:/i
const bare=/^[^/?#\s]+\.[^/?#\s]+(?:[/?#]|$)/u
const file=/\.(?:html?|shtml|php|asp[x]?|jsp|txt|md|pdf|json|css|js|xml|svg|webp|jpg|png)(?:[?#]|$)/i
const sensitive=/^(?:access_token|id_token|refresh_token|token|password|secret|api[_-]?key|authorization|session|code_verifier)$/i
export function parseAddress(input,base=''){
 if(typeof input!=='string')return null
 const s=input.trim()
 if(!s||s.length>2000||s[0]==='#'||/[\s\\<>"\x00-\x1f\x7f]/.test(s)||scheme.test(s)&&!/^https?:\/\//i.test(s))return null
 let raw=s
 if(s.startsWith('//'))raw='https:'+s
 else if(!scheme.test(s)&&bare.test(s)&&!(base&&file.test(s)))raw='https://'+s
 else if(!base&&!scheme.test(s))return null
 let dest
 try{dest=new URL(raw,base||undefined)}catch{return null}
 const host=dest.hostname.toLowerCase().replace(/\.$/,'')
 if(!['http:','https:'].includes(dest.protocol)||dest.username||dest.password||dest.port||!host||host.length>253||
  !host.split('.').every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))||
  /^[0-9.]+$/.test(host)||[...dest.searchParams.keys()].some(k=>sensitive.test(k)))return null
 const echo=/^([a-z0-9]+(?:-[a-z0-9]+)*)\.echo$/.exec(host)?.[1]
 const path=dest.pathname,search=dest.search
 const url='https://'+host+path+search
 if(url.length>2000)return null
 const title=host.replace(/^www\./,'')+(path==='/'?'':path)
 const slug=title.replace(/\.echo(?=\/|$)/,'').replace(/[^a-z0-9]+/gi,'-').toLowerCase().slice(0,48).replace(/-+$/,'')||'new-site'
 return {url,slug,host,echo:echo?.length<=48?echo:'',path,search,display:host+(path==='/'?'':path)+search}
}

export function addressFor(draft){
 return parseAddress(draft.address||draft.slug+'.echo')
}
// Use the generated title slug, never the raw search or a public .echo name.
// Reserve the entire host so a new site's paths cannot reopen another site.
export function topicAddress(slug,visits){
 const taken=new Set(visits.map(item=>item.address&&parseAddress(item.address)?.host))
 let name=slug
 for(let i=2;taken.has(name+'.guide');i++)name=slug+'-'+i
 return parseAddress(name+'.guide')
}
export function findDestination(address,visits){
 if(!address)return
 const exact=visits.find(p=>p.address===address.url&&!p.release)
 if(exact)return exact
 if(!address.echo||address.search)return
 const root=visits.find(p=>p.slug===address.echo)
 if(!root)return
 if(address.path==='/')return root
 if(root.sourceCode||root.hasSource||!root.pages?.length||!root.url.startsWith('/p/'))return
 const name=address.path.slice(1).toLowerCase()
 const i=root.pages.findIndex(p=>p.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')===name)
 if(i>=0)return {...root,url:root.url+'/'+(i+1)}
}
