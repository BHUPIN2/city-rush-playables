import * as T from 'three'
import {V,pi,clamp,range,random,canvas,textureMaterial,Batch} from './road.js'

export function sky(){
 const tex=canvas(6144,1170,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,925)
  grad.addColorStop(0,'#377db5');grad.addColorStop(.48,'#6bb8e3');grad.addColorStop(.81,'#b9e0ee');grad.addColorStop(.98,'#fff2d4')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  // Wind-stretched banks of clouds with stochastic wisps
  for(let k=0;k<100;k++){
   let x=random()*w,y=range(180,850),s=range(.25,1.6)
   for(let i=0;i<40;i++){
    let cx=x+range(-140,140)*s,cy=y+range(-18,22)*s,rad=range(24,73)*s*(1-.6*Math.abs(cx-x)/(145*s))
    let cloud=g.createRadialGradient(cx,cy,0,cx,cy,rad)
    cloud.addColorStop(0,'rgba(255,253,240,.34)');cloud.addColorStop(.6,'rgba(255,253,248,.16)');cloud.addColorStop(1,'rgba(255,254,245,0)')
    g.fillStyle=cloud;g.fillRect(cx-rad,cy-rad,rad*2,rad*2)
   }
  }
  function ridge(y,col,rough,level){
   let a=[y,y]
   while(a.length<w+1){
    let b=[];for(let k=0;k<a.length-1;k++)b.push(a[k],(a[k]+a[k+1])/2+range(-rough,rough))
    b.push(y);a=b;rough*=.625
   }
   for(let i=0;i<w;i++){
    const r=i/w*2*pi
    let yy=a[Math.floor(i/w*(a.length-1))]+(Math.sin(r*8+.9*level)+.4*Math.cos(r*21))*23
    g.fillStyle=col; g.fillRect(i,yy,1,h-yy)
    if(level===0 && yy<784){
      g.fillStyle='#fff6e6';g.fillRect(i,yy,1,(784-yy)*(.22+.16*Math.sin(r*151)+random()*.14))
    }
    if(level===2) {
     for(let j=0;j<4;j++){
       g.fillStyle=['#bdad9d','#e6c3a0','#dddbbf','#adc0bb'][Math.floor(random()*4)]
       g.fillRect(i,range(yy+6,955),range(.6,4),range(1,6))
     }
    }
   }
  }
  ridge(754,'#a9becd',50,0);ridge(815,'#879fad',44,1);ridge(872,'#779394',38,2)
  const haze=g.createLinearGradient(0,660,0,968);haze.addColorStop(0,'#fff2e600');haze.addColorStop(1,'#fff3df96');g.fillStyle=haze;g.fillRect(0,660,w,510)
 })
 const group=new T.Group(),sky=new T.Mesh(new T.CylinderGeometry(360,360,430,120,1,true),new T.MeshBasicMaterial({map:tex,side:T.BackSide,fog:false,depthWrite:false}))
 sky.position.y=119;sky.renderOrder=-100;group.add(sky);return group
}
function grain(g,w,h,amount){
 const id=g.getImageData(0,0,w,h),a=id.data
 for(let i=0;i<a.length;i+=4){
  let n=(random()+random()-1)*amount
  if(random()<.025)n*=2.1
  a[i]+=n;a[i+1]+=n;a[i+2]+=n
 }
 g.putImageData(id,0,0)
}
export function paving(type){
 let brick=type==='brick'||type==='walk',walk=type==='walk',warm=type==='sand'
 const tex=canvas(walk?256:1024,1024,(g,w,h)=>{
  g.fillStyle=brick?'#887461':warm?'#b4a28c':'#76757a'
  g.fillRect(0,0,w,h)
  if(brick){
    let dx=walk?52:48,dy=walk?32:32
    for(let j=0;j<h;j+=dy)for(let i=-(j/dy%2)*dx/2;i<w;i+=dx){
     let b=range(-17,13)|0
     g.fillStyle=walk?'rgb('+(163+b)+','+(147+b)+','+(133+b)+')':'rgb('+(176+b)+','+(122+b)+','+(97+b)+')'
     g.fillRect(i+.6,j+.6,dx-1.3,dy-1.5)
     g.fillStyle='rgba(255,242,210,.23)';g.fillRect(i+1,j+dy-2,dx-2,1.5)
    }
  }else{
   for(let i=0;i<180;i++){
    let x=range(0,w),y=range(0,h),r=range(4,100)
    let gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,i%3?'rgba(38,26,17,.094)':'rgba(250,236,193,.11)');gr.addColorStop(1,'#99846000')
    g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)
   }
   for(let i=0;i<9;i++){
    let x=random()*w,y=random()*h,dx=range(-4,4),dy=range(-6,6)
    g.beginPath();g.moveTo(x,y)
    for(let j=0;j<40;j++){x+=dx+range(-6,6);y+=dy+range(-5,5);g.lineTo(x,y)}
    g.lineWidth=range(.6,2);g.strokeStyle='rgba(45,36,32,.4)';g.stroke()
   }
   for(let i=0;i<1200;i++){
    let x=range(0,w),y=range(0,h);g.fillStyle=random()>.48?'#30291b0c':'#ebd39b13';g.fillRect(x,y,range(.6,4),range(2,76))
   }
   for(let x of [.155,.345,.65,.846]){
    let r=g.createLinearGradient((x-.068)*w,0,(x+.068)*w,0);r.addColorStop(0,'#1e1a1600');r.addColorStop(.5,'#221f1c19');r.addColorStop(1,'#302a2500')
    g.fillStyle=r;g.fillRect((x-.068)*w,0,.136*w,h)
   }
  }
  grain(g,w,h,brick?20:31)
  let ao=g.createLinearGradient(0,0,w,0)
  for(let [t,c] of [[0,'#2e241bbd'],[.018,'#57422e70'],[.064,'#95734b29'],[.15,'#99744800'],[.85,'#99744800'],[.936,'#95734b29'],[.982,'#57422e70'],[1,'#2e241bbd']])ao.addColorStop(t,c)
  g.fillStyle=ao;g.fillRect(0,0,w,h)
 })
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8
 return textureMaterial(tex)
}

export function canopy(){
 const tex=canvas(512,512,(g,w,h)=>{
  for(let i=0;i<200;i++){
   const a=random()*pi*2,r=Math.sqrt(random())*210,x=256+Math.sin(a)*r,y=260+Math.cos(a)*r
   let f=clamp(.4+.46*random()-.28*(y-270)/190,.18,1)
   for(let j=0;j<68;j++){
    let b=random()*pi*2,s=Math.sqrt(random())*39,lit=clamp(f+range(-.32,.16),0,1)
    g.fillStyle='rgb('+Math.round(26+lit*111)+','+Math.round(58+lit*104)+','+Math.round(34+lit*21)+')'
    g.beginPath();g.ellipse(x+s*Math.cos(b),y+s*Math.sin(b),range(4,11),range(2,6),b,0,pi*2);g.fill()
   }
  }
 })
 const leaves=textureMaterial(tex,false,{alphaTest:.45,shadowSide:T.DoubleSide})
 return function makeTree(scale=1){
  const group=new T.Group(),b=new Batch(),c=new Batch()
  b.cone(0,1.7,0,.42,.22,3.6,0x594237,9)
  for(let i=0;i<11;i++){
   let a=i*2.4,p=new V(range(1.2,2.9)*Math.sin(a),range(4.2,6.6),range(1.7,3.1)*Math.cos(a))
   if(i>8){p.x*=.5;p.z*=.5;p.y+=1.6}
   let m=p.clone().multiplyScalar(.47);m.y+=.9
   b.rod(new V(0,range(1.7,2.55),0),m,.152,0x634536)
   b.rod(m,p,.09,0x523c2e)
   for(let j=0;j<4;j++){
    let d=new V(Math.cos(j*1.95+a),0,Math.sin(j*1.95+a)).multiplyScalar(range(1.7,2.9))
    let y=new V(range(-.44,.44),range(1.5,2.2),range(-.45,.45))
    if(j===3)y=new V(-d.z*.62,1.25,d.x*.62)
    c.quad(p.clone().sub(d).sub(y),p.clone().add(d).sub(y),p.clone().add(d).add(y),p.clone().sub(d).add(y),j%2?0xfff6cc:0xeaf9f0)
   }
  }
  group.add(b.mesh(),c.mesh(leaves,true,false));group.scale.setScalar(scale)
  return group
 }
}

function eyes(){
 const tex=canvas(512,256,(g,w,h)=>{
  g.fillStyle='#fbd063';g.fillRect(0,0,w,h)
  for(let i=0;i<2;i++){
   g.save();if(i){g.translate(w,0);g.scale(-1,1)}
   g.fillStyle='#182252';g.fill(new Path2D('M 12 55 Q 120 -6 237 106 Q 110 21 12 55'))
   g.beginPath();g.moveTo(23,97);g.bezierCurveTo(102,118,125,53,224,134);g.bezierCurveTo(145,132,120,197,23,97);g.fill()
   g.fillStyle='#fffbe9';g.fill(new Path2D('M 50 108 Q 121 85 200 129 Q 110 165 50 108'))
   for(let [x,y,r,c]of[[128,121,23,'#151737'],[130,118,7,'white']]){
    g.beginPath();g.arc(x,y,r,0,pi*2);g.fillStyle=c;g.fill()
   }
   g.restore()
  }
  g.fillStyle='#e53d18';g.beginPath();g.arc(256,62,17,0,pi*2);g.fill()
  g.fillStyle='#171e4c';g.textAlign='center';g.font='bold 122px Mukta, Nirmala UI';g.fillText('१',256,219)
  for(let y of [0,235]){
   g.fillStyle='#9c4215';g.fillRect(0,y,w,21)
   for(let x=9;x<w;x+=20){g.fillStyle='#fed247';g.beginPath();g.arc(x,y+10,7,0,pi*2);g.fill()}
  }
 })
 return new T.MeshBasicMaterial({map:tex})
}
export function stupa(){
 const group=new T.Group(),b=new Batch(),gold=0xffb72d,warm=0xf5e9d3,maroon=0x9c3123
 for(let k=0;k<5;k++){
  let w=9.6-.38*k
  b.box(0,k*.266+.125,0,w,.27,w,k<2?0x8d6451:warm)
  b.box(0,k*.266+.25,0,w+.09,.053,w+.08,k===3?gold:0xb09474)
 }
 for(let k=0;k<4;k++)b.cone(0,1.47+k*.21,0,4.04-k*.105,3.96-k*.105,.22,k===2?gold:warm,56)
 b.geom(new T.SphereGeometry(1,60,28,0,2*pi,0,pi/2),0xfffaee,new V(0,2.21,0),new V(3.78,3.35,3.78))
 for(let i=0;i<12;i++){
  const a=i*pi/6,x=Math.sin(a)*3.78,z=Math.cos(a)*3.78
  b.box(x,2.44,z,.69,1.38,.38,0xcc8929,a)
  b.box(x*1.06,2.47,z*1.06,.48,.8,.058,0x753119,a)
  b.cone(x,3.27,z,.55,.04,.52,gold,8)
  b.cone(x,3.64,z,.064,0,.29,0xd38024)
 }
 b.box(0,5.38,0,2.81,.18,2.81,gold)
 b.box(0,5.54,0,2.59,.15,2.59,0xc15114)
 const face=eyes()
 const m=new T.Mesh(new T.BoxGeometry(2.48,1.31,2.48),face);m.position.y=6.23;group.add(m)
 for(let j=0;j<3;j++)b.box(0,6.9+j*.12,0,2.74+j*.12,.13,2.74+j*.12,j===1?maroon:gold)
 for(let i=0;i<13;i++){
  const r=1.14-i*.068,y=7.32+i*.238
  b.cone(0,y,0,r,r-.086,.24,0xd98919,32)
  b.cone(0,y+.106,0,r+.04,r+.04,.058,gold,32)
 }
 b.cone(0,10.58,0,.12,.12,.65,0xd69d32)
 b.cone(0,10.87,0,.94,.35,.24,gold,32)
 b.cone(0,10.72,0,.94,.94,.12,maroon,32)
 for(let i=0;i<28;i++)b.cone(.88*Math.sin(i*pi/14),10.56,.88*Math.cos(i*pi/14),.041,.018,.29,gold,5)
 b.cone(0,11.28,0,.26,.018,.86,gold)
 group.add(b.mesh());return group
}

export const hues=[0x1952ba,0xfffada,0xe93427,0x1aae66,0xffcc21]
export function garland(batch,p,q,sag=.58,size=.42){
 const n=Math.ceil(p.distanceTo(q)/(size*1.14))
 const at=t=>{let v=p.clone().lerp(q,t);v.y-=sag*4*t*(1-t);return v}
 for(let k=0;k<n;k++){
  const a=at(k/n),b=at((k+.91)/n)
  batch.rod(a,at((k+1)/n),.011,0x4c3f37,true)
  let v=new V(.08,-size*range(1.03,1.42),.08+.11*Math.sin(k*3))
  batch.quad(a,b,b.clone().add(v),a.clone().add(v).addScalar(.035),hues[k%5])
 }
}

export function board(text,sub,w,h,col='#075f66',color='#fffadf',font=83){
 const tex=canvas(768,Math.round(768*h/w),(g,W,H)=>{
   g.fillStyle=col;g.fillRect(0,0,W,H)
   g.lineWidth=7;g.strokeStyle=color;g.strokeRect(10,10,W-20,H-20)
   g.font='bold '+font+'px Mukta,Nirmala UI';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(text,W/2,H*(sub?.385:.51),W-60)
   if(sub){g.font='bold '+font*.58+'px Barlow,Arial';g.fillText(sub,W/2,H*.738,W-46)}
 })
 return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
}
export function nepaliFlag(){
 let map=canvas(192,240,(g,w,h)=>{
  g.lineJoin='miter';g.strokeStyle='#183a8b';g.lineWidth=9;g.fillStyle='#d51237'
  let p=new Path2D('M6 9 L167 112 L49 112 L179 232 L6 232Z')
  g.fill(p);g.stroke(p);g.fillStyle='white'
  g.beginPath();g.arc(58,76,25,0,pi);g.arc(58,68,25,pi,0,true);g.fill()
  for(let [n,r,y] of [[8,16,83],[12,30,178]]){
   g.beginPath();for(let k=0;k<=2*n;k++){let a=k*pi/n,l=k%2?r*.65:r;g.lineTo(58+l*Math.sin(a),y+l*Math.cos(a))}g.fill()
  }
 })
 return new T.Mesh(new T.PlaneGeometry(1.03,1.29),new T.MeshBasicMaterial({map,alphaTest:.4,side:T.DoubleSide}))
}

export function fruitStall(){
 const b=new Batch(),o=new T.Group()
 b.box(0,.66,0,1.82,.18,.88,0x854828)
 b.box(0,.79,0,1.91,.13,.94,0xb36b30)
 for(let s of [-1,1]){
  b.rod(new V(.69*s,0,-.33),new V(.69*s,.73,-.33),.039,0x1a2026)
  b.geom(new T.TorusGeometry(.283,.038,5,20),0x1e1814,new V(.57*s,.318,.32))
  for(let i=0;i<8;i++)b.rod(new V(.57*s,.318,.32),new V(.57*s+.284*Math.sin(pi*i/4),.318+.284*Math.cos(pi*i/4),.32),.012,0x978a79,true)
 }
 b.rod(new V(0,.71,0),new V(0,2.82,0),.034,0x5c4532)
 for(let j=0;j<12;j++){
  const p=(i,r,y)=>new V(Math.sin(i*pi/6)*r,y,Math.cos(i*pi/6)*r)
  let c=[0x13794a,0xffcd24,0xe33628,0x3554b4][j%4]
  b.quad(p(j,1.35,2.13),p(j+1,1.35,2.13),p(j+1,.88,2.5),p(j,.88,2.5),c)
  b.quad(p(j,.88,2.5),p(j+1,.88,2.5),p(j+1,0,2.72),p(j,0,2.72),c)
  b.quad(p(j,1.35,1.99),p(j+1,1.35,1.99),p(j+1,1.35,2.13),p(j,1.35,2.13),c)
  b.rod(p(j,1.36,2.13),p(j,.87,2.51),.014,0xded5ae)
 }
 const fruit=new T.IcosahedronGeometry(.096)
 for(let side=-1;side<2;side++){
  b.box(side*.58,.89,0,.551,.18,.8,0xa87638)
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
   b.geom(fruit,[0xd83e1d,0xfca61a,0x8daa3c][side+1],new V(side*.58+i*.16-.16,.99+Math.sin(i*1.57)*.075,j*.185-.28))
  }
 }
 o.add(b.mesh())
 o.add(board('फलफूल','',1.58,.35,'#b82921','#fff3c9',139));o.children[1].position.set(0,.72,.48)
 return o
}
