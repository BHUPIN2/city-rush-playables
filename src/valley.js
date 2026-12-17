import * as T from 'three'
import {Batch,paint,V,pi,clamp,lerp,angle,smooth} from './road.js'
import {basis,loc,stops,roads,wrap,loop,junctions,signed,ground} from './drive.js'
import {stupa,board,garland,fruitStall,nepaliFlag} from './art.js'
import {createBuilding} from './buildings.js'
import {createPagoda} from './pagoda.js'
import {createCar,updateCar} from './vehicles.js'
const nepali='बालाजु|बनस्थली|ढुङ्गेधारा|ठूलो भर्‍याङ|स्वयम्भू|सीतापाइला|कलङ्की|बल्खु|सानेपा|एकान्तकुना|सातदोबाटो|ग्वार्को|बालकुमारी|कोटेश्वर|तीनकुने|सिनामङ्गल|विमानस्थल|गौशाला|चाबहिल|सुकेधारा|महाराजगञ्ज|बसुन्धरा|सामाखुसी|गोङ्गबु|नयाँ बसपार्क|माछापोखरी'.split('|')
const step=96,cream=0xfbf6dd,metal=0x55565a,steel=0x357183
export function makeValley(root,original){
 const sky=original.getObjectByName('Valley').clone();root.add(sky)
 const {trees,pavement}=original.userData.roamArt
 const flags=nepaliFlag(),stall=fruitStall(),temple=createPagoda('small'),chaitya=stupa()
 const labels=new Map(),tiles=new Map(),pool={},lastSeen=new Map()
 let tick=0,heading=null,priorDir=0,priorRoad=0,blend=null,priorGame
 // Check building footprints against the nearest street, even around acute corners.
 const grid=new Map(),cell=(x,z)=>Math.floor(x/40)*10000+Math.floor(z/40)
 for(const [i,path] of roads.entries())for(let s=0;s<path.length;s+=4){
   const f=basis(i,s),key=cell(f.p.x,f.p.z)
   if(!grid.has(key))grid.set(key,[])
   grid.get(key).push(f)
 }
 function clear(f,x,margin){
  const p=loc(f,x),key=cell(p.x,p.z)
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const near=grid.get(key+dx*10000+dz)
    if(near)for(const q of near)if((p.x-q.p.x)**2+(p.z-q.p.z)**2<(margin+q.w)**2)return false
  }
  return true
 }
 function makeTile(id,k){
  const road=roads[id],start=k*step,end=Math.min(start+step,road.length),g=new T.Group()
  const b=new Batch(),lane=new Batch(),walk=new Batch(),details=new Batch(),buffer=[]
 
  let seed=(k+164+id*761)*32657
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const gap=d=>id?d<18||road.length-d<18:junctions.some(j=>Math.abs(signed(j.at-d))<21)
  const sign=(text,en,color)=>{
   if(!labels.has(en))labels.set(en,board(text,en,5.4,1.72,color))
   const o=labels.get(en).clone()
   o.material.side=T.FrontSide
   return o
  }
  const at=(o,f,x,y=0,yaw=0,scale=1)=>{
   o.position.copy(loc(f,x,y));o.rotation.y=f.yaw+yaw;o.scale.setScalar(scale);g.add(o);return o
  }
  const sideY=f=>id?0:ground(f.p)-f.p.y
  const onBridge=d=>!id&&road.structures.some(s=>s.type==='bridge'&&d>=s.from&&d<=s.to)
  const air=d=>!id&&d>16100&&d<18275
 
  let f=basis(id,start)
  for(let d=start;d<end;d+=2){
   const q=basis(id,Math.min(end,d+2)),h=sideY(f),hh=sideY(q)
   const s=(x,y=0)=>loc(f,x,y),t=(x,y=0)=>loc(q,x,y),w=f.w,u=q.w
   const line=(x,a,l,c,ht=.017)=>details.quad(s(x-l,ht),s(x+l,ht),t(a+l,ht),t(a-l,ht),c)
   const open=gap(d),br=onBridge(d),wide=!id&&d>=5400&&d<=14640
   const height=id?.015:0
   lane.quad(s(-w,height),s(w,height),t(u,height),t(-u,height),0xffffff,0,d/11,1.26,(d+2)/11)
   if(!open){
    line(-.15,-.15,.058,0xffce4f,.022+height);line(.15,.15,.058,0xffce4f,.022+height)
    if(wide&&Math.floor(d/2)%5===0)line(0,0,.045,cream,.027)
   }
   for(let side of [-1,1]){
    const x=side*w,a=side*u
    const edge=open?.004:.156
    const color=d%4===0?0xf0c343:0x303035
    if(!open){
     line(x-.25*side,a-.25*side,.075,cream,.018+height)
     if(w>5.5&&d%10<4)line(x*.51,a*.51,.071,cream,.02+height)
     if(w>8&&d%10>=4)line(x*.685,a*.685,.05,0xd7cead)
    }
    const wall=side*(br?1.36:2.36),e=x+wall,v=a+wall
    b.quad(s(x,-.11),s(x,edge),t(a,edge),t(a,-.11),color)
    b.quad(s(x,edge),s(x+side*.18,edge),t(a+side*.18,edge),t(a,edge),color)
    if(!open)walk.quad(s(x+side*.17,edge),s(e,edge),t(v,edge),t(a+side*.17,edge),0xffffff,0,d/5,1,(d+2)/5)
    const yard=!id&&side===1&&Math.abs(d-26160)<100?0x827873:air(d)||br?0x859653:wide?0x8e934d:0xa18d77
    const gy=br?-4:h-.13,ny=br?-4:hh-.13
    if(!open)b.quad(s(e,.14),s(e,gy),t(v,ny),t(v,.14),h>0?0xa4a399:0x8d867d)
    b.quad(s(open?x:e,open?-.14:gy),s(side*53,gy-2.28),t(side*53,ny-2.28),t(open?a:v,open?-.14:ny),br?0x67888a:yard)
    if(br||h<-.3||air(d)&&side===1){
     const ht=br||h<-.3?1.08:2.8
     if(d%4===0)b.rod(s(e),s(e,ht),.069,steel,true)
     for(let j of [.38,.69,1])b.rod(s(e,ht*j),t(v,ht*j),.047,br?0xebddc7:metal,true)
     if(ht>2)b.quad(s(e,.13),s(e,1.26),t(v,1.26),t(v,.13),0xb47862)
    }
    if(h>.08){
     b.quad(s(e-.1*side,.22),s(e-.1*side,h+.45),t(v-.1*side,hh+.45),t(v-.1*side,.22),d%6?0xafaaa1:0x968f87)
     b.rod(s(e-.25*side,.75),t(v-.25*side,.75),.083,cream,true)
    }
   }
   if(d>=4924&&d<5098&&!id){
     const lit=d%12===0
     b.quad(s(-10,5.82),s(10,5.82),t(10,5.82),t(-10,5.82),lit?0xe6d3af:0x665e5d)
     if(lit)for(let i of [-4,4])b.box(...s(i,5.76).toArray(),.54,.12,1.43,0xfff8dd,f.yaw)
   }
   f=q
  }
  for(let d=start+6;d<end;d+=12){
   f=basis(id,d)
   const h=sideY(f),w=f.w,br=onBridge(d)
   if(gap(d)||br)continue
   for(let side of [-1,1]){
    const x=(w+3.2)*side,old=id===2&&d>950&&d<4450||!id&&d>18320&&d<20510
    const busPark=!id&&side===1&&Math.abs(d-26160)<88
    const green=busPark||!id&&(side===-1&&Math.abs(d-2498)<150||side===1&&(air(d)||Math.abs(d-18980)<155)||Math.abs(d-7020)<225)
    if(busPark&&clear(f,side*(w+9),5.3)){
      const bus=createCar(0xffffff,'bus')
      at(bus,f,side*(w+9),h-.19,-1.09)
      buffer.push(bus.userData.vehicle.lamps.material)
    }
    if(!green&&rnd()>(id?.05:.165)&&clear(f,x,1.94)&&clear(f,x+side*5.25,6.75)){
     const house=at(createBuilding(Math.floor(rnd()*18),old?'old':'city'),f,x,h-.25,-side*pi/2)
     house.scale.set(1.41+rnd()*.11,.79+rnd()*.55,1.05)
    }
    if(!busPark&&(green||rnd()<.32)&&h>-.42&&clear(f,side*(w+2.3),1.27)){
      let p=at(trees[Math.floor(rnd()*3)].clone(),f,side*(w+(green?5+rnd()*4:1.91)),Math.max(h,0),rnd()*6,.63+rnd()*.62)
      if(air(d)&&side===1)p.scale.multiplyScalar(.57)
    }
    if(!green&&rnd()<.56&&clear(f,side*(w+21),9)){
      let col=[0xcd9077,0xa4a6a8,0xc2afa4,0xbf8e71][Math.floor(rnd()*4)],H=9+rnd()*17
      const p=loc(f,side*(w+21),h+H*.5-1)
      b.box(...p.toArray(),12,H,9,col,f.yaw)
      b.box(p.x,p.y+H*.5,p.z,12.4,.42,9.4,cream,f.yaw)
      b.box(p.x,p.y+H*.5+1,p.z,2.5,2,2.4,metal,f.yaw)
    }
    if(h>-.4&&h<.4&&!green&&rnd()<.07&&clear(f,(w+1.7)*side,1.32))at(stall.clone(),f,(w+1.7)*side,.2,-side*pi/2,.78)
    if(h>-.4&&h<.4&&rnd()<.114)at(flags.clone(),f,x,4.25,-side*pi/2,1.25)
   }
  }
  for(let d=start;d<end;d+=24){
   f=basis(id,d);if(gap(d)||onBridge(d)||(!id&&d>=4921&&d<=5102))continue
   let w=f.w
   for(let side of [-1,1]){
    const x=side*(w+.57),p=(x,y)=>loc(f,x,y)
    b.rod(p(x,0),p(x,7.65),.095,metal)
    b.rod(p(x,6.75),p(x-2*side,7.48),.055,metal)
    b.box(...p(x-2*side,7.46).toArray(),.81,.12,.32,cream,f.yaw)
    if(side===1||sideY(f)>.36)continue
    b.box(...p(x,5.96).toArray(),1.39,.114,.16,0x443e38,f.yaw)
    let q=basis(id,Math.min(d+24,road.length))
    for(let j=-1;j<=1;j++){
     let a=p(x+j*.51,6.1),c=loc(q,side*(q.w+.57)+j*.51,6.1),m=a.clone().lerp(c,.5);m.y-=.78
     b.rod(a,m,.021,0x2c2b2c,true);b.rod(m,c,.021,0x2c2b2c,true)
    }
   }
   if((id||w<7)&&(d%144===0||!id&&Math.abs(d-2498)<120))garland(details,loc(f,-w-.58,7.19),loc(f,w+.58,7.19),1.41,.55)
  }
  const inTile=d=>d>=start&&d<end
  const posts=(d,ne,en,dir=1,blue=false)=>{
   if(!inTile(d))return
   const f=basis(id,d),x=-dir*(f.w+.45),o=at(sign(ne,en,blue?'#21538a':'#006557'),f,x+dir*2.48,5.59,dir===1?0:pi)
   const back=loc(f,x+dir*2.48,5.59).addScaledVector(f.t,dir*.065)
   b.box(...back.toArray(),5.41,1.74,.092,0x506158,f.yaw)
   b.rod(loc(f,x),loc(f,x,6.55),.105,metal)
   b.rod(loc(f,x,6.42),loc(f,x+dir*5.1,6.42),.067,metal)
  }
  if(!id){
   stops.forEach((st,i)=>{
    for(const dir of [1,-1]){
     posts(wrap(st.at-dir*(i===6?115:38)),nepali[i],st.name.toUpperCase()+'   ↑',dir)
     if([0,4,7,9,17,20].includes(i)){
      const to=(i+dir+stops.length)%stops.length
      posts(wrap(st.at+dir*54),nepali[to],stops[to].name.toUpperCase()+'   ↑',dir,true)
     }
    }
   })
   for(let d of [810,3390,5860,8560,11190,14525,15700,20400,24710,25960]){
    if(!inTile(d))continue
    let f=basis(0,d),w=f.w+1.75,p=(x,y)=>loc(f,x,y)
    for(let s of [-1,1])b.box(...p(s*w,2.65).toArray(),.87,5.85,1.25,0xbdafa3,f.yaw)
    b.box(...p(0,5.72).toArray(),2*w+1,.49,2.87,0xa1978d,f.yaw)
    for(let j=-w;j<=w;j+=1.2)b.box(...p(j,6.55).toArray(),.09,1.43,2.68,steel,f.yaw)
    for(let y of [6.37,6.86,7.25])b.box(...p(0,y).toArray(),2*w+.93,.097,2.8,steel,f.yaw)
    garland(details,p(-w,5.7),p(w,5.7),.46,.36)
   }
   for(const [d,x,scale,kind] of [[2561,-30,2.19,chaitya],[18955,32,1.45,temple],[19032,29,1.12,temple],[20036,26,1.22,chaitya]]){
    if(inTile(d)){
     f=basis(0,d);at(kind.clone(),f,x,1.15,0,scale)
     const p=loc(f,x,-.3);b.cone(...p.toArray(),15.4,12.4,3.2,0x887343,12)
     garland(details,loc(f,x,10*scale),loc(f,x*.44,3.6),2,.63)
    }
   }
   if(inTile(17440)){
    f=basis(0,17440)
    const p=loc(f,29)
    b.cone(p.x,p.y+9,p.z,2.46,2.24,18,0xe7dbca,10)
    for(let [y,c,rad] of [[17,cream,4],[18,0x345469,4],[19,0x294959,4.5],[20,cream,4.82],[21,0xb6432b,2]])b.cone(p.x,p.y+y,p.z,rad,rad,1,c,10)
    b.rod(loc(f,29,20),loc(f,29,26),.096,metal)
   }
   if(air(start)&&k%3===0){
    f=basis(0,start+31)
    b.box(...loc(f,38,2.8).toArray(),16,6,26,0xd7cbb8,f.yaw)
    b.box(...loc(f,38,4.19).toArray(),16.28,1.83,26.4,0x336287,f.yaw)
    b.box(...loc(f,38,6).toArray(),16.96,.32,27,0xc05439,f.yaw)
   }
  }else{
   const labels=[[],['लाजिम्पाट','LAZIMPAT'],['डल्लु','DALLU'],['पाटन','PATAN']][id]
   for(let d=start+48;d<end;d+=96)if(k%6===1){
    posts(d,labels[0],labels[1]+'   /   '+stops[road.end].name,1,true)
    posts(d+5,labels[0],labels[1]+'   /   '+stops[road.start].name,-1,true)
   }
   if(id===2&&inTile(847))at(chaitya.clone(),basis(2,847),22,.2,.63,1.62)
  }
  for(const [batch,mat,cast] of [[b,paint,true],[details,paint,false],[lane,pavement[1],false],[walk,pavement[3],false]]){
   if(!batch.p.length)continue
   const mesh=batch.mesh(mat,cast);buffer.push(mesh.geometry);g.add(mesh)
  }
  root.add(g);return {g,buffer}
 }
 function show(id,d,dir){
  const a=roads[id],key=Math.floor(d/step)
  const add=i=>{
    let code=id*1000+i
    let tile=tiles.get(code)
    if(!tile){tile=makeTile(id,i);tiles.set(code,tile)}
    tile.g.visible=true;lastSeen.set(code,tick)
  }
  for(let delta=-1;delta<=2;delta++){
    const count=Math.ceil(a.length/step),idx=key+delta*dir
    if(!id)add((idx+count)%count)
    else if(idx>=0&&idx<count)add(idx)
  }
 }
 function render(r,camera,car,dt,mode,sun){
  tick++
  const {id,d,dir,x}=r,f=basis(id,d),a=roads[id]
  show(id,d,dir)
  if(!id){
   for(let j of junctions)if(Math.abs(signed(d-j.at))<150)show(j.id,j.dir>0?0:roads[j.id].length-.01,j.dir)
  }else{
   if(d<150||a.length-d<150){
    const s=stops[d<150?a.start:a.end].at;show(0,s,1);show(0,s,-1)
   }
  }
  for(let [n,t] of tiles){
   t.g.visible=lastSeen.get(n)===tick
   if(!t.g.visible&&tiles.size>17){
    root.remove(t.g);t.buffer.forEach(geo=>geo.dispose());tiles.delete(n);lastSeen.delete(n)
   }
  }
  for(let list of Object.values(pool))for(let car of list)car.visible=false
  for(let {a:ai,d:along,x:slot,gap} of r.near){
   if(gap< -13||gap>161)continue
   let type=ai.type,list=pool[type]??=[],o=list.find(o=>!o.visible)
   if(!o){
    o=createCar([0x9b2339,0x1b86bb,0xd56525,0xe3d5a2][ai.k%4],type)
    root.add(o);list.push(o)
   }
   let m=basis(id,along);o.visible=true;o.position.copy(loc(m,slot,id?.046:.018))
   o.rotation.set(m.pitch*ai.dir,m.yaw+(ai.dir===1?0:pi),0,'YXZ')
   updateCar(o,ai.speed,0,false,dt)
  }
  let yaw=f.yaw+(dir===1?0:pi)
  if(priorGame!==r||!dt||priorRoad===id&&priorDir!==dir){heading=yaw;blend=null}
  else if(id!==priorRoad)blend={position:car.position.clone(),yaw:car.rotation.y,age:0}
  priorRoad=id;priorGame=r
  if(heading===null)heading=yaw
  heading+=angle(yaw-heading)*(1-Math.exp(-dt*10));priorDir=dir
  const ahead=new V(-Math.sin(heading),0,-Math.cos(heading))
  car.position.copy(loc(f,x*dir,id?.048:.024));car.rotation.set(f.pitch*dir,yaw-r.steer*.11,.015*r.steer,'YXZ')
  if(blend){
   blend.age+=dt
   const t=smooth(blend.age,0,.34)
   car.position.lerp(blend.position,1-t)
   car.rotation.y=blend.yaw+angle(yaw-blend.yaw)*t
   if(t>=1)blend=null
  }
  car.visible=mode!==2;updateCar(car,r.v,r.steer*.72,r.brake,dt)
  const high=mode===1,hood=mode===2,phone=camera.aspect<=1,back=hood?-.33:high?9.5:7.25
  camera.position.copy(car.position).addScaledVector(ahead,-back)
  camera.position.y+=(high?4.62:hood?1.5:3.16)-back*f.t.y*dir+r.shake*.13*Math.sin(r.time*96)
  const aim=car.position.clone().addScaledVector(ahead,hood?18:high?10:8.2)
  aim.y+=(hood?1.06:.91)+(hood?18:high?10:8.2)*f.t.y*dir
  camera.lookAt(aim);camera.rotateZ(r.steer*.014)
  if(car.name==='ridge')camera.position.y+=.66
  camera.fov=(hood?68:high?60:55)+Math.min(6,r.v*.158)+(phone?11:0)+(r.boost?5:0)
  camera.updateProjectionMatrix()
  sky.position.copy(camera.position)
  sun.target.position.copy(car.position).addScaledVector(ahead,9)
  sun.position.copy(sun.target.position).add(new V(-33,52,35))
 }
 return render
}
