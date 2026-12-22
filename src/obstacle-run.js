// Pure Obstacles run state: one tier timer, one global countdown, warnings and the placeholder multiplier.
// No DOM / Three.js and no physics: index.html owns how movement and finishing are detected.
export const WARN_AT=[60,30]; // seconds remaining that trigger a warning

// PLACEHOLDER: the real game's multiplier rule is unknown (spec section 12); this is the labelled stand-in.
export function multiplierFor(elapsed,par){
  return elapsed<=par?1.5:1.0;
}

// Whole seconds, mm:ss, never negative.
export function formatClock(seconds){
  const s=Math.max(0,Math.floor(seconds));
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
}

// Tier number, par and elapsed to two decimals; elapsed keeps at least two integer digits.
export function formatTier(tier,par,elapsed){
  return `${tier} (${par.toFixed(2)}) - ${elapsed.toFixed(2).padStart(5,'0')}`;
}

export function createRun({par,timeLimit,tickMs=50}){
  let started=false,finished=false,ticks=0,pending=[],prevRemaining=timeLimit;
  const warned=new Set();
  const elapsed=()=>ticks*tickMs/1000;
  const remaining=()=>Math.max(0,timeLimit-elapsed());
  function tick(moving){
    if(finished||remaining()<=0)return;
    if(!started){
      if(!moving)return;
      started=true;
    }
    ticks++;
    const rem=remaining();
    // Crossing a threshold, not merely being below it: a 45 s countdown should not warn about 60 s.
    for(const t of WARN_AT)if(!warned.has(t)&&prevRemaining>t&&rem<=t){warned.add(t);pending.push(t)}
    prevRemaining=rem;
  }
  function restart(){
    started=false;finished=false;ticks=0;pending=[];prevRemaining=timeLimit;warned.clear();
  }
  // Only the final gold finish pad calls this. Checkpoints show a title but keep the run clock going.
  function finishTier(){finished=true}
  function takeWarnings(){const out=pending;pending=[];return out}
  return{tick,restart,finishTier,elapsed,remaining,started:()=>started,finished:()=>finished,
    expired:()=>remaining()<=0,takeWarnings};
}
