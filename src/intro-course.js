import {normalizeCourse} from './course-builder.js';

// Standard platforms only. Indices in the lesson refer to landing order, start = 0.
const deck=(gap,length,shift=0,width=4)=>({gap,length,shift,width});
const pier=()=>({...deck(2,8,0,6),role:'checkpoint'});
export const introCourse=normalizeCourse({
 id:'first-pier',name:'First Pier',difficulty:'Beginner',estimate:'1 min',
 medals:[90,60,40],start:{x:0,y:0,z:0,width:6,depth:8,heading:'N'},
 sections:[{id:'pier',steps:[
  // Walk and jump. The first checkpoint gives a wide, straight run-up.
  deck(1,5),deck(1,4),deck(2,5,1),pier(),
  // Teach recovery before asking for a longer jump.
  deck(1,8),deck(3,6),deck(2,5),deck(3,5),pier(),
  // Short lateral changes, a final run-up and a broad finish.
  deck(1,5,2),deck(2,4,2),deck(2,5),deck(1,5,-2),deck(2,6,-2),
  deck(3,5),deck(2,4),deck(3,5),{...deck(2,7,0,6),role:'finish'}
 ]}]
});
export function offerIntro({seen,state,attempts,invite,shared,playtest}){
 if(attempts||invite||shared||playtest)return false;
 return state==='started'||(!state&&!seen);
}

// Settings backups only support scalar fields. Keep the legacy seen flag for
// old saves and store a checkpoint number rather than a geometry index.
export function setIntroProgress(settings,state,checkpoint=0,elapsed=0,falls=0){
 settings.tutorialState=state;
 settings.tutorialSeen=state!=='started';
 if(state==='started'){
  settings.tutorialCheckpoint=checkpoint;
  settings.tutorialElapsed=elapsed;
  settings.tutorialFalls=falls;
 }else{
  delete settings.tutorialCheckpoint;
  delete settings.tutorialElapsed;
  delete settings.tutorialFalls;
 }
}

export function introResume(settings){
 if(settings.tutorialState!=='started')return null;
 const {tutorialCheckpoint:checkpoint,tutorialElapsed:elapsed,tutorialFalls:falls}=settings;
 if((checkpoint!==1&&checkpoint!==2)||!Number.isFinite(elapsed)||elapsed<0||
    !Number.isSafeInteger(falls)||falls<0)return {checkpoint:0,elapsed:0,falls:0};
 return {checkpoint,elapsed,falls};
}

// Both piers and channel markers share the existing scenery batches.
export function pierScene(box,lamp,platforms){
 const end=platforms.at(-1).z;
 box(0,-7,end/2,110,1,60-end,'277b91');
 for(const p of platforms){
  box(p.x,-6,p.z,p.w-.32,5,p.d-.32,'614336');
  const mark=p.t==='finish'?'ffd055':p.t==='cp'?'52ecdf':null;
  if(!mark)continue;
  for(const dir of [-1,1]){
   const x=p.x+dir*(p.w/2+.55);
   box(x,-6,p.z,.38,9,.38,'513e35');
   box(x+dir*.75,2,p.z,1.4,.85,.16,mark);
   lamp(x,3,p.z,.54,.34,.54,mark);
  }
 }
 for(let i=0;i<10;i++){
  const x=i%2?16:-14,z=-i*12;
  box(x,-6,z,6,5,5,'355563');
  box(x,-1,z,2,3,2,'e9ded0');
  box(x,2,z,2.1,1,2.1,'cc5239');
  lamp(x,3,z,1.4,.7,1.4);
 }
}
