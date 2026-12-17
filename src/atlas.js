import {wrap,stops,roads,loop,km,basis,closest,nextStop,dist} from './drive.js'
const $=id=>document.getElementById(id),gold='#ffca1b',white='#fffbed',dark='#101929',aqua='#6de1e3',pi=Math.PI
const xy=p=>[500+(p.x+161)*.087,500+p.z*.087]
const dots=stops.map(st=>xy(basis(0,st.at).p))
const paths=roads.map(a=>a.xy.map(xy))
const marked=[[0,0,-29],[3,-22,-2],[4,-19,20],[6,-22,0],[7,-26,26],[9,-21,34],[10,0,40],[11,24,21],[13,23,11],[14,27,-15],[16,23,3],[17,23,0],[18,23,0],[20,50,-42],[23,-29,-43],[24,-38,-10]]
function line(g,pts,color,w){
 g.beginPath();for(let p of pts)g.lineTo(...p)
 g.lineJoin='round';g.lineCap='round';g.lineWidth=w;g.strokeStyle=color;g.stroke()
}
function dot(g,[x,y],r,c,b=dark){
 g.beginPath();g.arc(x,y,r,0,2*pi);g.fillStyle=c;g.fill();g.strokeStyle=b;g.lineWidth=r*.35;g.stroke()
}
function marker(g,r){
 const f=basis(r.id,r.d),[x,y]=xy(f.p)
 g.save();g.translate(x,y);g.rotate(-f.yaw+(r.dir>0?0:pi))
 g.beginPath();g.moveTo(0,-39);g.lineTo(26,28);g.lineTo(0,18);g.lineTo(-26,28);g.closePath()
 g.lineWidth=10;g.strokeStyle=dark;g.stroke();g.fillStyle=gold;g.fill();g.restore()
}
export function mini(g,r){
 g.clearRect(0,0,480,338);g.save();g.translate(51,-10);g.scale(.377,.355)
 for(let j=1;j<paths.length;j++)line(g,paths[j],'#192339bb',23)
 for(let j=1;j<paths.length;j++)line(g,paths[j],j===r.id?aqua:'#abdadd',10)
 line(g,paths[0],dark,47);line(g,paths[0],white,23)
 for(let i of [0,4,6,7,9,11,13,16,18,20,24])dot(g,dots[i],14,white)
 dot(g,dots[r.goal],23,aqua)
 marker(g,r);g.restore()
}
export function makeAtlas(start,close){
 const from=$('from'),to=$('to'),canvas=$('city'),g=canvas.getContext('2d')
 let dir=1,live=null
 for(let s of [from,to])stops.forEach(({name},i)=>s.add(new Option(name,i)))
 to.value=4
 const paint=()=>{
  const a=+from.value,b=+to.value,center=stops[a],length=wrap((stops[b].at-center.at)*dir)||loop
  $('metres').textContent=Math.round(length).toLocaleString('en-US')+' m';$('leg').textContent=km(length);$('cw').setAttribute('aria-pressed',String(dir===-1));$('ccw').setAttribute('aria-pressed',String(dir===1))
  $('legName').textContent=a===b?'Full loop via '+stops[wrap(a+dir,26)].name:'Via '+stops[wrap(a+dir,26)].name
  if(wrap(a+dir,26)===b)$('legName').textContent='Next stop'
  g.clearRect(0,0,1000,1000)
  g.save()
  g.font='700 23px Barlow';g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#a3b6cc';g.fillText('N',919,78)
  g.fillStyle=gold;g.beginPath();g.moveTo(919,102);g.lineTo(937,148);g.lineTo(919,140);g.lineTo(901,148);g.fill()
  for(let i=1;i<paths.length;i++){
   line(g,paths[i],'#416779',9);line(g,paths[i],'#80b9cc',3)
   let pt=paths[i][Math.floor(paths[i].length*.54)]
   g.fillStyle='#b0d7dd';g.strokeStyle=dark;g.lineWidth=9
   g.strokeText(roads[i].name,...pt);g.fillText(roads[i].name,...pt)
  }
  line(g,paths[0],'#020919',24);line(g,paths[0],'#9caec2',13)
  const path=[dots[a]]
  for(let n=25;n<length;n+=25)path.push(xy(basis(0,center.at+n*dir).p))
  path.push(dots[b]);line(g,path,gold,16)
  dots.forEach((pt,i)=>dot(g,pt,i===a||i===b?17:9,i===a?gold:i===b?aqua:white))
  g.font='700 29px Barlow'
  for(let [i,dx,dy] of marked){
   const [x,y]=dots[i]
   g.fillStyle=i===a?gold:i===b?aqua:white
   g.textAlign=dx===0?'center':dx>0?'left':'right'
   g.lineWidth=8;g.strokeStyle=dark
   g.strokeText(stops[i].name,x+dx,y+dy);g.fillText(stops[i].name,x+dx,y+dy)
  }
  if(live)marker(g,live)
  g.restore()
 }
 canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect()
  const scores=dots.map(([x,y])=>Math.hypot(x-(e.clientX-box.left)*1000/box.width,y-(e.clientY-box.top)*1000/box.height))
  if(Math.min(...scores)<54){from.value=scores.indexOf(Math.min(...scores));paint()}
 }
 from.onchange=to.onchange=paint
 $('ccw').onclick=()=>{dir=1;paint()}
 $('cw').onclick=()=>{dir=-1;paint()}
 $('goDrive').onclick=()=>start(stops[+from.value].at,dir,+to.value)
 $('mapBack').onclick=()=>close(live)
 return function open(r){
   live=r
   if(r){
    from.value=stops.indexOf(closest(r.id?stops[roads[r.id].start].at:r.d))
    to.value=r.goal;dir=r.id?r.backDir:r.dir
   }
   $('mapBack').textContent=r?'←  Resume drive':'←  Main menu'
   $('goDrive').textContent=r?'TRAVEL TO START':'START DRIVING'
   paint()
 }
}
export function freeHUD(r,g,ui){
 const st=nextStop(r),city=roads[r.id],on=r.id!==0
 const gap=wrap((stops[r.goal].at-r.d)*r.dir)
 const h=!on&&gap<8&&r.travel>18
 if(h)r.arrived=r.time+4
 ui('trip',km(r.travel));ui('next',st.name+'  ·  '+dist(st.gap))
 ui('area',on?city.name:closest(r.d).name)
 ui('via',r.time<r.arrived?'Reached '+stops[r.goal].name:on?'City drive  /  '+city.name:'Ring Road  /  '+(r.dir===1?'Anticlockwise':'Clockwise'))
 ui('cruise',r.cruise?'H  ·  Cruise on':'H  ·  Cruise')
 $('cruise').setAttribute('aria-pressed',String(r.cruise))
 const j=r.exit()
 $('exit').hidden=!j
 if(j)ui('exit',r.entry?'Q  ·  Cancel turn':'Q  ·  Via '+j.name+' to '+j.target)
 $('call').hidden=r.travel>3||r.v>0||r.cruise
 if(!$('call').hidden){
  $('call').firstElementChild.style.display='none'
  $('call').lastElementChild.textContent='Drag to drive or press GAS'
 }
 mini(g,r)
}
