import {dynamics} from './handling.js'
import ring from './ring.json'
import inner from './inner.json'
import {V,lerp,clamp,smooth,angle,pi} from './road.js'
export const loop=ring.length,stops=ring.stops,roads=[ring,...inner],wrap=(x,L=loop)=>(x%L+L)%L
export const signed=x=>wrap(x+loop/2)-loop/2
export const junctions=inner.flatMap((road,i)=>[1,-1].map(dir=>({id:i+1,dir,at:stops[dir>0?road.start:road.end].at,target:stops[dir>0?road.end:road.start].name,name:road.name})))
export const geo=([x,y])=>new V((x-85.32)*98625,0,(27.7-y)*110814)
export const ground=p=>6.5*Math.sin(p.x/448)+6*Math.sin(p.z/595)+2.2*Math.sin((p.x-p.z)/255)
function grade(s){return -5.8*smooth(s,4660,4923)*(1-smooth(s,5098,5350))+6.7*smooth(s,12485,12693)*(1-smooth(s,12730,13070))}
export function width(i,d){
 if(i)return i===2?4.44:5.38
 d=wrap(d)
 return 6.32+2.72*smooth(d,5125,5450)*(1-smooth(d,14640,14930))-1.35*smooth(d,18570,18980)*(1-smooth(d,20080,20460))
}
export function closest(s){return stops.reduce((a,b)=>Math.abs(signed(a.at-s))<Math.abs(signed(b.at-s))?a:b)}
for(const [i,road] of roads.entries()){
 road.xy=road.points.map(geo)
 if(!i)road.name='Ring Road'
}
function raw(i,d){
 const {xy,metres,length}=roads[i];d=i?clamp(d,0,length):wrap(d)
 let a=0,b=xy.length-1
 while(b-a>1){let k=(a+b)>>1;if(metres[k]<=d)a=k;else b=k}
 return xy[a].clone().lerp(xy[b],(d-metres[a])/(metres[b]-metres[a]||1))
}
// Arc length controls timing and the odometer. Smooth only the displayed road.
const cache=new Map()
function center(i,s){
 const street=roads[i],n=street.length
 const id=i*1000000+s
 if(cache.has(id))return cache.get(id)
 let p=new V(),spread=i?Math.min(1,Math.max(0,Math.min(s,n-s)/26)):1
 for(let j=-4;j<=4;j++)p.addScaledVector(raw(i,s+3*j*spread),(5-Math.abs(j))/25)
 if(i&&s<24)p.addScaledVector(center(0,Math.round(stops[street.start].at)).clone().sub(street.xy[0]),1-smooth(s,0,24))
 if(i&&n-s<24)p.addScaledVector(center(0,Math.round(stops[street.end].at)).clone().sub(street.xy.at(-1)),1-smooth(n-s,0,24))
 p.y=ground(p)+(i?0:grade(wrap(s)))
 cache.set(id,p);return p
}
function pos(i,s){
 s=i?clamp(s,0,roads[i].length):wrap(s)
 const j=Math.floor(s)
 return center(i,j).clone().lerp(center(i,j+1),s-j)
}
export function basis(i,s){
 const p=pos(i,s),t=pos(i,s+2).sub(pos(i,s-2)).normalize()
 const r=new V(-t.z,0,t.x).normalize()
 return {p,t,r,yaw:Math.atan2(-t.x,-t.z),pitch:Math.asin(t.y),w:width(i,s)}
}
export function loc(f,x=0,y=0){let p=f.p.clone().addScaledVector(f.r,x);p.y+=y;return p}
export function km(m){return (m/1000).toFixed(2)+' km'}
export function dist(m){return m<999?Math.ceil(m)+' m':km(m)}
export function nextStop(r){
 if(r.id){
  const a=roads[r.id]
  return {name:stops[r.dir===1?a.end:a.start].name,gap:r.dir===1?a.length-r.d:r.d}
 }
 let min=Infinity,at
 for(const st of stops){let n=wrap((st.at-r.d)*r.dir);if(n>.4&&n<min){min=n;at=st}}
 return {name:at.name,gap:min}
}
const trafficPlans=roads.map(({length},id)=>{
 const spans=Math.floor(length/(id?143:103)),plans=[]
 for(let dir of [1,-1])for(let k=0;k<spans;k++){
  const lane=id?0:k%3===1?1:0
  const type=!id&&!lane&&k%13===0?'bus':['taxi','van','bike','taxi','bike','rally','taxi','van','tuner','bike','taxi'][(k+(dir===1?0:4))%11]
  plans.push({id,dir,lane,start:length*(k+.34+(dir===1?.07:.48)+.16*Math.sin(k*7))/spans,speed:(id?10.6:lane?19.25:13.2)+dir*.32,type,k})
 }
 return plans
})
export class Drive{
 constructor(at,dir,tune={}){
  this.id=0;this.d=at;this.dir=dir;this.tune={accel:1,top:1,grip:1,nitro:1,...tune}
  this.time=this.travel=this.v=this.peak=this.steer=this.shake=this.hits=this.vx=0
  this.nitro=1;this.cool=1.2;this.x=-width(0,at)*.68;this.entry=null;this.cruise=false
  this.boost=this.brake=this.lock=false;this.near=[]
  this.observe()
 }
 exit(){
   if(this.id)return null
   return junctions.find(j=>{const d=signed(j.at-this.d)*this.dir;return d>=-6&&d<=180})
 }
 take(){
   const j=this.exit()
   if(!j)return
   this.entry=this.entry?null:j
   if(this.entry&&signed(j.at-this.d)*this.dir<=.02)this.branch(0)
 }
 branch(offset){
   const {id,dir}=this.entry
   this.backDir=this.dir;this.id=id;this.dir=dir;this.d=dir===1?offset:roads[id].length-offset
   this.entry=null;this.align()
 }
 align(){
   this.cool=1.3;this.x=-width(this.id,this.d)*.66;this.vx=this.steer=0
   this.observe()
 }
 reverse(){
  this.dir*=-1;this.entry=null;this.v=Math.min(4,this.v);this.align()
 }
 observe(){
  const len=roads[this.id].length,near=this.near;near.length=0
  for(let a of trafficPlans[this.id]){
   const d=wrap(a.start+a.dir*a.speed*this.time,len)
   const gap=(this.id?d-this.d:signed(d-this.d))*this.dir
   if(gap< -44||gap>195)continue
   if(this.id&&(d<10||d>len-10))continue
   const x=-a.dir*width(this.id,d)*(a.lane?.295:a.type==='bus'?.708:.741)
   near.push({a,d,gap,x})
  }
 }
 step(dt,input){
   const {tune,id,dir}=this,w=width(id,this.d),edge=w-1.04
   this.time+=dt;this.cool=Math.max(0,this.cool-dt);this.shake=Math.max(0,this.shake-dt)
   const steer=input.axis??(+!!input.right-+!!input.left)
   if(input.brake||input.drift||steer)this.cruise=false
   this.brake=!!input.brake
   if(!input.nitro)this.lock=false
   this.boost=!!(input.nitro&&!this.brake&&!this.lock&&this.nitro>0)
   this.nitro=clamp(this.nitro+(this.boost?-.21/tune.nitro:.053)*dt,0,1)
   if(!this.nitro)this.lock=true
   const f=basis(id,this.d),b=basis(id,this.d+dir*14),curve=angle(f.yaw-b.yaw)/14
   let top=(this.boost?48.2:36.75)*tune.top
   let autoLane=-w*(id?.28:.65)
   if(this.cruise&&!input.gas&&!this.boost){
    top=Math.min(id?19:25,Math.sqrt(8.1/(.002+Math.abs(curve))))
    const traffic=this.near.filter(a=>a.a.dir===dir&&a.gap>-9&&a.gap<49)
    if(traffic.length){
     autoLane=id?-.52:-w*.31
     for(let o of traffic)if(Math.abs(autoLane-o.x*dir)<1.96&&o.gap>0)top=Math.min(top,Math.max(1,o.a.speed+(o.gap-13)*.56))
    }
   }
   let acc=this.brake?-22*tune.grip:input.gas||this.boost||this.cruise?(this.boost?14.8:11.7-.146*this.v)*tune.accel:-2.48-.062*this.v
   if(this.v>top)acc=Math.min(acc,-10)
   this.v=clamp(this.v+dt*(acc-Math.abs(curve)*this.v*this.v*.166/tune.grip),0,48.2*tune.top)
   this.steer=lerp(this.steer,steer,1-Math.exp(-dt*12*tune.grip))
   const lat=this.cruise?clamp((autoLane-this.x)*3,-5,5):(5.4+this.v*.078)*this.steer*smooth(this.v,0,5)-curve*this.v*this.v*.049/tune.grip
   this.vx=dynamics(this,dt,input,lat,curve,8)
   this.x+=dt*this.vx
   if(Math.abs(this.x)>edge){
    if(Math.abs(this.vx)>2.3&&this.v>8&&!this.cool){this.hits++;this.v*=.78;this.shake=.23;this.cool=.75}
    this.x=clamp(this.x,-edge,edge);this.vx=0
   }
   let step=this.v*dt,prev=this.d
   this.travel+=step;this.d+=step*dir;this.peak=Math.max(this.v,this.peak)
   if(!id){
    this.d=wrap(this.d)
    if(this.entry){
     const gap=signed(this.entry.at-prev)*dir
     if(gap<=step)this.branch(step-gap)
    }
   }else if((dir===1&&this.d>=roads[id].length)||(dir===-1&&this.d<=0)){
    const a=roads[id],out=dir===1?this.d-a.length:-this.d
    this.id=0;this.dir=this.backDir
    this.d=wrap(stops[dir===1?a.end:a.start].at+this.dir*out);this.align()
   }
   this.observe()
   if(!this.cool&&this.v>2)for(const {a,x,gap} of this.near){
    const dx=this.x-x*this.dir,limit=a.type==='bike'?1.36:a.type==='bus'?2.18:1.93
    if(gap>0&&gap<(a.type==='bike'?3.1:a.type==='bus'?6.63:4.52)&&Math.abs(dx)<limit&&(a.dir!==this.dir||a.speed<this.v||Math.abs(this.vx)>1)){
      this.v*=a.dir!==this.dir?.34:.55;this.hits++;this.shake=.31;this.cool=1.16
      let side=dx>0?1:-1
      if(Math.abs(x*this.dir+side*limit)>edge)side*=-1
      this.x=clamp(x*this.dir+side*limit,-edge,edge);this.vx=side*1.23;break
    }
   }
 }
}
