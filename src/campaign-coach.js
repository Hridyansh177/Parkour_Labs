// A small, run-local history indexed by the actual takeoff platform.
// Campaign progress, saved times and replay inputs never depend on this state.
export function createCoach(main,course,done){
 if(!main.includes(course)||done[course.id])return null;
 let cleared=0;
 for(const c of main)if(done[c.id]&&++cleared>=3)return null;
 return {step:0,attempts:[],tip:'',jumped:false,sprinting:false};
}

export function coachTip(course,plats,step,attempt,{jump,sprint,hold,enabled}){
 if(!attempt||attempt.misses<2)return '';
 const here=plats[step],next=plats[step+1];
 if(!here||here.kind!=='platform')return '';
 if(course.id==='route-quay-v2'&&(step===3||here.id==='cut'))
  return 'The wider pier on the right avoids the orange crate.';
 if(step>=(course.finishStep??course.shortcut?.finish)||next?.kind!=='platform')return '';
 // Preserve the intended technique on drops, bounces, climbs and tight passages.
 if(next.t==='slime')return 'Run off the edge and release sneak for the bounce.';
 if(course.id==='route-city-beacon'&&step===1)return 'Keep moving into the ladder until you reach the balcony.';
 if(next.y<here.y||next.y>here.y+1||here.t==='slime')return '';
 const dx=Math.max(0,Math.abs(next.x-here.x)-(here.w+next.w)/2);
 const dz=Math.max(0,Math.abs(next.z-here.z)-(here.d+next.d)/2);
 const gap=Math.hypot(dx,dz);
 if(gap<1)return '';
 if(!attempt.jumped)return 'Press '+jump+' before your feet leave the edge.';
 if(gap>=2&&!attempt.sprinting){
  if(enabled)return 'Sprint is on. Build speed before jumping.';
  return hold?'Hold '+sprint+' on the run-up.':'Check sprint ('+sprint+') before takeoff.';
 }
 return 'Line up with the landing before takeoff.';
}
