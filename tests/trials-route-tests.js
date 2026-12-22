import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkpoint,courseData,createCourse,createRace,createPractice,practiceRows} from '../src/mcc28.js';
import {createState} from '../src/physics.js';

const runs=JSON.parse(readFileSync(new URL('./fixtures/trials-routes.json',import.meta.url)));
const ids=practiceRows.flatMap(r=>r.ids);
assert.equal(ids.length,37);
const map=createCourse();
for(const id of ids){
  const name=courseData.names[id],start=checkpoint(id),run=createPractice(id);
  // Race checks start at the same checkpoint, with a fresh clock and no prior medals.
  const {leg,next}=run,ending=leg>=10,bonus=!ending&&leg%2===1;
  const race=Object.assign(createRace(),{leg,cp:id,phase:ending?'ending':bonus?'bonus':'main'});
  assert.ok(runs[id]?.length,name+' needs a recorded clear');
  const s=createState(start.x,start.y+.01,start.z);
  let moving=false,ticks=0;
  map.beat=0;
  outer:for(const [n,yaw,flags] of runs[id]){
    assert.ok(Number.isInteger(n)&&n>0&&Number.isFinite(yaw)&&Number.isInteger(flags)&&flags>=0&&flags<16);
    const input={yaw,f:!!(flags&1),sprintKey:!!(flags&2),jump:!!(flags&4),sneak:!!(flags&8),classicSneak:true};
    for(let i=0;i<n;i++){
      map.near(s);
      if(moving)map.beat++;
      const ev=map.motion.step(s,input,map.beat);
      map.rt.tick();ticks++;
      if(Math.hypot(s.x-start.x,s.z-start.z)>.02||s.y>start.y+.02)moving=true;
      if(moving)race.advance(.05);
      run.move(s);
      race.move(s);
      assert.ok(!ev.fell&&s.y>=start.y-16,name+' fell');
      if(run.phase==='done')break outer;
    }
  }
  assert.equal(run.phase,'done',name+' failed after '+ticks+' ticks');
  if(ending&&!next){
    assert.equal(race.phase,'done',name);
    assert.equal(race.multiplier,[1.25,1.5,2][leg-10],name);
  }else{
    assert.equal(race.cp,next??String(bonus?(leg-1)*10:leg*10+20),name);
    if(!ending)assert.equal(race.medals[bonus?Number(id)%10:0],1,name);
  }
  console.log(id,name,ticks);
}
console.log(ids.length+' passed, 0 failed (Trials practice replays)');
