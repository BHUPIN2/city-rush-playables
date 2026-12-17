import * as T from 'three'
import {Batch,V,pi,canvas,textureMaterial} from './road.js'

// One shared mesh and one shared decal sheet per vehicle class.
const cache=new Map(), sides=[-1,1], dark=0x191f28, black=0x0f121a, metal=0xc9cfd1, lamp=0xfff8d6
const wheel=new T.CylinderGeometry(1,1,1,16).rotateZ(pi/2)
const ink=0x121924
let skyModel,graphics,contact,enamel
function varnish(){
 if(enamel)return enamel
 // Broad, broken reflections of glass and sky keep moving when a car turns.
 const size=32,faces=[]
 for(let f=0;f<6;f++){
  const pixels=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const u=i/size-.5,v=.5-j/size,el=f===2?.58:f===3?-.6:v
   const edge=.08+.13*Math.sin(Math.floor(u*11)+f*3)
   let lum=el>edge?.95-el*.8:.09
   if(el>-.054&&el<=edge&&i%6!==0)lum+=.18
   const k=(i+j*size)*4
   pixels[k]=lum*181;pixels[k+1]=lum*218;pixels[k+2]=lum*250;pixels[k+3]=255
  }
  faces.push(new T.DataTexture(pixels,size,size))
 }
 const tex=new T.CubeTexture(faces);tex.generateMipmaps=true;tex.needsUpdate=true
 return enamel=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,envMap:tex,
  combine:T.AddOperation,reflectivity:.078,shininess:60,specular:0x8b8982})
}
function decals(){
 if(graphics)return graphics
 const sheet=canvas(1024,1024,g=>{
  const rect=(x,y,w,h,s)=>{g.fillStyle=s;g.fillRect(x,y,w,h)}
  const text=(x,y,px,color,txt,w,weight='900')=>{
   g.font=weight+' '+px+'px Barlow,Arial,sans-serif';g.fillStyle=color
   g.textAlign='center';g.textBaseline='middle';g.fillText(txt,x,y,w)
  }
  const navy='#162636',yellow='#ffbe20'
  rect(0,0,1024,1024,'#f7f6ec')
  // Half-width cells for horizontal signs, square cells for door medallions.
  rect(0,0,512,256,yellow)
  g.fillStyle=navy;g.beginPath();g.arc(138,128,107,0,2*pi);g.fill()
  text(138,137,192,yellow,'T',144)
  text(365,90,113,navy,'NYC',234)
  text(366,176,63,navy,'TAXI',186)
  rect(512,0,512,256,'#ffedaf')
  text(768,131,218,navy,'TAXI',462)
  rect(0,256,512,256,'#ffc246')
  rect(0,256,512,20,navy);rect(0,485,512,27,navy)
  text(256,306,45,navy,'NEW YORK',390)
  text(256,408,132,navy,'5C72',398)
  rect(512,256,512,256,'#f2f0e4');rect(512,256,512,25,navy)
  text(768,308,43,navy,'NEW YORK',430)
  text(768,395,133,navy,'DBX 984',445)
  rect(512,472,512,21,'#ba8727')
  rect(0,512,1024,256,navy)
  for(let i=0;i<4;i++){
   g.fillStyle=['#ec4b32','#ff812b','#ffb627','#ffe5a4'][i]
   const x=34+i*44
   g.beginPath();g.moveTo(x,724);g.lineTo(x+26,724);g.lineTo(x+86,558);g.lineTo(x+60,558);g.fill()
  }
  text(626,608,160,'#f8f5e9','HUDSON',680,'italic 900')
  text(612,702,63,'#ffb632','C I T Y   F R E I G H T',651)
  rect(0,768,1024,256,'#ffb925')
  for(let i=0;i<16;i++)for(let j=0;j<4;j++)if((i+j)%2===0)rect(i*64,768+j*64,64,64,navy)
 })
 graphics=textureMaterial(sheet,true)
 return graphics
}
const cells=[[0,0,512,256],[512,0,512,256],[0,256,512,256],[512,256,512,256],[0,512,1024,256],[0,768,1024,256]]
function sticker(batch,i,x,y,z,w,h,angle=0){
 const [u,v,s,t]=cells[i],dx=w*.5*Math.cos(angle),dz=-w*.5*Math.sin(angle)
 const vertex=(a,b)=>new V(x+a*dx,y+b*h*.5,z+a*dz)
 batch.quad(vertex(-1,-1),vertex(1,-1),vertex(1,1),vertex(-1,1),0xffffff,
  (u+3)/1024,1-(v+t-3)/1024,(u+s-3)/1024,1-(v+3)/1024)
}
function tire(b,side,offset,z,r,thickness,truck=false){
 const disk=(rad,x,w,col)=>b.geom(wheel,col,new V(side*(offset+x),r,z),new V(w,rad,rad))
 disk(r,-thickness/2,thickness,black)
 disk(r*.91,.002,.013,0x24252a)
 disk(r*.637,.011,.012,metal)
 disk(r*.531,.02,.011,0x575e67)
 disk(r*.22,.029,.025,metal)
 for(let j=0;j<6;j++){
  const a=j*pi/3,p=(rho,da=0)=>new V(side*(offset+.031),r+r*rho*Math.cos(a+da),z+r*rho*Math.sin(a+da))
  if(truck)b.box(...p(.375).toArray(),.012,.058,.058,black)
  else b.rod(p(.12),p(.55,.15),.021,metal,true)
 }
}
function body(b,d,taxi){
 const W=taxi?.97:.94,L=taxi?2.46:2.30,h=taxi?.954:.91,roof=taxi?1.515:1.43
 const paint=taxi?0xffb30c:0x466082,shadow=taxi?0xca7012:0x283749
 const axles=taxi?[-1.556,1.489]:[-1.412,1.352]
 const wAt=z=>W-.093*Math.pow(Math.abs(z)/L,6)
 const hAt=z=>h-(z<0?.184:.057)*Math.pow(Math.abs(z)/L,4)
 const stations=[-L,-L+.134]
 for(let a of axles)for(let i=0;i<=10;i++)stations.push(a-.382*Math.cos(i*pi/10))
 stations.push(L-.11,L)
 let prev
 for(let z of stations){
  const delta=Math.min(...axles.map(a=>Math.abs(z-a)))
  const sill=delta<.3819?.35+Math.sqrt(.382**2-delta**2):.22
  const w=wAt(z),v=hAt(z)
  const row=[[-w+.067,sill],[-w,sill+.061],[-w,v-.104],[-w+.051,v-.031],
   [-w+.196,v],[0,v+.02],[w-.196,v],[w-.051,v-.031],[w,v-.104],[w,sill+.061],[w-.067,sill]].map(([x,y])=>new V(x,y,z))
  if(prev)for(let i=0;i<row.length-1;i++)b.quad(prev[i],row[i],row[i+1],prev[i+1],i===0||i===9?shadow:paint)
  prev=row
 }
 b.box(0,.409,0,W*1.54,.404,L*1.914,dark)
 b.box(0,.515,-L+.106,2*W-.18,.497,.216,paint)
 b.box(0,.559,L-.1,2*W-.168,h-.287,.218,paint)
 // Sloped windshield, side glass and rear quarter windows.
 const frames=[
  [-1.24,hAt(-1.24)-.031,W-.124],[-.51,roof-.057,W-.262],
  [-.26,roof-.007,W-.292],[.712,roof-.018,W-.277],
  [1.025,roof-.104,W-.224],[1.644,hAt(1.644)-.031,W-.11]
 ]
 const corner=(j,s)=>{let [z,y,w]=frames[j];return new V(w*s,y,z)}
 const lower=(j,s)=>new V(s*(W-.105),hAt(frames[j][0])-.031,frames[j][0])
 for(let j=1;j<frames.length;j++){
  b.quad(corner(j-1,-1),corner(j,-1),corner(j,1),corner(j-1,1),j===1||j===5?0x263d52:paint)
  for(let s of sides){
   b.quad(corner(j-1,s),lower(j-1,s),lower(j,s),corner(j,s),0x233347)
   b.rod(corner(j-1,s),corner(j,s),j===5?.06:.041,paint)
  }
 }
 for(let s of sides){
  const x=s*W
  b.rod(lower(0,s),lower(5,s),.018,taxi?dark:metal)
  b.rod(new V(s*(W-.105),h-.023,.21),new V(s*(W-.286),roof-.007,.165),.043,dark,true)
  b.rod(corner(4,s),lower(4,s),.039,paint)
  b.box(x,h+.039,-.862,.22,.117,.17,dark)
  b.box(x,h+.036,-.771,.19,.079,.015,metal)
  b.box(x-.024*s,.231,0,.09,.056,2.07,dark)
  b.box(x,.577,.132,.013,.532,.013,shadow)
  for(let z of [-.036,.926])b.box(x,.765,z,.018,.038,.148,metal)
  for(let z of axles)tire(b,s,W-.003,z,.34,.218)
  b.box(.599*s,.651,-L-.006,.415,.143,.052,0x3e4b59,s*.12)
  b.box(.599*s,.668,-L-.031,.362,.07,.045,lamp,s*.12)
  b.box(.767*s,.637,-L-.044,.073,.062,.034,0xff9a20)
  b.box(.683*s,.378,-L-.018,.204,.086,.042,dark)
  b.box(.682*s,.375,-L-.045,.077,.045,.015,0xffefcb)
  b.box(.603*s,.659,L+.028,.436,.161,.061,0x8b1025,-s*.097)
  b.box(.599*s,.691,L+.056,.421,.045,.043,0xff2038,-s*.097)
  b.box(.477*s,.621,L+.058,.12,.039,.046,0xffefcc)
  b.box(.653*s,.321,L+.024,.137,.037,.023,0xe22420)
  b.rod(new V(.608*s,.212,L-.116),new V(.608*s,.212,L+.034),.058,metal)
  b.rod(new V(.608*s,.212,L+.038),new V(.608*s,.212,L+.042),.043,black)
  if(taxi){
   sticker(d,0,s*(W+.004),.568,-.458,.619,.309,s*pi/2)
   sticker(d,5,s*(W+.01),.411,.655,.894,.092,s*pi/2)
  }
 }
 b.box(0,.662,-L-.016,.702,.19,.039,dark)
 for(let j=0;j<4;j++)b.box(0,.603+.041*j,-L-.039,.682,.012,.013,metal)
 b.box(0,.368,-L-.025,.974,.131,.062,black)
 b.box(0,.185,-L+.057,1.64,.056,.189,dark)
 b.box(0,.578,L+.033,.42,.201,.042,dark)
 b.box(0,.766,L+.035,1.34,.025,.037,metal)
 b.box(0,.257,L+.016,W*1.75,.078,.078,dark)
 b.box(0,h+.011,1.455,.324,.031,.034,0xe61323)
 sticker(d,taxi?2:3,0,.577,L+.058,.369,.173)
 sticker(d,taxi?2:3,0,.414,-L-.063,.347,.165,pi)
 if(taxi){
  b.box(0,roof+.025,.143,.771,.075,.356,black)
  b.box(0,roof+.171,.143,.665,.258,.304,dark)
  sticker(d,1,0,roof+.171,.298,.613,.22)
  sticker(d,1,0,roof+.171,-.012,.613,.22,pi)
 }
}
function truck(b,d){
 const white=0xf2efe5,navy=0x22374d
 b.box(0,.45,.074,1.935,.396,6.216,dark)
 b.box(0,1.061,-2.257,2.153,1.221,1.956,navy)
 b.box(0,2.016,-2.159,2.111,1.039,1.611,0x213448)
 b.box(0,2.571,-2.155,2.214,.143,1.806,white)
 b.quad(new V(-1.042,1.602,-3.224),new V(1.042,1.602,-3.224),new V(1.042,2.506,-2.972),new V(-1.042,2.506,-2.972),0x263d52)
 b.box(0,1.926,1.111,2.327,2.277,4.318,white)
 b.box(0,.809,1.11,2.36,.174,4.38,metal)
 b.box(0,3.035,1.11,2.36,.093,4.38,metal)
 b.box(0,1.94,3.275,2.137,1.968,.043,0xc8c9c7)
 for(let i=0;i<13;i++)b.box(0,1.013+i*.147,3.308,2.09,.124,.036,0xe7e4da)
 b.box(0,.423,3.147,2.168,.165,.246,metal)
 b.box(0,.592,-3.24,2.176,.153,.12,metal)
 b.box(0,1.046,-3.244,1.159,.567,.074,dark)
 for(let i=0;i<6;i++)b.box(0,.802+i*.089,-3.287,1.137,.027,.016,metal)
 for(let s of sides){
  b.rod(new V(s*1.03,1.619,-3.22),new V(s*1.03,2.503,-2.981),.059,white)
  for(let z of [-1.391,-1.587])b.box(s*1.046,2.022,z,.083,1.055,.089,white)
  b.box(s*1.082,1.911,-2.202,.05,.063,1.197,navy)
  b.box(s*1.152,1.724,-2.834,.329,.046,.078,black)
  b.box(s*1.287,1.873,-2.834,.104,.423,.181,black)
  b.box(s*.824,1.045,-3.264,.329,.146,.074,lamp)
  b.box(s*.825,.897,-3.263,.32,.063,.065,0xff8022)
  b.box(s*1.166,1.226,1.118,.021,.132,4.227,navy)
  b.box(s*1.167,1.116,1.118,.024,.041,4.221,0xfba215)
  b.box(s*1.113,1.918,3.268,.113,2.18,.079,metal)
  b.box(s*1.09,2.943,3.314,.176,.041,.034,0xf32918)
  b.box(s*.817,.678,3.249,.321,.151,.092,0xc82024)
  b.box(s*.737,.674,3.294,.093,.097,.023,lamp)
  b.box(s*.969,.493,-.152,.239,.237,1.44,metal)
  tire(b,s,1.106,-2.263,.447,.265,true)
  tire(b,s,1.115,1.952,.447,.411,true)
  sticker(d,4,s*1.17,2.097,1.114,3.454,.874,s*pi/2)
 }
 sticker(d,4,0,2.036,3.339,1.878,.49)
 sticker(d,3,0,.611,3.296,.393,.174)
}
function shadow(){
 if(!contact){
  const map=canvas(64,64,(g,w,h)=>{
   const im=g.createImageData(w,h)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const f=(Math.pow((x-31.5)/32,6)+Math.pow((y-31.5)/32,6))**(1/6)
    im.data.set([18,17,27,Math.min(172,Math.max(0,(1-f)*593))],(x+y*w)*4)
   }
   g.putImageData(im,0,0)
  })
  contact=new T.MeshBasicMaterial({map,depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1})
 }
 return contact
}
export function newYorkVehicle(type='taxi'){
 if(!cache.has(type)){
  const group=new T.Group(),b=new Batch(),d=new Batch()
  group.name='Manhattan '+type
  if(type==='truck')truck(b,d)
  else body(b,d,type==='taxi')
  group.add(b.mesh(varnish()))
  if(typeof document!=='undefined'){
   group.add(d.mesh(decals(),false,false))
   const wide=type==='truck'
   const base=new T.Mesh(new T.PlaneGeometry(wide?3.16:2.63,wide?7.76:type==='taxi'?5.98:5.57),shadow())
   base.rotation.x=-pi/2;base.position.y=.019;group.add(base)
  }
  cache.set(type,group)
 }
 return cache.get(type).clone()
}

// Equirectangular sky, centred on the camera, with sunlight from the key light.
function afternoon(g,w,h){
 let seed=26752
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 const fill=g.createLinearGradient(0,0,0,h)
 for(let [y,c] of [[0,'#2866ab'],[.20,'#438fd2'],[.337,'#6eb6e6'],[.428,'#a2d3ed'],
  [.476,'#cce3ea'],[.5,'#f1eadd'],[.565,'#d0d6d8'],[1,'#8e9cad']])fill.addColorStop(y,c)
 g.fillStyle=fill;g.fillRect(0,0,w,h)
 const glow=(x,y,rx,ry,c,f=.65)=>{
  g.save();g.translate(x,y);g.scale(rx,ry)
  const l=g.createRadialGradient(0,0,0,0,0,1)
  l.addColorStop(0,'rgba('+c+',1)');l.addColorStop(.48,'rgba('+c+','+f+')');l.addColorStop(1,'rgba('+c+',0)')
  g.fillStyle=l;g.fillRect(-1,-1,2,2);g.restore()
 }
 const ux=Math.atan2(35,33)*w/(2*pi),uy=Math.acos(52/Math.hypot(33,52,35))*h/pi
 g.globalAlpha=.36
 for(let x of [ux,ux+w])glow(x,uy,749,559,'255,245,213',.22)
 g.globalAlpha=.53;glow(ux,uy,179,126,'255,252,242',.14)
 g.globalAlpha=.96;glow(ux,uy,39,28,'255,255,244',.28)
 g.globalAlpha=1;g.fillStyle='#fffef2';g.beginPath();g.ellipse(ux,uy,10.5,7.5,0,0,pi*2);g.fill()
 // Flat bases and soft billows make distinct, wind-swept cloud banks.
 for(let i=0;i<43;i++){
  const x=rand()*w,y=h*(.19+rand()*.284)
  const horizontal=97+rand()*163,vertical=(.295+rand()*.71)*(y>h*.435?15:36)
  for(let k=0;k<23;k++){
   const f=rand()*2-1,amount=(1-f*f)*(.48+rand()*.7)
   const cx=x+f*horizontal,cy=y-amount*vertical+rand()*3
   const rx=horizontal*(.072+rand()*.326),ry=amount*vertical+3
   g.globalAlpha=.072+rand()*.085
   const col=cy<y-vertical*.5?'255,254,246':'252,253,255'
   glow(cx,cy,rx,ry,col)
   if(cx-rx<0)glow(cx+w,cy,rx,ry,col)
   if(cx+rx>w)glow(cx-w,cy,rx,ry,col)
  }
 }
 g.globalAlpha=1
}
export function nySky(){
 if(!skyModel){
  skyModel=new T.Group();skyModel.name='New York sky'
  const cfg={side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}
  if(typeof document!=='undefined')cfg.map=canvas(3072,1536,afternoon)
  else cfg.color=0x8ac4ea
  const sphere=new T.Mesh(new T.SphereGeometry(1140,80,40),new T.MeshBasicMaterial(cfg))
  sphere.renderOrder=-100;sphere.frustumCulled=false;skyModel.add(sphere)
 }
 return skyModel.clone()
}
