import {dynamics} from './handling.js'
import {clamp,lerp,smooth,turn,half,length as L} from './road.js'
export const turns=[[302,1],[337,-1],[642,1],[779,-1],[819,1],[1102,1],[1189,-1],[1328,1],[1676,-1],[1810,1],[1977,-1]]
export const regions=[[0,'Swayambhu'],[74,'Swayambhu Marg'],[635,'Dallu'],[1219,'Dallu Bridge'],[1326,'Pushpalal Path'],[1675,'Ashok Binayak Marg'],[1981,'Maru'],[2098,'Basantapur']]
const pad=n=>String(Math.floor(n)).padStart(2,"0")
export const timeText=t=>pad(t/60)+":"+pad(t%60)+"."+pad(t*100%100)

// Independent driver profiles. All speeds are in metres/second, all timers in seconds.
// The first driver carries speed on the straights. The second has more cornering grip.
const levels={
 normal:[[35.8,10.1,199,0],[34.5,9.6,186,0]],
 hard:[[37.85,11.3,180,.95],[37.05,11.7,148,.88]],
 expert:[[42.1,12.7,161,1.12],[41.5,13.1,140,1.12]]
}
function driver(i,[pace,accel,penalty,tank]){
 const side=i?1:-1
 return {d:i?6:11,x:1.72*side,v:0,side,type:'sport',pace,accel,penalty,tank,
  charge:tank,boost:false,brake:false,vx:0,steer:0,line:1.72*side,planIn:0,
  finishTime:null,refill:0,corner:pace,draft:0}
}
// Anticipate the apex, move to the outside on entry and unwind the wheel after the bend.
function plan(r,opponent,player,traffic){
 const d=r.d,inside=turn(d+7),entry=turn(d+36),exit=turn(d-17),limit=half(d)-1.14
 const line=clamp(inside*65-entry*25-exit*15,-1.86,1.86)
 const pref=clamp(r.side*(.99+.23*Math.sin(d*.019))+line,-limit,limit)
 let pace=Infinity
 // Work back from each future corner using braking distance. Gentle bends stay flat out.
 for(let x=0;x<=64;x+=4){
  const k=Math.max(0,Math.abs(turn(d+x))-.010)
  if(!k)continue
  const vmax=Math.max(19,r.pace-k*r.penalty)
  pace=Math.min(pace,Math.sqrt(vmax*vmax+30*x))
 }
 const obstacles=[]
 r.draft=0
 const watch=(a,racer)=>{
  const delta=a.d-d
  if(delta < -5.7||delta>82)return
  const closing=r.v-a.v
  const t=(delta-4.6)/Math.max(closing,1)
  if(racer&&delta>5&&delta<26&&Math.abs(a.x-r.x)<1.16)r.draft=1
  if(!racer&&t>1.31||racer&&delta>Math.max(17,closing*1.5+4))return
  const side=delta>0?Math.sign(r.x-a.x):Math.sign(r.x-a.x)||r.side
  const size=a.type==='bike'?1.55:a.type==='taxi'?1.92:2.12
  let lane=a.x
  if(!racer){
   // The two traffic lanes narrow in the old town.
   lane=half(d+r.v*clamp(t,0,1.24))*(a.type==='bike'?.655:.537)*a.side
  }
  obstacles.push({x:lane,side,size,urgency:clamp(1.39-t,.08,1.5),lock:delta<5.7||t<.34})
 }
 for(const a of traffic)watch(a,false)
 watch(player,true);watch(opponent,true)
 // Compare candidate gaps. Close hazards take priority, then line and steering effort.
 let low=Infinity,target=r.x
 for(let i=-9;i<=9;i++){
  const x=i*limit/9
  let cost=(x-pref)**2+.48*(x-r.line)**2+.11*(x-r.x)**2
  for(const obstacle of obstacles){
   let dx=x-obstacle.x,overlap=Math.max(0,obstacle.size-Math.abs(dx))
   cost+=obstacle.urgency*(58*overlap*overlap+6*overlap)
   if(obstacle.lock&&dx*obstacle.side<0)cost+=700
  }
  if(cost<low){low=cost;target=x}
 }
 r.line=target
 r.corner=pace
}
function runDriver(r,other,player,traffic,dt){
 if(r.d>=L+21)return
 r.planIn-=dt
 if(r.planIn<=0){
  plan(r,other,player,traffic)
  r.planIn+=.051
 }
 const turnNow=turn(r.d)
 // Commit to a pass, but yield when a car alongside closes the lane.
 let left=1.08-half(r.d),right=-left,blocked=Infinity
 for(const a of [player,other,...traffic]){
  let gap=a.d-r.d
  if(gap < -4.8||gap>17)continue
  const room=a.type==='bike'?1.42:a.type==='taxi'?1.82:1.99
  const reach=4.64+Math.max(0,r.v-a.v)*.075
  if(gap<reach){
   if(a.x>r.x)right=Math.min(right,a.x-room)
   else left=Math.max(left,a.x+room)
  }
  if(gap>0&&a.v>=0&&a.v<r.v&&Math.abs(a.x-r.x)<room&&gap<4.7+.33*(r.v-a.v)){
   blocked=Math.min(blocked,Math.max(0,a.v+2*(gap-4.7)))
  }
 }
 const maxSideSpeed=Math.min(7.8,r.v*.36)
 const want=clamp((r.line-r.x)*5,-maxSideSpeed,maxSideSpeed)
 r.vx=lerp(r.vx,want,1-Math.exp(-dt*10))
 if(left<=right){
  let n=r.x+dt*r.vx
  r.x+=clamp(clamp(n,left,right)-r.x,-dt*8,dt*8)
 }
 r.x=clamp(r.x,1.057-half(r.d),half(r.d)-1.057)
 r.steer=clamp(r.vx*.115+turnNow*r.v*.22,-1,1)
 r.refill-=dt
 // Save boost for straight stretches and the final sprint. No distance-based catch-up.
 const canBoost=blocked===Infinity&&r.corner>r.pace+3&&r.charge>0
 if(r.boost&&(!canBoost||r.charge<.013)){
  r.boost=false;r.refill=3.2
 }else if(!r.boost&&canBoost&&r.refill<0&&r.v>r.pace*.7&&(r.charge>.36||L-r.d<157)){
  r.boost=true
 }
 r.charge=clamp(r.charge+(r.boost?-.254:.039)*dt,0,r.tank)
 const target=Math.min(r.pace+.35*Math.sin(r.d*.024)+(r.boost?9.2:r.draft*.95),r.corner,blocked)
 r.brake=r.v>target+1.4
 const accel=r.accel*(r.boost?1.35:1)-.113*r.v
 r.v=Math.max(0,r.v+clamp(target-r.v,-dt*(blocked<r.v?25:16),dt*accel))
 const old=r.d
 r.d+=dt*r.v*clamp(1+r.x*turnNow,.86,1.12)
 if(old<L&&r.d>=L)r.finishTime=player.time-dt*(r.d-L)/(r.d-old)
}
export class Race{
 constructor({type="sport",top=1,accel=1,grip=1,nitro=1,difficulty='hard'}={}){
  this.tune={type,top,accel,grip,nitro};this.difficulty=difficulty
  this.d=0;this.x=0;this.v=0;this.peak=0;this.nitro=1;this.boost=false;this.time=0;this.vx=0;this.steer=0;this.shake=0;this.hits=0;this.cool=0;this.lock=false;this.brake=false
  this.finishTime=null
  this.rivals=(levels[difficulty]||levels.hard).map((profile,i)=>driver(i,profile))
  this.cars=[];this.place=3
  const set=[[80,1],[228,-1],[335,1],[436,-1],[553,1],[684,1],[749,-1],[891,1],[942,-1],[1145,1],[1236,-1],[1367,1],[1496,-1],[1559,1],[1751,1],[1832,-1],[1930,1],[2045,1],[2190,1],[2333,1],[2468,1],[2600,1],[2731,1],[2868,1]]
  set.forEach(([d,side],i)=>{
    let type=['bike','taxi','van','bike','taxi','bike','van'][i%7]
    this.cars.push({d,x:side*half(d)*.58,v:side===1?-9.65:8.33,side,type})
  })
  this.field=this.rivals.concat(this.cars)
 }
 impact(severity){
  if(this.cool>0)return
  this.hits++;this.shake=.23+severity*.12;this.v*=1-severity;this.cool=.68
 }
 step(dt,input){
  if(this.d>=L)return
  const tune=this.tune
  this.time+=dt;this.shake=Math.max(0,this.shake-dt);this.cool=Math.max(0,this.cool-dt)
  const steer=input.axis??(Number(!!input.right)-Number(!!input.left))
  this.steer=lerp(this.steer,steer,1-Math.exp(-dt*12*tune.grip))
  this.brake=!!input.brake
  if(!input.nitro)this.lock=false
  this.boost=!!(input.nitro&&!this.lock&&!this.brake&&this.nitro>0)
  this.nitro=clamp(this.nitro+(this.boost?-.242/tune.nitro:.041)*dt,0,1)
  if(this.nitro<=0)this.lock=true
  const curve=turn(this.d),power=input.gas||this.boost,top=(this.boost?48.2:36.75)*tune.top
  let accel=this.brake?-23*tune.grip:power?(this.boost?14.8:11.7-.146*this.v)*tune.accel:-2.4-.058*this.v
  if(this.cool>.22&&accel>0)accel*=.19
  if(this.v>top)accel=Math.min(accel,-9)
  this.v=clamp(this.v+dt*(accel-Math.abs(curve)*this.v*this.v*.138/tune.grip),0,48.2*tune.top)
  this.peak=Math.max(this.peak,this.v)
  // Road-frame handling. Entering a bend fast pushes the car to the outside.
  let lateral=(5.4+this.v*.068)*this.steer*smooth(this.v,0,6)-curve*this.v*this.v*.083/(tune.grip*tune.grip)
  this.vx=dynamics(this,dt,input,lateral,curve,7.6)
  this.x+=this.vx*dt
  const edge=half(this.d)-1.058
  if(Math.abs(this.x)>edge){
   let dir=Math.sign(this.x)
   this.x=dir*(edge-.012)
   if(Math.abs(this.vx)>1.68&&this.v>6){this.impact(.35);this.x-=dir*.139}
   this.vx=-this.vx*.21;this.v=Math.max(0,this.v-dt*6.3)
  }
  const old=this.d
  this.d+=dt*this.v*clamp(1+this.x*curve,.86,1.12)
  for(let a of this.cars){
   a.d+=a.v*dt
   a.x=a.side*half(a.d)*(a.type==='bike'?.655:.537)
  }
  const [a,b]=this.rivals
  runDriver(a,b,this,this.cars,dt)
  runDriver(b,a,this,this.cars,dt)
  for(let a of this.field){

   const dd=a.d-this.d,wide=a.type==='bike'?1.29:a.type==='taxi'?1.72:1.88
   const gap=a.type==='bike'?2.9:a.type==='taxi'?3.93:4.37
   if(Math.abs(dd)>gap||Math.abs(this.x-a.x)>wide)continue
   const rival=a.type==='sport',rear=dd>0&&a.v<this.v
   if(this.v>2&&(rear||Math.abs(this.vx)>2))this.impact(rival?.134:a.v<0?.68:.52)
   let dir=this.x>a.x?1:-1
   if(Math.abs(a.x+dir*wide)>edge)dir=-dir
   // Smooth the glancing impact. Rear contact limits progress until a pass is available.
   if(rear&&a.v>=0&&dd>gap-.95){
    this.v=Math.min(this.v,a.v)
    this.d=Math.max(old,Math.min(this.d,a.d-gap))
   }
   this.x+=clamp(a.x+dir*wide-this.x,-9*dt,9*dt)
   this.vx=dir*1.18
  }
  const bound=half(this.d)-1.058
  this.x=clamp(this.x,-bound,bound)
  if(this.d>=L){
   this.finishTime=this.time-dt*(this.d-L)/(this.d-old)
   this.time=this.finishTime;this.d=L
  }
  this.place=1+this.rivals.filter(r=>this.finishTime!==null?r.finishTime!==null&&r.finishTime<this.finishTime:r.d>this.d).length
 }
}

