export class Sound {
 enabled=true
 init(){
  try{
   if(this.ctx){this.ctx.resume().catch(()=>{});return}
   const a=this.ctx=new AudioContext(),master=this.master=a.createGain()
   master.gain.value=this.enabled?.38:0;master.connect(a.destination)
   const lp=this.filter=a.createBiquadFilter()
   lp.type='lowpass';lp.frequency.value=500
   const amp=this.motor=a.createGain();amp.gain.value=0;amp.connect(master);lp.connect(amp)
   this.waves=[.5,1,1.005,2.001].map((ratio,i)=>{
    let o=a.createOscillator(),mix=a.createGain()
    mix.gain.value=[.48,.71,.44,.31][i];o.type=i===0?'triangle':'sawtooth';o.frequency.value=34*ratio
    o.connect(mix);mix.connect(lp);o.start();return {o,ratio}
   })
   const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=buf.getChannelData(0)
   for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
   const wind=a.createBufferSource();wind.buffer=buf;wind.loop=true
   const f=this.airFilter=a.createBiquadFilter()
   f.type='lowpass';f.frequency.value=740
   const vol=this.air=a.createGain();vol.gain.value=0;wind.connect(f);f.connect(vol);vol.connect(master);wind.start()
   const scrub=this.scrub=a.createBiquadFilter(),tire=this.tire=a.createGain()
   scrub.type='bandpass';scrub.Q.value=5;scrub.frequency.value=950
   tire.gain.value=0;wind.connect(scrub);scrub.connect(tire);tire.connect(master)
   const tone=a.createOscillator(),mix=a.createGain()
   tone.type='sine';mix.gain.value=.036;tone.connect(mix);mix.connect(tire);tone.start();this.whine=tone
  }catch(e){this.ctx=null}
 }
 setEnabled(enabled){
  this.enabled=enabled
  if(this.ctx)this.master.gain.setValueAtTime(enabled?.38:0,this.ctx.currentTime)
 }
 suspend(){
  this.setEnabled(false)
  this.ctx?.suspend().catch(()=>{})
 }
 resume(enabled){
  this.setEnabled(enabled)
  this.ctx?.resume().catch(()=>{})
 }
 note(hz,duration,gain=.15,delay=0,end=hz){
  if(!this.ctx)return
  const a=this.ctx,t=a.currentTime+delay,o=a.createOscillator(),v=a.createGain()
  o.connect(v);v.connect(this.master);o.type='triangle'
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(gain,t+.008);v.gain.exponentialRampToValueAtTime(.001,t+duration)
  o.start(t);o.stop(t+duration+.02)
 }
 update(active,r,gas,gear){
  if(!this.ctx)return
  const t=this.ctx.currentTime
  const skid=active?(r.skid||0):0
  this.tire.gain.setTargetAtTime(.91*skid,t,.045)
  const squeal=690+5*r.v+68*Math.sin(t*22)+190*skid
  this.scrub.frequency.setTargetAtTime(squeal*1.36,t,.04)
  this.whine.frequency.setTargetAtTime(squeal,t,.042)
  const hz=36+(r.v*3.6-[0,26,52,78,104,130][gear-1])*1.66+gear*5+Math.sin(t*21)*.6
  for(let {o,ratio} of this.waves)o.frequency.setTargetAtTime((hz+skid*14)*ratio*(r.tune.type==="vortex"?1.16:r.tune.type==="ridge"?.82:1),t,.045)
  this.motor.gain.setTargetAtTime(!active?0:gas?.185:.088,t,.042)
  this.filter.frequency.setTargetAtTime(gas?hz*5:hz*2,t,.06)
  this.air.gain.setTargetAtTime(!active?0:r.shake>.13?.39:r.boost?.136:.002*r.v,t,.053)
  this.airFilter.frequency.setTargetAtTime(r.boost?2600:460+r.v*10,t,.055)
 }
}
