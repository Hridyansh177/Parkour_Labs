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
export function offerIntro({seen,attempts,invite,shared,playtest}){
 return !seen&&!attempts&&!invite&&!shared&&!playtest;
}

export function pierHint(index,keys,hold,sprinting){
 const {f,jump,resp,sprint,l,r}=keys;
 const accelerate=(hold?'Hold ':'Tap ')+sprint+' to sprint.';
 if(index===0)return '1 / 3   Jump\nMove the mouse to aim. Hold '+f+' and press '+jump+' near the edge.';
 if(index<4)return '1 / 3   Jump\nKeep moving through the jump. Land on the cyan checkpoint ahead.';
 if(index===4)return '2 / 3   Checkpoint saved\nPress '+resp+' to return here, or jump to the long runway ahead.';
 if(index<9)return '3 / 3   Sprint jump\n'+(sprinting?'Keep moving.':accelerate)+' Run up and press '+jump+' just before the edge.';
 if(index<11)return 'Checkpoint 2 saved\nAim right with the mouse or use '+r+' in the air. '+resp+' brings you back here.';
 if(index<14)return 'Follow the bend\nUse '+l+' to drift left. Line up with the runway before the next jump.';
 return 'Home stretch\n'+(sprinting?'Keep your sprint.':accelerate)+' Jump from the edge and reach the gold finish.';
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
