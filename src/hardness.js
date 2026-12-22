// Hardness model: how hard a jump is, as the number of working jump ticks (design doc section 3).
// A jump-tick window is measured by the real engine: from a standing start on a long platform, sprint
// straight at the target and press jump on each tick in turn. Fewer ticks that still land = a harder jump.
// Pure and deterministic: no DOM, no Three.js, no randomness. Uses the physics engine only for measuring.
import {createState,tick,PROFILE} from './physics.js';
import {buildCourse,defaultLength} from './course-builder.js';

export const BANDS=['impossible','pixel','hard','moderate','moderate','easy']; // index = ticks, 5+ -> 'easy'
export const bandOf=ticks=>BANDS[Math.min(ticks,5)];

const SURFACE_TAG={stone:'n',ice:'ice',slime:'slime'};
const tagOf=s=>SURFACE_TAG[s]||s;
const edgeGap=(a0,a1,b0,b1)=>Math.max(0,b0-a1,a0-b1);

// The measured experiment (do not tune): platform A 6x6 at the origin, platform B ahead on -Z with its near
// edge exactly `gap` blocks from A's edge. The player starts at the back of A and holds forward + sprint.
// `jump` is pressed on one tick only; jumpTick 0 means the first tick. Success = standing on B within 120 ticks.
export function jumpTicks(spec){
  const {gap,rise=0,width=3,depth=3,shift=0,sprint=true,startSurface='stone',landSurface='stone'}=spec;
  const A={x:0,y:0,z:0,w:6,d:6,t:tagOf(startSurface)};
  const B={x:shift,y:rise,z:-3-gap-depth/2,w:width,d:depth,t:tagOf(landSurface)};
  // Face the centre of B from the start; the straight-ahead case stays exactly yaw 0.
  const yaw=shift===0?0:Math.atan2(-(B.x-0),-(B.z-2.6));
  // Reuse only the identical pre-jump ticks. Each attempt keeps its original time limit.
  const world=[A,B],run=createState(0,0,2.6),forward={yaw,f:true,sprintKey:sprint,jump:false};
  let ticks=0;
  for(let jumpTick=0;jumpTick<40;jumpTick++){
    const s={...run};
    for(let t=jumpTick;t<120;t++){
      tick(s,{yaw,f:true,sprintKey:sprint,jump:t===jumpTick},world,PROFILE);
      if(s.ground&&s.on===B){ticks++;break}
      if(s.y<-5)break;
    }
    tick(run,forward,world,PROFILE);
    if(run.ground&&run.on===B){ticks+=39-jumpTick;break}
    if(run.y<-5)break;
  }
  return ticks;
}

// ───────────────────────────── whole-course report ─────────────────────────────
const surfaceOf=p=>p.surface??(p.t==='ice'?'ice':p.t==='slime'?'slime':'stone');
const surfaceCode=s=>s==='ice'||s==='slime'?s:'stone';

// One spec per jump of the course. Step courses carry gap/rise/shift/width in the step itself; explicit-platform
// courses (the library) have no heading stored, so the route axis is the axis with the larger edge gap, exactly the
// gap convention tests/library-tests.js uses. The model is a straight sprint jump, so diagonal library jumps are
// approximated: the target is aimed at from the start (design doc section 9).
export function stepSpecs(course){
  const out=[];
  if((course.sections||[]).some(s=>s.steps?.length)){
    let prevSurface='stone',i=0;
    for(const sec of course.sections||[])for(const raw of sec.steps||[]){
      const {repeat=1,...base}=raw;
      for(let k=0;k<repeat;k++){
        const landSurface=surfaceCode(base.surface||'stone');
        const spec={gap:base.gap,rise:base.rise||0,width:base.width,depth:base.length??defaultLength(base.role||'normal',base.surface||'stone'),
          shift:base.shift||0,sprint:true,startSurface:prevSurface,landSurface};
        out.push({index:i++,spec,prevSurface});
        prevSurface=landSurface;
      }
    }
    return out;
  }
  const platforms=buildCourse(course).solids.filter(p=>p.kind==='platform');
  for(let i=0;i<platforms.length-1;i++){
    const A=platforms[i],B=platforms[i+1];
    const gx=edgeGap(A.x-A.w/2,A.x+A.w/2,B.x-B.w/2,B.x+B.w/2);
    const gz=edgeGap(A.z-A.d/2,A.z+A.d/2,B.z-B.d/2,B.z+B.d/2);
    const alongX=gx>=gz, prevSurface=surfaceOf(A);
    const spec={gap:alongX?gx:gz,rise:B.y-A.y,width:alongX?B.d:B.w,depth:alongX?B.w:B.d,
      shift:alongX?B.z-A.z:B.x-A.x,sprint:true,startSurface:prevSurface,landSurface:surfaceOf(B)};
    out.push({index:i,spec,prevSurface});
  }
  return out;
}

const BAND_NAMES=['impossible','pixel','hard','moderate','easy'];
// Every jump is measured; pairs rising more than 1.25 blocks cannot be jumped and keep ticks: null.
// Stats cover the measured jumps only, so pixelCount/jumpCount is the share the ladder in section 4 talks about.
export function courseReport(course){
  const steps=stepSpecs(course).map(({index,spec})=>{
    const ticks=spec.rise>1.25?null:jumpTicks(spec);
    return{index,ticks,band:ticks===null?null:bandOf(ticks)};
  });
  const measured=steps.filter(s=>s.ticks!==null).map(s=>s.ticks).sort((a,b)=>a-b);
  const median=measured.length?(measured.length%2?measured[(measured.length-1)/2]:(measured[measured.length/2-1]+measured[measured.length/2])/2):null;
  const bandCounts=Object.fromEntries(BAND_NAMES.map(b=>[b,0]));
  for(const t of measured)bandCounts[bandOf(t)]++;
  return{steps,min:measured[0]??null,max:measured.at(-1)??null,median,
    pixelCount:measured.filter(t=>t===1).length,jumpCount:measured.length,bandCounts};
}
