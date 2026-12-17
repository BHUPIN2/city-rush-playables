import data from './ny.json'

// This transform is shared by the map and its pointer hit test.
const S=.25, X=512, Z=470, tau=2*Math.PI
const amber='#ffca1b',mint='#52f5dc',navy='#08172a',white='#f8fcff'
const xy=([x,z])=>[X+x*S,Z+z*S]
const pins=data.places.map(p=>xy(p[1]))
let atlas,local,localX,localZ,features,routeKey,routeLine,routeSize,routeA,routeB,triangle,north,northFace
const localWidth=1088,localScale=1.22
const major=/^(Broadway|West St|South St|Canal St|Bowery|Water St|Church St|Park Row|Centre St|Lafayette St|Hudson St|West Broadway)$/

function surface(n){
 const c=document.createElement('canvas')
 c.width=c.height=n
 return c
}
function line(g,p,c,w){
 g.strokeStyle=c;g.lineWidth=w;g.stroke(p)
}
function fill(g,p,c){
 g.fillStyle=c;g.fill(p)
}
function append(path,coords,closed=false){
 if(!coords?.length)return
 path.moveTo(coords[0][0],coords[0][1])
 for(let i=1;i<coords.length;i++)path.lineTo(coords[i][0],coords[i][1])
 if(closed)path.closePath()
}
function point(g,x,y,r,c,edge=navy,w=3){
 g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()
 if(w){g.strokeStyle=edge;g.lineWidth=w;g.stroke()}
}
function text(g,label,x,y,px,ink=white,align='center',halo=navy){
 g.font='700 '+px+'px Barlow,Arial,sans-serif'
 g.textAlign=align;g.textBaseline='middle'
 if(halo){
  g.lineWidth=Math.max(4,px*.32);g.strokeStyle=halo
  g.strokeText(label,x,y)
 }
 g.fillStyle=ink;g.fillText(label,x,y)
}
function playerArrow(g,x,y,yaw,size){
 g.save()
 g.translate(x,y);g.rotate(-yaw);g.scale(size,size)
 const p=triangle??=new Path2D('M0 -23 L17 17 L0 10 L-17 17 Z')
 line(g,p,navy,11);line(g,p,white,5);fill(g,p,amber)
 g.restore()
}
function compass(g,x,y,yaw=0,r=39){
 point(g,x,y,r,navy+'db','#86bed577',2)
 g.save();g.translate(x,y);g.rotate(yaw);g.scale(r/100,r/100)
 north??=new Path2D('M0 -80 L35 41 L0 21 L-35 41 Z')
 northFace??=new Path2D('M0 -80 L35 41 L0 21 Z')
 fill(g,north,amber);fill(g,northFace,'#eca015')
 g.restore()
 text(g,'N',x+Math.sin(yaw)*(r+17),y-Math.cos(yaw)*(r+17),r>30?25:22)
}

// Group geometry by layer and precompute extents for quick viewport rejection.
function initLayers(){
 const layer=()=>[]
 const land=layer(),parks=layer(),blocks=[layer(),layer(),layer()],roads=[layer(),layer(),layer()]
 const add=(layer,p)=>{
  if(!p||p.length<2)return
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(let i=0;i<p.length;i++){
   const [x,y]=p[i]
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  layer.push({l,r,t,b,p})
 }
 for(let p of data.land)add(land,p)
 for(let p of data.parks)add(parks,p)
 for(let [height,,p] of data.buildings||[])add(blocks[height>85?2:height>27?1:0],p)
 for(let [name,width,,lanes,p] of data.streets)add(roads[major.test(name)||width>=16?2:width>=10||lanes>=2?1:0],p)
 features={land,parks,blocks,roads}
}
function renderStreets(g,cx,cz,scale,zoomed){
 if(!features)initLayers()
 const {land,parks,blocks,roads}=features
 const r=g.canvas.width/2,limit=r/scale+15
 const left=cx-limit,right=cx+limit,top=cz-limit,bottom=cz+limit
 function path(list,closed=true){
  const p=new Path2D()
  for(let i=0;i<list.length;i++){
   const a=list[i]
   if(a.l>right||a.t>bottom||a.r<left||a.b<top)continue
   append(p,a.p,closed)
  }
  return p
 }
 g.save()
 const sea=g.createLinearGradient(0,0,r*2,r*2)
 sea.addColorStop(0,'#12466a');sea.addColorStop(.66,'#103355');sea.addColorStop(1,'#102c48')
 g.fillStyle=sea;g.fillRect(0,0,r*2,r*2)
 g.lineCap='round';g.lineJoin='round'
 g.translate(r,r);g.scale(scale,scale);g.translate(-cx,-cz)
 const shore=path(land)
 if(!zoomed){
  // Contour-like water highlights remain separate from the roadway network.
  line(g,shore,'#1d567777',142);line(g,shore,'#2762886b',63)
  const grid=new Path2D()
  for(let v=-2200;v<=2200;v+=200){
   grid.moveTo(v,-2200);grid.lineTo(v,2200)
   grid.moveTo(-2200,v);grid.lineTo(2200,v)
  }
  line(g,grid,'#85bed81f',3.8)
 }
 line(g,shore,zoomed?'#4d96b4':'#4585a3',zoomed?6:13)
 fill(g,shore,zoomed?'#263950':'#223750')
 g.save();g.clip(shore)
 const greens=path(parks)
 fill(g,greens,zoomed?'#285d59':'#2b615d')
 line(g,greens,'#4c8b7f',zoomed?1:2.25)
 const roofs=zoomed?['#344a60','#40566e','#4a647a']:['#2b4259','#324b65','#3d5670']
 for(let j=0;j<3;j++){
  const p=path(blocks[j])
  if(zoomed)line(g,p,'#172a3a',1.25)
  fill(g,p,roofs[j])
 }
 g.restore()
 const rail=roads.map(l=>path(l,false))
 const widths=zoomed?[8,11,15]:[7,10,15]
 const colors=zoomed?['#bbcbd9','#cedbe6','#deebf1']:['#647f9b','#7895ad','#99b5ca']
 for(let j=0;j<3;j++)line(g,rail[j],'#0e1f33',widths[j]+(zoomed?3.5:6))
 for(let j=0;j<3;j++)line(g,rail[j],colors[j],widths[j])
 g.restore()
}
function overview(){
 atlas=surface(1000)
 const g=atlas.getContext('2d')
 renderStreets(g,(500-X)/S,(500-Z)/S,S,false)
 g.save()
 g.lineJoin='round';g.translate(117,405);g.rotate(-Math.PI*.432)
 text(g,'H U D S O N   R I V E R',0,0,18,'#99cae4','center',null)
 g.restore()
 const dark=g.createRadialGradient(500,485,306,500,485,623)
 dark.addColorStop(0,'#04112300');dark.addColorStop(.72,'#0716274c');dark.addColorStop(1,'#071627cb')
 g.fillStyle=dark;g.fillRect(0,0,1000,1000)
 g.lineJoin='round'
 compass(g,162,196)
 const rule=new Path2D('M699 845 V856 H824 V845 M761.5 856 V849')
 line(g,rule,navy,8);line(g,rule,'#bdd6e8',3.5)
 text(g,'500 m',761,830,22,'#d6edfc')
}
function breadcrumbs(g,p){
 // At overview scale, space the direction marks in metres along the route.
 let remaining=282,total=0
 for(let i=1;i<p.length;i++)total+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])
 const arrow=new Path2D('M-5 -4 L1 0 L-5 4')
 for(let i=1;i<p.length;i++){
  const a=p[i-1],dx=p[i][0]-a[0],dz=p[i][1]-a[1],length=Math.hypot(dx,dz)
  while(remaining<=length&&length>0&&total-remaining>131){
   g.save();g.translate(X+(a[0]+dx*remaining/length)*S,Z+(a[1]+dz*remaining/length)*S)
   g.rotate(Math.atan2(dz,dx));line(g,arrow,'#774702',3.3);g.restore()
   remaining+=365
  }
  total-=length;remaining-=length
 }
}
const labelPrefs={
 'City Hall':[20,-28,'left'],'Wall Street':[22,20,'left'],'World Trade Center':[0,37,'center'],
 'Battery Park':[-23,-12,'right'],'South Ferry':[25,27,'left'],'Seaport':[23,-10,'left'],
 'Chinatown':[23,11,'left'],'Tribeca':[-8,34,'center'],'SoHo':[22,-15,'left'],
 'Little Italy':[0,36,'center'],'Canal Street':[0,-34,'center'],'Bowery':[23,-5,'left'],
 'Brooklyn Bridge':[27,12,'left'],'East River':[27,21,'left'],'West Street':[-23,-13,'right']
}
function placeNames(g,start,goal,player){
 // Score the preferred placements first. Keep a clear area around the live car,
 // every selectable point and all labels that were already placed.
 const avoid=pins.map(([x,y])=>[x-17,y-17,x+17,y+17])
 if(player){const [x,y]=xy([player.x,player.z]);avoid.push([x-26,y-28,x+26,y+27])}
 const ranks=[start,goal,0,1,2,8,7,6,3,5,4,9,10,11,12,13,14]
 for(let i of new Set(ranks)){
  if(!pins[i])continue
  const [x,y]=pins[i],name=data.places[i][0],focus=i===start||i===goal
  const size=focus?30:([0,1,3,5,6,7,8].includes(i)?28:25)
  g.font='700 '+size+'px Barlow,Arial,sans-serif'
  const w=g.measureText(name).width
  const options=[labelPrefs[name]||[0,-34,'center'],[0,-37,'center'],[0,37,'center'],
   [27,0,'left'],[-27,0,'right'],[27,-31,'left'],[-27,-31,'right'],[27,31,'left'],[-27,31,'right'],
   [0,-53,'center'],[0,53,'center'],[28,-46,'left'],[-28,-46,'right'],[28,46,'left'],[-28,46,'right']]
  for(let [dx,dy,align] of options){
   const l=x+dx-(align==='center'?w/2:align==='right'?w:0)-5
   const r=l+w+10,t=y+dy-size*.51-3,b=y+dy+size*.51+3
   if(l<33||r>967||t<45||b>952||avoid.some(a=>l<a[2]&&r>a[0]&&t<a[3]&&b>a[1]))continue
   text(g,name,x+dx,y+dy,size,i===goal?mint:i===start?amber:focus||size>=28?white:'#c6dcec',align)
   avoid.push([l-3,t-3,r+3,b+3])
   break
  }
 }
}
export function drawManhattan(g,path,start,goal,player=null){
 if(!atlas)overview()
 g.save();g.drawImage(atlas,0,0);g.lineJoin=g.lineCap='round'
 if(path?.length>1){
  const route=new Path2D()
  append(route,path)
  g.save();g.translate(X,Z);g.scale(S,S)
  line(g,route,'#07182de8',72);line(g,route,amber,43);g.restore()
  breadcrumbs(g,path)
 }
 for(let i=0;i<pins.length;i++){
  const [x,y]=pins[i]
  if(i===start||i===goal){
   const c=i===goal?mint:amber
   point(g,x,y,24,c+'40',c+'99',1.7)
   point(g,x,y,15.5,c,navy,4.5)
   point(g,x,y,5.8,navy,navy,0)
  }else point(g,x,y,8,white,navy,3.5)
 }
 placeNames(g,start,goal,player)
 if(player)playerArrow(g,...xy([player.x,player.z]),player.yaw,.88)
 g.restore()
}
export function nyPick(nx,ny){
 let best=-1,d=45.000001
 for(let i=0;i<pins.length;i++){
  const [x,y]=pins[i],dist=Math.hypot(nx*1000-x,ny*1000-y)
  if(dist<d){d=dist;best=i}
 }
 return best
}
export function nyMini(g,path,player,friend){
 const {x,z,yaw}=player
 // The overscan absorbs both rotation and travel. A new background is needed
 // only after ~138 m of driving, instead of replaying all city geometry each frame.
 if(!local||Math.abs(x-localX)>138||Math.abs(z-localZ)>138){
  if(!local)local=surface(localWidth)
  localX=x;localZ=z
  renderStreets(local.getContext('2d'),x,z,localScale,true)
 }
 g.clearRect(0,0,480,338);g.save()
 g.lineJoin='round';g.lineCap='round'
 g.beginPath();g.roundRect(4,4,472,330,38);g.save();g.clip()
 g.translate(240,223);g.rotate(yaw)
 g.drawImage(local,(localX-x)*localScale-localWidth/2,(localZ-z)*localScale-localWidth/2)
 if(path?.length>1){
  if(path!==routeKey||routeSize!==path.length||routeA!==path[0]||routeB!==path[path.length-1]){
   routeKey=path;routeSize=path.length;routeA=path[0];routeB=path[path.length-1]
   routeLine=new Path2D();append(routeLine,path)
  }
  g.scale(localScale,localScale);g.translate(-x,-z)
  line(g,routeLine,navy,13.8);line(g,routeLine,amber,8.6)
  if(friend)point(g,friend.x,friend.z,10.1,"#72eaff",navy,3.1);if(Math.hypot(routeB[0]-x,routeB[1]-z)<284)point(g,routeB[0],routeB[1],11.8,mint,navy,3.4)
 }
 g.restore()
 g.beginPath();g.roundRect(4,4,472,330,38);g.strokeStyle='#95bddbc9';g.lineWidth=4;g.stroke()
 compass(g,58,56,yaw,22);playerArrow(g,240,223,0,1.15)
 g.restore()
}

