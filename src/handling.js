const clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
const mix=(a,b,f)=>a+(b-a)*f
// Road-relative speed in m/s. The handbrake breaks rear grip, then lateral velocity
// and body yaw recover separately as the tires regain traction.
export function dynamics(r,dt,key,target,curve,response){
 const truck=r.tune.type==='ridge', steer=r.steer, speed=r.v
 if(!r.ride){
  r.ride=Array.from({length:4},()=>({y:0,v:0,road:0}))
  r.prevSpeed=speed;r.slide=r.slip=r.combo=r.score=r.grace=r.bank=r.bankTime=r.skid=0;r.chain=1
 }
 const push=clamp((speed-5)/10,0,1)
 const lever=key.drift&&!r.cruise&&!key.brake&&r.cool<.35
 const request=lever?clamp(Math.abs(steer)*2+Math.abs(curve)*12,.06,1)*push:0
 r.slide=mix(r.slide,request,1-Math.exp(-dt*(lever?10:4.6*r.tune.grip)))
 const kick=clamp(steer*1.15+curve*8,-1,1)
 const angle=kick*r.slide*(truck?.38:.56)
 r.slip=mix(r.slip,angle,1-Math.exp(-dt*(lever?9:5.6)))
 r.skid=clamp((Math.abs(r.slip)*2.5+.15*r.slide)*push,0,1)
 const slide=r.slide
 if(key.drift){
  r.brake=true
  r.v=Math.max(0,r.v-dt*(2.5+slide*4.8+(1-Math.min(1,Math.abs(steer)*3))*8))
 }
 // Small steering changes can hold a slide. Countersteering restores grip sooner.
 const counter=r.vx*steer<0
 const traction=response*r.tune.grip*(truck?.87:1)*(1-slide*(counter?.31:.69))
 const vx=mix(r.vx,target*(1-slide*.48),1-Math.exp(-dt*traction))
 r.bankTime=Math.max(0,r.bankTime-dt)
 if(r.cool>.45){r.combo=r.grace=0;r.chain=1}
 else if(r.skid>.22&&speed>7&&lever){
  r.chain=Math.min(4,1+Math.floor(r.combo/94))
  r.combo+=dt*(38+speed*4.4)*r.skid*r.chain
  r.grace=.82
 }else if(r.combo>0&&(r.grace-=dt)<=0){
  r.bank=Math.floor(r.combo);r.score+=r.bank;r.bankTime=1.18
  r.nitro=Math.min(1,r.nitro+Math.min(.28,r.bank/920));r.chain=1;r.combo=0
 }
 // Four damped corner masses with front/rear travel offset over the same seam.
 const acc=clamp((speed-r.prevSpeed)/Math.max(.001,dt),-26,18);r.prevSpeed=speed
 const lateral=clamp((vx-r.vx)/Math.max(.001,dt)*.018+steer*.41+curve*speed*speed*.029,-1,1)
 const distance=r.travel??r.d, stiffness=truck?105:184, damping=truck?12.8:17
 for(let i=0;i<4;i++){
  const w=r.ride[i],side=i<2?-1:1,axle=i%2?1:-1
  const u=distance-axle*1.38+side*.23
  const seam=(u%37+37)%37
  w.road=push*(.006*Math.sin(u*1.42)+.004*Math.sin(u*3.18)+.044*Math.exp(-((seam-2)**2)/.7))
  const rest=w.road+(truck?1.42:1)*(-axle*acc*.002+side*lateral*.035)
  if(r.shake>.15&&r.bumpHit!==r.hits)w.v+=axle>0?.38:.91
  w.v+=dt*((rest-w.y)*stiffness-w.v*damping)
  w.y=clamp(w.y+w.v*dt,-.095,.123)
 }
 r.bumpHit=r.hits
 return vx
}
