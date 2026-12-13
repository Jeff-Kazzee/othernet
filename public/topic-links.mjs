import {parseAddress} from './addresses.mjs'
import {sourceLimit} from './studio-schema.mjs'

// Inspect static links as text. Only the sandbox should parse generated HTML.
const markup=/<!--[\s\S]*?(?:-->|$)|<(script|style|title|textarea|template|noscript)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)|<[a-z][\w:-]*(?:"[^"]*"|'[^']*'|[^"'<>])*>|<\/(?:body|html)\s*>/gi
function destination(tag,base){
 let href
 for(const [,name,double,single,bare] of tag.matchAll(/\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)){
  const value=double??single??bare??''
  switch(name.toLowerCase()){
   case 'hidden':case 'inert':return
   case 'style':if(/(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(value))return;break
   case 'href':href??=value;break
  }
 }
 return parseAddress(href,base)
}

export function ensureTopicLinks(sourceCode,address){
 if(!address)return sourceCode
 const paths=new Set()
 let end
 let needsHome=address.path!=='/'||!!address.search
 for(const match of sourceCode.matchAll(markup)){
  const tag=match[0]
  if(/^<\//.test(tag)){end=match.index;break}
  if(!/^<a\s/i.test(tag)||/^\s*<\/a\s*>/i.test(sourceCode.slice(match.index+tag.length)))continue
  const target=destination(tag,address.url)
  if(!target||target.host!==address.host)continue
  if(target.path==='/'&&!target.search)needsHome=false
  if(target.path!=='/'&&target.path!==address.path)paths.add(target.path)
 }
 if(end===undefined||(!needsHome&&paths.size>=3))return sourceCode

 const links=needsHome?[['/','Home']]:[]
 // Only simple paths can contribute to a nested route. Never embed a
 // query, prompt, URL parameter or arbitrary model text in new markup.
 const parent=/^\/[a-z0-9_/-]{0,240}$/i.test(address.path)?address.path.replace(/\/$/,''):''
 for(const [slug,label] of [['background','Background'],['questions','Common questions'],['glossary','Glossary'],['examples','Examples']]){
  if(paths.size>=3)break
  const path=parent+'/'+slug
  if(path===address.path||paths.has(path))continue
  links.push([path,label])
  paths.add(path)
 }
 const style='display:flex;position:static;flex-wrap:wrap;justify-content:center;gap:1rem;padding:1.25rem;background:#f3f5fa;color:#273768;font:600 15px/1.5 system-ui'
 for(const styled of [true,false]){
  const nav='<nav aria-label="Explore this site"'+(styled?' style="'+style+'"':'')+'>'+
   links.map(([path,label])=>'<a href="'+path+'"'+(styled?' style="color:inherit;text-decoration:underline;text-underline-offset:4px"':'')+'>'+label+'</a>').join(' ')+'</nav>'
  if(sourceCode.length+nav.length<=sourceLimit)return sourceCode.slice(0,end)+nav+sourceCode.slice(end)
 }
 return sourceCode
}
