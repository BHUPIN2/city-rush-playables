import * as T from 'three'
export function chassis(car){
 const group=car.userData.body=new T.Group()
 for(const part of [...car.children])if(part.name!=='Steer'&&part.name!=='Contact shadow')group.add(part)
 car.add(group)
}
export function animate(car,r,dt){
 const body=car.userData.body
 const wheels=car.userData.vehicle.wheels
 const corners=r?.ride
 const slip=r?.slip||0
 car.rotation.y-=slip
 let up=0,pitch=0,lean=0
 for(const [i,wheel] of wheels.entries()){
  const w=corners?.[i],front=wheel.position.z<0
  up+=w?.y||0;pitch+=(front?1:-1)*(w?.y||0);lean+=Math.sign(wheel.position.x)*(w?.y||0)
  wheel.position.y=wheel.userData.radius+(w?.road||0)
  if(front)wheel.rotation.y+=slip*.78
  else if(r?.skid)wheel.children[0].rotation.x-=dt*r.skid*r.v*.61/wheel.userData.radius
 }
 body.position.y=up/4
 body.rotation.set(pitch/10.8,0,lean/6.4)
}
export function rubber(scene){
 const smoke=document.createElement('canvas')
 smoke.width=smoke.height=96
 const g=smoke.getContext('2d'),grad=g.createRadialGradient(48,48,0,48,48,48)
 for(let [t,a] of [[0,.83],[.29,.66],[.7,.24],[1,0]])grad.addColorStop(t,'rgba(242,245,255,'+a+')')
 g.fillStyle=grad;g.fillRect(0,0,96,96)
 const tex=new T.CanvasTexture(smoke)
 const root=new T.Group();scene.add(root)
 const fumes=Array.from({length:36},()=>{
  const s=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false,transparent:true}))
  root.add(s);s.visible=false;return s
 })
 // Single batch of paired skid ribbons in world coordinates.
 const geo=new T.BufferGeometry(),n=128,arr=new Float32Array(n*3*6)
 geo.setAttribute('position',new T.BufferAttribute(arr,3).setUsage(T.DynamicDrawUsage))
 const tracks=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x13141a,transparent:true,opacity:.64,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1}))
 root.add(tracks);tracks.frustumCulled=false
 let last=null,ptr=0,cloud=0,clock=0,active,clearAt=0
 function clear(){arr.fill(0);geo.attributes.position.needsUpdate=true;last=null;tracks.visible=false}
 return (car,r,dt)=>{
  root.visible=!!r
  if(!r){active=null;return}
  if(active!==r){
   clear();active=r
   for(let s of fumes)s.visible=false
  }
  clock-=dt
  for(const s of fumes)if(s.visible){
   const a=s.userData
   a.life-=dt
   if(a.life<0){s.visible=false;continue}
   s.position.y+=dt*.85;s.position.x+=dt*a.dx;s.position.z+=dt*a.dz
   s.material.opacity=.56*a.strength*a.life
   s.scale.setScalar(.61+(1-a.life)*2.22)
  }
  if(r.skid<.15||!r.skid||r.v<5){
   last=null
   if(tracks.visible&&r.time>clearAt)clear()
   return
  }
  const ends=[]
  for(const wheel of car.userData.vehicle.wheels)if(wheel.position.z>0){
   const {x,z}=wheel.position
   const p=offset=>new T.Vector3(x+offset,.024,z).applyQuaternion(car.quaternion).add(car.position)
   ends.push(p(-.112),p(.112))
   if(clock<=0){
    const s=fumes[cloud++%fumes.length]
    s.position.copy(p(0));s.position.y+=.21;s.visible=true
    Object.assign(s.userData,{life:1,dx:Math.random()-.5,dz:Math.random()-.5,strength:r.skid})
    s.scale.setScalar(.54);s.material.opacity=.22*r.skid
   }
  }
  if(clock<=0)clock=.041
  if(last&&last[0].distanceToSquared(ends[0])<72){
   for(let j of [0,2]){
    let off=(ptr++%n)*18
    for(const pt of [last[j],last[j+1],ends[j],ends[j],last[j+1],ends[j+1]]){
     pt.toArray(arr,off);off+=3
    }
   }
   geo.attributes.position.needsUpdate=true;tracks.visible=true;clearAt=r.time+3
  }
  last=ends
 }
}
