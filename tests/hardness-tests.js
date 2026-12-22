// Hardness model tests: the jump-tick window measured with the real engine (design doc section 3).
// The window is the number of take-off ticks that still land on the target, so fewer ticks = harder.
// Run: npm test   (or: node tests/hardness-tests.js)
import {jumpTicks,bandOf,BANDS,stepSpecs,courseReport} from '../src/hardness.js';
import {COURSES,LIBRARY_COURSES} from '../src/courses.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};

// ── flat gaps: the thirteen acceptance numbers are measurements of the real engine, never tuned ──
const FLAT=[[2,8],[3,4],[3.5,2],[3.7,2],[3.8,1],[3.9,1],[4,1],[4.1,0]];
for(const[gap,want]of FLAT){const got=jumpTicks({gap});
  ok(`flat gap ${gap}: ${want} working jump ticks`,got===want,`got ${got}`)}
const RISE1=[[2.5,3],[2.8,2],[3,1],[3.1,1],[3.2,0]];
for(const[gap,want]of RISE1){const got=jumpTicks({gap,rise:1});
  ok(`rise 1, gap ${gap}: ${want} working jump ticks`,got===want,`got ${got}`)}

// ── model properties ──
{const a=jumpTicks({gap:2.5,rise:1,width:2,depth:4,shift:1}),b=jumpTicks({gap:2.5,rise:1,width:2,depth:4,shift:1});
 ok('jumpTicks is deterministic (same spec twice gives the same number)',a===b,`${a}/${b}`);}
{const w1=jumpTicks({gap:3.5,width:1}),w3=jumpTicks({gap:3.5,width:3});
 ok('a narrower landing never has more working ticks than a wider one (width 1 <= width 3 at gap 3.5)',w1<=w3,`${w1}/${w3}`);}
{const want=[[0,'impossible'],[1,'pixel'],[2,'hard'],[3,'moderate'],[4,'moderate'],[5,'easy'],[8,'easy']];
 const bad=want.filter(([t,b])=>bandOf(t)!==b).map(([t,b])=>`${t}:${bandOf(t)}`);
 ok('bandOf(0)=impossible, 1=pixel, 2=hard, 3=moderate, 4=moderate, 5=easy, 8=easy',bad.length===0,bad.join(','));}
ok('BANDS has one entry per band, index = ticks',BANDS.join(',')==='impossible,pixel,hard,moderate,moderate,easy',BANDS.join(','));

// ── whole-course report ──
{const c=COURSES[0],r=courseReport(c),steps=c.sections.flatMap(s=>s.steps||[]).reduce((n,s)=>n+(s.repeat||1),0);
 ok('courseReport(first) has one entry per step',r.steps.length===steps,`${r.steps.length}/${steps}`);
 ok('courseReport(first) has min <= median <= max',r.min<=r.median&&r.median<=r.max,`${r.min}/${r.median}/${r.max}`);}
{const a=courseReport(COURSES[0]),b=courseReport(COURSES[0]);
 ok('courseReport is deterministic for the same course',JSON.stringify(a)===JSON.stringify(b));}
{const r=courseReport(LIBRARY_COURSES[0]);
 ok('courseReport on a library course returns at least 5 jumps',r.jumpCount>=5,`${r.jumpCount} jumps`);}
{const specs=stepSpecs(COURSES[0]);
 ok('stepSpecs carries the step fields and the previous surface',specs.length===COURSES[0].sections[0].steps.length&&specs.every(s=>s.spec&&typeof s.spec.gap==='number'&&s.spec.width>0&&s.prevSurface),JSON.stringify(specs[0]));}

console.log(`\n${pass} passed, ${fail} failed (hardness tests)`);process.exit(fail?1:0);
