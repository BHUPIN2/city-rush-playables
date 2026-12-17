import * as T from 'three'
import data from './route.json'
export {data}
export const V=T.Vector3, pi=Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t
export const smooth=(x,a,b)=>{const v=clamp((x-a)/(b-a),0,1);return v*v*(3-2*v)}
let seed=500
export function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
export const range=(lo,hi)=>lerp(lo,hi,random())
export const length=2154.6
export const geo=([x,y])=>new V((x-data.points[0][0])*98625,0,(data.points[0][1]-y)*110814)
const base=data.points.map(geo), distances=[0]
for(let i=1;i<base.length;i++)distances.push(distances.at(-1)+base[i-1].distanceTo(base[i]))
const raw=d=>{
 let i=1;while(i<base.length-1&&distances[i]<d)i++
 return base[i-1].clone().lerp(base[i],(d-distances[i-1])/(distances[i]-distances[i-1]))
}
const pos=[],frames=[]
for(let d=-100;d<=length+140;d++){
 let p=new V(),sum=0
 // Rounded intersections based on a kernel along the surveyed centreline.
 for(let i=-30;i<=30;i+=2){
   const w=Math.exp(-i*i/212)
   p.addScaledVector(raw(d+i),w);sum+=w
 }
 p.multiplyScalar(1/sum)
 p.y=10.5*(1-smooth(d,15,395))+8.3*(1-smooth(d,400,1240))+4.2*smooth(d,1690,2080)
 pos[d]=p
}
export function half(d){return 3.86+1.34*(1-smooth(d,18,71))+.62*smooth(d,1172,1230)+1.02*smooth(d,1306,1340)-2.28*smooth(d,1650,1707)+2.24*smooth(d,2040,2112)}
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
for(let d=-96;d<=length+135;d++){
 const t=pos[d+2].clone().sub(pos[d-2]).normalize(),r=new V(-t.z,0,t.x).normalize()
 frames[d]={p:pos[d],t,r,yaw:Math.atan2(-t.x,-t.z),pitch:Math.asin(t.y)}
}
export function frame(s){
 let i=Math.floor(s),f=s-i,a=frames[i],b=frames[i+1]
 return {p:a.p.clone().lerp(b.p,f),t:a.t.clone().lerp(b.t,f),r:a.r.clone().lerp(b.r,f),yaw:a.yaw+angle(b.yaw-a.yaw)*f,pitch:lerp(a.pitch,b.pitch,f)}
}
export function point(s,x=0,y=0){const q=frame(s);const p=q.p.addScaledVector(q.r,x);p.y+=y;return p}
export function turn(d){return angle(frames[Math.round(d-6)].yaw-frames[Math.round(d+6)].yaw)/12}
export function place(obj,d,x,y=0,yaw=0,slope=false){
 const f=frame(d);obj.position.copy(f.p).addScaledVector(f.r,x);obj.position.y+=y
 obj.rotation.set(slope?f.pitch:0,f.yaw+yaw,0,'YXZ');return obj
}
export function canvas(w,h,fn){
 let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h)
 let m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
}
export const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const cube=new T.BoxGeometry(),cy=new T.CylinderGeometry(1,1,1,7),up=new V(0,1,0)
export class Batch{
 constructor(){this.p=[];this.uv=[];this.c=[];this.i=[]}
 geom(g,col,pos,scale,rot){
  const c=new T.Color(col),v=new V(),start=this.p.length/3,
   {position:p,uv}=g.attributes
  for(let k=0;k<p.count;k++){
   v.fromBufferAttribute(p,k)
   if(scale)v.multiply(scale)
   if(rot)v.applyQuaternion(rot)
   if(pos)v.add(pos)
   this.p.push(v.x,v.y,v.z);this.c.push(c.r,c.g,c.b)
   this.uv.push(uv?.getX(k)||0,uv?.getY(k)||0)
  }
  if(g.index)for(let i of g.index.array)this.i.push(start+i)
  else for(let i=0;i<p.count;i++)this.i.push(start+i)
 }
 box(x,y,z,w,h,d,col,ry=0){this.geom(cube,col,new V(x,y,z),new V(w,h,d),ry?new T.Quaternion().setFromAxisAngle(up,ry):null)}
 rod(a,b,r,col,box=false){
  const delta=b.clone().sub(a)
  this.geom(box?cube:cy,col,a.clone().lerp(b,.5),new V(box?2*r:r,delta.length(),box?2*r:r),new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
 }
 cone(x,y,z,r1,r2,h,col,n=16){
  this.geom(new T.CylinderGeometry(r2,r1,h,n),col,new V(x,y,z))
 }
 quad(a,b,c,d,col=0xffffff,u=0,v=0,uu=1,vv=1){
  const color=new T.Color(col),k=this.p.length/3
  for(const p of [a,b,c,d]){this.p.push(p.x,p.y,p.z);this.c.push(color.r,color.g,color.b)}
  this.uv.push(u,v,uu,v,uu,vv,u,vv);this.i.push(k,k+1,k+2,k,k+2,k+3)
 }
 mesh(mat=paint,cast=true,receive=true){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.setIndex(this.i);g.computeVertexNormals()
  const o=new T.Mesh(g,mat);o.castShadow=cast;o.receiveShadow=receive;return o
 }
}
export function textureMaterial(map,basic=false,opt={}){
 return new (basic?T.MeshBasicMaterial:T.MeshLambertMaterial)({map,side:T.DoubleSide,vertexColors:true,...opt})
}
