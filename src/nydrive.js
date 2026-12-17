import {dynamics} from './handling.js'
import data from './ny.json'
import {clamp,lerp,pi,angle,smooth} from './road.js'
export const places=data.places,nodes=new Map(),edges=[],roads=[]
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
function vertex(p){
 const key=p.join()
 if(!nodes.has(key))nodes.set(key,{p,x:p[0],z:p[1],in:[],out:[],names:new Set(),radius:0})
 return nodes.get(key)
}
function add(name,w,both,lanes,pts){
 const a=vertex(pts[0]),b=vertex(pts.at(-1)),ds=[0]
 for(let j=1;j<pts.length;j++)ds.push(ds[j-1]+dist(pts[j],pts[j-1]))
 const yaw=(p,q)=>Math.atan2(p[0]-q[0],p[1]-q[1])
 const e={id:edges.length,a,b,pts,name,w,both,lanes,ds,length:ds.at(-1),yaw:yaw(pts[0],pts[1]),end:yaw(pts.at(-2),pts.at(-1))}
 a.out.push(e);b.in.push(e);a.names.add(name);b.names.add(name)
 a.radius=Math.max(a.radius,w/2);b.radius=Math.max(b.radius,w/2)
 edges.push(e);return e
}
for(let [name,w,both,l,pts] of data.streets){
 const e=add(name,w,both,l,pts)
 roads.push(e)
 if(both){const rev=add(name,w,both,l,[...pts].reverse());rev.rev=e;e.rev=rev}
}
export const hubs=places.map(([,p])=>vertex(p))
export const streetLength=roads.reduce((n,e)=>n+e.length,0)
export function streetPoint(e,d){
 let i=1
 while(i<e.ds.length-1&&e.ds[i]<d)i++
 const p=e.pts[i-1],q=e.pts[i],f=(d-e.ds[i-1])/(e.ds[i]-e.ds[i-1]||.01)
 return [lerp(p[0],q[0],f),lerp(p[1],q[1],f)]
}
for(let e of edges){
 e.options=e.b.out.filter(f=>f.b!==e.a)
 if(!e.options.length)e.options=e.b.out.slice()
 e.options.sort((a,b)=>angle(e.end-a.yaw)-angle(e.end-b.yaw))
 const cost=a=>Math.abs(angle(e.end-a.yaw))+(a.name===e.name?0:.26)
 e.forward=e.options.reduce((a,b)=>cost(a)<cost(b)?a:b)
}
const saved=new Map()
function destination(v){
 if(saved.has(v))return saved.get(v)
 const queue=[v],table=new Map([[v,{len:0,via:null}]])
 while(queue.length){
  const n=queue.pop(),d=table.get(n).len
  for(const e of n.in){
   const len=e.length+d
   if((table.get(e.a)?.len??Infinity)>len+.001){
    table.set(e.a,{len,via:e});queue.push(e.a)
   }
  }
 }
 saved.set(v,table);return table
}
export function route(a,b){
 const t=destination(b),path=[],pts=[a.p]
 let n=a
 while(n!==b&&path.length<500){
  const e=t.get(n)?.via
  if(!e)break
  path.push(e);pts.push(...e.pts.slice(1));n=e.b
 }
 return {path,pts,length:t.get(a)?.len||0}
}
export const sprint=route(hubs[8],hubs[3])
const through=(e,d,prev,next)=>d<0&&prev?streetPoint(prev,prev.length+d):d>e.length&&next?streetPoint(next,d-e.length):streetPoint(e,d)
export function pose(e,d,x=0,prev=null,next=null,round=1){
 const sample=s=>through(e,s,prev,next)
 const soft=s=>{
  let p=sample(s)
  if(!round)return p
  const a=sample(s-4.65),b=sample(s+4.65)
  return [p[0]*.5+(a[0]+b[0])*.25,p[1]*.5+(a[1]+b[1])*.25]
 }
 const p=soft(d),a=soft(d-2.4),b=soft(d+2.4)
 let yaw=Math.atan2(a[0]-b[0],a[1]-b[1])
 if(Math.hypot(b[0]-a[0],b[1]-a[1])<.16)yaw=e.yaw
 return {x:p[0]+x*Math.cos(yaw),z:p[1]-x*Math.sin(yaw),yaw}
}
export function pathPose(path,d,x=0){
 let j=0
 while(j<path.length-1&&d>path[j].length)d-=path[j++].length
 return pose(path[j],d,x,path[j-1],path[j+1])
}
const defaultX=e=>e.both?e.w*.23:0
const signOf=(e,f)=>angle(e.end-f.yaw)
export const arrow=(e,f)=>{const v=signOf(e,f);return Math.abs(v)>2.66?'↶':v<-.52?'↰':v>.52?'↱':'↑'}
export const turnName=(e,f)=>{const v=signOf(e,f);return Math.abs(v)>2.66?'Turn back':v<-.52?'Left':v>.52?'Right':'Straight'}
export class NewYork{
 constructor(start=8,goal=3,tune={},race=false){
  this.race=race;this.start=start;this.goal=goal;this.target=hubs[goal]
  this.tune={top:1,grip:1,nitro:1,accel:1,...tune}
  const e=hubs[start]
  this.edge=destination(this.target).get(e)?.via||e.out[0]
  if(goal===start)this.target=null
  this.s=this.d=this.time=this.travel=this.v=this.vx=this.hits=this.cool=this.shake=this.peak=this.steer=0
  this.length=race?sprint.length:Infinity
  this.x=defaultX(this.edge);this.nitro=1;this.place=3;this.boost=this.brake=this.cruise=this.lock=false
  this.prev=null;this.arrived=-1;this.choose()
  this.rivals=[];this.traffic=[];this.nearby=[]
  if(race){
   const levels={normal:[32.1,31.1],hard:[37.8,37.15],expert:[42.6,41.7]}
   this.rivals=(levels[tune.difficulty]||levels.hard).map((pace,i)=>({pace,side:i?1:-1,d:9.5-i*3,x:i?2.1:-2.1,v:0,brake:false}))
   for(let j=0;j<16;j++)this.traffic.push({type:j%3===2?'sedan':'taxi',d:92+j*152+(j%3)*13,x:[2.39,-2.29,.19,-2.67,2.43,-.37,2.64,-2.5,.14,-2.51,2.3,-.43,2.27,-2.4,.37,-2.3][j],v:9.5+j%3})
  }else{
   if(this.edge.length>47){
    this.traffic.push({edge:this.edge,s:Math.min(57,this.edge.length*.6),type:'taxi',v:10.1,x:this.edge.both?defaultX(this.edge):this.edge.w*.224,phase:0})
    if(this.edge.length>112)this.traffic.push({edge:this.edge,s:94,type:'sedan',v:12.5,x:this.edge.both?defaultX(this.edge):-this.edge.w*.232,phase:2})
   }
   for(const link of edges){
    if(link.length<41||((link.id*67+101)%100)>55)continue
    let d=(.1+.8*(link.id*.618033%1))*link.length
    if(Math.hypot(link.a.x-e.x,link.a.z-e.z)<38||Math.hypot(link.b.x-e.x,link.b.z-e.z)<38)continue
    const type=link.id%13===0&&link.w>8?'truck':link.id%2?'sedan':'taxi'
    this.traffic.push({edge:link,s:d,type,v:8.8+link.id%6,x:defaultX(link)+(link.both?0:link.w*.154),phase:link.id})
   }
  }
  this.observe()
 }
 choose(){
  const e=this.edge
  if(this.target===e.b){this.after=e.forward;this.path=[e.b.p];this.rest=0}
  else if(this.target){
   const remaining=route(e.b,this.target)
   this.after=remaining.path[0]||e.forward;this.path=remaining.pts;this.rest=remaining.length
  }else{this.after=e.forward;this.path=[];this.rest=0}
  this.picked=false
 }
 pick(direction){
  if(this.race)return
  const e=this.edge,choices=e.options
  if(choices.length<2)return
  let i=choices.indexOf(this.after)
  const index=clamp(i+direction,0,choices.length-1)
  if(i===index)return
  this.after=choices[index]
  this.picked=true
  const after=this.target?route(this.after.b,this.target):null
  this.path=[...this.after.pts,...(after?.pts.slice(1)||[])]
  this.rest=this.after.length+(after?.length||0)
 }
 reverse(){
  if(!this.edge.rev||this.race)return
  this.edge=this.edge.rev;this.s=this.edge.length-this.s;this.x=defaultX(this.edge);this.vx=0;this.prev=null;this.v=Math.min(this.v,4);this.choose();this.cool=1.7
 }
 get position(){return pose(this.edge,this.s,this.x,this.prev,this.after)}
 get trail(){return [streetPoint(this.edge,this.s),...this.edge.pts.filter((_,i)=>this.edge.ds[i]>this.s),...this.path.slice(1)]}
 observe(){
  this.nearby.length=0
  if(this.race){
   for(let o of [...this.traffic,...this.rivals])if(o.d>this.d-15&&o.d<this.d+235&&o.d<this.length+12){
    o.pose=pathPose(sprint.path,o.d,o.x);this.nearby.push(o)
   }
   return
  }
  const p=this.position
  for(let o of this.traffic){
   let e=o.edge
   if(Math.abs(e.a.x-p.x)>e.length+157||Math.abs(e.a.z-p.z)>e.length+157)continue
   const q=pose(e,o.s,o.x,o.prev,e.forward)
   if((p.x-q.x)**2+(p.z-q.z)**2<150*150){o.pose=q;this.nearby.push(o)}
  }
 }
 moveOthers(dt){
  if(!this.race){
   for(const o of this.traffic){
    o.s+=dt*o.v
    if(o.s>=o.edge.length){
     o.s-=o.edge.length;o.prev=o.edge
     let a=o.edge.options
     o.edge=(++o.phase%4===0)?a[(o.phase>>2)%a.length]:o.edge.forward
     o.x=defaultX(o.edge)+(o.edge.both?0:o.edge.w*.154)
    }
   }
   return
  }
  for(let o of this.traffic)o.d+=dt*o.v
  for(let o of this.rivals){
   if(o.d>this.length+18)continue
   const ahead=this.traffic.find(t=>t.d>o.d-8&&t.d<o.d+66)
   let aim=ahead?(Math.abs(ahead.x)<.9?o.side*2.63:(ahead.x>0?-1.34:1.34)):o.side*1.75
   const other=this.rivals[0]===o?this.rivals[1]:this.rivals[0]
   if(Math.abs(other.d-o.d)<5.2&&Math.abs(other.x-aim)<1.95)aim=clamp(other.x+o.side*2.08,-3.28,3.28)
   if(Math.abs(this.d-o.d)<5&&Math.abs(this.x-aim)<2)aim=clamp(this.x+(o.x>=this.x?2.1:-2.1),-3.33,3.33)
   o.x+=clamp(aim-o.x,-dt*5.67,dt*5.67)
   const nitro=(o.d>225&&o.d<390)||(o.d>1100&&o.d<1280)||o.d>2220
   const max=o.pace+(nitro?6.3:0)+Math.sin(o.d*.017)*.61
   o.v=clamp(o.v+dt*(10.71-o.v*.114+(nitro?5:0)),0,max)
   o.d+=o.v*dt
   if(o.d>=this.length&&!o.finished)o.finished=this.time-(o.d-this.length)/o.v
  }
  this.place=1+this.rivals.filter(o=>o.d>this.d).length
 }
 step(dt,k){
  if(this.d>=this.length)return
  const t=this.tune,e=this.edge,left=e.length-this.s,turn=Math.abs(signOf(e,this.after))
  this.time+=dt;this.cool=Math.max(0,this.cool-dt);this.shake=Math.max(0,this.shake-dt)
  let steer=k.axis??(+!!k.right-+!!k.left)
  if(k.brake||k.drift||steer)this.cruise=false
  this.brake=!!k.brake
  this.steer=lerp(this.steer,steer,1-Math.exp(-dt*12*t.grip))
  if(!k.nitro)this.lock=false
  this.boost=!!(k.nitro&&!this.brake&&!this.lock&&this.nitro>0)
  this.nitro=clamp(this.nitro+(this.boost?-.242/t.nitro:.041)*dt,0,1)
  if(!this.nitro)this.lock=true
  let top=(this.boost?48.2:36.75)*t.top
  if(this.cruise&&!k.gas&&!this.boost)top=Math.min(19,top)
  if(turn>.5)top=Math.min(top,Math.sqrt(74+29*Math.max(0,left-4)))
  let acc=k.brake?-23*t.grip:k.gas||this.boost||this.cruise?(this.boost?14.8:11.7-.146*this.v)*t.accel:-2.58-.077*this.v
  if(this.v>top)acc=Math.min(acc,turn>.5?-18:-10)
  this.v=clamp(this.v+dt*acc,0,48.2*t.top)
  if(!this.race&&turn>.6&&left<4)this.v=Math.min(this.v,11.2)
  this.peak=Math.max(this.v,this.peak)
  const center=defaultX(e),limit=e.w/2-1.04
  let autoX=center
  if(this.cruise){
   let close=this.nearby.find(o=>o.edge===e&&o.s>this.s&&o.s<this.s+33)
   if(close){
    autoX=e.both?.9:Math.max(-limit+.2,-1.76)
    if(Math.abs(close.x-autoX)<2.15)this.v=Math.min(this.v,Math.max(1.5,close.v+(close.s-this.s-11)*.55))
   }
  }
  const desired=this.cruise?clamp((autoX-this.x)*3,-5,5):this.steer*(5.2+this.v*.078)*smooth(this.v,0,4)
  this.vx=dynamics(this,dt,k,desired,0,8.4);this.x+=dt*this.vx
  if(!this.race&&left<14&&turn>.57)this.x=lerp(this.x,0,Math.min(1,dt*this.v*.21))
  if(Math.abs(this.x)>limit){
   if(Math.abs(this.vx)>1.85&&!this.cool&&this.v>6){this.hits++;this.v*=.74;this.shake=.19;this.cool=.65}
   this.x=clamp(this.x,-limit,limit);this.vx=0
  }
  let advance=Math.min(this.v*dt,this.length-this.d)
  this.d+=advance;this.travel=this.d;this.s+=advance
  if(this.s>=e.length-1e-8&&this.d<this.length-1e-8){
   if(this.target===e.b){this.arrived=this.time+4;this.target=null}
   this.s-=e.length;this.prev=e;this.edge=this.after;this.choose()
   const lim=this.edge.w/2-1.04
   this.x=clamp(this.x,-lim,lim)
  }
  this.moveOthers(dt)
  if(!this.cool&&this.v>1.7){
   for(let o of this.race?[...this.rivals,...this.traffic]:this.nearby){
    if(!this.race&&o.edge!==e)continue
    const gap=this.race?o.d-this.d:o.s-this.s
    if(gap<=0||gap>4.6||Math.abs(o.x-this.x)>1.92||o.v>this.v&&Math.abs(this.vx)<1)continue
    let side=this.x>=o.x?1:-1
    if(Math.abs(o.x+side*2.02)>limit)side*=-1
    this.v*=o.side?.84:.55;this.cool=1.28;this.hits++;this.shake=.25;this.x=clamp(o.x+side*2.01,-limit,limit);this.vx=side;break
   }
  }
  if(this.race&&this.d>=this.length)this.d=this.length
 }
}
