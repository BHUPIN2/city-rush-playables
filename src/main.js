import {chassis,animate,rubber} from './effects.js'
import {controls} from './controls.js'
const platform=window.cityPlatform
import {NewYork, sprint} from './nydrive.js'
import {makeNYWorld} from './nyworld.js'
import {nyMap,nyHUD} from './nyui.js'
import {Drive,km} from './drive.js'
import {makeValley} from './valley.js'
import {makeAtlas,freeHUD} from './atlas.js'
import {Career,makeGarage,money} from './garage.js'
import * as T from 'three'
import {V,angle,lerp,point,frame,place,turn,half,clamp,smooth,pi,length as L} from './road.js'
import {createCar,updateCar} from './vehicles.js'
import {makeWorld} from './world.js'
const $=id=>document.getElementById(id)
async function init(){
 await platform.loaded
 await platform.whenRunning()
 await Promise.all([document.fonts.load('700 20px Mukta','नेपाल'),document.fonts.load('italic 900 46px Racer'),document.fonts.load('700 20px Barlow')])
 await platform.whenRunning()
 const screen=$('screen'),gl=screen.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
 if(!gl)throw new Error('Please open this game in Chrome or Edge with hardware acceleration enabled. WebGL 2 is required.')
 const renderer=new T.WebGLRenderer({canvas:screen,context:gl,antialias:true,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const camera=new T.PerspectiveCamera(44,innerWidth/innerHeight,.085,560)
 const scene=new T.Scene();scene.background=new T.Color(0x377db5);scene.fog=new T.FogExp2(0xffeee1,.0109)
 const hemi=new T.HemisphereLight(0xfff5ee,0xd5c2b4,1.86)
 const sun=new T.DirectionalLight(0xffe2b8,2.35)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:3,far:145})
 sun.shadow.normalBias=.022;sun.shadow.bias=-.00014
 scene.add(sun,sun.target,hemi)
 const original=new T.Group(),roam=new T.Group()
 scene.add(original,roam);roam.visible=false
 const showWorld=makeWorld(original),profile=new Career(platform)
 const downtown=new T.Group();scene.add(downtown);downtown.visible=false
 let showManhattan,nyc=false,courseLength=L,bestKey='ktm'
 let showValley
 let car=createCar(0xee2415),d=0,dx=0,state='menu',mode=0
 scene.add(car)
 let res=1,dirty=true
 function size(){
  if(platform.paused||!innerWidth||!innerHeight)return
  camera.aspect=innerWidth/innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2050000/innerWidth/innerHeight))*res)
  renderer.setSize(innerWidth,innerHeight,false);dirty=true
 }
 addEventListener('resize',size);size()

 const snd=new Sound(),keys=new Set(),map=$('map').getContext('2d'),checkpoint=$('call')
 const collection=new Map()
 let r=new Race(),count=3,started=false,previous,last=0,gear=1,boostLevel=0,frameN=0,frameSum=0,prevHit=0
 let best=0

 const motors=r.field.map((a,i)=>{
  const o=createCar(i===0?0x4341e1:i===1?0xf3790f:[0xe12323,0x243457,0x0e5a4e][i%3],a.type)
  o.visible=false;original.add(o);return o
 })
 // Bake the starting street into the car's clear coat and tinted windows.
 const env=new T.WebGLCubeRenderTarget(192,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const capture=new T.CubeCamera(.07,535,env)
 capture.position.copy(point(0,0,1.16));car.visible=false;showWorld(0,capture)
 sun.target.position.copy(point(9));sun.position.copy(sun.target.position).add(new V(-33,52,35))
 renderer.shadowMap.enabled=false
 capture.update(renderer,scene)
 renderer.shadowMap.enabled=true;car.visible=true
 function preview({type,color,tire}){
  const id=[type,color,tire].join()
  scene.remove(car)
  if(!collection.has(id)){
    const c=createCar(color,type,tire)
    chassis(c)
    const glass=c.getObjectByName('glass').material,body=c.getObjectByName('paint').material
    glass.envMap=env.texture;glass.combine=T.MixOperation;glass.reflectivity=.31
    body.envMap=env.texture;body.reflectivity=.115
    collection.set(id,c)
  }
  car=collection.get(id);car.visible=true;scene.add(car);dirty=true
 }
 preview(profile.setup())
 const garage=makeGarage(profile,preview),atlas=makeAtlas(drive,closeMap),manhattanMap=nyMap(drive,closeMap)
 const smoke=rubber(scene)
 let rental=null,spin=0,spinTarget=0,noticeTime=0,raf=0
 const live=()=>!platform.paused&&['race','free','count'].includes(state)
 const pad=controls(keys,live)
 const input=pad.read
 function notice(message){
   $('notice').textContent=message;$('notice').hidden=false;noticeTime=2.3
 }
 $('spinView').onclick=()=>{spinTarget+=pi*.5;dirty=true}
 window.addEventListener('try-car',e=>{rental=e.detail;openMap()})
 const jets=new T.Group()
 for(let side of [-1,1]){
  for(let layer=0;layer<2;layer++){
   const mesh=new T.Mesh(new T.ConeGeometry(layer?.049:.084,layer?.58:.95,10),new T.MeshBasicMaterial({color:layer?0xbeffff:0x2ab9ff,transparent:true,opacity:layer?.92:.52,depthWrite:false,blending:T.AdditiveBlending}))
   mesh.position.set(side*.67,.283,layer?.29:.475);mesh.rotation.x=pi/2;jets.add(mesh)
  }
 }
 scene.add(jets)
 function exhaust(enabled,dt){
  const driving=['race','free','count'].includes(state)
  animate(car,driving?r:null,dt)
  if(state==='garage')car.rotation.y+=spin
  smoke(car,driving?r:null,dt)

  jets.visible=enabled
  if(!enabled)return
  const [x,y,z]=car.userData.exhaust
  for(let i=0;i<4;i++){
    jets.children[i].position.x=(i<2?-x:x)
    jets.children[i].position.y=y
  }
  jets.position.set(0,0,z).applyQuaternion(car.quaternion).add(car.position)
  jets.quaternion.copy(car.quaternion)
  jets.scale.z=.79+.26*Math.sin(r.time*63)
 }
 function render(dt){
   const ratio=camera.aspect,menu=state==='menu'||state==='garage',finished=state==='finish',freeroam=r instanceof Drive
   original.visible=!freeroam&&!nyc;roam.visible=freeroam&&!nyc;downtown.visible=nyc
   camera.far=nyc?1300:560
   scene.fog.density=nyc?.0038:.0109
   scene.fog.color.set(nyc?0xd9e3ed:0xffeee1)
   if(nyc){
    if(!showManhattan)showManhattan=makeNYWorld(downtown,original)
    showManhattan(r,camera,car,dt,mode,sun,state)
    exhaust(!menu&&car.visible&&r.boost&&!finished,dt)
    renderer.render(scene,camera);return
   }
   if(freeroam){
    if(!showValley)showValley=makeValley(roam,original)
    showValley(r,camera,car,dt,mode,sun)
    exhaust(car.visible&&r.boost,dt);renderer.render(scene,camera);return
   }
   d=r.d;dx=r.x
   place(car,d,dx,.012,menu?0:-r.steer*.118-turn(d)*r.v*.061,true)
   car.rotation.z=menu?0:(.016*r.steer+turn(d)*r.v*.014)
   car.visible=menu||mode!==2||finished
   updateCar(car,r.v,r.steer*.7+turn(d)*5.7,r.brake,dt)
   exhaust(car.visible&&r.boost&&!finished&&!menu,dt)
   r.field.forEach((a,i)=>{
    let obj=motors[i]
    obj.visible=!menu&&a.d>-10&&a.d<L+20&&a.d>d-10&&a.d<d+170
    if(obj.visible){
     place(obj,a.d,a.x,.012,a.v<0?pi:0,true)
     updateCar(obj,Math.abs(a.v),0,a.brake,dt)
    }
   })
   if(state==='garage'&&ratio>1){
    camera.position.copy(point(4.77,5.54,1.74))
    camera.lookAt(point(-1.36,1.67,1.21))
    camera.fov=2*Math.atan(.83/ratio)*180/pi
   }else if(state==='garage'){
    camera.position.copy(point(5.04,5.28,2.14))
    camera.lookAt(point(0,0,-2.49))
    camera.fov=Math.min(107,Math.max(60,41/ratio))
   }else if(menu&&ratio>1){
    camera.position.copy(point(-5.64,4.17,1.74))
    camera.lookAt(point(-1.41,-1.75,1.66))
    camera.fov=Math.max(45,78/ratio)
   }else if(menu){
    camera.position.copy(point(-5.95,4.79,2.08))
    camera.lookAt(point(0,-.21,3.68))
    camera.fov=Math.min(110,Math.max(60,39/ratio))
   }else if(finished){
    camera.position.copy(point(d-8.6,dx+4.8,2.56))
    camera.lookAt(point(d+1.3,dx-(ratio<1?.5:3.9),2.74))
    camera.fov=ratio<1?75:52
   }else{
    let hood=mode===2,high=mode===1
    const phone=ratio<=1,back=(high?8.94:6.94)+(phone?1.37:0)
    camera.fov=(hood?69:high?60:55)+Math.min(6,r.v*.158)+boostLevel*6+(phone?11:0)
    let aim=point(d+7,dx*(hood?.86:.62),.98)
    const f=frame(d-back*.48)
    let cam=hood?point(d+.42,dx,1.34):point(d,dx,high?4.72:3.05).addScaledVector(f.t,-back).addScaledVector(f.r,-dx*.16)
    const shake=r.shake*.18
    cam.y+=Math.sin(r.time*84)*shake+.006*Math.sin(r.d*1.6)
    cam.x+=Math.cos(r.time*97)*shake
    if(!hood){
      const delta=point(d,dx,.7).sub(cam)
      const toward=aim.clone().sub(cam)
      const len=Math.hypot(delta.x,delta.z)
      const center=phone?.604:high?.672:.712
      let pitch=Math.atan2(delta.y,len)+Math.atan(2*(center-.5)*Math.tan(camera.fov*pi/360))
      let mix=clamp(.72-Math.abs(turn(d))*4,.27,.72)*(phone?.38:1)
      const forward=toward.setY(0).normalize().multiplyScalar(mix).addScaledVector(delta.setY(0).normalize(),1-mix).normalize()
      forward.y=Math.tan(pitch)
      aim=cam.clone().add(forward)
    }
    const lift=car.name==='ridge'?.68:0
    cam.y+=lift;aim.y+=lift*.56
    camera.position.copy(cam);camera.lookAt(aim)
    camera.rotateZ(clamp(turn(d)*r.v*.016+r.steer*.014,-.035,.035))
   }
   camera.updateProjectionMatrix()
   sun.target.position.copy(point(d+9));sun.position.copy(sun.target.position).add(new V(-33,52,35))
   showWorld(d,camera);renderer.render(scene,camera)
 }
 const mapPts=[]
 const toMap=s=>{let p=point(clamp(s,0,L));return [27+p.x*.331,26+p.z*.253]}
 for(let i=0;i<L;i+=7)mapPts.push(toMap(i))
 function drawMap(){
  let g=map;g.clearRect(0,0,480,338);g.lineJoin='round';g.lineCap='round'
  for(let [stop,col,width] of [[L,'#121828c4',28],[L,'#fff9ec',13],[d,'#ffbf12',13]]){
   g.beginPath()
   for(let i=0;i*7<stop;i++)g.lineTo(...mapPts[i])
   g.lineTo(...toMap(stop))
   g.strokeStyle=col;g.lineWidth=width;g.stroke()
  }
  const dot=(s,rad,col,outer)=>{g.beginPath();g.arc(...toMap(s),rad,0,2*pi);g.fillStyle=col;g.fill();g.lineWidth=5;g.strokeStyle=outer;g.stroke()}
  dot(L,12,'#231c20','white')
  for(let i=0;i<2;i++)dot(r.rivals[i].d,9,i?'#ff6a23':'#624cec','#fff')
  dot(d,16,'#ffca1b','#141c29')
 }
 const ui=(el,v)=>{if($(el).textContent!==String(v))$(el).textContent=v}
 function hud(){
  $('driftMeter').hidden=!(r.combo>1||r.bankTime>0)||r.time<.8
  if(!$('driftMeter').hidden){
   $('driftMeter').classList.toggle('bank',!r.combo)
   ui('driftMeter',r.combo?'DRIFT  ×'+r.chain+'   '+Math.floor(r.combo):r.bank+' PTS   /   +NITRO')
  }
  gear=clamp(1+Math.floor(r.v*3.6/29),1,6)
  ui('speed',Math.round(r.v*3.6));ui('gear',gear)
  $('tank').style.width=(r.nitro*100)+'%'
  $('tank').style.background=r.boost?'#77ecff':'var(--gold)'
  $('burst').style.opacity=r.boost?1:0;$('flash').style.opacity=r.shake*2
  if(nyc){nyHUD(r,map,ui,state,count);return}
  if(state==='free'){ui('signal','');freeHUD(r,map,ui);return}
  ui('clock',timeText(r.time));ui('place',r.place)
  ui('remain',L-d>=1000?((L-d)/1000).toFixed(2)+' KM LEFT':Math.ceil(L-d)+' M LEFT')
  ui('area',regions.filter(x=>x[0]<=d).at(-1)[1])
  $('travel').style.width=(d/L*100)+'%'
  let next=turns.find(t=>t[0]>d)
  checkpoint.hidden=!next||next[0]-d>112
  if(!checkpoint.hidden){
   checkpoint.firstElementChild.style.transform='scaleX('+next[1]+')'
   checkpoint.lastElementChild.textContent=Math.ceil(next[0]-d)+' m'
  }
  ui('signal',state==='count'?Math.ceil(count):r.time<.75?'GO!':'')
  drawMap()
 }
 function screenState(s){
  state=s;dirty=true
  const live=s==='count'||s==='race'||s==='free'
  const free=s==='free'
  $('garage').hidden=s!=='garage';$('atlas').hidden=s!=='atlas'||nyc;$('nyAtlas').hidden=s!=='atlas'||!nyc
  $('nyLeft').hidden=$('nyRight').hidden=!nyc
  $('reverse').hidden=nyc
  if(nyc)$('exit').hidden=true
  $('quick').hidden=s!=='menu'
  $('topbar').classList.toggle('playing',live)
  $('stats').hidden=$('progress').hidden=free
  $('tripControls').hidden=$('journey').hidden=!free
  $('hud').classList.toggle('roam',free)
  if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
  $('home').hidden=s!=='menu';$('hud').hidden=!live
  $('summary').hidden=s!=='pause'&&s!=='finish'
  $('camera').hidden=!live;$('pause').hidden=!live
  if(!live){
   pad.clear()
   for(let t of document.querySelectorAll('#touch button'))t.classList.remove('pressed')
   snd.update(false,r,false,1)
  }
  if(s==='pause'||s==='finish'){
   let won=r.place===1,end=s==='finish'

   let record=end&&(!best||r.time<best)
   if(record)platform.state.best[bestKey]=best=r.time
   ui('kicker',end?(nyc?'Bowling Green  /  Finish':'Basantapur  /  Finish'):(nyc?'New York Rush':'Kathmandu Rush'))
   ui('heading',!end?'Paused':won?'1st place':r.place===2?'2nd place':'3rd place')
   let rows=end?[['Race time',timeText(r.time)],[record?'New personal best':'Personal best',timeText(best)],['Top speed',Math.round(r.peak*3.6)+' km/h']]:[['Race time',timeText(r.time)],['Distance left',Math.round(courseLength-r.d)+' m']]
   if(end){
    const points=(r.score||0)+Math.floor(r.combo||0),extra=Math.min(1000,Math.floor(points*.45))
    const prize=profile.reward(r.place,extra)
    if(extra)rows.push(['Drift bonus included','+ '+money(extra)])
    rows.push(['Race reward','+ '+money(prize)],['Career score',profile.data.earned.toLocaleString('en-US')+' pts'],['Garage balance',money(profile.data.cr)])
    garage.header()
   }else if(r instanceof Drive||nyc&&!r.race){
    rows=[['Trip distance',km(r.travel)],['Drive time',timeText(r.time)],['Top speed',Math.round(r.peak*3.6)+' km/h']]
   }
   $('shop').hidden=!end
   $('result').innerHTML=rows.map(pair=>'<div>'+pair[0]+'<span>'+pair[1]+'</span></div>').join('')
   ui('primary',end?'RACE AGAIN':'RESUME');$('restart').hidden=end||r instanceof Drive||nyc&&!r.race
   if(end)[392,523,659,784].forEach((f,i)=>snd.note(f,.46,.23,i*.122))
  }
 }
 function reset(){
  spin=spinTarget=0
  renderer.shadowMap.enabled=true
  preview(profile.setup());r=nyc?new NewYork(8,3,profile.setup(),true):new Race(profile.setup());count=3;started=false;prevHit=0;boostLevel=0;last=0;frameN=frameSum=0;res=1;size()
  pad.clear()
 }
 function start(){

  rental=null
  snd.init();reset();screenState('count');snd.note(470,.28,.25)
 }
 function pause(){

  if(state==='count'||state==='race'||state==='free'){previous=state;screenState('pause')}
  else if(state==='pause'){last=0;snd.init();screenState(previous)}
 }
 function changeCamera(){mode=(mode+1)%3;dirty=true}
 $('start').onclick=start;$('primary').onclick=()=>state==='pause'?pause():start()
 $('restart').onclick=start
 $('pause').onclick=pause;$('camera').onclick=changeCamera
 function mainMenu(){rental=null;reset();screenState('menu');garage.header()}
 function openShop(){rental=null;reset();screenState('garage');garage.open()}
 function openMap(){
  const drive=state==='free'?r:null
  screenState('atlas');(nyc?manhattanMap:atlas)(drive)
 }
 function closeMap(live){if(live){last=0;screenState('free')}else mainMenu()}
 function drive(at,dir,goal){
  snd.init();reset()
  const setup=rental||profile.setup();preview(setup)
  r=nyc?new NewYork(at,goal,setup,false):new Drive(at,dir,setup);r.goal=goal;started=true
  if(rental)notice('Test drive  ·  Return to the garage to equip')
  screenState('free')
 }
 $('free').onclick=$('nav').onclick=openMap
 $('map').onclick=()=>{if(state==='free')openMap()}
 $('quick').onclick=$('shop').onclick=openShop
 $('garageBack').onclick=$('quit').onclick=mainMenu
 $('cruise').onclick=()=>{r.cruise=!r.cruise}
 $('reverse').onclick=()=>r.reverse()
 $('exit').onclick=()=>r.take()
 $('nyLeft').onclick=()=>r.pick(-1)
 $('nyRight').onclick=()=>r.pick(1)
 function selectCity(selected){
   nyc=selected;courseLength=nyc?sprint.length:L
   document.body.classList.toggle('nyc',nyc)
   ui('cityName',nyc?'New York':'Kathmandu')
   ui('origin',nyc?'SoHo':'Swayambhu');ui('destination',nyc?'Bowling Green':'Basantapur')
   ui('raceName',nyc?'Broadway sprint':'Street race')
   ui('raceDistance',km(courseLength))
   $('ktm').setAttribute('aria-pressed',String(!nyc));$('nyc').setAttribute('aria-pressed',String(nyc))
   const source=document.querySelector('.credit')
   source.textContent=nyc?'Streets & buildings · NYC Open Data':'Route © OpenStreetMap contributors · ODbL'
   bestKey=nyc?'nyc':'ktm'
   best=platform.state.best[bestKey]
   if(platform.state.city!==bestKey){platform.state.city=bestKey;platform.change()}
   mainMenu()
 }
 $('nyc').onclick=()=>selectCity(true);$('ktm').onclick=()=>selectCity(false)
 selectCity(platform.state.city==='nyc')
 document.oncontextmenu=e=>e.preventDefault()
 window.addEventListener('keydown',e=>{
  let k=e.code
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(platform.paused)return
  if(state==='atlas'){
   if(k==='Escape'){$(nyc?'nyBack':'mapBack').click()}
   return
  }
  if(state==='garage'&&k==='Escape'){mainMenu();return}
  if(state==='free'&&k==='Tab'&&!e.shiftKey){e.preventDefault();openMap();return}
  if((k==='Enter'||k==='Space')&&document.activeElement?.matches('button:focus-visible'))return
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter','KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight'].includes(k))e.preventDefault()
  if(e.repeat)return

  if(k==='KeyC'&&(state==='count'||state==='race'||state==='free'))changeCamera()
  if(k==='KeyG'&&(state==='menu'||state==='finish'))openShop()
  if(state==='free'){
   if(k==='KeyU'&&!$('reverse').hidden)r.reverse()
   if(k==='KeyH')r.cruise=!r.cruise
   if(k==='KeyQ')nyc?r.pick(-1):r.take()
   if(k==='KeyE'&&nyc)r.pick(1)
  }
  if(k==='KeyR'&&!(r instanceof Drive)&&(!nyc||r.race)&&['race','count','pause','finish'].includes(state))start()
  if(k==='Enter'){
   if(state==='pause')pause()
   else if(state==='menu'||state==='finish')start()
  }
  if(k==='Escape'||k==='KeyP')pause()
  if(state==='menu'&&(k==='KeyW'||k==='ArrowUp'))start()
  keys.add(k)
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 // Only the Playables host controls lifecycle suspension. A manual pause
 // remains a manual pause even if the app is backgrounded and restored.
 platform.bind({
   sound:enabled=>snd.setEnabled(enabled),
   pause(){
     cancelAnimationFrame(raf);pad.clear();last=0
     document.body.inert=true;snd.suspend()
   },
   resume(){
     document.body.inert=false;snd.resume(platform.audioEnabled)
     last=0;size();raf=requestAnimationFrame(tick)
   }
 })
 function tick(now){
  if(platform.paused)return
  let dt=last?Math.min((now-last)/1000,.106):0
  last=now
  if(noticeTime>0&&(noticeTime-=dt)<=0)$('notice').hidden=true
  if(state==='race'||state==='count'||state==='free'){
   const inpt=input()
   if(state==='count'){
    const n=Math.ceil(count)
    count-=dt
    if(count<=0){screenState('race');snd.note(940,.56,.28)}
    else if(n!==Math.ceil(count))snd.note(470,.27,.25)
   }else{
    if(inpt.gas||inpt.nitro)started=true
    if(started){
     for(let left=dt;left>0;left-=1/100)r.step(Math.min(.01,left),inpt)
     if(r.hits!==prevHit){snd.note(149,.27,.37,0,27);prevHit=r.hits}
     if(state==='race'&&r.d>=courseLength)screenState('finish')
    }else{
     checkpoint.hidden=false
    }
   }
   boostLevel=lerp(boostLevel,r.boost?1:0,1-Math.exp(-dt*6))
   if(++frameN>10)frameSum+=dt
   if(frameN>=42){
    if(frameSum>1.22){
    if(res>.72){res=.71;size()}
    else if(frameSum>1.5){res=.61;size();renderer.shadowMap.enabled=false}
    }
    frameN=0;frameSum=0
   }
   dirty=true
  }
  if(state==='garage'&&spin<spinTarget){
   spin=Math.min(spinTarget,spin+dt*4.4);dirty=true
  }
  if(dirty){
   render(dt)
   if(state==='race'||state==='count'||state==='free'){
    hud()
    if(state==='race'&&!started){
     ui('signal','GO!');checkpoint.hidden=false;checkpoint.firstElementChild.style.display='none'
     checkpoint.lastElementChild.textContent='Drag to drive or press W'
    }else if(state!=='free')checkpoint.firstElementChild.style.display=''
    snd.update(true,r,input().gas||r.boost||r.cruise,gear)
   }
   dirty=false
  }
  raf=requestAnimationFrame(tick)
 }
 render(0);dirty=false;$('loader').hidden=true
 document.body.inert=false
 platform.ready()
 raf=requestAnimationFrame(tick)
}
import {Race,turns,regions,timeText} from './sim.js'
import {Sound} from './audio.js'
init().catch(e=>{platform.error();$('loadtext').textContent=e.message;console.error(e)})
