import * as T from 'three'
import {Batch, V, pi, clamp, paint} from './road.js'

// A single atlas covers the office, warehouse and cast-iron districts.
// Facade panels tile in local metres, independent of the shape of the lot.
const W=3072,H=2048,PAD=4
const masonry=[
 ['#9e5541','#713c31','#dcae85','brick'],
 ['#c79768','#87633f','#f1d4ae','brick'],
 ['#81453b','#5d332b','#bc9883','brick'],
 ['#d2c5ad','#897b69','#f4ebd6','iron'],
 ['#a79e8d','#777568','#d0ccbc','iron'],
 ['#cb9074','#9c654f','#f6d7b0','iron'],
 ['#c9bbab','#827360','#ebe3d1','stone'],
 ['#a29989','#6e675c','#e0d6c1','stone'],
 ['#ded8c8','#a79b90','#f0ead7','stone'],
 ['#726456','#4f4138','#aa9b89','chapel'],
 ['#a87653','#775539','#d5aa82','loft'],
 ['#88594a','#644439','#ceab98','loft']
]
const steel=[
 ['#52839e','#344d5b','#a3bac5',0],
 ['#6a9b9e','#385858','#9fbebe',0],
 ['#345269','#1e3448','#778992',1],
 ['#44678a','#354451','#bfced7',2],
 ['#737e88','#333c4b','#d9d7c6',3],
 ['#89b0c6','#4a6174','#cbdbea',4]
]
const shops=[
 ['HUDSON  DELI','#285143','#f1dfbd',0x21573e],
 ['PIZZA   •   SLICES','#a83227','#fff3d8',0xb12d21],
 ['RIVER  BOOKS','#17354a','#e6c588',0x153448],
 ['WATER ST.  COFFEE','#241f1a','#f6dfb3',0x35291f],
 ['PHARMACY','#f1f1e8','#ad2631',0xb42734],
 ['BAGELS & BAKERY','#0e4746','#f1bf6a',0x24615b],
 ['CANAL  MARKET','#8e2431','#fff1b7',0x8e2431],
 ['B R O A D   •   B A N K','#104778','#ffffff',0x185281],
 ['','#c1b39f','#efdebf',0x504d48],
 ['','#776855','#d5b583',0x2b2f32],
 ['','#333f48','#adb8ba',0x324d59],
 ['','#415560','#8ba7b6',0x253746]
]
function stream(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
const tileData=[]
let wallMaterial
function facadeMaterial(){
 if(wallMaterial)return wallMaterial
 const atlas=document.createElement('canvas')
 atlas.width=W;atlas.height=H
 const a=atlas.getContext('2d',{alpha:false}),rnd=stream(8352)
 const rect=(c,x,y,w,h)=>{a.fillStyle=c;a.fillRect(x,y,w,h)}
 function grad(x,y,w,h,c,d,hor=false){
  const t=a.createLinearGradient(x,y,hor?x+w:x,hor?y:y+h)
  t.addColorStop(0,c);t.addColorStop(1,d);rect(t,x,y,w,h)
 }
 function text(label,x,y,limit,size,color,face='Arial'){
  a.textAlign='center';a.textBaseline='middle';a.fillStyle=color
  a.font='bold '+size+'px '+face;a.fillText(label,x,y,limit)
 }
 function arc(x,y,w,h,c){
  a.fillStyle=c;a.beginPath();a.ellipse(x,y,w,h,0,pi,pi*2);a.fill()
 }
 const grain=document.createElement('canvas')
 grain.width=grain.height=128
 const gc=grain.getContext('2d'),pixels=gc.createImageData(128,128)
 for(let i=0;i<pixels.data.length;i+=4){
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=rnd()>.55?245:18
  pixels.data[i+3]=Math.round(rnd()*22)
 }
 gc.putImageData(pixels,0,0)
 const noise=a.createPattern(grain,'repeat')
 function tile(id,fn){
  const isShop=id>=18,k=id-18
  const left=(isShop?(k%6):(id%6))*512,top=isShop?1536+(k>5?256:0):Math.floor(id/6)*512
  const h=isShop?256:512
  a.save();a.beginPath();a.rect(left,top,512,h);a.clip();a.translate(left,top)
  fn()
  a.globalAlpha=isShop?.4:1
  rect(noise,0,0,512,h)
  a.restore()
  tileData[id]=[(left+PAD)/W,1-(top+h-PAD)/H,(512-PAD*2)/W,(h-PAD*2)/H]
 }
 function glazing(x,y,w,h,office){
   const chance=rnd()
   const c=chance<.15?'#252e3a':chance<.63?'#3f5365':'#556677'
   rect('#231e1d',x-2,y-2,w+4,h+4)
   grad(x,y,w,h,c,'#1e2a32')
   const half=w*(.34+rnd()*.38)
   grad(x,y,half,h,'#afced352','#d5d4cc04')
   if(chance>.62){
    const len=h*(.1+rnd()*.61)
    rect(office?'#c6c9c8a1':'#d9cdb7af',x+.5,y,w-1,len)
    for(let i=2;i<len;i+=4)rect('#33332d42',x,y+i,w,.95)
    rect('#29292b88',x,y+len,w,1.5)
   }else if(chance<.1){
    grad(x+2,y+2,w-4,h-4,'#ffe2a8','#bd9354')
    rect('#513d29',x,y+h*.7,w,h*.3)
   }
   rect('#0f1b2c66',x,y,w,4);rect('#0f1b2c55',x,y,3,h)
   const frame=office?'#343a3c':'#372929'
   rect(frame,x-1,y+h*.46,w+2,3)
   rect('#c7b8a58c',x,y+h*.46+2.5,w,1)
   if(office||rnd()<.24)rect(frame,x+w*.5-1,y,2,h)
   if(office)rect(frame,x,y+h*.76,w,2)
   if(!office&&rnd()<.13){
     let w0=w*.81
     rect('#131817aa',x+3,y+h-15,w0+2,22)
     rect('#bebfb6',x+2,y+h-17,w0,16)
     for(let t=0;t<6;t++)rect('#504f45',x+4,y+h-15+t*2,w0*.68,1)
     rect('#827f73',x+w*.67,y+h-14,3,6)
   }
 }
 // Masonry modules, four stories high. The pilasters and window lintels
 // are drawn with directional highlights so they read from street level.
 masonry.forEach(([base,shade,trim,style],n)=>tile(n,()=>{
   rect(base,0,0,512,512)
   const iron=style==='iron',chapel=style==='chapel',loft=style==='loft'
   const brick=style==='brick'||loft
   const step=brick?5:24
   for(let y=0,row=0;y<512;y+=step,row++){
    const size=brick?17:77
    const shift=row%2?size*.5:0
    for(let x=-shift;x<512;x+=size){
     rect(rnd()>.5?'#31150718':'#fff9ed0e',x,y,size,step)
     rect('#15100727',x,y,.9,step)
    }
    rect('#1e180e26',0,y,512,1)
    if(!brick)rect('#fff7de5e',0,y+1,512,1)
   }
   const count=chapel?3:loft?3:iron?4:5
   const pitch=504/count
   for(let i=0;i<count;i++){
    const x=4+i*pitch
    if(!brick){
     rect(shade,x-3,0,15,512)
     rect(trim,x-5,0,12,512)
     grad(x-4,0,11,512,'#ffffef46','#5f4c3c65',true)
     rect('#4a351f2f',x,0,1,512)
    }
    for(let j=0;j<(chapel?2:4);j++){
     const y=j*(chapel?252:126)+4
     const w=pitch*(iron?.66:loft?.805:chapel?.524:.52)
     const u=x+(pitch-w)*.5,v=y+(chapel?68:22),h=chapel?154:88
     if(iron||chapel||n===1){
      const r=chapel?51:18
      arc(x+pitch*.5,v+1,w*.5+9,r+8,shade)
      arc(x+pitch*.5,v,w*.5+6,r+6,trim)
      arc(x+pitch*.5,v,w*.5,r,'#23343c')
      rect(trim,x+pitch*.5-1,v-r,2,r)
      rect(trim,x+pitch*.5-5,v-r-6,10,8)
     }else{
      rect(shade,u-7,v-12,w+14,15)
      rect(n===0?'#b86e56':trim,u-8,v-15,w+16,9)
      rect('#fff8de66',u-8,v-16,w+16,2)
     }
     rect(shade,u-5,v-2,w+10,h+6)
     rect(trim,u-6,v-1,4,h+2)
     rect(trim,u+w+2,v-1,4,h+2)
     glazing(u+2,v+1,w-4,h-2,loft||iron)
     if(loft){
       for(let m=1;m<4;m++)rect('#2c302f',u+m*w/4-1,v+1,2,h-2)
     }
     if(chapel){
       for(let m=1;m<4;m++)rect(trim,u+m*w/4-2,v,4,h)
     }
     grad(u-5,v+h+3,w+15,11,'#24170980','#1c121000')
     rect(trim,u-8,v+h,w+16,6);rect('#fff6e982',u-8,v+h,w+16,1.4)
     if(iron){
      rect(shade,x-8,y+102,17,8);rect(trim,x-8,y+97,17,5)
      rect(trim,x-11,y+94,22,4)
     }
    }
   }
   if(!brick)for(let j=0;j<(chapel?2:4);j++){
     const y=j*(chapel?252:126)+4
     grad(0,y,512,12,'#2d241a7a','#2d241a00')
     rect(trim,0,y+(chapel?247:121),512,5)
   }
 }))
 steel.forEach(([face,steel,rail,type],k)=>tile(k+12,()=>{
   rect(face,0,0,512,512)
   const nx=type===3?4:8,ny=4
   for(let u=0;u<nx;u++)for(let v=0;v<ny;v++){
    const x=4+504*u/nx,y=4+504*v/ny,w=504/nx,h=504/ny
    const r=rnd(),dark=type===1
    grad(x,y,w,h,r>.75?'#bcd4df5f':'#dce3e52e',dark?'#111f32a4':'#15192362')
    if(r>.44&&r<.7){
     rect('#dad1b868',x,y,w,rnd()*h*.48+12)
    }
    rect('#0e223341',x,y+h*.5,w,1)
    if(type!==4){
     rect(steel,x,y+h*.73,w,.27*h)
     rect('#05121e77',x,y+h*.73,w,3)
     rect('#ffffff33',x,y+h*.73+4,w,1)
     if(type===2)rect(rail,x,y+h*.81,w,h*.14)
     if(type===3)grad(x,y+h*.73,w,.27*h,rail,steel)
    }else{
     rect('#233d5866',x,y+h*.79,w,.21*h)
     rect('#e5faf6bb',x,y+h*.79,w,1)
    }
    rect(steel,x-1.5,y,3,h);rect(rail,x-1,y,1,h)
    if(type===2||type===3){
      const rib=type===3?14:5
      rect('#1c25386f',x+1,y,rib+5,h)
      rect(rail,x-rib*.5,y,rib,h)
      rect('#ffffff8c',x-rib*.5,y,1.7,h)
    }
    rect(steel,x,y,w,2);rect('#c9e3ee96',x,y+2,w,.8)
    if(rnd()<.115)rect('#fff3b1bd',x+w*.16,y+19,w*.63,2.5)
   }
 }))
 shops.forEach(([label,sign,letter],k)=>tile(k+18,()=>{
  const shop=!!label
  rect('#22242b',0,0,512,256)
  grad(0,60,512,197,'#181919','#21394b')
  // The back of each shop has shelves lit from above, behind glazing.
  for(let j=0;j<6;j++){
   for(let y=0;y<3;y++){
    for(let x=0;x<6;x++){
     const c=['#965638','#908367','#394c4c','#895753','#c9b17a','#cba398'][(rnd()*6)|0]
     if(shop)rect(c,18+j*82+x*12,119+y*27+rnd()*7,8+rnd()*4,22)
    }
    if(shop)rect('#211f20',15+j*82,141+y*27,75,5)
   }
   if(!shop)rect('#8a643d',j*82+50,67,4,154)
   rect('#f4d793',j*82+24,shop?84:73,38,3)
   grad(j*82+17,shop?87:76,52,67,'#dfb26044','#dfb26000')
  }
  for(let j=0;j<7;j++){
    const x=12+j*69.8
    grad(x,55,70,178,rnd()>.5?'#a8cdeb6b':'#66839158','#172d437c')
    rect('#c5daec28',x+3,90+35*rnd(),40,90)
    rect('#141a20',x-2,52,6,187)
    rect('#dbc4a988',x,52,1,181)
  }
  rect('#121821',0,107,512,6);rect('#786c5e',0,108,512,1)
  rect('#10171f',0,229,512,27);rect(sign,0,237,512,11)
  rect('#1a2027',201,78,110,162)
  for(let x of [207,259]){
    grad(x,84,46,150,'#57717f','#131923')
    rect('#f0cc875c',x,122,46,22)
    rect(letter,x===207?x+37:x+7,159,3,28)
    rect('#868682',x,219,46,11)
  }
  rect('#aaa393',199,239,114,4)
  if(shop){
    rect(sign,0,0,512,65)
    grad(0,62,512,28,'#0a1015aa','#0a131500')
    rect(letter,10,10,492,1);rect(letter,10,56,492,1.5)
    text(label,256,34,436,k===3?30:35,letter,k===2||k===3||k===5?'Georgia':'Barlow, Arial')
    if(k===1){rect('#086541',26,20,6,26);rect('#eee9df',32,20,6,26);rect('#ec7055',38,20,6,26)}
    if(k===4){rect('#a83232',74,25,10,23);rect('#a83232',67,31,24,10)}
    rect('#e8dbb9',34,135,35,49)
    rect(k%2?'#b0342d':'#315353',36,138,31,12)
    for(let z=0;z<4;z++)rect('#625749',39,155+z*5,23,2)
    text('OPEN',394,146,70,15,'#ff7c61')
   }else{
    grad(0,0,512,56,sign,letter)
    rect('#212830',0,58,512,8)
    for(const x of [18,175,337,495]){
      grad(x-16,65,34,191,letter,sign,true)
      rect('#181b2270',x+15,67,6,180)
    }
    for(let j=0;j<4;j++)rect('#473e366e',0,19+j*9,512,.8)
   }
   for(let x of [7,505]){rect(sign,x-6,1,12,256);rect('#ffffff4e',x-6,1,2,255)}
 }))
 const texture=new T.CanvasTexture(atlas)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=4
 const m=new T.MeshLambertMaterial({map:texture,vertexColors:true,side:T.DoubleSide})
 // Use derivatives before fract to keep distant stories antialiased without
 // seams. The glass reflects the sky more strongly at oblique viewing angles.
 m.onBeforeCompile=shader=>{
  const varying='varying vec4 nyTile; varying vec3 nyPosition;\n'
  shader.vertexShader='attribute vec4 nyRect;\n'+varying+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n nyTile=nyRect; nyPosition=position;')
  shader.fragmentShader=varying+shader.fragmentShader.replace('#include <map_fragment>',[
   'vec2 atlasSt=nyTile.xy+fract(vMapUv)*nyTile.zw;',
   'vec3 facade=textureGrad(map,atlasSt,dFdx(vMapUv)*nyTile.zw,dFdy(vMapUv)*nyTile.zw).rgb;',
   'float glaze=smoothstep(0.013,0.098,facade.b-facade.r);',
   'vec3 ray=normalize(nyPosition-cameraPosition);',
   'float sky=smoothstep(-0.1,0.75,ray.y);',
   'float streak=0.5+0.5*sin(15.0*ray.z+21.0*ray.x);',
   'vec3 reflection=mix(vec3(0.11,0.16,0.20),vec3(0.54,0.73,0.92),sky);',
   'facade=mix(facade,reflection,glaze*(0.09+sky*0.24+0.065*streak));',
   'float shade=0.84+0.16*smoothstep(0.0,32.0,nyPosition.y);',
   'diffuseColor.rgb*=mix(vec3(1.0),facade,step(0.0001,nyTile.z))*shade;'
  ].join('\n'))
 }
 m.customProgramCacheKey=()=> 'ManhattanWalls1'
 wallMaterial=m;return m
}
// Each wall shares a single draw call with the rest of its block. Vertices
// store a rectangle in the atlas and UVs in repeating panel units.
class Walls extends Batch{
 constructor(){super();this.rect=[]}
 face(a,b,c,d,id,col,u=1,v=1,u0=0,v0=0){
  this.quad(a,b,c,d,col,u0,v0,u0+u,v0+v)
  const tex=tileData[id]
  for(let i=0;i<4;i++)this.rect.push(...tex)
 }
 cap(pts,height,tint){
  const start=this.p.length/3
  const ring=pts.map(p=>new T.Vector2(p[0],p[1]))
  for(const [x,z] of pts){
   this.p.push(x,height,z);this.c.push(tint,tint*.95,tint*.9)
   this.uv.push(0,0);this.rect.push(0,0,0,0)
  }
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(ring,[]))this.i.push(start+i,start+k,start+j)
 }
 mesh(mat){
  const o=super.mesh(mat)
  o.geometry.setAttribute('nyRect',new T.Float32BufferAttribute(this.rect,4))
  return o
 }
}
function bounds(points){
 let x=0,z=0,area=0,max=0,axis=0
 points.forEach(([u,v],i)=>{
   const [s,t]=points[(i+1)%points.length]
   const d=(u-s)**2+(v-t)**2
   if(d>max){max=d;axis=Math.atan2(t-v,s-u)}
   area+=u*t-s*v;x+=u;z+=v
 })
 return [x/points.length,z/points.length,area*.5,axis]
}
function orient(pts,theta){
 const c=Math.cos(theta),s=Math.sin(theta)
 const us=pts.map(([x,z])=>c*x+s*z),vs=pts.map(([x,z])=>c*z-s*x)
 const a=Math.min(...us),b=Math.max(...us),d=Math.min(...vs),e=Math.max(...vs)
 const u=(a+b)/2,v=(d+e)/2
 return {x:c*u-s*v,z:s*u+c*v,width:b-a,depth:e-d,
  p:(u,y,v)=>new V(c*((a+b)/2+u)-s*((d+e)/2+v),y,s*((a+b)/2+u)+c*((d+e)/2+v))}
}
function selectType(h,year,rnd,code){
 if(code===2)return 8
 if(code===3)return 9
 if(code===4)return 13
 const choice=lst=>lst[Math.floor(rnd()*lst.length)]
 if(h>125&&year>1950)return choice([12,13,14,15,16,17])
 if(h>68||year>1960)return choice(year&&year<1951?[6,7,8]:[6,12,13,14,15,16,17])
 if(h>31)return choice([6,7,8,3,11,15,16])
 return choice([0,0,1,1,2,3,3,4,5,6,10,11])
}
function wallFrame([a,b],[c,d]){
 const dx=c-a,dz=d-b,l=Math.hypot(dx,dz)||.001
 const u=dx/l,v=dz/l
 return {l,theta:-Math.atan2(dz,dx),at:(x,y,out=0)=>new V(a+x*u-out*v,y,b+x*v+out*u)}
}
function waterTower(b,x,y,z,r){
 const pos=(u,h,v)=>new V(x+u*r,y+h*r,z+v*r)
 for(const i of [-1,1])for(const j of [-1,1]){
  b.rod(pos(i*.84,0,j*.84),pos(i*.6,1.47,j*.6),r*.051,0x332e2c,true)
  b.rod(pos(i*.84,.21,j*.84),pos(-i*.59,1.31,j*.59),r*.025,0x554437,true)
 }
 b.cone(x,y+2.51*r,z,r,r,2.25*r,0x956443,12)
 for(let i=0;i<4;i++)b.cone(x,y+(1.46+i*.681)*r,z,1.025*r,1.025*r,.047*r,0x362f2b,12)
 b.cone(x,y+3.97*r,z,r*1.16,.052*r,.7*r,0x604c3e,12)
 b.rod(pos(1,.33,0),pos(1,3.69,0),.04,0x4d4440,true)
}
function fireEscape(b,at,x,h,n){
 const metal=0x332f2f,w=1.77
 const bar=(u,v,d,s,t,r,k=.026)=>b.rod(at(x+u,v,d),at(x+s,t,r),k,metal,true)
 const strip=(l,r,y,z,yy,zz)=>b.quad(at(x+l,y,z),at(x+r,y,z),at(x+r,yy,zz),at(x+l,yy,zz),metal)
 for(let i=0;i<n;i++){
   const y=4.84+i*h
   strip(-w,w,y,.04,y,1.08)
   strip(-w,w,y,1.08,y-.135,1.08)
   strip(-w,w,y+.83,1.08,y+.88,1.08)
   for(let j=-6;j<=6;j++)strip(j*w/6-.018,j*w/6+.018,y,1.08,y+.88,1.08)
   for(let s of [-1,1]){
    bar(s*w,y-.52,.01,s*w,y,1.08,.058)
    bar(s*w,y+.86,.005,s*w,y+.86,1.08)
   }
   if(i){
    let s=i%2?1:-1
    for(let r of [.28,.76])bar(-s*1.55,y-h,r,s*1.55,y,r,.071)
    bar(-s*1.55,y-h+.81,.73,s*1.55,y+.81,.73)
    for(let j=0;j<10;j++){
     const xx=s*(3.1*j/10-1.55)
     strip(xx-.14,xx+.14,y-h+j*h*.1,.28,y-h+j*h*.1,.76)
    }
   }
 }
}
function awning(b,at,l,r,k){
 const c=shops[k][3],u=l+.33,v=r-.33
 b.quad(at(u,2.88,.91),at(v,2.88,.91),at(v,3.41,.025),at(u,3.41,.025),c)
 b.quad(at(u,2.71,.91),at(v,2.71,.91),at(v,2.9,.91),at(u,2.9,.91),c)
 for(let x of [u,v])b.quad(at(x,2.71,.015),at(x,2.71,.91),at(x,2.88,.91),at(x,3.41,.015),c)
 const cream=0xfae8c5
 b.quad(at(u,2.75,.92),at(v,2.75,.92),at(v,2.79,.92),at(u,2.79,.92),cream)
 if(k===1||k===5)for(let x=u+.3;x<v-.26;x+=.66){
   b.quad(at(x,2.89,.917),at(x+.25,2.89,.917),at(x+.25,3.42,.025),at(x,3.42,.025),cream)
 }
}
function block(walls,detail,record,near){
 const [height,year,pts,code,x,z,area,axis,seed]=record
 const rnd=stream(seed),k=selectType(height,year,rnd,code)
 if(code===1)return tradeCenter(walls,detail,pts,axis)
 const h=code===2?17.4:code===3?17.6:code===4?19:height
 const steel=k>11
 const base=Math.min(4.66,h*.84),rise=h-base
 const floors=Math.max(1,Math.round(rise/(steel?3.93:3.26)))
 const stories=k===9?1:floors/4
 const scale=k===9?15:steel?14.1:k===10||k===11?11.8:13.4
 const col=new T.Color(.73+.32*rnd(),.78+.22*rnd(),.77+.21*rnd())
 const roof=.15+rnd()*.17
 if(walls)walls.cap(pts,h,roof)
 const decor=near&&h>6
 const cornice=k<12?0xb8a694:0x82909b
 const canShop=rnd()<.71&&code===0
 for(let i=0;i<pts.length;i++){
  const {l,at,theta}=wallFrame(pts[i],pts[(i+1)%pts.length])
  if(l<.06)continue
  const shade=col.clone().multiplyScalar(.92+.11*rnd())
  const phase=k===9?0:Math.floor(rnd()*(steel?8:4))/(steel?8:4)
  const repeats=Math.max(.25,Math.round(4*l/scale)/4)
  const doors=!code&&l>4
  if(walls){
    walls.face(at(0,base),at(l,base),at(l,h),at(0,h),k,shade,repeats,stories,phase)
    if(!doors)walls.face(at(0,-.21),at(l,-.21),at(l,base),at(0,base),k,shade,repeats,.25,phase)
  }
  if(doors){
    const parts=Math.max(1,Math.round(l/(steel?14:10.65)))
    for(let j=0;j<parts;j++){
     const u=l*j/parts,v=l*(j+1)/parts
     const sk=canShop&&rnd()<(steel?.31:.77)?Math.floor(rnd()*8):steel?10+(i&1):8+(i&1)
     const canopy=rnd()<.59&&sk<8&&v-u>=6
     if(walls)walls.face(at(u,-.12),at(v,-.12),at(v,base),at(u,base),sk+18,0xffffff)
     if(decor&&canopy)awning(detail,at,u,v,sk)
     if(decor&&sk>=8){
      const p=at(u+.11,base*.5,.09)
      detail.box(p.x,p.y,p.z,.34,base,.27,steel?0x606c76:0xb9ac99,theta)
     }
    }
  }
  const ladder=rnd()<.26&&k<6&&h>=12&&h<33&&l>6.4
  if(decor&&l>2){
   for(const y of [base,h]){
    const s=y===h?.28:.17,p=at(l*.5,y-.12,.07)
    detail.box(p.x,p.y,p.z,l+.1,s,s*1.9,cornice,theta)
   }
   if(ladder)fireEscape(detail,at,l*.5,rise/floors,Math.min(7,floors))
  }
 }
 if(walls&&code===2)cityHall(detail,pts,h)
 if(walls&&code===3)church(detail,pts,h)
 if(walls&&code===4)terminal(detail,pts,h)
 if(near&&!code&&area>85&&h>9){
   const roofBase=orient(pts,axis)
   const span=Math.min(roofBase.width,roofBase.depth)
   if(span>5){
    detail.box(x,h+.66,z,Math.min(6,span*.39),1.38,Math.min(4.5,span*.32),0x85847d,-axis)
    if(h<84&&rnd()<.39)waterTower(detail,x,h+1.27,z,clamp(span*.13,1,1.87))
    else if(h>36){
     detail.box(x,h+2,z,Math.min(6,span*.31),2.12,Math.min(4,span*.27),0xaaa79c,-axis)
     detail.rod(new V(x,h+3,z),new V(x,h+9.6,z),.079,0x535252)
    }
   }
 }
}
// One World Trade Center. The upper square is rotated 45 degrees,
// producing eight long triangular planes that share their diagonals.
function tradeCenter(w,b,pts,axis){
 if(!w)return
 const {p,width,depth,x,z}=orient(pts,axis)
 const r=Math.min(width,depth)*.5
 const base=[[-r,-r],[r,-r],[r,r],[-r,r]]
 const roof=[]
 for(let i=0;i<4;i++){
  const a=base[i],c=base[(i+1)%4],d=base[(i+2)%4]
  const A=y=>p(a[0],y,a[1]),B=y=>p(c[0],y,c[1])
  const M=y=>p((a[0]+c[0])*.48,y,(a[1]+c[1])*.48)
  const N=y=>p((c[0]+d[0])*.48,y,(c[1]+d[1])*.48)
  w.face(A(-.26),B(-.26),B(7),A(7),28,0xffffff,4,1)
  w.face(A(7),B(7),B(56),A(56),16,0xc7d3db,5,3)
  const rise=417,ta=M(rise),tb=N(rise)
  roof.push([ta.x,ta.z])
  // A custom UV at the apex keeps all glass mullions vertical.
  function triangle(a,c,d,u1,u2,u3){
   const n=w.p.length/3
   for(const pos of [a,c,d]){w.p.push(pos.x,pos.y,pos.z);w.c.push(1,1,1);w.rect.push(...tileData[17])}
   w.uv.push(...u1,...u2,...u3);w.i.push(n,n+1,n+2)
  }
  triangle(A(56),B(56),ta,[0,0],[5,0],[2.5,23])
  triangle(B(56),tb,ta,[2,0],[4,23],[0,23])
  for(let t of [A(56),B(56)])b.rod(t,ta,.258,0xe7edf0,true)
  b.rod(ta,tb,.55,0xf1f7f8,true)
  b.rod(A(56),B(56),.58,0xbac4ca,true)
 }
 w.cap(roof,417,.48)
 b.cone(x,420,z,15.2,15.2,6,0x8b989a,28)
 for(let i=0;i<5;i++)b.cone(x,423+i*1.7,z,13.6,13.6,.51,0xbac7c8,28)
 for(const [a,c,u,v,col] of [[421,454,3.4,2.5,0xc3c5c4],[454,510,2.48,1.45,0xf0eeee],[510,530,1.47,.92,0xcdd8db],[530,541,.79,.31,0xfff7e9]]){
  b.cone(x,(a+c)/2,z,u,v,c-a,col,12)
 }
 for(let j=0;j<8;j++){
  let t=j*pi/4
  b.rod(p(Math.sin(t)*14.6,422,Math.cos(t)*14.6),p(0,470,0),.11,0xc1c9c8,true)
 }
}
function cityHall(b,points,h){
 const angle=.588,{p,x,z}=orient(points,angle),stone=0xede1c9,top=0x506f68
 for(let j=-5;j<=5;j++){
  let a=p(j*2.38,7,14.92)
  b.cone(a.x,7,a.z,.51,.446,13,stone,10)
  for(let r of [1,6.2,13.4])b.cone(a.x,r,a.z,.69,.65,.56,stone,9)
 }
 for(let y of [6.4,13.8,14.8]){
  let a=p(0,y,13.68)
  b.box(a.x,y,a.z,27,.65,4.7,stone,-angle)
 }
 b.quad(p(-12,15,15.94),p(12,15,15.94),p(0,18.55,15.94),p(0,18.55,15.94),stone)
 for(let s of [-1,1])b.rod(p(0,18.69,15.98),p(s*12,15,15.98),.18,top,true)
 b.box(x,h+.2,z,18,.58,14.3,top,-angle)
 b.box(x,h+2,z,9.7,4.3,8.4,stone,-angle)
 b.cone(x,h+4.3,z,6,5.3,1.4,top,8)
 for(let i=0;i<8;i++){
   let v=p(Math.cos(i*pi/4)*3.76,h+7.5,Math.sin(i*pi/4)*3.76)
   b.cone(v.x,v.y,v.z,.31,.26,5.3,stone,8)
 }
 b.cone(x,h+7.52,z,3.3,3.3,5.4,0x42484b,8)
 b.cone(x,h+10.4,z,5,5,.56,stone,8)
 b.cone(x,h+12.36,z,4.95,1.46,3.58,top,12)
 b.cone(x,h+15.6,z,1.19,.78,3.25,0xdac6a3,8)
 b.rod(new V(x,h+17,z),new V(x,h+19.2,z),.12,0xd3b576)
}
function church(b,pts,h){
 const angle=.552,{p,width}=orient(pts,angle),x=width*.5-6.8,sp=p(x,0,.5)
 const stone=0x79543a,trim=0xc6a37c,roof=0x414d55
 for(let s of [-1,1]){
   b.quad(p(-29,h,13*s),p(x-5,h,13*s),p(x-5,28,0),p(-29,28,0),roof)
   for(let j=-23;j<20;j+=5){
    const v=p(j,h,11.7*s)
    b.cone(v.x,10.8,v.z,.82,.62,21.6,stone,5)
    b.cone(v.x,23.4,v.z,.8,.03,3.7,trim,5)
   }
 }
 for(const [y,t,r,c] of [[26,20,11,stone],[34,.83,11.84,trim],[38,8.4,9.9,stone],[42.5,.86,10.5,trim]]){
  b.box(sp.x,y,sp.z,r,t,r,c,-angle)
 }
 for(let i=0;i<4;i++){
  const v=p(x+5*(i<2?-1:1),34,.5+5*(i%2?1:-1))
  b.cone(v.x,33,v.z,.9,.77,25,stone,6)
  b.cone(v.x,48,v.z,1.12,.02,6,trim,6)
 }
 for(let j=-1;j<2;j++){
   const v=p(x+5.58,27,.5+j*2.2)
   b.box(v.x,27,v.z,.13,8.44,1.46,0x342e29,-angle)
 }
 b.rod(p(x+5.61,38,.5),p(x+5.84,38,.5),2.33,0xeee2c1,24)
 b.rod(p(x+5.91,38,.5),p(x+5.91,39.75,.5),.096,0x332827,true)
 b.rod(p(x+5.91,38,.5),p(x+5.91,37,1.33),.096,0x332827,true)
 b.cone(sp.x,62,sp.z,5.81,.18,39,stone,8)
 for(let j=0;j<8;j++)b.rod(p(x+5.73*Math.cos(j*pi/4),42,.5+5.73*Math.sin(j*pi/4)),p(x,81.44,.5),.125,trim,true)
 b.rod(p(x,81,.5),p(x,84,.5),.13,0xd2b065,true)
 b.rod(p(x-1,83,.5),p(x+1,83,.5),.10,0xd2b065,true)
}
function terminal(b,pts,h){
 const {p}=orient(pts,-.13)
 for(let s of [-1,1]){
   const a=p(3,h+1,22+s*19.4)
   b.box(a.x,a.y,a.z,65,1.1,37,0xb5bcc0,.13)
   b.box(a.x,h+.56,a.z,65.6,1.25,37.5,0xea791c,.13)
 }
 for(let j=-3;j<=3;j++){
   const v=p(3+j*7,11,-16.1)
   b.cone(v.x,11,v.z,.38,.38,22,0xb4c7ce,8)
   b.rod(p(3+j*7,21.9,-16),p(3+j*7,18.6,-27),.129,0xb8ccdb,true)
 }
}
export function makeNYBlocks(root,buildings){
 const material=facadeMaterial()
 const size=148,grid=new Map(),cache=new Set()
 for(let i=0;i<buildings.length;i++){
   const [h,year,points,code]=buildings[i]
   if(!points||points.length<3)continue
   const [x,z,area,axis]=bounds(points),u=Math.floor(x/size),v=Math.floor(z/size),key=u*1e4+v
   if(!grid.has(key))grid.set(key,{x:(u+.5)*size,z:(v+.5)*size,list:[],tall:0})
   const chunk=grid.get(key)
   const pts=area>0?points.slice().reverse():points
   chunk.list.push([h,year,pts,code,x,z,Math.abs(area),axis,(i+13)*997])
   chunk.tall=Math.max(chunk.tall,h)
 }
 function create(chunk,near){
   const detail=new Batch(),walls=near?null:new Walls(),group=new T.Group()
   for(let record of chunk.list)block(walls,detail,record,near)
   if(walls&&walls.i.length)group.add(walls.mesh(material))
   if(detail.i.length)group.add(detail.mesh(paint))
   root.add(group)
   return group
 }
 let lastX=Infinity,lastZ=Infinity
 return function showBlocks(x,z){
   if((x-lastX)**2+(z-lastZ)**2<49)return
   lastX=x;lastZ=z
   for(const chunk of grid.values()){
    const d=(chunk.x-x)**2+(chunk.z-z)**2
    const radius=chunk.tall>200?1170:chunk.tall>80?823:620
    if(d<radius**2){
     if(!chunk.bulk)chunk.bulk=create(chunk,false)
     chunk.bulk.visible=true
    }else if(chunk.bulk)chunk.bulk.visible=false
    if(d<230**2){
     if(!chunk.close){chunk.close=create(chunk,true);cache.add(chunk)}
     chunk.close.visible=true
    }else if(chunk.close)chunk.close.visible=false
   }
   if(cache.size>16)for(const chunk of cache){
     if(chunk.close.visible||cache.size<=13)continue
     for(let mesh of chunk.close.children)mesh.geometry.dispose()
     root.remove(chunk.close);chunk.close=null;cache.delete(chunk)
   }
 }
}

