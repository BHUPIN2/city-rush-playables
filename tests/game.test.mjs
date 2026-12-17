import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {Career} from '../src/garage.js'
const result=await build({stdin:{contents:"export {Race} from './src/sim.js';export {NewYork,sprint} from './src/nydrive.js';export {Drive,loop} from './src/drive.js';export {length} from './src/road.js';export {createCar} from './src/vehicles.js'",resolveDir:process.cwd()},write:false,platform:'node',format:'cjs',bundle:true,packages:'external'})
const lib={}
new Function('module','require',result.outputFiles[0].text)(lib,createRequire(import.meta.url))
const {Race,NewYork,sprint,Drive,loop,length,createCar}=lib.exports
const career=new Career()
test('seven cars and both races finish with finite coordinates and valid placements',()=>{
 for(let i=0;i<7;i++){
   const tune=career.setup(0,i),car=createCar(tune.color,tune.type,0)
   assert.equal(car.userData.vehicle.wheels.length,4)
   assert(car.getObjectByName('glass'));assert(car.getObjectByName('paint'))
   car.traverse(o=>{if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite))})
   for(const [race,end] of [[new Race(tune),length],[new NewYork(8,3,tune,true),sprint.length]]){
     for(let k=0;k<15000&&race.d<end;k++)race.step(.01,{gas:true,nitro:k%1800<410})
     assert.equal(race.d,end);assert(Number.isFinite(race.x+race.v+race.time))
     assert(race.place>=1&&race.place<=3)
   }
 }
})
test('Ring Road cruise completes a full circuit in either direction',()=>{
 for(const dir of [-1,1]){
  const r=new Drive(0,dir,career.setup())
  r.cruise=true
  for(let k=0;k<94000&&r.travel<loop+50;k++)r.step(.02,{})
  assert(r.travel>=loop+50)
 }
})
