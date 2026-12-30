// Local trailer takes only. The release graph strips the importer.
import {createRecorder,VERSION} from './verified-run.js';

const shots=[
 ['rail','The Rail Tracks','Miss a jump, respawn and land the same jump.'],
 ['route-city-beacon','Beacon Walk','Climb the ladder and jump along the right balcony.'],
 ['route-city-corner','Window Walk','Sprint through the first window onto the wood.'],
 ['i1-neos','Neo Foundations','Wrap around the first wall and stick the landing.'],
 ['a2-hh-neos','Head-Hitter Neos','Clear the low ceiling neo and keep moving.'],
 ['route-city-relay','Relay Tower','Take the second slime bounce through the gold frame.'],
 ['insane','Classic Insane #162','Run cleanly for 8–10 seconds.']
];
const remix={seed:'162',difficulty:'Insane',mirror:true,slabs:true,jitter:true,mods:{}};
let selected, take, badge, state, saved;
const controls=createRecorder();
const stride=8, limit=20*180;
const samples=new Float64Array(limit*stride);

export function begin(course,g){
 take=null;
 if(course!==selected?.course||g.online||g.trial&&!g.trial.practice){
  badge.hidden=true;
  return;
 }
 controls.reset();
 saved=false;
 take={format:'parkour-lab-take-1',inputVersion:VERSION,created:new Date().toISOString(),
  shot:selected.id,course:course.id,board:course.boardId,practice:g.trial?.cp,
  remix:course.remix?remix:undefined,hz:1/state.TICK,fov:state.S.fov,
  ticks:0,resets:[],columns:['x','y','z','ground','jumped','sprint','timeBefore','trialBeat']};
 badge.hidden=false;
 status();
}
export function spawn(p,g){
 if(!take)return;
 take.initial={...p,on:null,ladder:null,yaw:g.yaw,pitch:g.pitch};
}
export function resetPoint(g,p,fall,manual){
 if(!take||!take.initial)return;
 if(manual)controls.respawn();
 take.resets.push({after:take.ticks,reason:fall?'fall':manual?'manual':'reset',
  x:p.x,y:p.y+.01,z:p.z,yaw:g.yaw,pitch:g.pitch,cp:g.trial?.cp??g.cp,manualPoint:!!g.manual});
}
export function use(yaw,pitch){
 if(take)controls.use(yaw,pitch);
}
function status(){
 badge.textContent=(take.ticks===limit?'FULL':'● REC')+'  '+(take.ticks/20).toFixed(0)+'s   ·   O Save   ·   I Shots';
}
export function sample(input,p,event,g,beat){
 if(!take||take.ticks===limit)return;
 controls.tick(input);
 let i=take.ticks++*stride;
 samples[i++]=p.x;samples[i++]=p.y;samples[i++]=p.z;
 samples[i++]=+p.ground;samples[i++]=+!!event.jumped;samples[i++]=+!!p.sprint;
 samples[i++]=g.t;samples[i]=beat??0;
 if(take.ticks%20===0)status();
}
function download(){
 const inputs=controls.encode();
 if(!inputs)return state.toast('No valid inputs yet. Start a new take if this persists.');
 const file={...take,inputs,samples:Array.from(samples.subarray(0,take.ticks*stride))};
 const link=document.createElement('a');
 link.download='PL-'+take.shot+'-'+Date.now()+'.json';
 link.href=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}));
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 saved=true;
 state.toast('Take exported · I for shot list');
}

export async function open(ov,launch){
 state=await import('./game-state.js');
 const {COURSES,byId,modeImports,REMIX}=state;
 badge=document.createElement('div');
 badge.hidden=true;
 badge.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);background:#101d1e;color:#ffd358;padding:6px 12px;font:bold 14px monospace;pointer-events:none;z-index:9999';
 document.body.append(badge);
 ov.style.display='flex';
 ov.innerHTML='<section class="pn"><h2>Trailer takes</h2><p>Pick a shot to record. O downloads your take. I returns here. Restart replaces the take.</p><div style="display:grid;gap:6px"></div><p role="status"></p></section>';
 const list=ov.querySelector('.pn div'),message=ov.querySelector('[role=status]');
 for(const [id,title,hint] of shots){
  const button=document.createElement('button');
  button.style.textAlign='left';
  button.innerHTML='<strong>'+title+'</strong><br><small>'+hint+'</small>';
  list.append(button);
  button.onclick=async()=>{
   list.inert=true;
   message.textContent='Loading '+title+'…';
   try{
    let course=byId.get(id),options={list:COURSES};
    if(id==='rail'){
     await modeImports.trials?.();
     delete modeImports.trials;
     const practice=state.createPractice('11');
     options={list:state.trials,practice,idx:practice.leg};
     course=state.trials[practice.leg];
    }else if(id==='insane'){
     await modeImports.remix?.();
     delete modeImports.remix;
     const result=state.generateRemix(remix);
     if(!result.course)throw Error(result.error);
     course=result.course;
     course.remix={...remix,theme:state.classicThemes.Insane};
     REMIX.push(course);
     options={list:REMIX,idx:0};
    }else{
     if(!course)throw Error('Unknown course '+id);
     if(!COURSES.includes(course))COURSES.push(course);
     options.idx=COURSES.indexOf(course);
    }
    selected={id,course};
    launch(course,options);
   }catch(error){
    message.textContent=error.message+' · Refresh to retry.';
    list.inert=false;
   }
  };
 }
 window.addEventListener('keydown',e=>{
  if(!take||e.ctrlKey||e.metaKey||e.altKey||!['KeyO','KeyI'].includes(e.code))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat)return;
  if(e.code==='KeyO')download();
  else if(saved||!take.ticks||confirm('Discard this unsaved take?'))location.reload();
 },true);
}
