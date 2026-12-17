import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setImmediate as settle} from 'node:timers/promises'
import {createPlatform} from '../src/platform.js'
import {Career} from '../src/garage.js'
function harness(load=async()=>'',save=async()=>{}){
 const events=[],writes=[],scores=[],callbacks={},warnings=[]
 const sdk={IN_PLAYABLES_ENV:true,
   system:{
     isAudioEnabled(){return false},
     onPause(fn){callbacks.pause=fn}, onResume(fn){callbacks.resume=fn},
     onAudioEnabledChange(fn){callbacks.mute=fn}
   },
   game:{
     firstFrameReady(){events.push('first frame')},gameReady(){events.push('play')},
     loadData(){events.push('load');return load()},
     saveData(text){events.push('save');writes.push(text);return save(text)}
   },
   engagement:{async sendScore({value}){scores.push(value)}}
 }
 const p=createPlatform(sdk,t=>{if(t)warnings.push(t)})
 return {p,sdk,events,writes,scores,callbacks,warnings}
}
test('release loads SDK first and has no outbound links, third-party service or local persistence',()=>{
 const html=readFileSync('index.html','utf8'),game=readFileSync('game.js','utf8')
 assert.deepEqual([...html.matchAll(/<script[^>]*>/g)].map(m=>m[0]),[
   '<script src="https://www.youtube.com/game_api/v1">','<script>','<script src="game.js">'])
 assert.doesNotMatch(html,/<a\s|\btarget="_blank"/i)
 assert.doesNotMatch(html+game,/peerjs|localStorage|sessionStorage|indexedDB|visibilitychange|document\.hidden|navigator\.(?:language|clipboard)|BroadcastChannel|RTCPeerConnection|requestFullscreen|WebSocket\(|fetch\(|XMLHttpRequest|new Worker\(/)
 for(const key of ['gameReady','firstFrameReady','onPause','onResume','onAudioEnabledChange','isAudioEnabled','saveData','loadData','sendScore'])assert(html.includes(key))
 assert(Buffer.byteLength(html)+Buffer.byteLength(game)<30*1024*1024)
})
test('startup and system callbacks respect pauses, including pauses before readiness',async()=>{
 const {p,events,callbacks}=harness()
 await p.loaded
 const audio=[]
 p.bind({pause(){events.push('pause')},resume(){events.push('resume');audio.push(p.audioEnabled)},sound:b=>audio.push(b)})
 callbacks.pause();callbacks.pause();p.ready()
 let waiting=true
 const done=p.whenRunning().then(()=>waiting=false)
 callbacks.mute(true);await settle()
 assert.equal(waiting,true);assert.deepEqual(audio,[false])
 callbacks.resume();await done;p.ready();p.ready()
 callbacks.mute(false)
 assert.deepEqual(audio,[false,true,false])
 assert.deepEqual(events,['first frame','load','pause','resume','play'])
})
test('saves require a successful load and coalesce concurrent edits',async()=>{
 let loaded,unlock
 const {p,writes,callbacks}=harness(()=>new Promise(r=>loaded=r),()=>new Promise(r=>unlock=r))
 p.change();assert.equal(writes.length,0);loaded('');await p.loaded
 const c=new Career(p);c.reward(1);c.pay(0,5);c.pay(1,3)
 assert.equal(writes.length,1)
 callbacks.pause();unlock();await settle()
 assert.equal(writes.length,1)
 callbacks.resume();await settle();assert.equal(writes.length,2)
 unlock();await settle()
 const obj=JSON.parse(writes.at(-1))
 assert.equal(obj.career.cr,1800)
 assert.deepEqual(obj.career.equipped.slice(0,2),[5,3])
 assert(Buffer.byteLength(writes.at(-1))<64*1024)
})
test('saves city, best times, garage and score, without lowering score on a purchase',async()=>{
 const {p,writes,scores}=harness()
 await p.loaded
 p.state.city='ktm';p.state.best.ktm=58.45
 const c=new Career(p);c.reward(1,40);await settle()
 assert(c.pay(0,5));await settle();assert(c.pay(2,1));await settle()
 assert.deepEqual(scores,[3640])
 const next=harness(async()=>writes.at(-1));await next.p.loaded
 const restored=new Career(next.p)
 assert.equal(restored.data.cr,1290);assert.equal(restored.data.earned,3640)
 assert.equal(restored.setup().type,'ridge');assert.equal(restored.setup().tire,1)
 assert.equal(next.p.state.city,'ktm');assert.equal(next.p.state.best.ktm,58.45)
})
test('rejected, malformed and future saves are never replaced with defaults',async()=>{
 for(const fn of [async()=>{throw Error()},async()=>'{',async()=>'{"version":99}']){
  const {p,writes,warnings,scores}=harness(fn);await p.loaded
  new Career(p).reward(1);await settle()
  assert.equal(writes.length,0);assert.equal(warnings.length,1);assert.equal(scores.length,0)
 }
})
test('old four-car saves migrate without losing purchases',async()=>{
 const {p}=harness(async()=>JSON.stringify({cr:42,owned:[[true,true,false,false]],equipped:[1]}))
 await p.loaded
 const c=new Career(p)
 assert.equal(c.setup().type,'rally');assert.equal(c.data.cr,42)
 assert.equal(c.data.owned[0].length,7);assert(c.data.owned[0][4])
})
test('saving retries after an error and only reports a committed score',async()=>{
 let fail=true
 const {p,scores,warnings,callbacks}=harness(undefined,async()=>{if(fail)throw Error()})
 await p.loaded
 new Career(p).reward(2);await settle()
 assert.equal(scores.length,0);assert.equal(warnings.length,1)
 fail=false;callbacks.pause();await settle();assert.equal(scores.length,0)
 callbacks.resume();await settle();assert.deepEqual(scores,[2500])
})
test('standalone browser play works in memory without writing a browser save',async()=>{
 const p=createPlatform(undefined);await p.loaded;p.ready()
 const career=new Career(p);career.reward(3);assert.equal(career.data.cr,1800)
})
