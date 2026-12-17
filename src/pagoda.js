import * as THREE from 'three'

// Newar temple set. Metres, ground at y=0, entry facing +Z.
// All geometry and material patterns are authored here. Repeated shrines share buffers.
const templates = new Map(), paints = new Map()
const TAU = Math.PI * 2
const V = THREE.Vector3
const vec = (x,y,z) => new V(x,y,z)
const shade = 0x241412, sal = 0x48251b, red = 0x8f3022, ochre = 0xac572d
const bronze = 0xbd7528, gilt = 0xf5b53d, glint = 0xffd577
const stone = 0xb2937f, edge = 0xe0c1a0
const designs = {
  // Width and rise of the stepped platform, then the elevation of each roof.
  // Each roof uses [outer span, visible storey below, rise, span of wall above].
  maju: {base:18.5, terrace:8.65, levels:9, rise:.61, posts:6, portico:7.55, cell:4.45,
    roofs:[[12.6,3.55,2.33,4.8],[9.1,2.12,2.01,2.85],[6.75,1.62,2.38,.38]],
    brick:0xb05337, roof:0xb86745, wood:0x653125, plaster:0xe4b88d},
  kastha: {base:16.8, terrace:15.7, levels:3, rise:.235, posts:10, portico:14.45, cell:7.2,
    roofs:[[18.45,3.96,2.91,8.85],[13.38,2.41,2.76,4.15],[8.04,1.93,2.94,.38]],
    brick:0xbe6540, roof:0xc65b38, wood:0x4b2820, plaster:0xce754a},
  trailokya: {base:14.4, terrace:8.35, levels:5, rise:.68, posts:6, portico:7.17, cell:4.23,
    roofs:[[11.42,3.67,2.04,4.79],[8.58,2.02,2.1,2.92],[6.84,1.78,2.7,.38]],
    brick:0xb45539, roof:0xac553c, wood:0x573025, plaster:0xffe2b4},
  small: {base:3.35, terrace:2.34, levels:3, rise:.167, posts:4, portico:1.98, cell:1.62,
    roofs:[[3.72,2.14,1.42,.16]],
    brick:0xb9482d, roof:0xd54922, wood:0x92351e, plaster:0xd86033}
}

function material(kind) {
  if (paints.has(kind)) return paints.get(kind)
  const mat = new THREE.MeshLambertMaterial({vertexColors:true})
  if (kind !== 'solid') {
    // A repeatable relief pattern in the colour map. Mipmaps soften the distant lattice.
    const size = 256, rgba = new Uint8Array(size*size*4)
    const hash = (i,j) => {
      let h = Math.imul(i+18,1619) ^ Math.imul(j+7,31337)
      h = Math.imul(h^(h>>>13),0x85ebca6b)
      return ((h^(h>>>16))>>>0)/4294967296
    }
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){
      let v=1, heat=0
      if(kind==='brick'){
        const row=y>>4, col=(x+16*(row&1))%256, u=col%32, r=y%16
        v=.88+hash(col>>5,row)*.115
        if(r===0||u===0) v*=.63
        else if(r===15||u===1) v=1
        else if(r===1||u===31) v*=.88
        heat=(hash(col>>5,row+16)-.5)*.11
      } else if(kind==='tiles'){
        const u=x%16, r=y%32
        v=(.81+hash(x>>4,y>>5)*.13)*(.87+.13*Math.cos((u-5)*TAU/16))
        if(r<3) v*=.54+r*.08
        if(r>=30) v*=1.12
        if(u<1) v*=.75
        heat=(hash(x>>4,(y>>5)+8)-.5)*.16
      } else {
        const a=(x+y)%32, b=(x-y+256)%32
        v=a<5?.85:a<7?.5:b<5?.67:b<7?.45:.22
        if((x%32<4||y%32<4)&&a<8&&b<8)v=1
      }
      v+=(hash(x,y)-.5)*.074
      const i=(y*size+x)*4
      rgba[i]=Math.min(255,v*255)
      rgba[i+1]=Math.min(255,(v+heat*.48)*255)
      rgba[i+2]=Math.min(255,(v+heat)*255)
      rgba[i+3]=255
    }
    const texture = new THREE.DataTexture(rgba,size,size)
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping
    texture.magFilter=THREE.LinearFilter
    texture.minFilter=THREE.LinearMipmapLinearFilter
    texture.generateMipmaps=true
    texture.colorSpace=THREE.SRGBColorSpace
    texture.anisotropy=4
    texture.needsUpdate=true
    mat.map=texture
  }
  paints.set(kind,mat)
  return mat
}

// Indexed faces, batched by surface. Every face gets a separately shaded flat normal.
class Faces {
  constructor() { this.pos=[]; this.color=[]; this.uv=[]; this.indices=[] }
  quad(a,b,c,d,color,u=1,v=1) {
    const i=this.pos.length/3, tint = new THREE.Color(color)
    for(const p of [a,b,c,d]){
      this.pos.push(p.x,p.y,p.z)
      this.color.push(tint.r,tint.g,tint.b)
    }
    this.uv.push(0,0,u,0,u,v,0,v)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  addTo(group,name) {
    if(!this.pos.length) return
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const mesh = new THREE.Mesh(geo,material(name))
    mesh.name=group.name+' '+name
    mesh.receiveShadow=true
    mesh.castShadow=true
    group.add(mesh)
  }
}
function build(variant) {
  const cfg=designs[variant], g=new THREE.Group()
  g.name='Pagoda '+variant
  const small=variant==='small', hall=variant==='kastha', shiva=variant==='maju'
  const k=small?.55:1
  const solid=new Faces(), brick=new Faces(), tiles=new Faces(), lattice=new Faces()
  let side=0
  // Rotate local bay components around the four elevations.
  const turn=(x,y,z)=>side===0?vec(x,y,z):side===1?vec(z,y,-x):side===2?vec(-x,y,-z):vec(-z,y,x)
  const eachFace=fn=>{ for(side=0;side<4;side++)fn(side); side=0 }
  function block(center,dx,dy,dz,color,open=false) {
    const p = (i,j,h) => center.clone().addScaledVector(dx,i).addScaledVector(dy,j).addScaledVector(dz,h)
    const a=p(-1,-1,1),b=p(1,-1,1),c=p(1,1,1),d=p(-1,1,1)
    const e=p(-1,-1,-1),f=p(1,-1,-1),h=p(1,1,-1),i=p(-1,1,-1)
    solid.quad(a,b,c,d,color)
    solid.quad(f,e,i,h,color)
    solid.quad(e,a,d,i,color)
    solid.quad(b,f,h,c,color)
    if (!open) {
      solid.quad(d,c,h,i,color)
      solid.quad(e,f,b,a,color)
    }
  }
  const box=(x,y,z,w,h,d,color,open=false)=>block(turn(x,y,z),turn(w/2,0,0),vec(0,h/2,0),turn(0,0,d/2),color,open)
  const band=(y,width,h,color)=>box(0,y,0,width,h,width,color)
  function beam(a,b,width,depth,color) {
    const long=b.clone().sub(a).multiplyScalar(.5)
    const normal=(Math.abs(long.y)/long.length()>.97?turn(1,0,0):vec(0,1,0))
    const dx=normal.clone().cross(long).normalize().multiplyScalar(width/2)
    const dy=long.clone().cross(dx).normalize().multiplyScalar(depth/2)
    block(a.clone().lerp(b,.5),dx,dy,long,color,true)
  }
  // Faceted brass / timber solids of revolution.
  function lathe(x,y,z,shape,n=10) {
    for(let j=0;j<n;j++) {
      const ring=(a,i)=>turn(x+Math.sin(a*TAU/n)*shape[i][0],y+shape[i][1],z+Math.cos(a*TAU/n)*shape[i][0])
      for(let i=1;i<shape.length;i++) {
        solid.quad(ring(j,i-1),ring(j+1,i-1),ring(j+1,i),ring(j,i),shape[i][2])
      }
    }
  }
  function walls(y,width,height,tint,brickwork=true) {
    const r=width/2, mat=brickwork?brick:solid
    eachFace(()=>{
      mat.quad(turn(-r,y,r),turn(r,y,r),turn(r,y+height,r),turn(-r,y+height,r),tint,width/2.32,height/1.38)
    })
  }
  // The plinth ledges have stone coping and darker mortar at the base of every riser.
  const baseY=cfg.levels*cfg.rise
  for(let i=0;i<cfg.levels;i++) {
    const w=THREE.MathUtils.lerp(cfg.base,cfg.terrace,i/(cfg.levels-1)), y=cfg.rise*i
    const cap=Math.min(.086,cfg.rise*.3)
    walls(y,w,cfg.rise-cap*.9,cfg.brick)
    band(y+cap*.23,w+.024,cap*.46,0x703826)
    band(y+cfg.rise-cap*.57,w+.095,cap*1.12,stone)
    band(y+cfg.rise-cap*.14,w+.102,cap*.28,edge)
    if(!hall&&!small) eachFace(()=>{
      for(const sign of [-1,1]) box(sign*(w/2-.14),y+cfg.rise*.45,w/2,.29,cfg.rise*.85,.036,0xc49577)
    })
  }
  if(!hall&&!small) {
    // Short runs of stone treads connect the high brick terraces.
    const run=(cfg.base-cfg.terrace)/2/(cfg.levels-1)
    eachFace(()=>{
      for(let i=0;i<cfg.levels;i++){
        const ledge=(cfg.base*.5)-i*run, bottom=i*cfg.rise
        for(let j=0;j<3;j++){
          const h=(j+1)*cfg.rise*.25
          box(0,bottom+h/2,ledge+run*(2.5-j)/4,2.42,h,run/4+.005,j===1?0xc5ab90:0xbda28a)
        }
      }
    })
  }
  // The central sanctum is visible through the portico.
  const ground=cfg.roofs[0][1], wall=cfg.cell/2, post=cfg.portico/2
  walls(baseY,cfg.cell,ground,cfg.plaster,!shiva&&variant!=='trailokya')
  band(baseY+.117*k,cfg.cell+.21*k,.23*k,red)
  eachFace(()=>{
    const e=wall+.065*k, doorW=Math.min(cfg.cell*.58,1.7*k),doorH=2.12*k
    box(0,baseY+doorH/2,e,doorW,doorH,.12*k,shade)
    for(const s of [-1,1]){
      box(s*doorW*.246,baseY+doorH*.455,e+.071*k,doorW*.465,doorH*.82,.04*k,sal)
      box(s*doorW*.51,baseY+doorH/2,e+.1*k,.114*k,doorH,.122*k,red)
      box(s*doorW*.467,baseY+doorH/2,e+.17*k,.028*k,doorH,.034*k,gilt)
      for(let j=0;j<3;j++) box(s*doorW*.25,baseY+doorH*(.12+j*.34),e+.105*k,doorW*.45,.051*k,.04*k,bronze)
      box(s*doorW*.069,baseY+doorH*.45,e+.146*k,.085*k,.135*k,.055*k,gilt)
    }
    // Gilded torana, coloured tympanum and lotus crest.
    const crown=baseY+doorH
    box(0,crown,e+.12*k,doorW+.31*k,.105*k,.23*k,ochre)
    for(let i=0;i<8;i++){
      const at=(t,h)=>turn((t-.5)*doorW,crown+.04*k+h*k*Math.sin(t*Math.PI),e+.14*k)
      const p=i/8,q=(i+1)/8
      solid.quad(at(p,0),at(q,0),at(q,.47),at(p,.47),i%2?0xae3c1d:0x942817)
      beam(at(p,.47),at(q,.47),.06*k,.07*k,gilt)
    }
    lathe(0,crown+.28*k,e+.2*k,[[.037*k,0],[.13*k,.134*k,gilt],[.025*k,.315*k,glint]],6)
    for(let j=0;j<cfg.posts-1;j++){
      const f=j/(cfg.posts-1), x=(f-.5)*cfg.portico
      const size=(hall?.278:.236)*k
      box(x,baseY+ground/2,post,size,ground,size,cfg.wood,true)
      box(x,baseY+.115*k,post,size*1.45,.23*k,size*1.45,stone)
      box(x,baseY+.32*k,post,size*1.2,.18*k,size*1.2,sal)
      box(x,baseY+.44*k,post,size*1.23,.056*k,size*1.23,ochre)
      box(x,baseY+ground-.52*k,post,size*1.27,.089*k,size*1.29,hall?ochre:bronze)
      box(x,baseY+ground-.36*k,post,size*2.38,.23*k,size*1.68,cfg.wood)
      box(x,baseY+ground-.23*k,post,size*3.18,.09*k,size*1.87,sal)
    }
    if(hall){
      // Low railings leave the middle bay and side approaches open.
      for(const sign of [-1,1]) {
        box(sign*post*.63,baseY+.66,post,post*.64,.1,.15,sal)
        for(let i=0;i<13;i++) box(sign*post*(.31+i*.052),baseY+.32,post,.07,.64,.086,cfg.wood,true)
      }
    }
  })
  band(baseY+ground-.115*k,cfg.portico+.45*k,.24*k,shade)
  band(baseY+ground-.017*k,cfg.portico+.53*k,.078*k,hall?sal:red)
  band(baseY+ground+.078*k,cfg.portico+.64*k,.12*k,cfg.wood)
  // Lantern windows use carved mouldings, a scalloped sill and a real recessed grille.
  function windows(bottom,width,height) {
    const n=width>6?7:width>4?5:3
    const bay=(width-.25)/n, y=bottom+height*.48, h=height*.56
    eachFace(()=>{
      const z=width/2+.038
      for(let j=0;j<n;j++) {
        const x=(j-(n-1)/2)*bay,w=bay*.79
        lattice.quad(turn(x-w/2,y-h/2,z),turn(x+w/2,y-h/2,z),turn(x+w/2,y+h/2,z),turn(x-w/2,y+h/2,z),0x96563c,w/.77,h/.77)
        for(const s of [-1,1]) box(x+s*w/2,y,z+.026,.091,h+.07,.11,cfg.wood)
        box(x,y+h*.26,z+.024,w,.06,.072,sal)
        box(x,y,z+.025,.043,h,.077,sal)
        if(j%2===0){
          const r=.116
          solid.quad(turn(x-r,y,z+.086),turn(x,y-r,z+.086),turn(x+r,y,z+.086),turn(x,y+r,z+.086),ochre)
        }
      }
    })
    for(const s of [-1,1]){
      band(y+s*h*.5,width+.2,.114,cfg.wood)
      band(y+s*(h*.5+.078),width+.29,.058,hall?ochre:red)
    }
    band(bottom+height-.063,width+.36,.17,sal)
    band(bottom+height-.182,width+.24,.067,hall?ochre:bronze)
  }
  let y=baseY
  for(let i=0;i<cfg.roofs.length;i++){
    let [span,height,rise,neck]=cfg.roofs[i],body=i?cfg.roofs[i-1][3]:cfg.portico
    if(i){walls(y,body,height,cfg.brick);windows(y,body,height)}
    y+=height
    const r=span/2,top=neck/2
    band(y-.056*k,span,.165*k,sal);band(y+.04*k,span+.05*k,.057*k,hall?red:gilt)
    eachFace(()=>{
      for(let j=0;j<cfg.posts;j++){
        let x=(j/(cfg.posts-1)-.5)*(body-.08)
        beam(turn(x,y-height*.45,body*.5),turn(x*1.1,y-.11*k,r-.28*k),.142*k,.132*k,cfg.wood)
      }
      for(let j=0;j<4;j++){
        let ring=t=>r-(r-top)*t, high=t=>y+.074*k+rise*(.69*t+.31*t*t)
        const p=(t,s)=>turn(s*ring(t),high(t),ring(t)),a=j/4,b=(j+1)/4
        tiles.quad(p(a,-1),p(a,1),p(b,1),p(b,-1),cfg.roof,span/2,rise*.34)
        beam(p(a,1),p(b,1),.152*k,.14*k,ochre)
      }
      beam(turn(r,y,r),turn(r+.22*k,y+.38*k,r+.22*k),.092*k,.14*k,gilt)
      for(let j=0;j<14;j++)box((j-6.5)*span/14,y-.16*k,r-.04*k,.082*k,.22*k,.11*k,bronze)
    })
    y+=rise+.06*k
  }
  lathe(0,y,0,[[.42*k,0],[.29*k,.36*k,gilt],[.48*k,.51*k,bronze],[.36*k,.69*k,gilt],[.15*k,.79*k,glint],[.12*k,1.34*k,gilt],[0,1.62*k,glint]],12)
  solid.addTo(g,'solid');brick.addTo(g,'brick');tiles.addTo(g,'tiles');lattice.addTo(g,'lattice')
  return g
}
export function createPagoda(variant='maju'){
 if(!templates.has(variant))templates.set(variant,build(variant))
 return templates.get(variant).clone()
}
