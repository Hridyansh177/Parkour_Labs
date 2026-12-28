// First Pier landing order, starting at the spawn deck. Resolve a single cue
// when the landing, controls or sprint state changes. No timers or input writes.
export function pierCoach(index,keys,{forward=false,hold=false,enabled=false,sprinting=false,misses=0}={}){
 const {f,jump,resp,sprint,l,r}=keys;
 const retry=misses>=2;
 const cue=(stage,title,key,hint,status='')=>({stage,title,key,hint,status});

 if(index===0&&!forward&&!misses)
  return cue(1,'Move','f',`Aim at the next dock with the mouse. Hold ${f} to move forward.`);
 if(index<4){
  const status=index===1?'First jump landed':index===0&&forward?'Moving':'';
  const hint=retry?`Start near the back. Hold ${f} and press ${jump} at the edge.`:
   index===0?`Keep holding ${f}. Press ${jump} just before the edge.`:
   index===2?`Aim slightly right. Keep holding ${f} through the jump.`:
   `Jump with ${jump} and keep moving toward the cyan checkpoint.`;
  return cue(2,'Jump','jump',hint,status);
 }
 if(index===4)
  return cue(3,'Checkpoint','resp',retry?
   `Line up with the middle of the runway. Hold ${f} and jump at the edge.`:
   `Press ${resp} to return here anytime. Jump to the long runway ahead.`,'Checkpoint 1 saved');

 // Stopping on a runway clears movement sprint, but a toggle can stay on.
 // Double-tap can also start a sprint without setting the toggle.
 const ready=enabled||sprinting;
 const status=sprinting?'Sprinting':enabled?'Sprint ON':'Sprint OFF';
 const start=`${hold?'Hold':'Tap'} ${sprint} to sprint. Run forward and jump at the edge.`;
 const runUp=`Use the full runway. Hold ${f} and press ${jump} at the last plank.`;
 if(index<9)
  return cue(4,'Sprint jump',ready?'jump':'sprint',!ready?start:retry?runUp:
   `Keep holding ${f}. Press ${jump} near the edge to clear the gap.`,status);
 if(index<14){
  if(index===11)return cue(5,'Follow the bend','f',
   `Aim straight down the dock. Hold ${f} through the jump.`);
  const right=index<11,side=right?'right':'left',key=right?r:l;
  return cue(5,'Follow the bend',right?'r':'l',retry?
   `Face the next dock before jumping. Tap ${key} to adjust ${side} in the air.`:
   `Aim ${side} with the mouse or use ${key} to drift ${side} as you jump.`,
   index===9?'Checkpoint 2 saved':'');
 }
 if(index===18)return cue(6,'First Pier',null,'You reached the gold finish.','Complete');
 if(!ready&&(index===14||index===16))return cue(6,'Home stretch','sprint',start,status);
 return cue(6,'Home stretch',retry?'jump':null,retry?runUp:'Follow the docks to the gold finish.',status);
}
