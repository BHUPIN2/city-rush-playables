import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Model coordinates are in metres. The nose points along local -Z.
const sides = [-1,1], V = THREE.Vector3, PI = Math.PI;
const rubber = 0x15161b, carbon = 0x252831, alloy = 0xc5ced1, ivory = 0xfff7df;
const templates = new Map();
// Each body is modelled in white. One colour multiplier supplies the paint
// without duplicating vertex/index buffers for every item in the garage.
const enamel = new THREE.Color(1,1,1);
const wheelRoots = new Map(), finishes = new Map();
const specs = {
  pulse:{front:[.837,.341,-1.335,.119],rear:[.816,.358,1.335,.145],pipes:[.312,.611,2.38]},
  vortex:{front:[.834,.341,-1.325,.116],rear:[.805,.361,1.325,.142],pipes:[.162,.286,2.392]},
  ridge:{front:[.852,.429,-1.511,.137],rear:[.851,.429,1.511,.142],pipes:[.567,.406,2.425]},
  sport: { front:[.793,.345,-1.315,.117], rear:[.805,.345,1.322,.135], pipes:[.67,.283,2.219] },
  rally: { front:[.753,.321,-1.184,.107], rear:[.755,.321,1.205,.112], pipes:[.54,.294,2.024] },
  tuner: { front:[.804,.352,-1.424,.119], rear:[.83,.366,1.392,.139], pipes:[.715,.272,2.358] },
  gt:    { front:[.838,.341,-1.346,.125], rear:[.857,.358,1.34,.147], pipes:[.123,.528,2.293] }
};
let reflection, contact;

// A sky gradient and the glints of buildings on the clearcoat.
function skyReflection() {
  if (reflection) return reflection;
  const n = 64, faces = [];
  for (let f=0;f<6;++f) {
    const data = new Uint8Array(n*n*4);
    for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
      const u=(i+.5)*2/n-1,v=(j+.5)*2/n-1;
      const h=[-v,-v,1,-1,-v,-v][f]/Math.hypot(1,u,v);
      const stripe = Math.sin(15*u+f*5) + .45*Math.cos(u*31-f);
      const wall = (h < .11+.065*stripe && h>-.07) ? .04 : 1;
      const l = wall*(h<-.07?.04:h<.21?.86: .58-.35*h);
      const b=4*(j*n+i);
      data[b]=l*189; data[b+1]=l*219; data[b+2]=l*255; data[b+3]=255;
    }
    faces.push(new THREE.DataTexture(data,n,n));
  }
  reflection = new THREE.CubeTexture(faces);
  reflection.generateMipmaps = true;
  reflection.needsUpdate = true;
  return reflection;
}

function shadow(group, width, length) {
  if (!contact) {
    const n=64, pixels=new Uint8Array(n*n*4);
    for (let x=0;x<n;++x) for(let y=0;y<n;++y) {
      const dx=Math.abs((x+.5)*2/n-1),dy=Math.abs((y+.5)*2/n-1);
      const edge=Math.pow(dx**5+dy**5,.2);
      const alpha = Math.max(0,Math.min(1,(1-edge)*2.2));
      pixels.set([23,16,26,Math.round(165*alpha*alpha*(3-2*alpha))],4*(y*n+x));
    }
    const tex = new THREE.DataTexture(pixels,n,n);
    tex.magFilter=THREE.LinearFilter;
    tex.needsUpdate=true;
    contact = new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
  }
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width*1.55,length*1.31),contact);
  mesh.name='Contact shadow'; mesh.rotation.x=-PI/2; mesh.position.y=.025; group.add(mesh);
}

// Bake the individual details into indexed, vertex-coloured batches once per model.
class Batch {
  constructor() { this.parts = {}; }
  add(key,colour,g,x=0,y=0,z=0,angles) {
    if(key==='paint' && colour!==enamel) key='decal';
    if (angles) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...angles)));
    const {p,n,c,i} = this.parts[key] ||= {p:[],n:[],c:[],i:[]};
    const start=p.length/3, col = new THREE.Color(colour);
    const pos = g.attributes.position.array, normals = g.attributes.normal.array;
    for(let t=0;t<pos.length;t+=3) {
      p.push(pos[t]+x,pos[t+1]+y,pos[t+2]+z);
      n.push(normals[t],normals[t+1],normals[t+2]);
      c.push(col.r,col.g,col.b);
    }
    if(g.index) for(const j of g.index.array) i.push(j+start);
    else for(let j=0;j<pos.length/3;j++) i.push(start+j);
    g.dispose();
  }
  box(k,c,x,y,z,w,h,d,r=0,angles) {
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d);
    this.add(k,c,g,x,y,z,angles);
  }
  oval(k,c,x,y,z,rx,ry,rz,angles) {
    this.add(k,c,new THREE.SphereGeometry(1,12,8).scale(rx,ry,rz),x,y,z,angles);
  }
  rod(k,c,a,b,r,seg=8,top=r) {
    const p=new V(...a),q=new V(...b),d=q.clone().sub(p);
    const g=new THREE.CylinderGeometry(top,r,d.length(),seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));
    this.add(k,c,g,...p.lerp(q,.5).toArray());
  }
  skin(k,c,rows) {
    const count=rows[0].length, idx=[];
    for(let j=1;j<rows.length;j++) for(let i=0;i<count-1;i++) {
      const a=(j-1)*count+i,b=a+count;
      idx.push(a,b,b+1,a,b+1,a+1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(rows.flat(2),3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(k,c,g);
  }
  finish(parent) {
    for(const [key,{p,n,c,i}] of Object.entries(this.parts)) {
      const g=new THREE.BufferGeometry();
      for(const [name,value] of [['position',p],['normal',n],['color',c]])
        g.setAttribute(name,new THREE.Float32BufferAttribute(value,3));
      g.setIndex(i);
      const opts={vertexColors:true,side:THREE.DoubleSide};
      let mat;
      if(key==='light' || key==='brake') mat=new THREE.MeshBasicMaterial({...opts,toneMapped:false});
      else {
        if(key==='glass'||key==='paint') Object.assign(opts,{specular:0xd9e5ee,shininess:95,
          envMap:skyReflection(),combine:THREE.AddOperation,reflectivity:key==='glass'?.33:.13});
        else Object.assign(opts,{shininess:20,specular:0x222831});
        mat=new THREE.MeshPhongMaterial(opts);
      }
      const obj=new THREE.Mesh(g,mat);
      obj.name=key;
      obj.castShadow=key==='paint'||key==='trim'; obj.receiveShadow=true;
      parent.add(obj);
    }
  }
}

function sign(parent,text,x,y,z,w,h,bg,fg,front=false) {
  if(typeof document==='undefined') return;
  const cnv=document.createElement('canvas');
  cnv.width=512;cnv.height=Math.round(512*h/w);
  const ctx=cnv.getContext('2d');
  ctx.fillStyle=bg;ctx.fillRect(0,0,cnv.width,cnv.height);
  ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(7,7,cnv.width-14,cnv.height-14);
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+Math.round(cnv.height*.55)+'px "Nirmala UI", Mukta, Arial, sans-serif';
  ctx.fillText(text,256,cnv.height*.53,472);
  const map=new THREE.CanvasTexture(cnv); map.colorSpace=THREE.SRGBColorSpace;
  const obj=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}));
  obj.name='Sign'; obj.position.set(x,y,z); if(front) obj.rotation.y=PI;parent.add(obj);
}

function rimDesign(n){
  if(wheelRoots.has(n)) return wheelRoots.get(n).clone();
  const spin=new THREE.Group(), b=new Batch(), w=.119, r=.345;
  const rim=[.247,.262,.23,.273][n], spokes=[10,6,15,5][n];
  const face=[0x6b7483,0xd99d55,0xfff7ed,0x292b34][n];
  const lip=[0xbac0cb,0xf1c285,0xfff9ea,0xe8301a][n];
  const disk=(c,a,d,r1,r2=r1)=>b.rod('rim',c,[a,0,0],[d,0,0],r1,32,r2);
  function hoop(x,rad,thick,c) {
    b.add('rim',c,new THREE.TorusGeometry(rad,thick,5,32),x,0,0,[0,PI/2,0]);
  }
  spin.name='Spin';
  // Rounded rubber shoulders, circumferential channels and a recessed rotor.
  disk(0x17161a,-w+.013,w-.012,r);
  disk(0x202128,w-.012,w+.007,r,r-.026);
  disk(0x13141b,w+.007,w+.011,r-.026,rim+.018);
  if(n!==3)for(const x of [-.068,0,.068])hoop(x,r-.004,n===2?.009:.006,0x0a0b0d);
  if(n===2){
    for(let j=0;j<26;j++){
      const a=2*PI*j/26;
      b.box('rim',0x24262c,0,.342*Math.cos(a),.342*Math.sin(a),.219,.013,.03,0,[a,.12,0]);
    }
  }
  disk(0x0d1015,w+.011,w+.012,rim+.012);
  disk(0x646471,w+.012,w+.015,rim*.81);
  disk(0x21232c,w+.015,w+.016,rim*.46);
  hoop(w+.021,rim,.011,lip);
  if(n===3)hoop(w+.015,rim+.03,.004,0xef3220);
  if(n===1)hoop(w+.021,rim-.025,.005,0x493429);
  for(let j=0;j<spokes;j++){
    const a=2*PI*j/spokes;
    const bar=(radius,length,width,x,depth,c,skew)=>{
      b.box('rim',c,x,Math.cos(a)*radius,Math.sin(a)*radius,depth,length,width,0,[a+skew,0,0]);
    };
    if(n===3) {
      for(const s of sides){
        const pt=(radius,t)=>[w+.024,radius*Math.cos(t),radius*Math.sin(t)];
        b.rod('rim',face,pt(.043,a),pt(rim,a+s*.26),.021,5,.015);
        b.rod('rim',0x72747d,pt(.045,a),pt(rim-.004,a+s*.26),.011,5,.006);
      }
    }else{
      const skew=[.135,.058,.035][n],width=[.035,.062,.024][n];
      bar(rim*.58,rim*.83,width,w+.022,.023,face,skew);
      bar(rim*.59,rim*.77,width*.25,w+.035,.005,lip,skew);
    }
  }
  disk(n===2?0xfdf6ed:face,w+.018,w+.036,.07);
  disk(0x202128,w+.036,w+.039,.044);
  disk(n===3?0xe7341b:lip,w+.039,w+.041,.021);
  b.finish(spin);
  wheelRoots.set(n,spin);
  return spin.clone();
}
function raceWheel([track,radius,z,width],side,tire){
  const pivot=new THREE.Group(),spin=rimDesign(tire);
  pivot.name='Steer';pivot.add(spin);
  pivot.position.set(track*side,radius,z);
  pivot.userData.radius=radius;
  spin.scale.set(side*width/.119,radius/.345,radius/.345);
  return pivot;
}

function raceBody(car,colour) {
  const b=new Batch(), paint='paint', dark='trim', glass='glass', red='brake';
  // Longitudinal stations [depth, half width, deck height, shoulder height].
  const hull=[
    [-2.161,.736,.538,.5],[-2.118,.85,.586,.555],[-2.045,.90,.604,.59],
    [-1.84,.932,.664,.698],[-1.714,.944,.688,.751],[-1.675,.95,.702,.764],
    [-1.573,.954,.718,.802],[-1.44,.957,.738,.821],[-1.315,.958,.753,.826],
    [-1.17,.952,.774,.825],[-1.045,.938,.79,.822],[-.947,.926,.803,.814],
    [-.905,.922,.806,.81],[-.692,.902,.813,.805],[-.21,.893,.819,.813],
    [.36,.905,.831,.835],[.73,.941,.851,.879],[.91,.966,.865,.91],
    [.954,.969,.87,.918],[1.055,.974,.88,.926],[1.18,.981,.893,.936],
    [1.322,.982,.905,.948],[1.46,.98,.916,.953],[1.59,.973,.928,.956],
    [1.69,.965,.937,.957],[1.734,.96,.942,.957],[1.92,.928,.96,.959],
    [2.047,.892,.976,.957],[2.119,.843,.97,.95],[2.142,.795,.943,.928]
  ];
  const floor=z=>{
    const dist=Math.min(Math.abs(z+1.315),Math.abs(z-1.322));
    return dist<.399?.345+Math.sqrt(Math.max(0,.399**2-dist**2)):.175;
  };
  for(const s of sides) {
    const surface=hull.map(([z,w,y,f])=>[
      [0,y,z],[s*.54*w,y-.009,z],[s*.79*w,f-.006,z],[s*.89*w,f,z],
      [s*.966*w,f-.027,z],[s*w,f-.068,z]]);
    b.skin(paint,colour,surface);
    b.skin(paint,colour,hull.map(([z,w,y,f])=>{
      const h=floor(z),t=f-.068;
      return [[s*w,t,z],[s*w,.74*t+.26*h,z],[s*(w-.012),.57*t+.43*h,z],
        [s*(w-.03),h,z],[s*(w-.064),h,z]];
    }));
    for(const center of [-1.315,1.322]) {
      const lip=[];
      for(let i=0;i<=16;i++){
        const a=i*PI/16,z=center-.399*Math.cos(a),y=.345+.399*Math.sin(a);
        const w=(center<0?.951:.977)-.024*Math.pow(Math.cos(a),2);
        lip.push([[s*(w-.02),y-.014,z],[s*(w+.002),y+.013,z],[s*(w+.002),y+.033,z]]);
      }
      b.skin(paint,colour,lip);
      b.rod(dark,rubber,[s*.58,.35,center],[s*.68,.35,center],.349,20);
    }
    b.box(dark,rubber,s*.885,.15,0,.12,.072,1.9,.024);
    b.box(paint,colour,s*.888,.218,0,.064,.11,1.84,.018);
    b.skin(dark,0x151a23,[[[s*.917,.28,.45],[s*.931,.59,.77]],[[s*.946,.28,.83],[s*.947,.62,.839]]]);
    b.box(dark,carbon,s*.911,.70,.345,.021,.027,.16,.01);
    b.rod(dark,carbon,[s*.82,.856,-.69],[s*1,.896,-.68],.024);
    b.oval(paint,colour,s*1.004,.938,-.686,.118,.061,.088);
    b.oval(glass,0x596977,s*1.004,.936,-.632,.105,.052,.044);
  }
  b.box(dark,0x131418,0,.26,0,1.46,.21,4.01,.08);
  b.box(dark,0x1c1f27,0,.485,.11,1.45,.232,3.39,.06);
  // Greenhouse built as a single curved sweep, with painted pillars and roof rails.
  const greenhouse=[
    [-1.052,.751,.79,.775],[-.94,.749,.87,.852],[-.48,.683,1.172,1.132],
    [-.327,.659,1.25,1.198],[-.22,.643,1.285,1.246],[.05,.634,1.318,1.273],
    [.374,.639,1.319,1.271],[.565,.654,1.298,1.249],[.669,.672,1.27,1.212],
    [.837,.694,1.219,1.162],[1.29,.746,1.052,1.02],[1.56,.782,.933,.909]
  ];
  const roof=greenhouse.map(([z,w,y,a])=>[[-w,a,z],[-w*.78,y-.018,z],[-w*.38,y-.004,z],
    [0,y,z],[w*.38,y-.004,z],[w*.78,y-.018,z],[w,a,z]]);
  b.skin(glass,0x14202e,roof.slice(0,4));
  b.skin(paint,colour,roof.slice(3,9));
  b.skin(glass,0x122030,roof.slice(8));
  const stripe=(points,m,n,s)=>b.skin(paint,ivory,points.map(([z,w,y])=>[[s*m,y+.004,z],[s*n,y+.003,z]]));
  for(const s of sides) {
    const sideRows = greenhouse.map(([z,w,y,a])=>[[s*w,a,z],[s*(.813+.041*z),.781+.055*(z+1),z]]);
    b.skin(glass,0x162432,sideRows.slice(1,7));
    const divider = sideRows[6].map((p,j)=>new V(...p).lerp(new V(...sideRows[7][j]),.46).toArray());
    b.skin(dark,rubber,[sideRows[6],divider]);
    b.skin(glass,0x162432,[divider,...sideRows.slice(7,9)]);
    b.skin(paint,colour,sideRows.slice(8));
    b.skin(paint,colour,sideRows.slice(0,2));
    for (let j=1;j<greenhouse.length;j++) {
      const pt=([z,w,y,a])=>[s*w,a,z];
      b.rod(paint,colour,pt(greenhouse[j-1]),pt(greenhouse[j]),j>8?.047:.034,7);
    }
    b.rod(paint,colour,[s*.672,1.21,.669],[s*.853,.866,1.065],.042,8);
    for(const section of [greenhouse.slice(3,9),hull.slice(0,11),hull.slice(23,30)]) {
      stripe(section,.025,.194,s);
      stripe(section,.216,.232,s);
    }
  }
  // Small transverse rear screen heater lines and third brake lamp.
  for(let i=8;i<11;i++) {
    const a=roof[i],d=roof[i+1];
    for(let step=1;step<=(i===9?2:1);step++) {
      const pts=a.map((p,j)=>new V(...p).lerp(new V(...d[j]),step/(i===9?3:2)).add(new V(0,.002,.002)).toArray());
      for(let j=2;j<6;j++) b.rod(dark,0x344053,pts[j-1],pts[j],.0035,4);
    }
  }
  b.box(red,0xff4840,0,1.266,.698,.478,.016,.018);

  // Rear fascia, brushed exhaust outlets, wing and aero trim.
  b.box(paint,colour,0,.572,2.017,1.798,.704,.278,.105);
  b.box(dark,rubber,0,.773,2.145,1.717,.226,.094,.045);
  b.box(dark,0x35111a,0,.812,2.192,1.64,.093,.014,.006);
  b.box(red,0xf21d23,0,.826,2.201,1.52,.019,.009);
  b.box(dark,0x11141b,0,.298,2.111,1.742,.224,.123,.054);
  b.box(dark,carbon,0,.170,2.064,1.799,.068,.185,.019);
  b.box(dark,0x14141a,0,.538,2.155,.518,.182,.048,.018);
  sign(car,'बा २ च ०७७७',0,.538,2.182,.481,.145,'#bd1e27','#fff7e5');
  for (const s of sides) {
    b.skin(paint,ivory,[.025,.194].map(x=>[[s*x,.945,2.143],[s*x,.933,2.155],[s*x,.878,2.161]]));
    b.box(red,0xfc2226,s*.552,.838,2.206,.52,.041,.012);
    b.box('light',0xff9979,s*.552,.849,2.215,.497,.008,.006);
    for(let k=0;k<3;k++){
      b.box(red,0xff282c,s*(.715-.102*k),.783,2.21,.055,.111,.012,0,[0,0,-s*.56]);
    }
    b.box('light',0xffdaae,s*.353,.742,2.202,.105,.019,.01);
    b.box(dark,alloy,s*.041,.774,2.21,.099,.024,.013,0,[0,0,s*.52]);
    b.box(dark,0x921d22,s*.733,.47,2.159,.199,.038,.014,.006);
    b.rod(dark,0x8d969c,[s*.67,.283,2.134],[s*.67,.283,2.216],.092,20);
    b.rod(dark,0x090c12,[s*.67,.283,2.215],[s*.67,.283,2.219],.073,20);
    for(let j=0;j<3;j++) b.box(dark,0x171a20,s*(.079+j*.161),.231,2.165,.026,.185,.112,0,[-.23,0,0]);
    b.box(dark,carbon,s*.557,1.018,1.934,.043,.195,.131,0,[.34,0,0]);
    b.box(paint,colour,s*.913,1.117,1.972,.032,.133,.32,.014,[-.085,0,0]);
    b.box(paint,ivory,s*.11,1.138,1.977,.168,.01,.198,0,[-.107,0,0]);
  }
  b.box(dark,0x171a23,0,1.108,1.978,1.84,.052,.205,.022,[-.107,0,0]);
  b.box(dark,0x3a404c,0,1.129,2.076,1.805,.026,.023);
  // Front bumper, swept lamps and vents.
  b.box(paint,colour,0,.363,-2.025,1.756,.417,.283,.077);
  b.box(dark,rubber,0,.314,-2.154,.93,.232,.075,.036);
  b.box(dark,carbon,0,.144,-2.064,1.847,.056,.266,.025);
  for(const s of sides) {
    b.box(dark,0x1e232a,s*.662,.508,-2.16,.373,.118,.058,.026,[0,-s*.113,-s*.118]);
    b.box('light',0xffffed,s*.66,.52,-2.195,.318,.043,.017,0,[0,-s*.113,-s*.118]);
    b.box(dark,carbon,s*.652,.3,-2.164,.248,.133,.037,.011);
  }
  b.finish(car);
  shadow(car,1.97,4.36);
}

function trafficBody(car,van) {
  const b=new Batch(), k='trim', white=0xf6efe2, window=0x27394b;
  const w=van?.919:.766, len=van?2.28:1.73, y=van?2.093:1.448;
  const sill=van?1.03:.842, r=van?.324:.282, nose=van?-1.91:-.99;
  b.box(k,white,0,(sill+.216)/2,0,2*w,sill-.216,2*len,.113);
  b.box(k,rubber,0,.295,0,2*w-.116,.157,2*len+.038,.048);
  const cap=[
    [nose-.105,w-.034,sill-.018],[nose,w-.025,sill+.072],
    [nose+(van?.382:.469),w-.117,y-.121],
    [nose+(van?.518:.618),w-.164,y-.047],[len-.347,w-.154,y-.034],
    [len-.237,w-.115,y-.085],[len-.037,w-.041,sill+.084],[len-.021,w-.04,sill-.017]
  ];
  const rows=cap.map(([z,a,h])=>[[-a,h,z],[0,h+.032,z],[a,h,z]]);
  b.skin(k,white,rows.slice(0,2));b.skin(k,window,rows.slice(1,3));b.skin(k,white,rows.slice(2,6));
  b.skin(k,window,rows.slice(5,7));b.skin(k,white,rows.slice(6));
  for(const s of sides){
    const coord=([z,a,h])=>[s*a,h,z];
    b.skin(k,window,cap.map(v=>[coord(v),[s*(w-.007),sill-.036,v[0]]]));
    for(let i=1;i<cap.length;i++) b.rod(k,white,coord(cap[i-1]),coord(cap[i]),.038,6);
    const pillars=van?[-.5,.56,1.465]:[.327,1.095];
    for(const z of pillars) b.rod(k,white,[s*(w-.017),sill-.018,z],[s*(w-.136),y-.042,z],.047,6);
    b.box(k,white,s*(w-.039),sill-.002,.32,.092,.044,2*len-.92);
    b.box(k,van?0x229d9c:0x1b232d,s*w,sill-.133,0,.014,.147,2*len-.228);
    if(van) b.box(k,0xe33633,s*w,sill-.247,0,.014,.049,2*len-.228);
    b.box(k,carbon,s*w,sill+.107,nose+.122,.196,.113,.126,.03);
    for (const z of [-(len-.57),len-.605]) {
      b.rod(k,rubber,[s*(w-.209),r,z],[s*(w+.038),r,z],r,12);
      b.rod(k,alloy,[s*(w+.035),r,z],[s*(w+.052),r,z],r*.583,12);
      b.rod(k,carbon,[s*(w+.051),r,z],[s*(w+.055),r,z],r*.24,8);
    }
    b.box(k,0xb02622,s*(w-.165),sill-.165,len,.231,.204,.038);
    b.box('brake',0xff3737,s*(w-.165),sill-.137,len+.021,.208,.092,.01);
    b.box(k,0xf29527,s*(w-.165),sill-.222,len+.023,.208,.063,.01);
    b.box(k,ivory,s*(w-.208),sill-.138,-len,.322,.138,.046);
  }
  b.box(k,carbon,0,sill-.199,-len,.757,.173,.041);
  b.box(k,0x17171a,0,sill-.204,len,.396,.137,.034);
  if(!van){
    b.box(k,0xffc22e,0,y+.086,.128,.512,.159,.259,.027);
    sign(car,'TAXI',0,y+.086,.261,.475,.14,'#ffc121','#211e18');
    sign(car,'TAXI',0,y+.086,-.003,.475,.14,'#ffc121','#211e18',true);
  }else{
    b.box(k,0x0b7595,0,y-.138,len-.102,1.362,.218,.236,.025);
    sign(car,'स्वयम्भू   •   रत्नपार्क',0,y-.144,len+.02,1.343,.205,'#0b7595','#ffffff');
    for(const s of sides) b.rod(k,carbon,[s*.606,y+.092,-1.115],[s*.606,y+.092,1.753],.028,5);
    for(const z of [-1.08,.331,1.68]) b.box(k,carbon,0,y+.036,z,1.251,.067,.051);
  }
  b.finish(car);shadow(car,2*w,2*len);
}

function scooter(car,colour) {
  const b=new Batch(),k='trim';
  for(const z of [-.63,.63]) {
    b.rod(k,rubber,[-.073,.261,z],[.073,.261,z],.261,14);
    b.rod(k,0x797f85,[-.079,.261,z],[.079,.261,z],.159,12);
    b.rod(k,carbon,[-.084,.261,z],[.084,.261,z],.115,10);
  }
  b.box(k,carbon,0,.278,0,.379,.099,.99,.037);
  b.oval(k,0x164065,0,.548,.41,.211,.196,.487);
  b.oval(k,rubber,0,.751,.31,.222,.081,.444);
  b.box(k,0x18476f,0,.678,-.492,.425,.696,.199,.083,[.24,0,0]);
  b.box(k,0x174372,0,1.044,-.419,.375,.171,.229,.041);
  b.box(k,ivory,0,1.051,-.534,.22,.125,.036,.014);
  b.box('brake',0xff3833,0,.595,.875,.245,.081,.038);
  b.box(k,0xb72132,0,.467,.858,.237,.111,.04);
  b.rod(k,carbon,[-.373,1.058,-.4],[.373,1.058,-.4],.033);
  for(const s of sides) {
    b.rod(k,alloy,[s*.088,.269,-.63],[s*.088,.774,-.507],.026,6);
    b.rod(k,carbon,[s*.241,1.06,-.42],[s*.363,1.274,-.495],.012,5);
    b.box(k,carbon,s*.363,1.274,-.495,.126,.081,.073,.025);
    b.rod(k,0x212d42,[s*.108,.872,.135],[s*.177,.678,-.214],.114,8,.093);
    b.rod(k,0x212d42,[s*.177,.678,-.214],[s*.158,.379,-.023],.091,8,.064);
    b.box(k,0x24252b,s*.154,.361,-.087,.13,.119,.216,.038);
    b.rod(k,colour,[s*.184,1.272,.037],[s*.266,1.028,-.114],.088,8,.063);
    b.rod(k,colour,[s*.266,1.028,-.114],[s*.289,1.068,-.37],.07,8,.055);
    b.oval(k,rubber,s*.29,1.067,-.396,.059,.057,.072);
  }
  b.oval(k,colour,0,1.098,.105,.233,.336,.146,[-.229,0,0]);
  b.box(k,0x21252c,0,1.139,.267,.316,.399,.169,.066,[-.179,0,0]);
  b.box(k,alloy,0,1.096,.36,.216,.028,.013);
  b.oval(k,0x15171e,0,1.525,.024,.164,.186,.187);
  b.oval(k,0x46556b,0,1.527,-.067,.157,.103,.149);
  b.box(k,ivory,0,1.516,.207,.153,.023,.013);
  b.finish(car);shadow(car,.641,1.927);
}

export function createCar(color=0xf33425,type='sport',tire=0) {
  const spec=specs[type], key=type+(type==='bike'?new THREE.Color(color).getHexString():'');
  if(!templates.has(key)) {
    const root=new THREE.Group();
    root.name=type;
    if(type==='ridge')expeditionBody(root);
    else if(type==='pulse'||type==='vortex')exoticBody(root,type);
    else if(spec) type==='sport'?raceBody(root,enamel):customBody(root,type);
    else if(type==='bike') scooter(root,color);
    else if(type==='bus')cityBus(root);
    else trafficBody(root,type==='van');
    templates.set(key,root);
  }
  const car=templates.get(key).clone();
  if(spec){
    const shell=car.getObjectByName('paint');
    const paintID=type+new THREE.Color(color).getHexString();
    if(!finishes.has(paintID)){
      const mat=shell.material.clone();
      mat.color.set(color);
      finishes.set(paintID,mat);
    }
    shell.material=finishes.get(paintID);
    for(const side of sides)for(const a of [spec.front,spec.rear]){
      car.add(raceWheel(a,side,Number(tire)||0));
    }
    car.userData.exhaust=spec.pipes;
  }
  const lamps=car.getObjectByName('brake');
  lamps.material=lamps.material.clone();
  const wheels=car.children.filter(c=>c.name==='Steer');
  car.userData.vehicle={lamps,wheels};
  updateCar(car,0,0,false,0);
  return car;
}

export function updateCar(car,metersPerSecond=0,steer=0,braking=false,dt=0) {
  const {lamps,wheels}=car.userData.vehicle;
  lamps.material.color.setScalar(braking?1.65:.62);
  for(const pivot of wheels){
    if(pivot.position.z<0) pivot.rotation.y=-steer*.38;
    const wheel=pivot.children[0];
    wheel.rotation.x=(wheel.rotation.x-metersPerSecond*dt/pivot.userData.radius)%(2*PI);
  }
}
// Body stations measured from each axle let the fenders follow the rolling radius.
function customBody(car,type) {
 const b=new Batch(),rally=type==='rally',gt=type==='gt',spec=specs[type]
 const L=spec.pipes[2]-.07,W=spec.rear[0]+spec.rear[3]+.016
 const H=rally?.972:gt?.816:.918,D=rally?1.549:gt?1.194:1.328
 const B='paint',T='trim',paint=enamel,tint=0x192436
 const z0=rally?-1.054:gt?-1.523:-1.08,z1=rally?-.52:gt?-.61:-.463,z2=rally?1.198:gt?.336:.52,z3=rally?1.764:gt?1.135:1.653
 const rows=[]
 for(let i=0;i<=100;i++){
   const z=L*(i/50-1),a=z<0?spec.front:spec.rear,R=a[1],u=(z-a[2])/(R+.06)
   const arch=Math.abs(u)<1,sy=arch?R+(R+.044)*Math.sqrt(1-u*u):.19
   const w=W-.045*Math.min(1,u*u)-.103*Math.pow(z/L,10)
   const h=H-.23*Math.pow(Math.max(0,-z/L),3)-.052*Math.pow(Math.max(0,z/L),5)
   rows.push([[-w+.075,sy,z],[-w,sy+.028,z],[-w,h-.108,z],[-w+.054,h-.036,z],[-w+.19,h,z],[0,h+.024,z],[w-.19,h,z],[w-.054,h-.036,z],[w,h-.108,z],[w,sy+.028,z],[w-.075,sy,z]])
 }
 b.skin(B,paint,rows)
 b.box(T,rubber,0,.431,0,W*1.46,.434,L*1.86,.09)
 const tw=W*.694,sw=W*.888
 const cab=[[z0,H-.04,sw],[z1,D-.055,tw],[z2,D-.055,tw],[z3,H-.04,sw]]
 b.skin('glass',tint,cab.map(([z,y,w])=>[[-sw,H-.062,z],[-w,y,z],[-w+.055,y+.043,z],[0,y+.06,z],[w-.055,y+.043,z],[w,y,z],[sw,H-.062,z]]))
 b.box(B,paint,0,D-.009,(z1+z2)*.5,tw*2,.112,z2-z1+.07,.056)
 b.box(B,paint,0,H*.51,-L+.142,1.77*W,H*.591,.355,.128)
 b.box(T,carbon,0,H*.595,-L-.049,1.56*W,.105,.039,.019)
 b.box(T,alloy,0,H*.635,-L-.074,.088,.063,.018,.009)
 b.box(B,paint,0,H*.563,L-.111,1.77*W,H*.758,.266,.079)
 b.box(T,rubber,0,.213,-L+.05,W*1.84,.09,.22,.024)
 b.box(T,rubber,0,.254,L-.042,W*1.84,.226,.22,.056)
 b.box(T,carbon,0,H*.686,L+.027,W*1.72,.216,.035,.021)
 b.box(T,rubber,0,.385,-L-.055,.938,.19,.037,.017)
 for(let i=-4;i<=4;i++)b.box(T,0x43484e,.098*i,.375,-L-.076,.014,.17,.007)
 b.box(T,carbon,0,.47,L+.026,.59,.185,.019,.019)
 sign(car,rally?'बा ८ च ९०२१':gt?'बा १ च ००७७':'बा ४ च ५२२३',0,gt?.303:.465,L+.076,.472,.131,'#ba1925','#fff7ee')
 for(const s of sides){
   const skin=(z,y,w)=>[s*w,y,z]
   cab.forEach(([z,y,w],i)=>{if(i)b.rod(B,paint,skin(...cab[i-1]),skin(z,y,w),i===3?.072:.046)})
   b.rod(T,carbon,skin(.246,H,sw),skin(.246,D-.028,tw),.048)
   b.rod(T,rubber,skin(z0,H,sw),skin(z3,H,sw),.018)
   b.box(T,carbon,s*(W-.064),.19,0,.132,.092,1.78,.021)
   b.box(T,alloy,s*(W-.052),H-.142,.088,.166,.028,.16,.013)
   b.box(T,rubber,s*(W-.034),H+.08,z0+.36,.226,.045,.06,.018)
   b.box(B,paint,s*(W+.052),H+.117,z0+.36,.232,.126,.163,.055)
   b.box('glass',tint,s*(W+.052),H+.117,z0+.44,.18,.083,.012,.011)
   b.box(T,rubber,s*.599,H*.645,-L-.04,.419,.121,.077,.035,[0,.061*s,s*.098])
   b.box('light',ivory,s*.602,H*.659,-L-.071,.377,.055,.054,.026,[0,.066*s,s*.103])
   b.box('light',0xffbc59,s*.748,H*.63,-L-.097,.055,.042,.018)
   b.box('light',0xddefff,s*.678,.369,-L-.035,.119,.039,.045)
   const [x,y,z]=spec.pipes
   b.rod(T,alloy,[s*x,y,z-.186],[s*x,y,z],.082,16)
   b.rod(T,rubber,[s*x,y,z],[s*x,y,z+.006],.063,16)
   if(gt){
    b.box('brake',0xfb0b1d,s*.478,.595,L+.058,.662,.042,.043,.013)
    for(let l=0;l<3;l++)b.box('brake',0xff3025,s*(.48+l*.116),.546,L+.062,.061,.072,.028,.014,[0,0,-s*.52])
    b.box(T,carbon,s*.563,.943,L-.2,.058,.407,.115,.017,[.336,0,0])
    b.box(T,carbon,s*.966,1.163,L-.15,.036,.161,.406,.026)
    b.box(T,rubber,s*(W-.034),.548,.666,.047,.273,.476,.023,[.32,0,0])
   }else if(rally){
    b.box('brake',0xff1225,s*.667,.708,L+.05,.229,.132,.053,.025)
    b.box('light',ivory,s*.677,.705,L+.082,.146,.027,.012)
    b.box(T,rubber,s*.745,.191,1.594,.226,.292,.046)
    b.box(T,carbon,s*.64,D,1.376,.069,.125,.217,.04)
    for(let i=0;i<3;i++)b.box(T,ivory,s*(W-.024),.527,-.48+i*.113,.019,.554,.063,.003,[.57,0,0])
   }else{
    for(let i=0;i<2;i++){
     const x=s*(.443+i*.244)
     b.rod('brake',0xff1422,[x,.637,L+.045],[x,.637,L+.069],.094,18)
     b.rod(T,0x561825,[x,.637,L+.069],[x,.637,L+.072],.056,16)
    }
   }
 }
 for(let i=-3;i<=3;i++)b.box(T,rubber,i*.129,.198,L+.021,.035,.126,.165)
 if(gt){
   b.box(T,carbon,0,1.135,L-.153,1.96,.053,.273,.022)
   for(let i=0;i<8;i++)b.box(T,carbon,0,H+.075,.98+i*.11,1.246,.056,.093,.016,[-.25,0,0])
 }else if(rally){
   b.box(B,paint,0,D+.09,1.424,1.527,.075,.379,.024)
   b.box('brake',0xff2432,0,D+.061,1.619,.45,.023,.012)
   b.box(T,rubber,0,H-.072,-1.449,.561,.107,.36,.041)
 }else{
   b.box(T,carbon,0,H+.05,L-.139,1.665,.099,.164,.027)
   for(let i=0;i<7;i++)b.box(T,carbon,0,D-.014-i*.058,.596+i*.147,1.38+i*.026,.031,.159,.009,[.22,0,0])
 }
 b.finish(car);shadow(car,2*W,2*L)
}

function cityBus(car){
 const b=new Batch(),k='trim',c=0x18834f,white=0xf6eee2,window=0x283a49
 b.box(k,c,0,1.579,0,2.33,2.461,8.47,.17)
 b.box(k,white,0,2.95,0,2.31,.27,8.45,.112)
 b.box(k,white,0,3.16,.44,1.86,.21,4.67,.098)
 b.box(k,window,0,2.07,0,2.364,1.36,8.505,.13)
 for(let s of sides){
  b.box(k,white,s*1.17,1.316,0,.032,.12,8.1)
  b.box(k,0xa3ce46,s*1.17,1.206,0,.034,.071,8.1)
  b.box(k,carbon,s*1.18,2.353,0,.036,.047,8.14)
  b.box(k,carbon,s*1.296,2.148,-3.641,.196,.48,.18,.057)
  b.box(k,carbon,s*1.236,2.383,-3.641,.272,.044,.055)
  for(let z=-3.946;z<4.1;z+=1.138)b.box(k,carbon,s*1.18,2.05,z,.046,1.277,.087)
  for(let z of [-2.68,2.649]){
   b.rod(k,rubber,[s*.89,.469,z],[s*1.21,.469,z],.469,16)
   b.rod(k,alloy,[s*1.21,.469,z],[s*1.233,.469,z],.269,14)
   b.rod(k,carbon,[s*1.233,.469,z],[s*1.247,.469,z],.134,12)
  }
  b.box(k,white,0,.522,s*4.228,2.2,.236,.116,.052)
  b.box(k,carbon,s*.916,.992,4.23,.267,.511,.046,.021)
  b.box('brake',0xff1f32,s*.916,1.058,4.263,.189,.239,.024)
  b.box('light',ivory,s*.856,.876,-4.233,.399,.176,.063,.027)
 }
 for(let j=0;j<4;j++)b.box(k,carbon,0,.806+.107*j,4.237,1.04,.047,.018)
 sign(car,'चक्रपथ   •   काठमाडौँ',0,2.55,4.269,1.942,.342,'#17232b','#ffc721')
 sign(car,'बालाजु   •   कलङ्की',0,2.55,-4.269,1.942,.342,'#17232b','#ffc721',true)
 sign(car,'बा ३ ख १५२६',0,.537,4.297,.53,.158,'#202b32','#fff')
 b.finish(car);shadow(car,2.45,8.67)
}
function expeditionBody(car){
 const b=new Batch(),P='paint',k='trim',dark=0x222630,tint=0x1d2a35,g='glass',sand=0xa3a8a9
 b.box(P,enamel,0,.886,0,1.965,.926,4.71,.161)
 b.box(k,carbon,0,.397,0,1.94,.227,4.76,.087)
 b.box(k,rubber,0,.378,0,1.85,.33,2.25,.053)
 b.box(P,enamel,0,1.261,-1.608,1.81,.213,1.33,.104,[.045,0,0])
 const c=[[-1.25,1.284,.93],[-.764,1.859,.823],[-.59,1.905,.811],[2.047,1.905,.818],[2.203,1.82,.844],[2.279,1.27,.93]]
 b.skin(g,tint,c.map(([z,y,w])=>[[-.953,1.198,z],[-w,y,z],[0,y+.02,z],[w,y,z],[.953,1.198,z]]))
 b.box(k,rubber,0,1.91,.72,1.798,.105,3.065,.046)
 b.box(k,0x383e42,0,1.968,.64,1.721,.045,2.83,.022)
 b.box(k,rubber,0,1.104,-2.36,1.71,.292,.066,.028)
 b.box(k,0x435057,0,.756,-2.36,1.762,.254,.04,.038)
 b.box(k,sand,0,.436,-2.393,1.346,.19,.048,.018)
 for(let j=0;j<5;j++)b.box(k,0x252c32,0,.657+j*.05,-2.391,1.189,.02,.029)
 for(let j=0;j<3;j++)b.box(k,0x525862,0,1.031+j*.074,-2.398,.922,.036,.02)
 for(let s of sides){
   b.box(k,carbon,s*.76,1.989,.661,.086,.048,2.774,.018)
   b.rod(k,dark,[s*.928,1.239,-1.27],[s*.843,1.912,-.775],.062)
   for(const z of [-.006,1.075,2.133])b.rod(k,dark,[s*.945,1.22,z],[s*.843,1.91,z],.061)
   b.box(P,enamel,s*.913,1.549,1.291,.126,.621,.427,.048,[0,0,s*.14])
   b.box(k,carbon,s*.942,1.238,.436,.068,.052,3.475,.022)
   b.box(k,rubber,s*.986,.432,.003,.112,.118,2.111,.029)
   b.box(k,sand,s*.992,.374,.043,.156,.047,1.951,.02)
   b.box(k,rubber,s*.967,1.196,-1.028,.233,.09,.112,.028)
   b.box(k,carbon,s*1.063,1.364,-1.019,.242,.174,.186,.051)
   b.box(g,tint,s*1.063,1.37,-.928,.2,.145,.023,.009)
   for(let z of [-.073,.923]){
    b.box(k,carbon,s*.987,1.112,z,.046,.055,.179,.019)
    b.box(k,0x3b3c3e,s*.982,.852,z+.139,.008,.598,.012)
   }
   b.box(k,carbon,s*.915,.892,-1.014,.149,.361,.151,.039)
   b.box(k,carbon,s*.684,1.103,-2.392,.403,.242,.051,.027)
   b.rod('light',0xfff4d6,[s*.68,1.108,-2.413],[s*.68,1.108,-2.427],.099,28)
   b.rod(k,0x3d4952,[s*.68,1.113,-2.424],[s*.68,1.113,-2.429],.068,28)
   b.box('light',ivory,s*.681,1.104,-2.435,.12,.021,.031)
   b.box('light',0xffb71e,s*.838,1.066,-2.421,.068,.054,.026)
   for(let z of [-1.511,1.511]){
    b.box(k,carbon,s*.901,.821,z,.236,.199,1.105,.085)
    for(let v of [-1,1])b.box(k,carbon,s*.905,.595,z+.47*v,.231,.552,.16,.076,[.165*v,0,0])
    b.box(k,0x141820,s*.859,.255,z+.497,.272,.275,.062,.016)
   }
   b.box(k,dark,s*.792,.877,2.344,.257,.756,.055,.036)
   for(let y of [.728,1.024]){
    b.box('brake',0xff2135,s*.775,y,2.387,.181,.212,.068,.033)
    b.box(k,0x520c1b,s*.775,y,2.425,.108,.13,.031,.014)
    b.box('light',ivory,s*.892,y,2.392,.034,.066,.042,.017)
   }
   b.box(k,metalGray(),s*.567,.406,2.388,.237,.091,.08,.017)
 }
 b.box('brake',0xff2027,0,1.823,2.224,.437,.049,.034)
 b.box(k,carbon,0,1.279,2.362,.158,.309,.21)
 b.rod(k,rubber,[.056,1.029,2.307],[.056,1.029,2.594],.447,40)
 b.rod(k,carbon,[.056,1.029,2.594],[.056,1.029,2.624],.31,40)
 for(let i=0;i<34;i++){
  const a=i*PI/17
  b.box(k,0x262a2f,.056+.437*Math.cos(a),1.029+.437*Math.sin(a),2.466,.045,.046,.27,0,[0,0,a])
 }
 for(let i=0;i<6;i++){
  const a=i*PI/3+.26;b.box(k,sand,.056+.154*Math.cos(a),1.029+.154*Math.sin(a),2.637,.259,.079,.022,.008,[0,0,a])
 }
 b.rod(k,dark,[.056,1.029,2.639],[.056,1.029,2.654],.094,12)
 b.finish(car);shadow(car,2.13,4.96)
 for(let side of [-1,1]){
   b.box(k,carbon,side*.695,2.042,.26,.069,.065,2.96,.023)
   for(let z of [-.957,.23,1.48])b.box(k,carbon,side*.695,1.983,z,.092,.102,.089,.012)
 }
 for(let z of [-.957,1.48])b.box(k,alloy,0,2.057,z,1.55,.043,.093,.016)
 sign(car,'R I D G E',0,1.282,-2.352,.962,.087,'#29333c','#e6ebee',true)
 sign(car,'4X   •   AWD',-.497,.834,2.383,.294,.151,'#ecc534','#20242b')
}
function metalGray(){return 0x9ba1ac}

function exoticBody(car,type){
 const f=type==='vortex',spec=specs[type],b=new Batch(),P='paint',k='trim',g='glass'
 const H=f?1.213:1.194,L=f?2.263:2.247,W=f?.969:.963,ax=spec.front,R=spec.rear,tint=0x152638
 const flat=0x171b20,mesh=0x313438,smoke=0x222831
 // Parametric body stations blend the rounded nose into scalloped wheel arches and rear haunches.
 const rows=[],hood=[],liner=[]
 const curve=(z)=>Math.max(0,Math.min(1,z))
 const base=z=>{
  const s=z/L,w=W*(.953-.115*Math.exp(-((s+1)**2)/.015)+.054*Math.exp(-((s-.568)**2)/.094)+.032*Math.exp(-((s+.57)**2)/.073)-.086*curve((s-.875)*8)**2)
  const h=.75+.075*s-.21*curve((-s-.64)/.36)**1.32
  const crown=.109*Math.exp(-((s+.58)**2)/.063)+.11*Math.exp(-((s-.605)**2)/.083)
  return [w,h,crown]
 }
 for(let j=0;j<=132;j++){
   const z=L*(j/66-1),a=z<0?ax:R,r=a[1],u=(z-a[2])/(r+.064),arch=Math.abs(u)<1
   let low=arch?r+(r+.043)*Math.sqrt(Math.max(0,1-u*u)):.143
   const [w,h,flare]=base(z),shoulder=h+flare,waist=.136*Math.exp(-((z-.543)**2)/.215)
   const row=side=>[[side*(w-.069),low,z],[side*w,low+.016,z],[side*(w-waist),Math.max(low+.02,shoulder*.69),z],[side*(w-.017),Math.max(low+.037,shoulder-.047),z],[side*(w-.11),shoulder+.021,z],[side*w*.706,shoulder-.016,z],[side*w*.555,h+.014,z]]
   rows.push([...row(-1),[0,h+.044,z],...row(1).reverse()])
 }
 b.skin(P,enamel,rows)
 b.box(k,flat,0,.29,.017,1.464,.32,4.173,.104)
 const stations=f?[[-1.27,.662,.748],[-.706,.934,.735],[-.386,1.107,.691],[-.23,1.184,.635],[.024,H,.624],[.449,1.199,.619],[.702,1.14,.632],[1.593,.831,.694]]:[[-1.423,.675,.75],[-.91,.888,.742],[-.568,1.066,.69],[-.31,1.175,.615],[.044,H,.598],[.492,1.166,.573],[.817,1.06,.541],[1.663,.828,.486]]
 const cabin=stations.map(([z,y,w])=>[[-.813,base(z)[1]-.038,z],[-w,y-.05,z],[-w+.086,y+.002,z],[0,y+.02,z],[w-.086,y+.002,z],[w,y-.05,z],[.813,base(z)[1]-.038,z]])
 b.skin(g,tint,cabin)
 b.skin(f?P:k,f?enamel:flat,cabin.slice(3,6).map(row=>row.slice(1,6).map(([x,y,z])=>[x,y+.019,z])))
 b.box(P,enamel,0,.364,-L+.133,1.621,.342,.31,.122)
 b.box(k,rubber,0,.177,-L+.114,1.75,.068,.329,.028)
 b.box(k,flat,0,.322,-L-.017,1.491,.16,.062,.032)
 b.box(P,enamel,0,.409,-L-.014,.917,.063,.06,.029)
 for(let j=-3;j<=3;j++)b.box(k,carbon,j*.084,.31,-L-.044,.012,.125,.025,.004)
 b.box(k,f?0xf3b21b:alloy,0,.525,-2.176,f?.064:.104,.017,.057,.008,[-.42,0,0])
 b.box(P,enamel,0,.512,L-.108,1.689,.607,.248,.098)
 b.box(k,flat,0,.637,L+.014,1.736,.294,.059,.026)
 b.box(k,rubber,0,.269,L+.021,1.719,.199,.076,.037)
 b.box(k,smoke,0,.163,L-.051,1.827,.056,.253,.019)
 sign(car,f?'VORTEX':'PULSE R',0,f?.466:.401,L+.053,.442,.124,'#f6eacf','#242428')
 for(let i=-4;i<=4;i++)b.box(k,flat,i*.181,.16,L+.025,.029,.168,.244,.011)
 for(let s of sides){
   for(let i=1;i<stations.length;i++){
    const edge=([z,y,w])=>[s*w,y-.035,z]
    b.rod(f?P:k,f?enamel:flat,edge(stations[i-1]),edge(stations[i]),i>5?.045:.027)
   }
   b.rod(k,flat,[s*.814,.75,.39],[s*.6,1.139,.439],.029)
   b.rod(k,smoke,[s*.844,.782,-.694],[s*1.004,.902,-.601],.028)
   b.oval(P,enamel,s*1.013,.912,-.58,.137,.066,.099)
   b.oval(g,tint,s*1.018,.918,-.514,.103,.045,.041)
   b.box(k,carbon,s*.878,.165,.013,.121,.073,1.921,.033)
   b.box(P,enamel,s*.901,.227,.15,.079,.068,1.31,.02,[-.059,0,0])
   b.rod(k,carbon,[s*.869,.343,.729],[s*.915,.646,.868],.109,8,.078)
   b.box(k,carbon,s*.923,.688,.26,.017,.031,.173,.007)
   // Swept lens beds follow the hood surface across the front arches.
   b.box(P,enamel,s*.729,.344,-L+.106,.258,.295,.252,.081,[0,-s*.24,0])
   b.box(k,flat,s*.649,.316,-L-.024,.317,.152,.069,.039,[0,s*.16,s*.139])
   b.rod(P,enamel,[s*.49,.199,-L-.061],[s*.347,.445,-L-.036],.042,10,.023)
   const eye=(t,j=0)=>{
    const z=f?-2.216+t*.579:-2.213+t*.389
    const wing=base(z),y=wing[1]+wing[2]
    const x=f?.659+.152*t:.424+.411*Math.sqrt(t)
    return [s*(x+j*.076),y+(f?.04:.024)-j*.025,z]
   }
   const lens=[]
   for(let i=0;i<=16;i++){
    const t=i/16,wide=.14+.92*Math.sin(Math.PI*t)**.52
    const [x,y,z]=eye(t)
    lens.push(f?[eye(t,-wide),[x,y+.009,z],eye(t,wide)]:
       [[x,y+.031,z-.037],[x,y+.008,z-.062],[x,y-.112*wide,z-.102*wide],[x,y-.16*wide,z-.01]])
    if(i){
     const line=t=>{let [a,b,c]=eye(t);return [a,b+(f?.02:.038),c-(f?.003:.048)]}
     b.rod('light',0xeaeeff,line((i-1)/16),line(t),f?.009:.013)
    }
   }
   b.skin(k,0x101821,lens)
   b.rod(k,alloy,[s*.683,.48,-2.252],[s*.683,.503,-2.274],.055,16)
   b.rod('light',0xd1f5ff,[s*.683,.503,-2.274],[s*.683,.505,-2.283],.035,16)
   if(f){
    for(let j=2;j<=9;j++){
     let [a,b0,c]=eye(j/11,.49)
     b.oval('light',ivory,a,b0+.017,c,.013,.012,.018)
    }
    b.box(k,rubber,s*.559,.36,-L-.054,.325,.055,.019,.008)
    b.rod(k,0x37141a,[s*.658,.758,L-.036],[s*.658,.758,L+.065],.136,28)
    b.rod('brake',0xff1726,[s*.658,.758,L+.065],[s*.658,.758,L+.092],.114,32)
    b.rod(k,0x731423,[s*.658,.758,L+.092],[s*.658,.758,L+.099],.075,30)
    b.rod(k,ivory,[s*.658,.758,L+.099],[s*.658,.758,L+.102],.048,24)
    for(let i=0;i<5;i++)b.box(k,mesh,s*.693,.452+i*.037,L+.046,.296,.017,.026)
    b.box(P,enamel,s*.34,.663,L+.05,.285,.168,.034,.015)
    b.box(P,0xffc928,s*.942,.647,-.867,.037,.105,.076,.01)
    for(let j=0;j<5;j++)b.box(k,rubber,s*.563,1.048-j*.04,1.073+j*.102,.129,.041,.072,.011,[.294,0,0])
   }else{
    b.rod(k,flat,[s*.428,.479,-2.25],[s*.781,.566,-2.127],.044,14,.084)
    b.rod(k,rubber,[s*.437,.458,-2.256],[s*.762,.491,-2.227],.017,14,.069)
    b.skin(k,flat,[[[s*.906,.773,-.368],[s*.931,.676,.767],[s*.965,.73,1.115]],[[s*.89,.676,-.32],[s*.938,.386,.672],[s*.955,.405,.888]]])
    b.rod(P,enamel,[s*.946,.674,.682],[s*.909,.296,.106],.046,8,.021)
    b.box(k,flat,s*.604,.733,L+.058,.506,.174,.064,.029,[0,s*.098,s*.114])
    for(let i=0;i<11;i++){
     const edge=v=>[s*(.363+.045*v),.699+.017*v-.0012*v*v,L+.107-.00029*v*v]
     b.rod('brake',0xff1b2d,edge(i),edge(i+1),.016)
    }
    b.rod('brake',0xff263c,[s*.855,.728,L+.078],[s*.789,.632,L+.076],.019)
    b.rod(k,carbon,[s*.565,.787,1.98],[s*.579,.914,2.072],.042,8)
   }
 }
 if(f){
  for(let x of [-.545,.545])b.box(k,carbon,x,.886,1.99,.047,.239,.16,.014)
  b.box(k,carbon,0,1.009,2.029,1.843,.056,.26,.024,[-.11,0,0])
  b.box(P,enamel,0,.792,L+.017,.952,.102,.094,.032)
  b.box('brake',0xff2014,0,.832,L+.066,.416,.021,.015)
  b.rod(k,alloy,[0,.632,L+.065],[0,.707,L+.07],.021)
 }else{
  b.box(P,enamel,0,.915,2.093,1.683,.073,.281,.036,[-.041,0,0])
  b.box(k,carbon,0,.877,2.097,1.622,.039,.243,.019)
  b.box('brake',0xef1c2a,0,.91,2.238,.553,.022,.021)
  for(let i=0;i<8;i++)b.box(k,carbon,0,.981-i*.018,1.22+i*.091,1.183,.036,.056,.014,[.261,0,0])
 }
 for(let x of f?[-.162,0,.162]:[-.312,.312]){
   const y=f?.286:.611,r=f?.074:.095
   b.rod(k,alloy,[x,y,L+.04],[x,y,L+.126],r,22)
   b.rod(k,rubber,[x,y,L+.126],[x,y,L+.132],r*.785,22)
 }
 b.finish(car);shadow(car,1.972,4.63)
}
