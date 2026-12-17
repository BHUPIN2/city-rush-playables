import {hubs,places,route,streetLength,turnName,sprint} from './nydrive.js'
import {nyMini,nyPick,drawManhattan} from './nyatlas.js'
import {km,dist} from './drive.js'
import {timeText} from './sim.js'
const $=id=>document.getElementById(id)
export function nyMap(drive,close){
 const from=$('nyFrom'),to=$('nyTo'),canvas=$('nyCanvas'),g=canvas.getContext('2d')
 for(let i=0;i<places.length;i++){
   for(let el of [from,to])el.add(new Option(places[i][0],i))
 }
 from.value='8';to.value='3'
 let live=null
 const draw=()=>{
  const a=+from.value,b=+to.value,path=route(hubs[a],hubs[b])
  $('nyDist').textContent=a===b?'Open drive':km(path.length)
  $('nyMetres').textContent=a===b?'No waypoint':Math.round(path.length).toLocaleString('en-US')+' m'
  $('nyVia').textContent=a===b?'':'via '+path.path[0].name
  drawManhattan(g,path.pts,a,b,live?.position)
 }
 from.onchange=to.onchange=draw
 canvas.onclick=ev=>{
   const r=canvas.getBoundingClientRect(),i=nyPick((ev.clientX-r.left)/r.width,(ev.clientY-r.top)/r.height)
   if(i>=0){(ev.shiftKey?to:from).value=i;draw()}
 }
 $('nySwap').onclick=()=>{const t=from.value;from.value=to.value;to.value=t;draw()}
 $('nyGo').onclick=()=>drive(+from.value,1,+to.value)
 $('nyBack').onclick=()=>close(live)
 return r=>{
  live=r
  $('nyBack').textContent=r?'←  Resume drive':'←  Main menu'
  $('nyGo').textContent=r?'TRAVEL TO START':'START DRIVING'
  $('nyInfo').textContent=km(streetLength)+' of streets　 /　 '+places.length+' destinations'
  if(r){
   let {x,z}=r.position
   const d=hubs.map(v=>Math.hypot(v.x-x,v.z-z))
   from.value=d.indexOf(Math.min(...d));to.value=r.goal
  }
  draw()
 }
}
export function nyHUD(r,map,ui,state,count){
 const race=r.race,e=r.edge,n=r.after,call=$('call')
 if(race){
  ui('place',r.place);ui('clock',timeText(r.time));ui('remain',dist(Math.max(0,sprint.length-r.d)).toUpperCase()+' LEFT')
  ui('area',r.d<495?'SoHo':r.d<1150?'Tribeca':r.d<1650?'City Hall':r.d<2230?'Financial District':'Bowling Green')
  $('travel').style.width=100*r.d/sprint.length+'%'
  ui('signal',state==='count'?Math.ceil(count):r.time<.75?'GO!':'')
  call.hidden=true
 }else{
  ui('signal','');ui('area',e.name);ui('trip',km(r.travel))
  const remain=e.length-r.s
  const arrived=r.arrived>r.time
  ui('via',arrived?'Arrived  /  '+places[r.goal][0]:r.target?places[r.goal][0]+'  ·  '+dist(remain+r.rest):'Lower Manhattan')
  ui('next',(r.picked?'✓  ':'')+(r.target===e.b?'Destination':turnName(e,n)+'  ·  '+n.name)+'  ·  '+dist(remain))
  const idx=e.options.indexOf(n)
  for(const [el,key,offset] of [['nyLeft','Q',-1],['nyRight','E',1]]){
    const option=e.options[idx+offset]
    $(el).disabled=!option
    ui(el,key+' · '+(option?turnName(e,option):offset===-1?'Left':'Right'))
  }
  $('reverse').hidden=!e.rev
  $('exit').hidden=true
  $('cruise').setAttribute('aria-pressed',String(r.cruise))
  ui('cruise',r.cruise?'H  ·  Cruise on':'H  ·  Cruise')
  call.hidden=r.travel>3||r.v>0||r.cruise
  if(!call.hidden){
   call.firstElementChild.style.display='none'
   call.lastElementChild.textContent='Drag to drive or press GAS'
  }
 }
 nyMini(map,r.trail,r.position,r.friendPose)
}
