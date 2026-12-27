import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {boards} from '../scripts/boards.js';
import {MAIN_ROUTES} from '../src/courses.js';
import {createRecorder,VERSION,MAX_TICKS} from '../src/verified-run.js';
import {verify} from '../scripts/verify-run.js';

// Test the clock and codec without running a course or altering gameplay.
const recorder=createRecorder();
const aim={yaw:Math.PI/3,pitch:-.15,sprintAllowed:true};
function recording(ticks){
 recorder.reset();
 recorder.tick(aim);
 recorder.use(aim.yaw,aim.pitch);
 recorder.respawn();
 for(let i=0;i<ticks;i++)recorder.tick({...aim,f:true,sprintKey:true,yaw:aim.yaw+i/999});
 recorder.tick({...aim,jump:true,sprintAllowed:false});
 return recorder.encode();
}
function fixture(){
 let used=false,reset=false;
 return {
  state:{x:0,y:0,z:0},
  rt:{interact(state,y,p){used=y===aim.yaw&&p===aim.pitch;return {ok:used}}},
  respawn(){reset=used},
  step({held}){
   if(held.includes('f')&&held.includes('sprintKey'))this.state.x++;
   this.finished=reset&&held.includes('jump')&&held.includes('walk');
  }
 };
}
const proof={name:'Sky',version:VERSION,ticks:300,replay:recording(300)};
const check=patch=>verify('fixture',JSON.stringify({...proof,...patch}),fixture).status;
assert.equal(check({}),200);
assert.equal(check({ticks:299}),422);
assert.equal(check({ticks:301}),422);
assert.equal(check({version:0}),409);
assert.equal(check({replay:proof.replay.slice(0,-1)}),400);
const bytes=Buffer.from(proof.replay,'base64');
assert.equal(check({replay:Buffer.concat([bytes,bytes]).toString('base64')}),422);
bytes.writeDoubleBE(NaN,3);
assert.equal(check({replay:bytes.toString('base64')}),400);
for(let i=0;i<=MAX_TICKS;i++)recorder.tick(aim);
assert.equal(recorder.encode(),null);
const today=()=> '2026-12-25';
const real=boards(null,today);
const mock=boards(null,today,(key,body)=>verify(key,body,fixture));
const server=createServer((req,res)=>(req.url.includes('&real')?real:mock)(req,res));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
 const api='http://127.0.0.1:'+server.address().port+'/api/board?course=';
 const key='daily-2026-12-25',course=MAIN_ROUTES[0].boardId;
 const submit=(id,name,ticks,replay=recording(ticks))=>fetch(api+id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,ticks,version:VERSION,replay})});
 assert.equal((await submit(course+'&real','Sky',300,null)).status,400);
 assert.equal((await submit(course+'&real','Sky',300,'bogus')).status,400);
 assert.equal((await submit(course,'Sky',300,recording(301))).status,422);
 assert.deepEqual(await (await fetch(api+course)).json(),[]);
 assert.equal((await submit('fake','Alex',225)).status,400);
 assert.equal((await submit(key,'<img>',225)).status,400);
 assert.equal((await submit(key,'Alex',-5)).status,400);
 for(const ticks of [302,241,305])assert.equal((await submit(key,'Alex',ticks)).status,200);
 await submit(key,'Sky',240);
 assert.deepEqual(await (await fetch(api+key)).json(),[{name:'Sky',ticks:240},{name:'Alex',ticks:241}]);
 assert.deepEqual(await (await fetch(api+course)).json(),[]);
 assert.equal((await submit(MAIN_ROUTES[0].id,'Sky',152)).status,400);
 assert.equal((await submit(course,'Sky',152)).status,200);
 const tower=MAIN_ROUTES.find(c=>c.id==='route-city-beacon');
 assert.equal((await submit(tower.id,'Sky',300)).status,400);
 assert.equal((await submit(tower.boardId,'Sky',300)).status,200);
 const vent=MAIN_ROUTES.find(c=>c.id==='route-city-duct');
 assert.equal((await submit(vent.id,'Sky',350)).status,400);
 assert.equal((await submit(vent.boardId,'Sky',350)).status,200);
 const delta=MAIN_ROUTES.find(c=>c.id==='route-city-delta');
 assert.equal((await submit(delta.id,'Sky',260)).status,400);
 assert.equal((await submit(delta.boardId,'Sky',260)).status,200);
 const spill=MAIN_ROUTES.find(c=>c.id==='route-spillway');
 assert.equal((await submit(spill.id,'Sky',55)).status,400);
 assert.equal((await submit(spill.boardId,'Sky',350)).status,200);
 const spring=MAIN_ROUTES.find(c=>c.id==='route-city-spring');
 assert.equal((await submit(spring.id,'Sky',105)).status,400);
 assert.equal((await submit(spring.boardId,'Sky',165)).status,200);
 const express=MAIN_ROUTES.find(c=>c.id==='route-city-tunnel');
 assert.equal((await submit(express.id,'Sky',160)).status,400);
 assert.equal((await submit(express.boardId,'Sky',260)).status,200);
 const slalom=MAIN_ROUTES.find(c=>c.id==='route-city-skate');
 assert.equal((await submit(slalom.id,'Sky',350)).status,400);
 assert.equal((await submit(slalom.boardId,'Sky',445)).status,200);
 const bell=MAIN_ROUTES.find(c=>c.id==='route-bell');
 assert.equal((await submit(bell.id,'Sky',255)).status,400);
 assert.equal((await submit(bell.boardId,'Sky',270)).status,200);
 const windows=MAIN_ROUTES.find(c=>c.id==='route-city-corner');
 assert.equal((await submit(windows.id,'Sky',195)).status,400);
 assert.equal((await submit(windows.boardId,'Sky',215)).status,200);
 assert.equal((await submit('route-city-vault-v2','Sky',325)).status,400);
 assert.equal((await submit('route-city-wire-v2','Sky',325)).status,400);
 assert.equal((await submit('route-freight-v2','Sky',325)).status,400);
 assert.equal((await submit('route-city-pinch-v2','Sky',325)).status,400);
 assert.equal((await submit('route-city-drift-v2','Sky',325)).status,400);
 assert.equal((await submit('route-city-relay-v2','Sky',325)).status,400);
 assert.equal((await submit('route-city-thaw-v2','Sky',325)).status,400);
 assert.equal((await submit('route-city-spire-v2','Sky',325)).status,400);
 assert.equal((await submit('route-switchback-v2','Sky',325)).status,400);
 assert.equal((await submit('route-city-summit-v2','Sky',325)).status,400);
 for(const c of MAIN_ROUTES.slice(1)){
  assert.equal((await submit(c.id,'Sky',325)).status,400);
  assert.equal((await submit(c.boardId,'Sky',325)).status,200);
 }
 console.log('Verified boards passed: validation, ranking, best times and isolation');
}finally{server.close()}
