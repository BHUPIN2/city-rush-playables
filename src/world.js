import * as T from 'three'
import {point,geo,frame,place,data,turn,length as L,half,V,pi,Batch,canvas,textureMaterial,paint,flat,random,range,clamp,smooth} from './road.js'
import {fruitStall,canopy,paving,board,nepaliFlag,garland,sky,stupa} from './art.js'
import {createBuilding} from './buildings.js'
import {createPagoda} from './pagoda.js'
import {createCar} from './vehicles.js'

export function makeWorld(scene){
 const chunks=[],dist=72
 const get=d=>{
  let n=Math.max(0,Math.floor(d/dist))
  if(!chunks[n]){const g=new T.Group();scene.add(g);chunks[n]=g}
  return chunks[n]
 }
 function at(obj,d,x,y=0,yaw=0,slope=false){get(d).add(place(obj,d,x,y,yaw,slope));return obj}
 const skyBox=sky();skyBox.name='Valley';scene.add(skyBox)
 const t=canopy(),trees=[t(),t(),t()],tree=(d,x,s=1)=>{let o=trees[Math.floor(random()*3)].clone();o.scale.setScalar(s);return at(o,d,x,0,random()*6)}
 const pavement=['sand','asphalt','brick','walk'].map(paving);scene.userData.roamArt={trees,pavement}
 const nearRoad=(d,x,margin=3)=>{let p=point(d,x);for(let i=Math.max(-15,d-63);i<=Math.min(L+10,d+63);i+=3)if(point(i).distanceTo(p)<half(i)+margin)return true;return false}
 const gap=(d,side,extra=0)=>data.junctions.some(j=>j.side===side&&Math.abs(j.at-d)<j.width/2+extra)
 // Mesh strips share transverse profiles, including the banked curb transitions.
 for(let start=-40;start<L+72;start+=dist){
  const road=[new Batch(),new Batch(),new Batch(),new Batch()],b=new Batch(),base=new Batch(),chunk=get(start+dist/2)
  for(let d=start;d<start+dist;d++){
   let br=d>1246&&d<1322,last=d>2050
   const w=half(d),u=half(d+1),p=(x,y=0)=>point(d,x,y),q=(x,y=0)=>point(d+1,x,y)
   const strip=(g,l,r,yl=0,yr=yl,c=0xffffff,period=10)=>g.quad(p(l*w,yl),p(r*w,yr),q(r*u,yr),q(l*u,yl),c,0,d/period,1,(d+1)/period)
   strip(road[d<65?0:d<1689?1:2],-1,1)
   for(let side of [-1,1]){
    let x=w*side,z=u*side,river=side===1&&d>=1322&&d<1690
    let h=last?.006:gap(d,side)?.026:.152,out=side*(last?42:(d<44?16:br?1.55:2.24))
    let curb=d>=1246&&d<=1676?(d%2?0xe9b737:0x2c2825):d%2?0x9b9084:0xaaa092
    b.quad(p(x,-.09),p(x,h),q(z,h),q(z,-.09),curb)
    b.quad(p(x,h),p(x+side*.18,h),q(z+side*.18,h),q(z,h),curb)
    if(!last)road[3].quad(p(x+side*.18,h),p(x+out,h),q(z+out,h),q(z+side*.18,h),0xffffff,0,d/6,Math.abs(out)/(last?6:1.6),(d+1)/6)
    if(!br&&!last){
     base.quad(p(x,-.05),p(x+side*(river?10:24),-.08),q(z+side*(river?10:24),-.08),q(z,-.05),river?0x788352:0x887765)
    }
    if(br||river){
     let a=x+side*(br?1.39:1.9),c=z+side*(br?1.39:1.9)
     if(d%2===0)b.rod(p(a,.08),p(a,1.3),br?.092:.045,br?0xd3c5ac:0x39634c,true)
     for(let y of [.46,.86,1.22])b.rod(p(a,y),q(c,y),br?.065:.032,br?0xb9b6aa:0x436852,true)
     if(br)b.quad(p(a,.08),p(a,-.46),q(c,-.46),q(c,.08),0x898279)
     if(river&&d%20===0)tree(d,(w+range(4.5,7)),range(.55,.97))
    }
   }
   if(d>=1341&&d<1646&&d%8<3)strip(b,-.013,.013,.012,.012,0xf4eacb)
   if(d===77||d===1339||d===1654||d===627){
    for(let j=-3;j<=3;j++)b.quad(p(j*.88-.23,.015),p(j*.88+.23,.015),point(d+2.3,j*.88+.23,.015),point(d+2.3,j*.88-.23,.015),0xe1dacf)
   }
  }
  for(let i=0;i<4;i++)if(road[i].p.length)chunk.add(road[i].mesh(pavement[i],false))
  chunk.add(b.mesh(paint,false),base.mesh(paint,false))
 }
 const court=new Batch(),center=point(2140)
 const corner=(x,z)=>new V(center.x+x,4.153,center.z+z)
 court.quad(corner(-131,111),corner(109,111),corner(109,-99),corner(-131,-99),0xefdac7,0,0,30,23)
 get(2080).add(court.mesh(pavement[2],false))
 const backdrop=new Batch()
 for(let d=3;d<33;d+=4){
   let p=point(d,19)
   backdrop.box(p.x,p.y+1,p.z,5,2.3,2,0x974634)
   backdrop.box(p.x,p.y+2.17,p.z,5,.15,2.12,0xfff2de)
 }
 get(0).add(backdrop.mesh())
 const floor=new T.Mesh(new T.PlaneGeometry(4700,4700),new T.MeshLambertMaterial({color:0x968571}))
 floor.rotation.x=-pi/2;floor.position.set(750,-4.7,550);scene.add(floor)
 for(let j of data.junctions){
  const side=j.side,d=j.at
  if(d<40||d>2050||d===1328)continue
  let a=point(d,side*(half(d)+.2),.012),v=new V(Math.sin(j.bearing*pi/180),0,-Math.cos(j.bearing*pi/180))
  if(v.dot(frame(d).r)*side<.44)v.copy(frame(d).r).multiplyScalar(side)
  const u=new V(-v.z,0,v.x).multiplyScalar(j.width*.52),b=a.clone().addScaledVector(v,35),mesh=new Batch()
  mesh.quad(a.clone().sub(u),a.clone().add(u),b.clone().add(u),b.clone().sub(u),0xbbb3a8,0,0,1,4)
  get(d).add(mesh.mesh(pavement[d>1677?2:1],false))
 }
 // City blocks, storefronts and alleyways.
 for(let side of [-1,1]){
  let n=side>0?5:0
  for(let d=side>0?43:38;d<2057;){
   let width=range(6.1,9.6),s=d+width/2
   let next=d+width
   if((s>1212&&s<1341)||(side===1&&s>1300&&s<1692)||gap(s,side,2)||Math.abs(s-1023)<8&&side===-1){d+=3;continue}
   const x=side*(half(s)+range(1.57,1.98)+(side*turn(s)>.018?1.35:0))
   if(nearRoad(s,x+side*4,3.8)){d+=4;continue}
   n=(n+3+Math.floor(range(0,9)))%18
   const old=s>1685&&random()<(s<1900?.58:.88)
   let house=createBuilding(n,old?'old':'city')
   house.scale.x=width/8*clamp(1-turn(s)*x,.88,1.36)
   at(house,s,x,.015,-side*pi/2)
   if(random()<.077&&!gap(s,side,2))tree(d,side*(half(d)+.91),range(.61,.83))
   if(random()<.13&&s<2010)at(createCar(n%2?0x214796:0xd93420,'bike'),s+1,side*(half(s)+.62),.147,side*range(.28,.7),true)
   d=next
  }
  // Secondary skyline, visible through gaps in the nearby houses.
  for(let d=63;d<L+8;d+=13){
   if(d>1120&&d<1346||d>2050)continue
   let offset=side*(d>1320&&d<1690&&side===1?range(52,64):range(24,32))
   if(nearRoad(d,offset,13))continue
   let house=createBuilding(Math.floor(random()*18),d>1720?'old':'city')
   house.scale.set(1.72,range(.97,1.65),1.33)
   if(!(side===1&&d>1325&&d<1396))at(house,d,offset,-2.4,-side*pi/2)
  }
 }
 // Sagging wires and concrete utility poles.
 for(let side of [-1,1]){
  let prev=null
  for(let d=side===1?25:34;d<2064;d+=range(19,29)){
   if(d>1235&&d<1332)continue
   if(gap(d,side,1))d+=4
   let b=new Batch(),x=side*(half(d)+.24),a=point(d,x)
   const here=(x1,y1,z1=0)=>point(d+z1,x+x1,y1)
   b.rod(a,here(0,8.46),.119,0x88857e)
   b.rod(here(0,.12),here(0,.94),.145,0x56544e)
   for(let y of [7.36,8.12]){
    b.rod(here(-.72,y),here(.72,y),.055,0x55443b,true)
    for(let j of [-.59,0,.59])b.rod(here(j,y),here(j,y+.19),.06,0x333139)
   }
   b.rod(here(0,5.31),here(-side*1.32,5.9),.042,0x524b43)
   b.rod(here(-side*1.26,5.9),here(-side*2.02,5.9),.098,0xe3d8ba,true)
   if(prev&&d-prev.d<38){
    for(let i=0;i<(side===1?6:10);i++){
     let h=i<3?8.24:i<6?7.54:range(5.7,6.3)
     let v=i<6?((i%3)-1)*.59:range(-.17,.16)
     const p=point(prev.d,prev.x+v,h),q=here(v,h+range(-.2,.2)),sag=range(.46,1.36)
     let last=p
     for(let k=1;k<=7;k++){
      let t=k/7,pt=p.clone().lerp(q,t);pt.y-=sag*4*t*(1-t)
      b.rod(last,pt,i>=6?.028:.015,0x262328,true);last=pt
     }
    }
   }
   if(random()<.25)b.rod(here(0,6.42),here(-x*2,6.13,3),.019,0x242226,true)
   prev={d,x}
   get(d).add(b.mesh(paint,false))
  }
 }
 // Actual Bishnumati centreline and channel.
 const river=new Batch(),stream=data.river.map(geo)
 for(let i=0;i<stream.length-1;i++){
  let p=(k,x,y)=>stream[k].clone().add(new V(x,y,0))
  for(let [x,z,y,t,c] of [[-11,11,-2.65,-2.65,0x609099],[-15,-11,-.2,-2.65,0x90826d],[11,15,-2.65,-.2,0x958572],[-23,-15,-.2,-.2,0x7b8749],[15,21,-.2,-.2,0x919659]]){
   river.quad(p(i,x,y),p(i,z,t),p(i+1,z,t),p(i+1,x,y),c)
  }
 }
 for(let k=1;k<stream.length-1;k++){
   let p=stream[k]
   if(Math.abs(p.z-stream[16].z)>190)continue
   for(let j=0;j<24;j++){
    const a=(k*153+j*167)%213/10-10.6,
      z=(j*7.61)%18,t=p.clone().lerp(stream[k+1],z/18)
    river.box(t.x+a,-2.638,t.z,.12+(j%4)*.068,.008,.024+(j%3)*.04,j%3?0x8aa9ac:0x5a7f82,.25)
   }
 }
 scene.add(river.mesh(paint,false))
 for(let j=0;j<2;j++){
  let b=new Batch(),p=point(1400,8,-.06),q=point(1400,62,-.06)
  p.z+=j*4;q.z+=j*4
  const curve=t=>{let a=p.clone().lerp(q,t);a.y+=4.9*4*t*(1-t);return a}
  for(let k=0;k<20;k++){
   const a=curve(k/20),c=curve((k+1)/20)
   b.rod(a,c,.18,0xcc462c,true)
   b.rod(a,new V(a.x,0,a.z),.046,0x9d3421,true)
  }
  b.rod(p,q,.24,0xaaa096,true);get(1400).add(b.mesh())
 }
 // Continue Pushpalal Path north on the far bank of the river.
 const east=point(1328,0),bend=point(1310),bank=new Batch()
 for(let j=-2;j<14;j++){
   const x=east.x+15+j*1.66,z=bend.z-j*9.4
   const h=createBuilding((j+8)%18,'city')
   h.position.set(x,-.07,z);h.scale.x=1.26;h.rotation.y=-1.75;get(1310).add(h)
   if(j<2)continue
   const west=createBuilding((j+11)%18,'city')
   west.position.set(x-73,-.45,z);west.rotation.y=1.36;west.scale.x=1.34;get(1310).add(west)
   if(j%2===0){let tree=trees[j%3].clone();tree.position.set(x-19,-.13,z);get(1310).add(tree)}
 }
 bank.box(east.x+12,-.315,east.z-62,59,.35,157,0x977d63,.17)
 bank.box(east.x+3,-.17,east.z-61,12,.18,142,0x7c7875,.17)
 for(let i=0;i<42;i++){
  const x=east.x+13+Math.sin(i*2.4)*27,z=east.z-41-i*2.38
  bank.box(x,-.85,z,6,.13,8,0x7c7269)
 }
 for(let i=1;i<23;i++){
   let a=stream[16].clone().lerp(stream[13],i/23)
   a.x+=14-.2*Math.sin(i)
   bank.rod(a.clone().add(new V(0,-.97,0)),a.clone().add(new V(0,.6,0)),.064,0x34533b,true)
   if(i%3===1){
     let o=trees[i%3].clone();o.position.copy(a);o.position.y=-.62;o.scale.setScalar(.42+.1*Math.sin(i));get(1310).add(o)
   }
 }
 get(1310).add(bank.mesh())
 const big=stupa()
 at(big,16,-14,.13,.85);big.scale.setScalar(.92)
 for(let [d,x,s] of [[-3,-7,.31],[3,-7.4,.235],[6,-7.54,.275],[23,-7.6,.28],[29,-8,.42],[32,7.5,.36],[1745,-9,.55]]){
  let o=at(big.clone(),d,x,.13,x>0?-1:1);o.scale.setScalar(s)
 }
 const poles=new Batch()
 for(let i=0;i<6;i++){
   let p=point([0,4,30,33,28,7][i],[-8,8,9,-9,-19,-17][i],i===1?6.2:4.2)
   poles.rod(p.clone().add(new V(0,-(i===1?6.2:4.2),0)),p,.048,0x9a6839)
   garland(poles,point(16,-14,10.05),p,1.26,.415)
 }
 for(let [d,x,s] of [[-3,-14,1.49],[-3,11.8,1.54],[10,11,1.2],[28,-16,1.12],[39,7.8,.83],[20,15,1.42],[6,-20,1.1],[32,-9,.93],[1208,8,1.12],[1220,-8,1.35],[1228,7,1.13],[1344,-9,.83],[2054,7,.94],[2086,-14,1.41],[2176,-35,1.43]])tree(d,x,s)
 // Recessed red wall with white coping beneath the chaityas.
 for(let d=-12;d<34;d++){
  let p=(k,y)=>point(k,-half(k)-1.06,y)
  poles.quad(p(d,0),p(d,.63),p(d+1,.63),p(d+1,0),0xab4731)
  poles.rod(p(d,.65),p(d+1,.65),.087,0xffefd2,true)
  if(!(d%4))poles.rod(p(d,.2),p(d,.8),.14,0xe7d1b3,true)
  let r=(k,y)=>point(k,half(k)+1.72,y)
  poles.rod(r(d,.16),r(d,1.31),.038,0x234936,true)
  for(let y of [.41,1.21])poles.rod(r(d,y),r(d+1,y),.044,0x23523c,true)
 }
 get(0).add(poles.mesh())
 let flag=nepaliFlag()
 for(let d of [1,24,68,177,299,611,818,1014,1254,1302,1457,1694,1886,2034,2144,2158]){
  let b=new Batch(),side=d%2?1:-1
  let x=side*(half(d)+.74);b.rod(point(d,x),point(d,x,4.7),.044,0x554438,true)
  get(d).add(b.mesh())
  at(flag.clone(),d,x+.496,4.05,.12)
 }
 for(let d of [35,67,92,222,410,442,681,879,1034,1210,1255,1290,1617,1664,1741,1808,1950,1970,2013,2057,2106,2170]){
  let b=new Batch(),w=half(d)+1.8
  for(let s of [-1,1])b.rod(point(d,s*w),point(d,s*w,7.24),.032,0x674c32,true)
  garland(b,point(d,-w,7.22),point(d,w,6.41),1.02,.43)
  if(d%2)garland(b,point(d,-w,6.21),point(d+6,w,7.31),1.2,.33)
  get(d).add(b.mesh())
 }
 for(let d of [25,1023,1215,2068])at(createPagoda('small'),d,d===25||d===2068?8.9:-7.85,.15,d===25?-1:1)
 for(let [v,d,x,ry] of [['kastha',2125,16,-1.46],['maju',2179,-17,.11],['trailokya',2182,15,.16]]){
   at(createPagoda(v),d,x,0,ry)
 }
 for(let s of [-1,1])for(let j=0;j<7;j++){
   let dist=2110+j*13
   const o=createBuilding((j*5+7)%18,'old')
   o.scale.x=1.83
   at(o,dist,44*s,0,-s*pi/2)
 }
 for(let j=-4;j<5;j++)at(createBuilding((j+9)%18,'old'),2206,8*j,0,0)
 for(let i=0;i<9;i++)for(let s of [-1,1])at(createBuilding((i*7+(s>0?2:5))%18,'old'),2078+i*11,s*32,0,-s*pi/2)
 const signs=[[55,'स्वयम्भू मार्ग','SWAYAMBHU MARG'],[625,'डल्लु','DALLU'],[1250,'विष्णुमती','BISHNUMATI'],[1347,'पुष्पलाल पथ','PUSHPALAL PATH'],[1698,'अशोक विनायक मार्ग','ASHOK BINAYAK MARG'],[2063,'वसन्तपुर','BASANTAPUR']]
 for(let [d,title,en] of signs){
  let w=half(d)+.45,b=new Batch()
  b.rod(point(d,-w),point(d,-w,4.54),.065,0x4f5145)
  get(d).add(b.mesh())
  at(board(title,en,3.18,1.09,'#0a635f','#fffde9',98),d,-w+.83,3.94,-.12)
 }
 for(let [d,sign] of [[299,1],[641,1],[775,-1],[820,1],[1188,-1],[1328,1],[1676,-1],[1977,-1]]){
  let b=new Batch()
  for(let j=-1;j<=1;j++){
   let s=d+j*3.2,x=-sign*(half(s)+.33)
   b.rod(point(s,x,.11),point(s,x,1.59),.038,0x4d4841)
   const arrow=board(sign>0?'❯':'❮','',.84,1.05,'#ffbe16','#201d18',648)
   at(arrow,s,x,1.79,sign*.68)
  }
  get(d).add(b.mesh())
 }
 let finish=new Batch()
 for(let i=0;i<24;i++)for(let j=0;j<3;j++){
  let at=(a,b)=>point(L+.455*b,(a-12)*.455,.024)
  finish.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),(i+j)%2?0x211d24:0xfffdf1)
 }
 for(let s of [-1,1]){
  finish.rod(point(L,6*s,0),point(L,6*s,6),.18,0x261e21,true)
  finish.rod(point(L,s*6,1.25),point(L,s*6,4.2),.19,0xf7b620,true)
 }
 finish.rod(point(L,-6,5.4),point(L,6,5.4),.32,0x261e21,true)
 get(L).add(finish.mesh());at(board('FINISH','',12.38,1.68,'#201922','#ffcc22',79),L-.91,0,5.36)
 const stall=fruitStall()
 for(let [d,x,r] of [[14,6.55,-1],[30,7.1,-.95],[1228,-6.24,.84],[1372,6.63,-1],[1459,6.64,-1.38],[1595,6.61,-1.15],[1696,4.51,-1.5],[1916,-4.37,1.46],[2062,-6.7,.9],[2079,6.87,-.83],[2098,-9,1.13],[2109,-11,1.71],[2151,14,-.79],[2144,15,-1.5],[2157,-12,1.56]])
  at(stall.clone(),d,x,d<2050?.158:.023,r)
 for(let i=0;i<8;i++){
  const o=createBuilding(i+3,'old')
  o.scale.set(1.33,1+.07*(i%3),1.2)
  at(o,2217,10.7*(i-3.5),-1,0)
 }
 for(let j of [-1,1]){
  for(let d of [2180,2192,2203])tree(d,31*j,.88)
 }
 return function view(d,cam){
  skyBox.position.copy(cam.position)
  chunks.forEach((g,i)=>g.visible=i*dist<d+205&&(i+1)*dist>d-55)
 }
}


