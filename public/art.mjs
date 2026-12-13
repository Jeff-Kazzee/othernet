const paths={
 explore:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M16.5 7.5l-3 6-6 3 3-6z',
 users:'M14 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1m10-13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 5 5v1',
 star:'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z',
 history:'M3 4v6h6M3 10a9 9 0 1 1 1.5 7M12 7v5l3 2',
 models:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2m0 3h.01',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 ask:'M21 11.5a9 8.5 0 0 1-12 8L3 21l1.8-4.5A9 8.5 0 1 1 21 11.5zM8 11.5h.1m3.9 0h.1m3.9 0h.1',
 change:'M4 21l-2-2L15 6l3 3zM12 9l3 3M6 2v5M3.5 4.5h5M19 14v6M16 17h6M20 1v4M18 3h4',
 arrow:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',
 rewind:'M4 6v12M19 5 8 12l11 7z', play:'M6 4l13 8-13 8z',pause:'M7 5v14m10-14v14',
 skip:'M20 6v12M5 5l11 7-11 7z',down:'M6 9l6 6 6-6', close:'M6 6l12 12M18 6 6 18',
 more:'M5 12h.01M12 12h.01M19 12h.01', plus:'M5 12h14M12 5v14',
 chain:'M8 14l8-8m-6 1 2-2a5 5 0 1 1 7 7l-2 2m-3 3-2 2a5 5 0 1 1-7-7l2-2',
 wave:'M2 10v4m4-7v10m4-14v18m4-13v8m4-10v12m4-8v4',
 tick:'M4 12l5 5L20 6',send:'M3 10 21 3l-7 18-3-8zM11 13 21 3',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 book:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 0-4-2-9 0zM12 6v13',
 fork:'M6 4v12M6 14q12 0 12-7M9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12-15a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
}
export function icon(k,filled=false){
 return '<svg aria-hidden="true" class="ic" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='more'?3.7:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
}
const pic=(box,body)=>'<svg aria-hidden="true" viewBox="0 0 '+box+'" preserveAspectRatio="xMidYMid slice">'+body+'</svg>'
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
// Coastal relief in three planes, from the headland to the quay.
export function harbor(time){
 const hour=((time/60)%24+24)%24
 const night=hour<5||hour>=20,day=hour>=8&&hour<17
 const [sky,haze,water,light]=night?['#18205c','#bb9ddc','#514c9e','#ffe5a1']:day?['#3275ac','#a4dbd7','#297994','#fff3b5']:['#6f568f','#ffab79','#975d87','#fff6c2']
 return pic('360 206',`
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${haze}"/></linearGradient></defs>
 <path fill="url(#sky)" d="M0 0h360v155H0z"/>
 ${night?times(63,i=>'<circle cx="'+(i*53%362)+'" cy="'+((i*71+i*i)%115)+'" r="'+(.4+i%4*.18)+'" fill="#fff" opacity=".72"/>'):''}
 <circle cx="276" cy="50" r="19" fill="${light}"/>
 <path d="M0 122l33-5 32 6 44-12 49 15 29-7 20 4 30-8 33-3 58 22 32-8v28H0z" fill="#6d639b" opacity=".7"/>
 <path d="M0 133l40-22 31 7 15 11 40 7 40-2 15 7 40 4h139v66H0" fill="${water}"/>
 <path fill="#30376e" d="M0 105l20 4 21-7 20 10 20 5 18 14 30 5 7 6H0z"/>
 <g stroke="${light}" opacity=".7">${times(16,i=>'<path d="M'+(274-i*.96+Math.sin(i*8)*5)+' '+(147+3*i)+'h'+(3+(i*17%23))+'"/>')}</g>
 <g stroke="#bfb9f8" opacity=".38">${times(28,i=>'<path d="M'+(i*37%358)+' '+(150+i*11%56)+'h'+(5+(i*13%31))+'"/>')}</g>
 <path fill="#1b2355" d="M0 147l54-10 45 14 30 8 26-1 35 12 14 11H0zM360 106l-30 18-17 7-25 2-15 8-54 8-3 4h144z"/>
 <path fill="#ffe4ac" opacity=".26" d="M307 99 155 82l-2 24z"/>
 <path fill="#ffe7c9" d="m303 104-4 30h14l-4-30z"/>
 <path fill="#dd6453" d="m302 113-1 7h10l-1-7z"/>
 <path stroke="#101740" stroke-width="2" fill="#ffd878" d="M302 95h8v9h-8zM299 104h14M300 95l6-5 6 5z"/>
 <g fill="#111a40">${times(13,i=>{
 const x=i*12, y=123+i*3-i*47%16
 return '<path d="M'+x+' '+y+'l8-6 8 6v25h-16z"/><path fill="'+light+'" d="M'+(x+4)+' '+(y+5)+'h3v5h-3zm6 0h2v5h-2z"/>'
 })}</g>
 <path d="M20 122 31 57l10 73M27 85h8M24 100h14M31 44v25M25 63h12M25 75h12" stroke="#111a40" fill="none" stroke-width="1.7"/>
 <circle cx="31" cy="43" r="2.3" fill="#ff9167"/>
 <path d="M0 156l54-5 67 16 64 5 38 22 39 12H0zM360 151l-24 17-19 24-51 14h94z" fill="#10183e"/>
 <path stroke="#0b1539" stroke-width="4" d="M350 140v66m-15-54v50m-9-33v38"/>
 <path d="M0 161q108-4 193 26l45 19H0" fill="#161d4c"/>
 </svg>`.replace('</svg>',''))
}
export function stamp(site){
 if(site==='forum')return pic('112 94',`
 <path fill="#b8b7fa" d="M0 0h112v94H0z"/><circle cx="81" cy="30" r="17" fill="#ffdf95"/>
 <path d="M0 56l24 2 14 8 18-2 25 10 31-11v31H0z" fill="#7776bf"/>
 <path d="M0 51l32 6 28 23 27 3 25-9v20H0z" fill="#212751"/>
 <g fill="none" stroke="#212751" stroke-width="2"><path d="M22 61l7-37 7 38m-11-9 9-7-8-6h7l-9 8 10 7M19 32a14 14 0 1 1 20 0M15 36a20 20 0 1 1 28 0M23 28a8 8 0 1 1 12 0"/></g>
 <circle cx="29" cy="22" r="3" fill="#212751"/><path fill="#212751" d="M38 51l6-4 8 5v23H38z"/><path fill="#ffd675" d="M42 54h3v4h-3zm5 0h3v4h-3z"/>`)
 if(site==='radio')return pic('112 94',`
 <path fill="#ff986e" d="M0 0h112v94H0z"/><g stroke="#591e29" stroke-width="2.5">${times(31,i=>{
 let h=2+17*Math.abs(Math.sin(i*.66)*Math.cos(1.35+i*.108))
 return '<path d="M'+(11+i*3)+' '+(28-h)+'v'+2*h+'"/>'
 })}</g><text font-family="Georgia,serif" font-style="italic" font-weight="bold" font-size="39" fill="#591e29" x="56" y="82" text-anchor="middle">88.3</text>`)
 if(site==='archive')return pic('112 94',`
 <path fill="#f7ce65" d="M0 0h112v94H0z"/><g transform="rotate(-13 56 47)">
 <rect x="12" y="21" width="88" height="55" rx="5" fill="#2b271e"/><rect x="17" y="25" width="78" height="37" rx="3" fill="#fff5d2"/>
 <path fill="#f7794e" d="M17 36h78v13H17z"/><rect x="25" y="40" width="62" height="18" rx="9" fill="#302b22"/>
 <circle cx="35" cy="49" r="6" fill="#ffdc75"/><circle cx="77" cy="49" r="6" fill="#ffdc75"/>
 <path stroke="#ae9675" stroke-width="5" d="M48 49h16"/><path fill="#938054" d="m31 73 4-8h41l5 8z"/><path stroke="#51432c" d="M25 32h60"/></g>`)
 return pic('112 94','<rect width="112" height="94" fill="#82d1c2"/><g fill="none" stroke="#115967" stroke-width="3">'+times(6,i=>'<ellipse cx="56" cy="47" rx="40" ry="14" transform="rotate('+i*30+' 56 47)"/>')+'</g>')
}
export function avatar(id){
 const n=[...id].reduce((a,c)=>a+c.charCodeAt(0),0)
 const bg=['#f4b3a6','#b7baf6','#fbd270','#8fd2c1','#bbdeef','#f0adcf'][n%6]
 const skin=['#ffdbb5','#bf7657','#e8ab7e','#754534'][(n>>1)%4]
 const hair=['#322647','#532c31','#ae4830','#1b3552'][(n>>2)%4]
 return pic('48 48',`<circle cx="24" cy="24" r="24" fill="${bg}"/><path d="M5 48a19 12 0 0 1 38 0" fill="${hair}"/>
 <rect x="10" y="6" width="28" height="${n%3?27:34}" rx="13" fill="${hair}"/><rect x="13" y="12" width="22" height="26" rx="10" fill="${skin}"/>
 <path d="${n%2?'M12 23q11-1 14-9l10 8-2-10-16-3z':'M12 19h24l-2-9H13z'}" fill="${hair}"/>
 <path d="M19 24v2m10-2v2m-8 5q3 2 6 0" stroke="#221934" fill="none" stroke-linecap="round" stroke-width="1.6"/>
 ${n%4?'':'<path d="M14 22h9v6h-9zm11 0h9v6h-9zm-2 1h2" stroke="#151836" fill="none"/>'}`)
}
