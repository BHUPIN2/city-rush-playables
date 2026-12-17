import * as THREE from 'three'

// Each row is a shop board, its translation, paint colours, icon and stock type.
const shops = [
  ['स्वयम्भू मःमः','SWAYAMBHU MOMO','#bd2622','#fff6c9','#ffba39','bowl',0],
  ['नयाँ मेडिकल हल','NAYA PHARMACY','#f3f4e4','#155150','#0c9a68','plus',1],
  ['हिमाल चिया घर','HIMAL TEA HOUSE','#174b48','#ffe2a6','#d69f59','cup',0],
  ['सगरमाथा स्टोर्स','SAGARMATHA STORES','#234287','#fffbe3','#ffaf1c','sun',1],
  ['काठमाडौं मोबाइल','KATHMANDU MOBILE','#edbb26','#153856','#155ea0','phone',3],
  ['लक्ष्मी किराना पसल','LAXMI GROCERY','#b12935','#ffedc5','#f9b632','star',1],
  ['नेवा खाजा घर','NEWA KHAJA GHAR','#552b20','#ffdd97','#b8823c','bowl',0],
  ['फूलबारी फलफूल','PHULBARI FRUIT SHOP','#f6e6b9','#42622a','#ba392c','sun',2],
  ['अन्नपूर्ण मिठाई','ANNAPURNA SWEETS','#ec9129','#551324','#8a2239','cup',0],
  ['मनकामना फेन्सी','MANAKAMANA  FANCY  STORE','#7c2154','#fff0d9','#ee9578','star',3],
  ['विशाल इलेक्ट्रिक','BISHAL ELECTRIC','#e3e5cf','#154481','#d73624','sun',1],
  ['पाटन हस्तकला','PATAN HANDICRAFTS','#343644','#f1c492','#c45d40','star',3],
  ['कान्तिपुर डेरी','KANTIPUR DAIRY','#177590','#f8f1d2','#67c7bd','cup',1],
  ['नमस्ते पाउरोटी','NAMASTE BAKERY','#7c2f21','#fcebc9','#e79837','cup',0],
  ['काष्ठमण्डप ट्राभल्स','KASTHAMANDAP TRAVELS','#284763','#fffcdb','#e59436','sun',3],
  ['शुभ जुस पसल','SHUBHA JUICE CENTER','#f1d14f','#8f2626','#559639','cup',2],
  ['चन्द्र फोटो स्टुडियो','CHANDRA PHOTO STUDIO','#821e1e','#fff3d9','#de9a2a','star',3],
  ['बुद्ध पुस्तक पसल','BUDDHA BOOK SHOP','#26705c','#f9eab8','#dda544','sun',1],
  ['असन मसला पसल','ASAN SPICES','#e7b341','#701f15','#4f6034','sun',2],
  ['येतिका हस्तकला','YETIKA HANDICRAFTS','#344442','#f8deac','#bf974c','star',3],
  ['मञ्जुश्री चिया पसल','MANJUSHREE TEA SHOP','#ab3b24','#ffedc6','#e8a032','cup',0],
  ['दरबार मःमः','DURBAR MOMO','#254356','#fce1a6','#d36033','bowl',0],
  ['देवी पस्मिना','DEVI PASHMINA','#772842','#f3dcb9','#c18d6f','star',3],
  ['ताजा तरकारी','FRESH VEGETABLES','#41612f','#fff4ba','#f4a42e','sun',2]
]

function seeded(seed){
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296)
}

// Pixel coordinates in one shared, mipmapped 2k atlas.
const atlas = Object.create(null)
let material
function buildAtlas(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  const rnd=seeded(172)
  function tile(id,x,y,w,h,draw) {
    atlas[id]=[x+2,y+2,w-4,h-4]
    ctx.save()
    ctx.translate(x,y)
    ctx.beginPath()
    ctx.rect(0,0,w,h)
    ctx.clip()
    draw()
    ctx.restore()
  }
  function rect(c,x,y,w,h){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function line(c,width,...xy){
    ctx.strokeStyle=c;ctx.lineWidth=width;ctx.beginPath()
    ctx.moveTo(xy[0],xy[1])
    for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1])
    ctx.stroke()
  }
  function dot(c,x,y,r){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  function fade(a,b,x,y,w,h){
    const fill=ctx.createLinearGradient(x,y,x,y+h)
    fill.addColorStop(0,a);fill.addColorStop(1,b)
    rect(fill,x,y,w,h)
  }
  function type(s,c,x,y,size,max,family='Arial, sans-serif'){
    ctx.fillStyle=c;ctx.font='bold '+size+'px '+family;ctx.textAlign='center'
    ctx.fillText(s,x,y,max)
  }
  function icon(id,x,y,c,bg){
    dot(c,x,y,35);dot(bg,x,y,32)
    if(id==='cup'||id==='bowl'){
      if(id==='cup')line(c,4,x+10,y-2,x+22,y-2,x+22,y+6,x+12,y+10)
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y-4,id==='cup'?15:22,0,Math.PI);ctx.fill()
      rect(c,x-14,y+16,28,3)
      for(const a of [-8,0,8])line(c,2,x+a,y-8,x+a-2,y-14,x+a+1,y-20)
    }else if(id==='plus'){
      rect(c,x-7,y-22,14,44);rect(c,x-22,y-7,44,14)
    }else if(id==='phone'){
      rect(c,x-13,y-21,26,42);rect(bg,x-10,y-16,20,29);dot(bg,x,y+17,2)
    }else{
      const count=id==='sun'?12:8
      for(let a=0;a<count;a++){
        const t=a*Math.PI*2/count
        line(c,id==='sun'?3:7,x+Math.sin(t)*9,y+Math.cos(t)*9,x+Math.sin(t)*24,y+Math.cos(t)*24)
      }
      dot(c,x,y,11);dot(bg,x,y,5)
    }
  }
  for(let i=0;i<shops.length;i++)tile('sign'+i,i%4*512,Math.floor(i/4)*112,512,112,()=>{
    const [np,en,bg,fg,accent,ico]=shops[i]
    rect(bg,0,0,512,112)
    fade('#00000022','#ffffff0a',0,0,512,112)
    rect(accent,0,4,512,4);rect(accent,0,104,512,4)
    icon(ico,57,56,fg,bg)
    rect(accent,106,15,2,82)
    const deva='"Nirmala UI", "Noto Sans Devanagari", Mangal, sans-serif'
    type(np,'#180b052b',306,63,47,370,deva)
    type(np,fg,304,61,47,370,deva)
    type(en,fg,304,93,22,365)
    for(const x of [12,500])for(const y of [14,98])dot('#453323aa',x,y,2)
  })
  function square(id,n,draw){tile(id,n*256,672,256,256,draw)}
  square('wall',0,()=>{
    rect('#f9f6f0',0,0,256,256)
    for(let i=0;i<260;i++){
      const x=rnd()*256,y=rnd()*256
      fade('#5e433308','#462c1200',x,y,1+rnd()*16,rnd()*80)
    }
    fade('#341b1225','#411c1300',0,0,256,38)
    fade('#4b311800','#4b311840',0,211,256,46)
    for(let i=0;i<75;i++)rect('#7c573210',rnd()*256,250-rnd()*15,rnd()*8,16)
  })
  for(let i=1;i<=2;i++)square('brick'+i,i,()=>{
    rect(i===1?'#d5a783':'#6b3c2c',0,0,256,256)
    for(let row=0;row<24;row++)for(let col=-1;col<10;col++){
      const x=25.6*(col+.5*(row%2)),y=row*(256/24)
      const tone=rnd()
      rect('rgb('+(131+tone*61)+','+(57+tone*48)+','+(34+tone*42)+')',x,y,24.3,9.6)
      rect('#ffd3a533',x,y,24,1.5)
      rect('#390f0735',x,y+8,24,1.5)
    }
    fade('#3d191258','#45231a00',0,0,256,42)
    fade('#4b281d00','#260f0b46',0,192,256,64)
  })
  square('wood',3,()=>{
    rect('#693928',0,0,256,256)
    for(let i=0;i<360;i++)rect(rnd()<.45?'#31160816':'#e2a27310',rnd()*256,rnd()*256,1+rnd()*2,rnd()*100)
    for(let x=0;x<256;x+=32){
      rect('#2a120e',x,0,3,256);rect('#b97248',x+3,0,1.5,256)
      for(let y=0;y<256;y+=64)dot('#241310',x+16,y+24,2)
    }
  })
  square('tiles',4,()=>{
    rect('#662f1e',0,0,256,256)
    for(let i=0;i<8;i++)for(let j=0;j<16;j++){
      const x=i*32,y=j*16
      fade('#a74f31','#e5864b',x,y,31,14)
      rect('#6e2919',x+6,y,4,14);rect('#eba274',x+1,y,3,14)
      rect('rgba(40,12,4,'+rnd()*.22+')',x,y,31,15)
    }
  })
  square('shutter',5,()=>{
    rect('#777977',0,0,256,256)
    for(let y=0;y<256;y+=7){
      fade('#f9faf2','#9b9a95',0,y,256,5)
      rect('#676762',0,y+5,256,2)
    }
    fade('#00000077','#0a0b0800',0,0,256,74)
    fade('#22190000','#22110077',0,206,256,50)
    for(const x of [0,249])rect('#14212377',x,0,7,256)
    for(let i=0;i<100;i++)rect('#71310612',rnd()*256,rnd()*256,1+rnd()*3,rnd()*75)
    rect('#404040',110,212,36,13);rect('#adaba1',115,215,26,5)
  })
  function woodBorder(x,y,w,h){
    rect('#341b15',x,y,w,h)
    rect('#945235',x+4,y+4,w-8,h-8)
    rect('#603420',x+7,y+7,w-14,h-14)
    rect('#1c100d',x+12,y+12,w-24,h-24)
  }
  square('door',6,()=>{
    rect('#281813',0,0,256,256)
    for(let i=0;i<2;i++){
      woodBorder(6+i*124,0,120,256)
      for(const y of [18,136]){
        woodBorder(21+i*124,y,90,104)
        rect('#663720',35+i*124,y+14,62,76)
        for(let j=0;j<4;j++)rect('#8b4a2e',40+i*124+j*15,y+14,2,76)
      }
      dot('#ae8547',104+i*48,129,6)
      dot('#422818',104+i*48,129,3)
    }
    fade('#140806a6','#290f0700',0,0,256,88)
  })
  square('ac',7,()=>{
    rect('#b2b1a5',0,0,256,256)
    rect('#ede1c8',6,6,244,244);dot('#7e7366',100,128,94);dot('#393838',100,128,86)
    for(let i=0;i<30;i++){
      const a=i*Math.PI/15
      line('#c3b8a5',2,100,128,100+86*Math.sin(a),128+86*Math.cos(a))
    }
    for(let i=0;i<8;i++){
      ctx.beginPath();ctx.arc(100,128,15+i*10,0,2*Math.PI)
      ctx.lineWidth=2;ctx.strokeStyle='#d9cbb8';ctx.stroke()
    }
    dot('#c4b9a5',100,128,15)
    rect('#b02324',202,41,36,11);rect('#4a6171',202,55,36,5)
  })

  for(let n=0;n<8;n++)tile('window'+n,n*256,928,256,256,()=>{
    if(n<4){
      const casing=['#262227','#e6dfce','#412821','#1d2b30'][n]
      rect('#100f0c',0,0,256,256)
      fade(['#729196','#647379','#7c665a','#44818f'][n],'#151f29',6,4,244,242)
      for(let j=0;j<3;j++){
        const x=j*80+8
        if(n===2||rnd()<.45){
          rect(n===2?'#e9bb74ad':'#eac8a372',x,61,80,178)
          for(let k=0;k<5;k++)rect('#25162a35',x+k*16,61,7,178)
        }
        const t=rnd()*140+30
        rect('#1c1d2e46',x,t,80,256-t)
      }
      for(const x of [0,83,165,246])rect(casing,x,0,10,256)
      for(const y of [0,48,246])rect(casing,0,y,256,10)
      for(const x of [1,84,166,247])rect('#ffe5cd44',x,0,2,256)
      if(n===0||n===3)for(let y=118;y<246;y+=18)rect('#141b1c',0,y,256,3)
      fade('#100e1266','#17172100',0,0,256,65)
    }else{
      woodBorder(0,0,256,256)
      const count=n===4?3:n===5?2:1
      for(let i=0;i<count;i++){
        const x=12+i*232/count,w=232/count
        woodBorder(x,16,w,220)
        ctx.save();ctx.beginPath();ctx.rect(x+12,28,w-24,196);ctx.clip()
        const step=n===6?24:16
        for(let j=-256;j<256;j+=step){
          line('#84492c',4,x+j,28,x+j+196,224)
          line('#603724',4,x+j,224,x+j+196,28)
        }
        if(n===7)for(let j=0;j<232;j+=20)rect('#351b13',x+j,28,10,208)
        ctx.restore()
        for(let j=0;j<10;j++){
          dot('#c07940',x+6,24+j*22,2)
          dot('#c07940',x+w-6,24+j*22,2)
        }
        rect('#3a2118',x,85,w,13);rect('#a25633',x,85,w,3)
      }
      if(n===6){
        dot('#452418',128,135,64);dot('#b26737',128,135,56);dot('#2f1812',128,135,50)
        for(let j=0;j<16;j++){
          const a=j*Math.PI/8
          line('#8f4c2e',5,128,135,128+48*Math.sin(a),135+48*Math.cos(a))
        }
        dot('#cb8445',128,135,12)
      }
      fade('#16090469','#16090400',0,0,256,72)
    }
  })
  const goods=['#e3993a','#be3623','#a2321c','#4c8149','#e2c8a0','#dac329','#47879f','#dbda9e','#cd5e28']
  const fruit=['#d14c27','#ddb93c','#8baa2d','#457923','#eb8f21','#7d2920']
  const pick=a=>a[Math.floor(rnd()*a.length)]
  for(let n=0;n<4;n++)tile('shop'+n,n*512,1184,512,320,()=>{
    rect('#151017',0,0,512,320)
    fade('#00000066','#835f3f22',0,0,512,320)
    if(n===0){
      // Glass momo cabinet, stacks of aluminum steamers and a tea counter.
      rect('#513225',14,50,480,138)
      for(let i=0;i<20;i++)rect('#2f201b',14+i*24,50,2,138)
      for(const x of [35,180]){
        rect('#d6b780',x,61,123,80)
        for(let j=0;j<7;j++){
          rect('#714026',x+8,68+j*10,53+rnd()*28,3)
          rect('#714026',x+95,68+j*10,16,3)
        }
      }
      for(let j=0;j<4;j++)fade('#a5b6b6','#626663',320,92+j*24,100,21)
      rect('#aba9a3',311,86,117,5)
      dot('#bd7a31',370,82,6)
      rect('#491e15',0,184,512,136);rect('#c84a2d',282,199,221,108)
      type('मःमः','#fff1bc',394,274,66,198,'"Nirmala UI", sans-serif')
      rect('#4a696c',0,150,269,169)
      for(let a=0;a<3;a++){
        const y=191+50*a
        for(let b=0;b<12;b++){
          const x=18+b*21
          dot(a===1?'#ce8435':'#e2c995',x,y-13,9)
          dot('#ffeebc77',x,y-17,5)
        }
        rect('#dbd7c7',0,y,270,7)
      }
      for(const x of [2,131,263])rect('#c8ccc9',x,147,7,173)
      rect('#ddddd2',0,147,270,8);rect('#c0935b',270,184,242,9)
    }else if(n===1){
      for(let j=0;j<6;j++){
        const y=66+43*j
        for(let col=0;col<31;col++){
          const x=col*16+7,h=18+Math.floor(rnd()*20)
          rect(pick(goods),x,y-h,13,h);rect('#fff2d8ba',x+2,y-h+8,9,6)
          rect('#13100b50',x+10,y-h,3,h)
        }
        rect('#543929',0,y,512,8);rect('#d4b489',0,y,512,3)
      }
      for(const x of [4,124,368,502])rect('#201014',x,0,10,320)
      for(const x of [10,67,407,466])for(let i=0;i<7;i++){
        const c=pick(goods),y=22+i*23
        rect('#1f1c1577',x+9,y+5,34,24);rect(c,x,y,34,22)
        rect('#fee7a1bd',x+6,y+7,21,6)
      }
    }else if(n===2){
      for(let j=0;j<4;j++)for(let i=0;i<6;i++){
        const x=i*85,y=56+j*65
        const c=fruit[(i+2*j)%fruit.length]
        rect('#302319',x,y,83,62)
        for(let a=0;a<27;a++){
          const px=x+6+rnd()*71,py=y+rnd()*53
          dot('#17100e',px,py+3,10);dot(c,px,py,9);dot('#ffffb644',px-3,py-4,3)
        }
        rect('#ae7342',x,y+50,84,13);rect('#583827',x+4,y+55,75,3)
      }
      for(let j=0;j<6;j++){
        const x=65+j*69
        line('#ae9b67',3,x,10,x,80)
        for(let k=0;k<5;k++)line('#d9af2c',9,x,75,x+15-k*9,102-rnd()*20)
      }
    }else{
      for(let i=0;i<16;i++){
        const x=i*32,h=rnd()*120+120,c=pick(goods)
        rect(c,x,52,32,h)
        rect('#3a110d66',x,52,5,h)
        rect('#ffe2bc66',x+7,52,4,h)
        rect('#ffd37b',x,h+37,32,5)
        rect('#6a3725',x,h+31,32,3)
        for(let j=0;j<8;j++)rect(c,x+4*j,h+52,2,12*rnd()+2)
      }
      for(let j=0;j<5;j++)for(let b=0;b<6;b++){
        const x=b*85,y=242+j*16
        rect(pick(goods),x,y,81,14);rect('#ffdb9f66',x+8,y+4,64,6)
      }
    }
    fade('#150808e0','#110d120a',0,0,512,107)
    fade('#110a1c00','#110a1c69',0,148,512,170)
    rect('#ffedc3',192,38,124,4)
  })
  for(let i=0;i<8;i++)tile('blade'+i,i*256,1504,256,256,()=>{
    const [np,en,bg,fg,accent,ico]=shops[i]
    rect('#211d1d',0,0,256,256);rect(bg,7,7,242,242)
    rect(accent,12,12,232,8)
    ctx.save();ctx.translate(128,96);ctx.scale(1.6,1.6)
    icon(ico,0,0,fg,bg);ctx.restore()
    type(['MO:MO','PHARMACY','चिया','STORES','MOBILE','किराना','KHAJA','फलफूल'][i],fg,128,216,46,205,'"Nirmala UI", Arial, sans-serif')
  })
  tile('carved',0,1760,512,128,()=>{
    rect('#351b14',0,0,512,128)
    for(const y of [8,104]){
      rect('#925032',0,y,512,16)
      rect('#db9460',0,y,512,3)
      for(let x=0;x<512;x+=16)dot('#552715',x+8,y+9,4)
    }
    for(let x=32;x<512;x+=64){
      line('#ab6133',5,x-32,63,x,29,x+32,63,x,98,x-32,63)
      dot('#804023',x,63,17);dot('#b48151',x,63,8)
      dot('#864822',x-31,42,9);dot('#864822',x-31,84,9)
    }
  })
  tile('cloth',512,1760,512,128,()=>{
    rect('#ebe4d8',0,0,512,128)
    for(let x=0;x<512;x+=32){
      rect('#fffef4',x,0,10,128)
      rect('#b5aba0',x+10,0,5,128)
      rect('#ffffff',x+15,0,3,128)
    }
    fade('#230d0b55','#13090600',0,0,512,80)
  })
  tile('fascia',1024,1760,512,128,()=>{
    rect('#eadcc4',0,0,512,128)
    rect('#91806b',0,17,512,12)
    rect('#f4e8d2',0,30,512,67)
    rect('#6e6153',0,99,512,7)
    for(let i=0;i<32;i++)rect('#b09a86',i*16,45,8,38)
  })
  tile('rail',1536,1760,512,128,()=>{
    rect('#e3d1b8',0,0,512,128)
    fade('#67432c67','#30110c00',0,0,512,35)
    for(let x=0;x<512;x+=32){
      rect('#84664e',x+3,32,23,64)
      rect('#c0a185',x+6,40,20,58)
    }
  })
  tile('plain',0,1888,160,160,()=>rect('#fff',0,0,160,160))
  // Shared surface grain, with clean colours reserved for solid geometry.
  const im=ctx.getImageData(0,0,2048,1888)
  const pixel=im.data
  let noise=6609
  for(let i=0;i<pixel.length;i+=4){
    noise=Math.imul(1664525,noise)+1013904223|0
    const variation=(noise>>27)*(i<5505024?.35:.83)
    pixel[i]+=variation;pixel[i+1]+=variation;pixel[i+2]+=variation
  }
  ctx.putImageData(im,0,0)
  const tex=new THREE.CanvasTexture(canvas)
  tex.colorSpace=THREE.SRGBColorSpace
  tex.anisotropy=4
  material=new THREE.MeshLambertMaterial({map:tex,vertexColors:true})
  material.name='Kathmandu · street atlas'
}

// Buildings use metres. The shopfront lies on z=0 and faces +Z.
const paint=['#edc7b5','#a8ccc0','#ffe5b7','#edcfbe','#cdd7d8','#fac5ad','#eed9bd','#bcd7cc','#e8bb9e','#ecc7cb','#f7dfb7','#c9bbb1','#d2d8b8','#e8c1ba','#ebe5d1','#c3dbde','#f1cfbd','#ddd1bf']
const trims=['#d9b181','#907167','#b77463','#608583','#818889','#aa7565','#c7a074','#7e9295','#885f52']
const awnings=['#c92525','#ec8d20','#38796c','#234b82','#d94a28','#e79422','#8c2542']
const metalShutters=['#617d87','#868e7d','#477b82','#9d4c3e','#7086a1','#327776','#a58568']
const white='#ffffff', timber='#593124', darkWood='#391e17', metal='#34373a'
const cache=new Map()
export function createBuilding(index=0,style='city'){
  if(!material)buildAtlas()
  const n=index%18,old=style==='old',key=style+n
  if(cache.has(key))return cache.get(key).clone()
  const rnd=seeded(22859+131*n+(old?141:0))
  const pick=a=>a[Math.floor(rnd()*a.length)]
  const color=new THREE.Color()
  const p=[],uv=[],idx=[],tint=[]
  // Faces use distinct vertices, retaining crisp normals in one draw call.
  function quad(a,b,c,d,col,tex='plain',gain=1) {
    const start=p.length/3
    p.push(...a,...b,...c,...d)
    const [x,y,w,h]=atlas[tex],s=x/2048,t=1-y/2048,u=(x+w)/2048,v=1-(y+h)/2048
    uv.push(s,v,u,v,u,t,s,t)
    idx.push(start,start+1,start+2,start,start+2,start+3)
    color.set(col).multiplyScalar(gain)
    for(let i=0;i<4;i++)tint.push(color.r,color.g,color.b)
  }
  function face(x,y,z,w,h,col,tex,gain) {
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5
    quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],col,tex,gain)
  }
  function side(x,y,z,w,h,dir,col,tex,gain) {
    const l=z+w*.5*dir,r=z-w*.5*dir,b=y-h*.5,t=y+h*.5
    quad([x,b,l],[x,b,r],[x,t,r],[x,t,l],col,tex,gain)
  }
  function box(x,y,z,w,h,d,col,tex='plain',frontColor=col,sidesTex='plain'){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z+d*.5,k=z-d*.5
    face(x,y,f,w,h,frontColor,tex)
    quad([r,b,k],[l,b,k],[l,t,k],[r,t,k],col,sidesTex)
    side(l,y,z,d,h,-1,col,sidesTex,.88)
    side(r,y,z,d,h,1,col,sidesTex,.88)
    quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],col)
    quad([l,b,k],[r,b,k],[r,b,f],[l,b,f],col,'plain',.7)
  }
  function column(x,y,z,r1,r2,h,col,segments=10){
    const top=y+h
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments
      const aTop=[x+r2*Math.sin(a),top,z+r2*Math.cos(a)]
      const bTop=[x+r2*Math.sin(b),top,z+r2*Math.cos(b)]
      quad([x+r1*Math.sin(a),y,z+r1*Math.cos(a)],[x+r1*Math.sin(b),y,z+r1*Math.cos(b)],bTop,aTop,col)
      quad([x,top,z],aTop,bTop,[x,top,z],col)
    }
  }
  function strut(x,y,z,h,len,w,col){
    const a=x-w/2,b=x+w/2,t=y+h,f=z+len
    quad([a,y,z],[b,y,z],[b,t,f],[a,t,f],col)
    quad([a,y+w,z],[a,y,z],[a,t,f],[a,t+w,f],col,'plain',.74)
    quad([b,y,z],[b,y+w,z],[b,t+w,f],[b,t,f],col,'plain',.74)
    quad([b,y+w,z],[a,y+w,z],[a,t+w,f],[b,t+w,f],col)
  }
  function eave(x,y,z,w,d,h,tex,col,base){
    const sections=Math.max(1,Math.round(w/2.2))
    for(let i=0;i<sections;i++){
      const a=x-w/2+w*i/sections,b=x-w/2+w*(i+1)/sections
      quad([a,y-h,z+d],[b,y-h,z+d],[b,y,z],[a,y,z],col,tex)
      quad([a,y,z],[b,y,z],[b,y-h,z+d],[a,y-h,z+d],base,'plain',.72)
    }
    box(x,y-h-.045,z+d-.02,w,.099,.09,base)
    for(const sign of [-1,1])strut(x+sign*(w*.5-.055),y-h-.56,z,.51,d-.05,.053,base)
  }
  function plant(x,y,z){
    column(x,y,z,.1,.16,.25,'#ac5336',6)
    column(x,y+.22,z,.168,.168,.05,'#c47349',6)
    column(x,y+.24,z,.07,.185,.24,'#46603b',6)
    column(x,y+.48,z,.185,.04,.19,'#597939',6)
    if(rnd()>.4)column(x+.08,y+.54,z+.03,.08,.04,.16,'#d54332',5)
  }
  function tank(x,y,z){
    const k=n%7===4?'#194971':'#262324'
    box(x,y+.14,z,1.5,.28,1.5,'#958572')
    column(x,y+.28,z,.61,.69,.12,k,14)
    column(x,y+.4,z,.69,.69,1.28,k,14)
    for(let i=0;i<4;i++)column(x,y+.51+.35*i,z,.724,.724,.045,'#393739',14)
    column(x,y+1.68,z,.69,.36,.17,k,14)
    column(x,y+1.85,z,.36,.36,.1,'#171616',12)
    box(x+.72,y+.95,z,.058,1.9,.058,'#48696c')
    box(x+.55,y+1.9,z,.37,.058,.058,'#48696c')
  }
  const d=7.3+rnd()*2.35
  const shopH=3.7,storyH=old?2.51:2.84
  const levels=old?2+(n%3===1?1:0):2+((5*n+Math.floor(n/4))%3)
  const roof=shopH+storyH*levels
  const brick=old||n%6===5
  const wallTex=brick?(old?'brick2':'brick1'):'wall'
  const wall=brick?pick(['#fffdfa','#ecd2c2','#e4bda4','#fcd6c2']):paint[n]
  const trim=old?timber:trims[n%trims.length],stone=old?'#ac8461':'#ede3d0'
  const signIndex=old?[6,11,20,21,7,13,18,19,22,23,8,17,11,6,2,18,3,19][n]:n
  const shop=shops[signIndex]
  // Matching side walls and window reveals remain visible down alleys.
  for(let floor=0;floor<=levels;floor++){
    const y0=floor?shopH+(floor-1)*storyH:0
    const h=floor?storyH:shopH,y=y0+h/2
    for(const dir of [-1,1]){
      face(2*dir,y,0,4,h,wall,wallTex)
      for(let j=0;j<2;j++){
        const z=-d*(j+.5)/2
        const unfinished=!old&&(n+j)%3===1
        side(dir*4,y,z,d/2,h,dir,unfinished?'#d5beb6':wall,unfinished?'brick1':wallTex,.81)
        if(floor&&(!j||n%2===1)){
          side(dir*4.008,y,z,1.43,1.42,dir,'#d6c8bf','window'+(old?5:(n+1)%4))
          box(3.99*dir,y+.79,z,.31,.099,1.64,trim)
        }
      }
    }
    quad([4,y0,-d],[-4,y0,-d],[-4,y0+h,-d],[4,y0+h,-d],wall,wallTex)
    if(floor){
      box(0,y0,.066,8,.14,.19,trim)
      for(const dir of [-1,1])box(3.99*dir,y0,-d/2,.074,.14,d,trim)
    }
  }
  box(0,roof-.02,-d/2,8,.13,d,stone)
  // Street-level entrance, small grocer, momo stall or cloth shop.
  const hand=n%2?1:-1,sx=1.16*hand,dx=-2.55*hand,closed=n===4||n===14
  box(0,.065,.14,7.95,.14,.34,'#887864')
  box(0,.17,.078,7.9,.14,.18,'#b6a697')
  box(dx,.1,.28,1.85,.18,.55,'#a99b8b')
  box(dx,.24,.17,1.85,.16,.34,'#c5b5a5')
  face(dx,1.54,.014,2.03,2.56,old?white:metalShutters[n%7],old?'door':'shutter')
  for(const x of [-3.78,-1.42*hand,3.78]){
    box(x,1.52,.076,.26,3.04,.22,old?timber:stone)
    box(x,.43,.1,.31,.69,.26,old?darkWood:trim)
    box(x,2.66,.1,.35,.22,.32,trim)
  }
  face(sx,1.4,.01,4.91,2.34,closed?pick(metalShutters):'#f8ece0',closed?'shutter':'shop'+shop[6])
  if(!closed){
    box(sx-2.39,1.4,.09,.1,2.36,.16,metal)
    box(sx+2.39,1.4,.09,.1,2.36,.16,metal)
    face(sx,2.44,.067,4.75,.24,old?'#8b735a':'#bfc1b9','shutter')
    if(shop[6]===2){
      for(let j=0;j<4;j++){
        const x=sx+(j-1.5)*1.06
        box(x,.42,.32,1.02,.5,.61,'#936344','wood',white)
        for(let i=0;i<3;i++)box(x,.31+i*.17,.62,1.01,.083,.05,'#b28853')
        const c=['#d84322','#e18f19','#7e9e27','#dcc031'][j]
        for(let i=0;i<6;i++)column(x+(i%3-1)*.31,.65,.2+Math.floor(i/3)*.26,.155,.09,.11+rnd()*.1,c,6)
      }
    }else if(shop[6]===0){
      for(const ex of [-1.54,1.54]){
        const x=sx+ex
        box(x,.66,.38,.44,.084,.42,'#c33228')
        for(const xx of [-.165,.165])box(x+xx,.45,.48,.071,.43,.07,'#aa2921')
      }
    }else{
      const x=sx-1.92*hand
      box(x,.9,.27,.74,1.4,.53,'#913129','shop1',white)
      box(x,1.61,.27,.78,.07,.55,'#eac598')
    }
  }
  if(!closed&&(n%5!==3||old)){
    const cloth=awnings[(n+(old?2:0))%7]
    eave(sx,2.79,.12,4.98,.93,.34,'cloth',cloth,cloth)
    box(sx,2.35,1.04,4.99,.14,.035,cloth)
    if(n%3!==1)for(let j=0;j<13;j++)face(sx+(j-6)*.38,2.35,1.063,.085,.139,'#f5dfa2')
    else face(sx,2.32,1.063,4.96,.028,'#f8dfaa')
  }
  box(sx,3.15,.16,5.1,.98,.21,metal,'sign'+signIndex,white)
  if(old){
    box(dx,3.14,.085,2.16,.61,.17,timber,'carved',white)
  }else{
    box(dx,3.14,.067,2.11,.49,.13,trim)
    for(let j=-2;j<=2;j++)face(dx+j*.39,3.14,.14,.3,.28,'#3f403a')
  }
  if(n%3!==0){
    const x=hand*3.75,y=3.25
    for(const dy of [.37,-.34])box(x,y+dy,.56,.085,.065,1.11,metal)
    box(x,y,.69,.115,.83,.84,metal)
    for(const dir of [-1,1])side(x+.06*dir,y,.69,.82,.81,dir,white,'blade'+(signIndex<8?signIndex:[2,3,6,7][n%4]))
  }
  for(let i=0;i<levels;i++){
    let y=shopH+storyH*i,h=storyH
    const balc=!old&&((n+i)%3!==0),bay=old&&i===levels-1
    for(let j=-1;j<=1;j++){
      let x=j*2.51,z=bay?.51:.093,w=old?(j?1.57:2.34):1.92,ht=old?1.51:1.71
      box(x,y+h*.521,z*.47,w+.19,ht+.21,z,old?darkWood:trim)
      face(x,y+h*.521,z+.005,w,ht,white,'window'+(old?(j===0?4:5+n%3):(n+i+(j+1)%2)%4))
      box(x,y+.52*h+ht/2+.096,z+.06,w+.36,.142,.24,trim,old?'carved':'fascia',old?white:stone)
      box(x,y+.52*h-ht/2-.056,z+.04,w+.24,.145,.26,old?timber:stone)
      if(bay){for(let side of [-.62,.62])strut(x+side,y-.28,.02,.73,.51,.108,timber)}
    }
    if(!old&&i===1&&n%2)box(3.26,y+.32,.25,1,.59,.53,stone,'ac',white)
    if(balc||bay){
      let w=bay?7.7:n%2?5.65:7.86,off=!bay&&n%2?.95*hand:0,deep=bay?.67:1.04
      box(off,y+.06,deep*.5,w,.21,deep,trim,bay?'carved':'fascia',bay?white:stone)
      if(!bay){
        box(off,y+.94,deep-.06,w,.068,.083,metal)
        box(off,y+.43,deep-.06,w,.044,.046,metal)
        for(let j=0;j<=16;j++)box(off+w*(j/16-.5),y+.51,deep-.06,.04,.85,.041,metal)
        for(let dir of [-1,1])box(off+dir*w*.5,y+.94,deep*.5,.067,.068,deep,metal)
        if(rnd()<.71)plant(off+w*.31*hand,y+.17,.58)
      }
    }
    if(old&&i===0)eave(0,y+h,.06,8.13,.72,.27,'tiles',white,timber)
  }
  if(old){
    box(0,roof-.13,.06,8.22,.29,.32,timber,'carved',white)
    eave(0,roof+1.13,-d*.46,8.5,d*.46+1.14,1.32,'tiles',white,timber)
    box(0,roof+.53,-d*.52,7.9,1.08,.24,timber)
    for(let j=0;j<9;j++)strut((j-4)*.93,roof-1.01,.08,.82,.97,.128,timber)
  }else{
    box(0,roof,.31,8.27,.24,.85,stone,'fascia',stone)
    box(0,roof+.38,0,8,.77,.18,wall,'rail',wall)
    for(let x of [-3.9,3.9])box(x,roof+.38,-d/2,.24,.77,d,wall)
    box(-hand*1.8,roof+1.11,-d*.56,3.91,2.33,3.87,wall,'wall',wall)
    box(-hand*1.8,roof+2.32,-d*.56,4.17,.17,4.21,stone)
    face(-hand*1.8,roof+1.26,-d*.56+1.95,1.4,1.25,white,'window0')
    tank(hand*2.38,roof+.08,-1.85)
    if(n%3===1)tank(-hand*1.35,roof+2.4,-d*.5)
  }
  const geo=new THREE.BufferGeometry()
  for(let [key,a,d] of [['position',p,3],['uv',uv,2],['color',tint,3]])geo.setAttribute(key,new THREE.Float32BufferAttribute(a,d))
  geo.setIndex(idx);geo.computeVertexNormals()
  const group=new THREE.Group(),mesh=new THREE.Mesh(geo,material)
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);cache.set(key,group)
  return group.clone()
}
