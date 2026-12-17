const $=id=>document.getElementById(id)
// Mouse users can latch gas and drift to steer with one pointer. Touch buttons
// also support simultaneous presses. Road dragging is an analog alternative.
export function controls(keys,live){
 let gas=false,drift=false,ptr=null,origin,steering=0
 function refresh(){
  for(const el of document.querySelectorAll('#touch button')){
   const key=el.dataset.key
   const held=keys.has(key)||(key==='KeyW'&&(gas||ptr!==null))||(key==='Space'&&drift)
   el.classList.toggle('pressed',held)
   el.setAttribute('aria-pressed',String(held))
  }
 }
 function clear(){
   gas=drift=false;ptr=null;steering=0;keys.clear();refresh()
 }
 for(const el of document.querySelectorAll('#touch button')){
   const key=el.dataset.key
   el.onpointerdown=e=>{
     if(!live())return
     e.preventDefault();el.setPointerCapture(e.pointerId)
     if(key==='KeyS')gas=drift=false
     if(e.pointerType==='mouse'&&key==='KeyW')gas=!gas
     else if(e.pointerType==='mouse'&&key==='Space')drift=!drift
     else keys.add(key)
     refresh()
   }
   el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>{keys.delete(key);refresh()}
 }
 const canvas=$('screen')
 canvas.onpointerdown=e=>{
   if(!live()||ptr!==null||e.button!==0)return
   ptr=e.pointerId;origin=e.clientX;steering=0
   canvas.setPointerCapture(ptr);refresh()
 }
 canvas.onpointermove=e=>{
   if(e.pointerId!==ptr)return
   const d=e.clientX-origin
   steering=Math.sign(d)*Math.min(1,Math.max(0,Math.abs(d)-4)/Math.min(96,innerWidth*.16))
 }
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{
   if(e.pointerId===ptr){ptr=null;steering=0;refresh()}
 }
 return {clear,read(){
   const axis=+(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
   return {axis:axis||steering,gas:gas||ptr!==null||keys.has('ArrowUp')||keys.has('KeyW'),
    brake:keys.has('ArrowDown')||keys.has('KeyS'),drift:drift||keys.has('Space'),
    nitro:keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyX')}
 }}
}
