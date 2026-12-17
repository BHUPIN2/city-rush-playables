import * as T from 'three'
import {V,pi,clamp,angle,smooth,Batch,canvas,textureMaterial,paint,flat} from './road.js'
import data from './ny.json'
import {roads,nodes,sprint,pathPose,pose,streetPoint} from './nydrive.js'
import {newYorkVehicle,nySky} from './nyart.js'
import {makeNYBlocks} from './nybuild.js'
import {createCar,updateCar} from './vehicles.js'

const ivory=0xf6f4df,metal=0x45515c,yellow=0xffaf13
const pos=(q,x=0,h=0,f=0)=>new V(q.x+x*Math.cos(q.yaw)-f*Math.sin(q.yaw),h,q.z-x*Math.sin(q.yaw)-f*Math.cos(q.yaw))
function patch(b,a,c,d,e,scale,tint=0xffffff){
 const base=b.p.length/3,k=new T.Color(tint)
 for(let p of [a,c,d,e]){b.p.push(p.x,p.y,p.z);b.uv.push(p.x/scale,p.z/scale);b.c.push(k.r,k.g,k.b)}
 b.i.push(base,base+1,base+2,base,base+2,base+3)
}
function surface(b,polygon,y,col=0xffffff,scale=5.7){
 const points=polygon.map(([x,z])=>new T.Vector2(x,z))
 const triangles=T.ShapeUtils.triangulateShape(points,[]),index=b.p.length/3,c=new T.Color(col)
 for(let {x,y:z} of points){b.p.push(x,y,z);b.c.push(c.r,c.g,c.b);b.uv.push(x/scale,z/scale)}
 for(const [i,j,k] of triangles)b.i.push(i+index,k+index,j+index)
}
function pavement(){
 const tex=canvas(512,512,(g,w,h)=>{
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
   g.fillStyle=['#b8b2ab','#bab4ad','#b7b2aa','#c0b9b1'][(3*j+7*i+i*j)%4];g.fillRect(128*i,128*j,128,128)
   g.strokeStyle='#877f78';g.lineWidth=1.5;g.strokeRect(i*128,j*128,128,128)
  }
  for(let i=0;i<19000;i++){
   g.fillStyle=i%2?'#72635936':'#fff8ed42';g.fillRect(Math.random()*w,Math.random()*h,1.5,1.5)
  }
 })
 tex.wrapS=tex.wrapT=T.RepeatWrapping;return textureMaterial(tex)
}
function makeSigns(){
 const names=[...new Set(roads.map(r=>r.name))],row=58,col=400,W=2400,H=2048
 const tex=canvas(W,H,(g,w,h)=>{
  g.fillStyle='#086245';g.fillRect(0,0,w,h)
  names.forEach((name,i)=>{
   const x=i%6*col,y=Math.floor(i/6)*row
   g.strokeStyle='#f6ffef';g.lineWidth=2;g.strokeRect(x+4,y+3,col-8,row-6)
   g.fillStyle='white';g.font='bold 41px Arial';g.textBaseline='middle';g.textAlign='center'
   g.fillText(name,x+col/2,y+row*.544,col-30)
  })
 })
 const mat=textureMaterial(tex,true);mat.side=T.FrontSide
 function add(b,q,x,y,z,name,ry=0){
  const f=pos(q,x,y,z),sign={x:f.x,z:f.z,yaw:q.yaw+ry}
  const i=names.indexOf(name),u=i%6*col,v=Math.floor(i/6)*row
  b.quad(pos(sign,-1.31,y-.192),pos(sign,1.31,y-.192),pos(sign,1.31,y+.192),pos(sign,-1.31,y+.192),0xffffff,(u+1)/W,1-(v+row-1)/H,(u+col-1)/W,1-(v+1)/H)
 }
 return {add,mat}
}
function makeRoads(root,original){
 const {trees,pavement:materials}=original.userData.roamArt,concrete=pavement()
 const tex=canvas(512,512,(g,w,h)=>{
  g.drawImage(materials[1].map.image,98,0,828,1024,0,0,w,h)
  g.save();g.globalAlpha=.38;g.translate(w/2,h/2);g.rotate(-.86)
  g.drawImage(materials[1].map.image,98,0,828,1024,-w,-h,w*2,h*2);g.restore()
 })
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 const asphalt=textureMaterial(tex)
 const land=new Batch(),water=new Batch(),grass=new Batch(),street=new Batch(),stone=new Batch(),ink=new Batch()
 const sides=[-1,1],signs=makeSigns()
 water.box(0,-1.76,0,7100,.3,7100,0x24748b)
 for(const p of data.land){
  surface(land,p,-.035)
  for(let j=0;j<p.length;j++){
   const [x,z]=p[j],[X,Z]=p[(j+1)%p.length]
   stone.quad(new V(x,0,z),new V(X,0,Z),new V(X,-2,Z),new V(x,-2,z),0x716860)
  }
 }
 for(let p of data.parks)surface(grass,p,-.019,0x769158)
 for(let p of data.curbs){
  for(let j=1;j<p.length;j++){
   const [x,z]=p[j-1],[u,v]=p[j]
   stone.rod(new V(x,.026,z),new V(u,.026,v),.104,0xb7aea2,true)
  }
 }
 for(let e of roads){
  for(let j=1;j<e.pts.length;j++){
   const [x,z]=e.pts[j-1],[X,Z]=e.pts[j],yaw=Math.atan2(x-X,z-Z),w=e.w*.5
   const a={x,z,yaw},b={x:X,z:Z,yaw}
   patch(street,pos(a,-w,0,-.18),pos(a,w,0,-.18),pos(b,w,0,.18),pos(b,-w,0,.18),10.3,0xd8dbdf)
   if(j<e.pts.length-1||e.b.names.size>1){
    const pts=Array.from({length:12},(_,i)=>[X+Math.cos(i*pi/6)*w,Z+Math.sin(i*pi/6)*w])
    surface(street,pts,0,0xd8dbdf,10.3)
   }
  }
  if(e.length<9)continue
  const start=e.a.names.size>1?e.a.radius+4.7:.3,end=e.length-(e.b.names.size>1?e.b.radius+4.7:.3)
  if(end<=start)continue
  for(let d=start;d<end;d+=6){
    let a=pose(e,d,0,null,null,0),b=pose(e,Math.min(end,d+6),0,null,null,0)
    const mark=(offset,w,color,q=b)=>ink.quad(pos(a,offset-w,.014),pos(a,offset+w,.014),pos(q,offset+w,.014),pos(q,offset-w,.014),color)
    if(e.both)for(let x of [-.154,.154])mark(x,.063,0xffbd18)
    if(e.w>=10.45){
     const lanes=e.both?(e.w>14?4:2):clamp(Math.round((e.w-3)/3.36),2,4)
     for(let i=1;i<lanes;i++)if(!e.both||i!==lanes/2){
      let c=pose(e,Math.min(d+2.58,end),0,null,null,0)
      mark(e.w*(i/lanes-.5),.066,ivory,c)
     }
    }
    if(e.w>=11.5)for(let side of sides)mark(side*(e.w/2-1.78),.049,0xcfcfc9)
  }
  for(let side of sides){
    const node=side===1?e.a:e.b
    if(node.names.size===1||e.length<node.radius*2+10)continue
    const d=side===1?node.radius+1.67:e.length-node.radius-1.67
    let q=pose(e,d,0,null,null,0)
    if(side===-1)q.yaw+=pi
    const cross=(x,X,z,Z,color)=>ink.quad(pos(q,x,.022,z),pos(q,X,.022,z),pos(q,X,.022,Z),pos(q,x,.022,Z),color)
    const w=e.w/2-.14
    for(let x=-w+.12;x<w-.48;x+=.958)cross(x,x+.503,-1.24,1.24,0xd9d8ce)
    if(side===-1||e.both)cross(-w,e.both?-.2:w,2.33,2.6,0xf2f0dc)
  }
 }
 for(let [b,m] of [[land,concrete],[water,paint],[stone,paint],[street,asphalt],[grass,paint],[ink,paint]])root.add(b.mesh(m,false))
 const grid=new Map(),cache=new Map()
 for(let e of roads){
   const k=Math.floor((e.a.x+e.b.x)/240)*1000+Math.floor((e.a.z+e.b.z)/240)
   if(!grid.has(k))grid.set(k,[])
   grid.get(k).push(e)
 }
 const nearStreet=(p,margin)=>{const key=Math.floor(p.x/120)*1000+Math.floor(p.z/120)
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let e of grid.get(key+u*1000+v)||[]){
   for(let j=1;j<e.pts.length;j++){
    const [a,b]=e.pts[j-1],[x,z]=e.pts[j],dx=x-a,dz=z-b
    const t=clamp(((p.x-a)*dx+(p.z-b)*dz)/(dx*dx+dz*dz||1),0,1)
    if((a+t*dx-p.x)**2+(b+t*dz-p.z)**2<(e.w/2+margin)**2)return true
   }
  }
  return false
 }
 function detail(key){
  const g=new T.Group(),b=new Batch(),text=new Batch(),lights=new Batch(),geoms=[]
  let seed=key>>>0
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  for(let e of grid.get(key)){
   const W=e.w/2
   if(e.length<14)continue
   for(let side of sides){
    const node=side===1?e.b:e.a
    if(node.names.size<2||e.length<node.radius*2+12)continue
    const s=side===1?e.length-node.radius-3.48:node.radius+3.48
    let q=pose(e,s,0,null,null,0);if(side<0)q.yaw+=pi
    const x=W+.66
    const p=(dx,h,f=0)=>pos(q,x+dx,h,f)
    if(nearStreet(p(0,0),.16))continue
    b.rod(p(0,0),p(0,5.6),.092,metal)
    b.rod(p(0,0),p(0,.63),.167,0x313b48)
    b.rod(p(0,.63),p(0,.74),.114,0x718089)
    const other=[...node.names].find(n=>n!==e.name)
    for(let [name,h,ry] of [[other,3.57,0],[e.name,3.99,-pi/2]]){
     if(!name)continue
     signs.add(text,q,x,h,-.132,name,ry)
     signs.add(text,q,x,h,-.132,name,ry+pi)
    }
    if(e.w>8.6||node.radius>5.5){
     const reach=Math.min(W+.5,5.9)
     b.rod(p(0,5.37),p(-reach,5.62),.07,metal)
     b.rod(p(0,4.61),p(-reach*.65,5.53),.046,metal)
     for(let off of [-reach,-.26]){
      b.box(...p(off,4.967).toArray(),.461,1.215,.371,yellow,q.yaw)
      b.box(...p(off,4.967,-.19).toArray(),.395,1.151,.07,0x20252a,q.yaw)
      b.box(...p(off,4.967,.19).toArray(),.395,1.151,.07,0x20252a,q.yaw)
      for(let j=0;j<3;j++){
       const y=5.327-.362*j
       b.rod(p(off,y,-.231),p(off,y,-.313),.151,0x181d22)
       const on=j===(e.w>=9.5||e.name==='Broadway'?2:0)
       b.rod(p(off,y,.231),p(off,y,.313),.151,0x181d22)
       lights.rod(p(off,y,.313),p(off,y,.33),.123,on?(j===2?0x55ffc9:0xff4333):0x303235)
       lights.rod(p(off,y,-.313),p(off,y,-.33),.123,on?(j===2?0x55ffc9:0xff4333):0x303235)
      }
     }
    }
    b.box(...p(0,2.46,-.135).toArray(),.53,.56,.27,0xf08b14,q.yaw)
    b.box(...p(0,2.46,-.279).toArray(),.462,.49,.038,0x272624,q.yaw)
    lights.box(...p(0,2.47,-.309).toArray(),.14,.21,.032,0xff7630,q.yaw)
   }
   for(let d=14;d<e.length-12;d+=14){
    const q=pose(e,d,0,null,null,0)
    for(let side of sides){
     const p=(u,h,f=0)=>pos(q,(W+u)*side,h,f)
     if(nearStreet(p(.81,0),.32))continue
     if((Math.floor(d/14)+(side>0?1:0))%3===0){
      b.rod(p(.78,0),p(.78,7.8),.088,metal);b.rod(p(.78,7.7),p(-1.4,8.16),.064,metal)
      b.box(...p(-1.4,8.16).toArray(),1.27,.167,.44,metal,q.yaw)
      lights.box(...p(-1.4,8.061).toArray(),1.08,.035,.359,0xfffae2,q.yaw)
     }
     if(rand()<.42&&W>=4){
      const tree=trees[Math.floor(rand()*trees.length)].clone()
      tree.position.copy(p(1.36,0,3));tree.rotation.y=6*rand();tree.scale.setScalar(.49+rand()*.31)
      g.add(tree)
      b.box(...p(1.36,.008,3).toArray(),1.27,.073,1.79,0x473c30,q.yaw)
     }
     if(rand()<.27){
      const u=.74
      b.rod(p(u,0,-3),p(u,.767,-3),.147,0xab3824)
      b.rod(p(u,.747,-3),p(u,.845,-3),.183,0x53545b)
      b.rod(p(u-.207,.547,-3),p(u+.207,.547,-3),.086,0xb15235)
     }
     if(rand()<.14){
      let a=p(1.1,.67,-1.4);b.box(...a.toArray(),.781,1.36,.787,0x294a62,q.yaw)
      b.box(...p(1.1,1.22,-1.4).toArray(),.802,.36,.674,0x425f80,q.yaw)
      b.box(...p(.7,1.13,-1.4).toArray(),.035,.111,.553,0x11202d,q.yaw)
     }
    }
   }
  }
  for(const [batch,mat,cast] of [[b,paint,true],[lights,flat,false],[text,signs.mat,false]])if(batch.p.length){
   const o=batch.mesh(mat,cast);g.add(o);geoms.push(o.geometry)
  }
  root.add(g);return {g,geoms}
 }
 let previous
 return (x,z)=>{
  const at=Math.floor(x/120)*1000+Math.floor(z/120)
  if(at===previous)return
  previous=at
  for(let item of cache.values())item.g.visible=false
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   let key=at+i*1000+j
   if(!grid.has(key))continue
   if(!cache.has(key))cache.set(key,detail(key))
   cache.get(key).g.visible=true
  }
  for(let [k,val] of cache)if(cache.size>38&&!val.g.visible){root.remove(val.g);val.geoms.forEach(g=>g.dispose());cache.delete(k)}
 }
}
function finishLine(){
 const g=new T.Group(),b=new Batch(),a=pathPose(sprint.path,sprint.length)
 for(let s of [-1,1]){
  b.box(s*5.8,3.08,0,.25,6.16,.25,0x122135)
  b.box(s*5.8,1.32,0,.45,2.64,.48,yellow)
 }
 b.box(0,5.66,0,12.4,1.53,.28,0x122135)
 for(let i=-10;i<10;i++)for(let j=0;j<3;j++)b.box(i*.5+.25,.034,j*.5,.499,.008,.498,(i+j)%2?0x171e25:ivory)
 g.add(b.mesh())
 const tex=canvas(1024,128,(c,w,h)=>{
  c.fillStyle='#0e1d30';c.fillRect(0,0,w,h);c.fillStyle='#ffca1b'
  c.font='italic 900 107px Racer';c.textAlign='center';c.fillText('FINISH',w/2,103)
  for(let side of [0,1])for(let i=0;i<7;i++)for(let j=0;j<4;j++)if((i+j)%2===side)c.fillRect(side*800+i*32,j*32,32,32)
 })
 const o=new T.Mesh(new T.PlaneGeometry(12.25,1.49),new T.MeshBasicMaterial({map:tex}))
 o.position.set(0,5.66,.157);g.add(o);g.position.set(a.x,0,a.z);g.rotation.y=a.yaw
 return g
}
export function makeNYWorld(root,original){
 const sky=nySky(),finish=finishLine()
 root.add(sky,finish)
 const green=parkAndBridge(root,original.userData.roamArt.trees),asphalt=makeRoads(root,original),blocks=makeNYBlocks(root,data.buildings)
 const pool={},motors=[createCar(0x3057d7),createCar(0xeb5522,'tuner',1)]
 for(const car of motors)root.add(car)
 let prev,heading
 const show=(o,p,y=.035)=>{o.position.set(p.x,y,p.z);o.rotation.set(0,p.yaw,0,'YXZ');o.visible=true}
 const street=pathPose(sprint.path,1212,1.12)
 return function draw(r,camera,car,dt,mode,sun,state){
   let menu=state==='menu'||state==='garage'||!r,done=state==='finish',garage=state==='garage',p=menu?street:r.position
   asphalt(p.x,p.z);green(p.x,p.z);blocks(p.x,p.z)
   for(const list of Object.values(pool))for(let o of list)o.visible=false
   for(let o of motors)o.visible=false
   finish.visible=!menu&&r.race
   function vehicle(type){
    const set=pool[type]??=[]
    let o=set.find(v=>!v.visible)
    if(!o){o=newYorkVehicle(type);root.add(o);set.push(o)}
    return o
   }
   if(!menu&&!done){
    r.observe()
    for(let o of r.nearby){
     if(o.side){
      let model=motors[o.side===-1?0:1]
      show(model,o.pose);updateCar(model,o.v,0,o.brake,dt)
     }else show(vehicle(o.type),o.pose)
    }
   }else if(menu){
     for(let [d,x,type] of [[1225,-3.83,'taxi'],[1259,2.55,'sedan'],[1292,-1.45,'truck'],[1287,4,'taxi']])show(vehicle(type),pathPose(sprint.path,d,x))
   }
   show(car,p);car.visible=menu||done||mode!==2
   if(!menu){car.rotation.y-=r.steer*.102;car.rotation.z=r.steer*.014}
   updateCar(car,menu?0:r.v,menu?0:r.steer*.68,!menu&&r.brake,dt)
   const ratio=camera.aspect,phone=ratio<=1
   if(menu||done){
     if(phone){
      camera.position.copy(pos(p,4.75,2.12,-5.81));camera.lookAt(pos(p,-.12,garage?-2.51:3.56))
      camera.fov=Math.min(106,Math.max(60,40/ratio))
     }else if(garage){
      camera.position.copy(pos(p,5.54,1.78,4.77));camera.lookAt(pos(p,1.67,1.25,-1.36));camera.fov=2*Math.atan(.83/ratio)*180/pi
     }else{
      camera.position.copy(pos(p,4.14,done?2.2:1.66,-5.7));camera.lookAt(pos(p,-1.77,done?2.31:1.72,-1.33))
      camera.fov=Math.max(45,80/ratio)
     }
   }else{
    if(prev!==r||!dt)heading=p.yaw
    heading+=angle(p.yaw-heading)*(1-Math.exp(-dt*13.5))
    const hood=mode===2,high=mode===1,back=hood?-.46:(high?8.64:6.9)+(phone?1.1:0)
    const cam={...p,yaw:heading}
    camera.position.copy(pos(cam,0,(hood?1.48:high?4.39:3.02)+r.shake*.17*Math.sin(r.time*87),-back))
    camera.lookAt(pos(cam,0,hood?1.05:.89,hood?16:7.54))
    if(car.name==='ridge')camera.position.y+=.66
    camera.rotateZ(r.steer*.014)
    camera.fov=(hood?70:high?61:55)+Math.min(6,r.v*.144)+(phone?11:0)+(r.boost?5:0)
   }
   prev=r;camera.updateProjectionMatrix()
   sky.position.copy(camera.position)
   sun.target.position.copy(pos(p,0,0,8))
   sun.position.copy(sun.target.position).add(new V(-33,52,35))
 }
}
function parkAndBridge(root,trees){
 const parks=new Map(),outline=new Batch(),bb=new Batch()
 // Foliage and iron fences follow park boundaries, with open pedestrian entrances.
 const lay=(x,z,s,angle)=>{
  const k=Math.floor(x/120)*1000+Math.floor(z/120)
  if(!parks.has(k)){let group=new T.Group();parks.set(k,group);root.add(group)}
  let o=trees[Math.abs(Math.round((x+z)*47))%trees.length].clone()
  o.position.set(x,-.028,z);o.rotation.y=angle;o.scale.setScalar(s);parks.get(k).add(o)
 }
 for(let pts of data.parks){
  const xmin=Math.min(...pts.map(p=>p[0])),zmin=Math.min(...pts.map(p=>p[1]))
  const hall=xmin< -494&&xmin> -497&&zmin<1&&zmin>=0
  const inPark=(x,z)=>{
   let hit=false
   for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const a=pts[i],b=pts[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
   }
   return hit
  }
  for(let i=0;i<pts.length;i++){
   const [x,z]=pts[i],[u,v]=pts[(i+1)%pts.length]
   const length=Math.hypot(u-x,v-z)
   if(length<10)continue
   const dir=new V((u-x)/length,0,(v-z)/length),r=new V(dir.z,0,-dir.x)
   const p=(d,h,t)=>new V(x+dir.x*d+r.x*t,h,z+dir.z*d+r.z*t)
   let side=inPark(...[p(length/2,0,2).x,p(length/2,0,2).z])?1:-1
   for(let j=4;j<length-2;j+=hall?9:17){
    const q=p(j,0,side*(hall?5:6))
    if(inPark(q.x,q.z))lay(q.x,q.z,.9+.33*Math.sin(j*4.5)**2,j*3)
    if(hall&&j%3===1){
     const g=p(j+3,0,side*23);if(inPark(g.x,g.z))lay(g.x,g.z,1.31,j)
    }
   }
   if(!hall)continue
   for(let k=0;k<length;k+=.57){
    if((k+9)%53<5.7)continue
    const at=(s,y)=>p(s,y,side*.82)
    outline.rod(at(k,0),at(k,1.82),.035,0x23302f,true)
    outline.rod(at(k,.254),at(k+.58,.254),.22,0x807c6f,true)
    for(let y of [1.46,1.69])outline.rod(at(k,y),at(k+.58,y),.037,0x242d32,true)
   }
  }
 }
 // Suspension span along the mapped Brooklyn Bridge centerline, over the East River.
 const stone=0xc5af94,cable=0x61595b,steel=0x946048
 const origin=new V(237,0,671),f=new V(.689,0,.725).normalize(),r=new V(-f.z,0,f.x)
 const p=(s,x,h)=>origin.clone().addScaledVector(f,s).addScaledVector(r,x).setY(h)
 const deck=s=>11+29*smooth(s,-459,158)-9*smooth(s,760,1250)
 const yaw=Math.atan2(-f.x,-f.z)
 for(let s=-460;s<1210;s+=10){
  const a=deck(s),b=deck(s+10)
  bb.quad(p(s,-14,a),p(s,14,a),p(s+10,14,b),p(s+10,-14,b),0x715d52)
  for(let x of [-13.59,13.59]){
   for(let h of [-1.75,2])bb.rod(p(s,x,a+h),p(s+10,x,b+h),.38,steel,true)
   bb.rod(p(s,x,a-1.75),p(s+5,x,a+2),.21,steel,true)
   bb.rod(p(s+5,x,a+2),p(s+10,x,b-1.75),.21,steel,true)
  }
  if(s< -70&&s%80===0)for(let x of [-10,10])bb.box(...p(s,x,a*.5).toArray(),2.2,a,3.5,0x7e766c,yaw)
 }
 for(let t of [54,540]){
  bb.box(...p(t,0,18).toArray(),41,42,22,stone,yaw)
  for(let x of [-16,0,16])bb.box(...p(t,x,56).toArray(),5.45,44,16,stone,yaw)
  for(let x of [-8,8])for(let u of [-1,1]){
   bb.rod(p(t,x+u*5.56,61),p(t,x,74),2.04,stone,true)
   for(let k=0;k<11;k++){
    let width=(k+1)*.52
    bb.box(...p(t,x+u*(5.6-width/2),61+1.18*k).toArray(),width,1.28,15.88,stone,yaw)
   }
  }
  for(let y of [36,39,74,77,80])bb.box(...p(t,0,y).toArray(),39,2.44,18,y===77?0xaa967b:stone,yaw)
  for(let j of [-1,1])for(let x of [-13.3,13.3])for(let d=29;d<167;d+=19)bb.rod(p(t,x,78),p(t+j*d,x,deck(t+j*d)),.105,cable)
 }
 const curve=s=>s<54?78+(s-54)*.12:s>540?78-(s-540)*.12:48+30*((s-297)/243)**2
 for(let s=-246;s<838;s+=8)for(let x of [-13.4,13.4]){
  bb.rod(p(s,x,curve(s)),p(s+8,x,curve(s+8)),.426,cable)
  bb.rod(p(s,x,curve(s)),p(s,x,deck(s)),.115,cable)
 }
 root.add(bb.mesh(paint,false),outline.mesh(paint,false))
 return (x,z)=>{
  for(let [key,group] of parks){
   const i=Math.round(key/1000),j=key-i*1000
   group.visible=(x-i*120-60)**2+(z-j*120-60)**2<255**2
  }
 }
}
