// Small, original destination posters. All shapes and labels are authored locally.
const r=(x,y,w,h,f,s=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+s+'" fill="'+f+'"/>'
const d=(x,y,n,f)=>'<circle cx="'+x+'" cy="'+y+'" r="'+n+'" fill="'+f+'"/>'
const p=(path,f)=>'<path d="'+path+'" fill="'+f+'"/>'
const g=(transform,s)=>'<g transform="'+transform+'">'+s+'</g>'
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const svg=(vb,s)=>'<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+s+'</svg>'
const star=(x,y,size,c='#fff7cf')=>g('translate('+x+' '+y+') scale('+size+')',p('M0-10Q0 0 8 0Q0 0 0 10Q0 0-8 0Q0 0 0-10',c))
const stars=(w,h)=>repeat(58,i=>d((i*619.2)%w,4+((i+3)*39.16)%h,i%3*.38+.42,'#fffbd6'))+repeat(10,i=>star(36+((i+2)*167.4)%w,15+(i*63.3)%(h-10),.28+.075*(i%5)))
const dark='#101944',cream='#fff0bf',yellow='#ffcf62',white='#fff9ec'
let serial=0
const gradient=(id,colors)=>'<defs><linearGradient id="'+id+'" x2="0" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient></defs>'
function ferry(){
 const id='bay'+(++serial)
 const hill=(base,clr,size)=>p('M0 380V'+base+repeat(55,i=>'l20 '+Math.floor(size*Math.sin(i*2.1+2)+size*.76*Math.sin(i*.81)))+'V400Z',clr)
 const fir=(x,y,s)=>g('translate('+x+' '+y+') scale('+s+')',p('M0 0l-11 23h4l-8 11h5l-9 13H19l-9-13h5L7 23h4Z','#111d49'))
 const boat=g('translate(625 254)',p('M-114 0H87L116-13L91 17Q86 22 61 22H-89Z','#101d4b')+
  r(-87,-15,171,15,'#f08555')+r(-77,-38,156,24,cream)+r(-85,-42,169,6,dark)+r(-47,-65,92,23,'#fff5df')+
  r(-52,-68,100,5,dark)+r(-25,-84,18,16,dark)+r(-25,-84,18,5,'#f26753')+r(8,-106,2,40,dark)+p('M10-105l-22 5 22 4','#ffb452')+
  repeat(8,i=>r(i*19-72,-33,13,15,i%3===0?'#d57149':'#273466',1))+repeat(5,i=>r(i*16-38,-60,11,13,'#465393',1))+
  repeat(7,i=>d(-68+23*i,9,2.6,yellow))+r(-90,-44,5,32,dark)+r(85,-45,4,35,dark)+r(-105,-6,195,3,dark))
 return svg('0 0 1000 360',gradient(id,['#141e64','#4949a8','#eb95a5','#ffce95'])+r(0,0,1000,246,'url(#'+id+')')+stars(1000,160)+
  d(756,123,98,'#ffffff0f')+d(756,123,88,'#fffad611')+d(756,123,76,'#ffe9a7')+
  p('M540 89h139l-18-7h-33l-22-7h-26z M684 118h126l-16 5H676z M790 139h107l-15-6h-42l-13-7z','#ffe0c59e')+
  hill(170,'#6b62ad',14)+hill(191,'#4a458e',10)+p('M0 213l75-27 85-12 106 45 91 14 64-27 54-3 180 46 93-16 121-57 131 4v80H0Z','#313978')+
  r(0,232,1000,128,'#293477')+r(0,233,1000,29,'#40469b')+
  repeat(106,i=>r((i*191.44)%1000,234+(i*17.04)%134,3+(i*113.8)%35,1.8,i%2?'#5664bf':'#7985dc'))+
  repeat(28,i=>r(683+Math.sin(i*55)*41+Math.cos(i*4.5)*32,234+i*4.7,10+i%5*9,2+i%2,i%3?'#f8ad91':'#fae18c'))+
  p('M750 249l41-18 59-11 23-25 38-6 50-22 39-2v113l-220-18z','#172558')+
  g('translate(899 118)',p('M0 2L-100 15l-48 20L0 5Z','#ffe5ac88')+p('M-7 5h14l7 77h-30z',cream)+p('M-9 23h18l2 15h-23zM-13 56h25l1 13h-28z','#eb775b')+r(-12,-5,24,15,dark)+r(-9,-3,18,10,yellow)+r(-15,8,30,3,dark)+p('M-14-5L0-16 14-5Z',dark)+r(-2,45,5,6,dark))+
  repeat(9,i=>fir(949+i*9,132+Math.sin(i*7)*20,.8+(i%3)*.48))+
  repeat(7,i=>r(420+(i*31)%175,271+(i*7)%27,38+20*(i%2),3,'#8392db'))+boat+
  p('M0 169L66 128l78 27 143 95 66 20 80 57 75 33H0ZM776 360l73-35 83-10 29-20 39-9v74z','#111c4d')+
  repeat(12,i=>fir(945+i*8,280-((i*41)%70),.9+i%3*.48))+repeat(12,i=>fir(305+i*10,190+i*8,2.2-i*.1)))
}
const palettes={
 orbit:['#201656','#f185aa'], garden:['#83d9ca','#ecf7b3'],radio:['#ef7e7b','#ffcf91'],puzzle:['#fda83f','#fee785'],museum:['#91beff','#ffe4a1'],arcade:['#1f42a6','#59cdea'],zine:['#f24a36','#ff9568'],story:['#191d50','#944978'],canyon:['#f37968','#ffe490'],tide:['#83d7f1','#fff8c2'],atlas:['#79cbd7','#c3eff1']
}
function poster(name){
 if(name==='ferry')return ferry()
 const id='pr'+(++serial)
 const [start,end]=palettes[name]||palettes.atlas
 let art=gradient(id,[start,end])+r(0,0,400,244,'url(#'+id+')')
 const leaf=(a,c)=>g('rotate('+a+')',p('M0 0Q-41-61 0-94Q42-62 0 0',c)+r(-1,-73,2,76,'#143e4f'))
 if(name==='garden'){
   art+=d(309,42,36,'#ffee97')+p('M0 143Q86 49 219 132T400 104V244H0Z','#50ae78')
   for(const [x,y,n,col] of [[29,215,1.25,'#186a54'],[125,225,1.85,'#174f48'],[310,215,1.45,'#185449'],[376,212,1.7,'#107655']]){
    art+=g('translate('+x+' '+y+') scale('+n+')',leaf(-32,col)+leaf(14,col)+leaf(47,col))
   }
   art+=p('M119 242L155 138L170 83H240L275 242Z','#123e44')+g('translate(201 111)',repeat(9,i=>g('rotate('+i*40+')','<ellipse cy="-36" rx="20" ry="34" fill="#fff4d8"/>'))+d(0,0,31,'#ffb320')+d(0,0,14,'#c55e19'))+
    repeat(4,i=>g('translate('+(10+i*123)+' 259) rotate(-26)',leaf(0,'#50bb64')))
 }else if(name==='radio'){
  art+=repeat(7,i=>'<circle cx="200" cy="122" r="'+(100+i*16)+'" stroke="#ffe2a3" stroke-width="3" fill="none"/>')
  art+=g('rotate(-10 200 122)',r(78,56,254,151,dark,14)+r(73,49,254,150,cream,11)+r(85,59,230,128,'#ed6044',6)+r(85,80,230,39,'#ffbf51')+r(85,120,230,22,'#ffdd73')+r(103,90,194,47,dark,23)+r(150,100,100,27,'#444870',4)+repeat(2,i=>g('translate('+(130+140*i)+' 114)',d(0,0,18,cream)+repeat(6,j=>g('rotate('+j*60+')',r(-3,-14,6,10,dark)))+d(0,0,8,dark)))+p('M123 199l13-38h128l14 38',dark)+r(147,67,104,4,white))
 }else if(name==='orbit'){
  art+=stars(400,237)+d(79,69,19,'#ffc861')+d(328,176,14,'#8047af')+g('rotate(-19 208 123)',d(210,123,79,'#ffb679')+p('M133 108q68 22 154 0l2 19q-68 31-158 0M143 165q71 25 139-8q-18 40-68 45q-52 0-71-37','#eb766a')+
   '<ellipse cx="210" cy="123" rx="152" ry="22" fill="none" stroke="#ffe788" stroke-width="12"/>'+p('M131 123a79 79 0 0 1 158 0q-74 15-158 0','#ffb778')+p('M142 82q73 32 136 3l7 12q-65 30-151 1','#ec8062'))+star(318,64,1.7)+star(102,187,1)
 }else if(name==='puzzle'){
  art+=repeat(4,i=>g('translate('+(40+86*i)+' '+(i%2?144:91)+') rotate('+(i%2?9:-11)+')',r(-28,-48,75,109,dark,9)+r(-32,-51,75,109,white,9)+d(-4,10,22,i===0||i===3?'#f36146':'#8a5be6')+d(15,10,22,i===0||i===3?'#fd684b':'#9150bb')+p('M5-9q0-24 21-22Q25-9 5-9','#317948')+r(2,-22,4,17,'#70442e')+d(-10,4,4,white)))
 }else if(name==='canyon'||name==='tide'||name==='story'){
  const night=name==='story',water=name==='tide'
  if(night)art+=stars(400,128)
  art+=d(246,85,52,night?'#ffedbb':'#ffeb99')
  art+=water? p('M0 119H400V244H0Z','#2887b3')+repeat(8,i=>p('M0 '+(118+i*18)+'q40-20 80 0t80 0t80 0t80 0t80 0v32H0Z',['#52cede','#87efe3','#1c98bd','#326cb5'][i%4]))+p('M198 148H295L278 161H212Z M242 144V60l-48 84','#153975')+p('M248 144V68L290 144',white):
   p('M0 129h34l27-36h54l28 47 48 6 28 14 26-23 37-7 16-71h50l14 41 38 16v128H0Z',night?'#503571':'#dc6845')+
   p('M0 34h63l13 96 44 33 22 31 90 10 92-39 47-88h29v167H0Z',night?'#291c54':'#ac3b39')+p('M0 170Q200 228 400 133V244H0Z',night?dark:'#703348')
  if(night)art+=g('translate(36 151) rotate(-4)',repeat(3,i=>g('translate('+i*93+' 0)',r(0,0,88,47,dark,4)+r(-2,-4,92,5,'#f2825c')+repeat(5,j=>r(5+j*16,7,12,19,'#ffcf77',1))+d(13,46,7,dark)+d(73,46,7,dark)))+p('M-32 53H382V60H-32Z',dark))
  else if(!water)art+=g('translate(172 156)',p('M-24-28L-7-17H8L25-28V17H-24Z',dark)+d(-12,0,4,yellow)+d(11,0,4,yellow)+r(-20,12,41,47,dark,13))
 }else if(name==='museum'){
   art+=d(106,63,39,'#ffe786')+p('M0 186L105 123L296 166L400 102V244H0Z','#568683')+p('M74 93L200 24L325 93Z','#254a85')+p('M110 85L200 38L290 85Z','#6092cd')+r(87,96,227,90,'#224267')+r(68,90,264,12,cream)+repeat(6,i=>r(86+42*i,100,18,90,white)+r(82+42*i,104,26,7,cream))+repeat(3,i=>r(73-12*i,183+i*12,254+24*i,10,white))+d(201,66,13,cream)
 }else if(name==='zine'){
   art+=g('rotate(-9 198 112)',r(83,40,233,184,dark,2)+r(72,33,121,174,cream)+r(193,33,120,174,white)+r(183,33,12,174,'#f6d5a2')+r(83,45,90,93,'#f5734a')+d(129,87,32,'#ffda55')+repeat(6,i=>g('rotate('+60*i+' 252 145)',d(252,118,19,'#396c4d')))+d(252,145,18,yellow)+repeat(4,i=>r(85,152+i*10,81,4,dark)+r(207,50+i*9,89,4,dark)))
 }else if(name==='arcade'){
   art+=stars(400,240)+g('translate(200 120) rotate(9)',repeat(4,i=>g('rotate('+90*i+')',r(-67,-81,58,58,['#ff8784','#ffe779','#ad98ff','#a0efde'][i],12)+star(-38,-52,1.5,dark)))+d(0,0,24,dark)+d(0,0,14,cream))
 }else{
   art+=p('M0 9l142 9 64 66-35 70-98 9-32 66H0Z M400 45L258 19l-25 110 21 76-108 39h254Z','#9ebb6e')+
     '<path d="M-4 65Q92 210 201 121T408 173" fill="none" stroke="#fff6ce" stroke-dasharray="8 7" stroke-width="5"/>'+
     repeat(3,i=>g('translate('+(72+i*128)+' '+[80,132,56][i]+')',p('M0 44Q-46-6-18-22Q0-34 18-22Q46-6 0 44','#ed5143')+d(0,-4,13,cream)))
 }
 return svg('0 0 400 244',art)
}
export const cover=poster
