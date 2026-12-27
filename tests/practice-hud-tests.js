// Practice overlay helpers: yaw convention, grid shift, timing labels.
import {f3Yaw,facingAxis,gridShift,createTimingTracker,overlayLines,keyRows} from '../src/practice-hud.js';
let pass=0,fail=0;
const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const D=Math.PI/180;

// yaw: engine 0 faces -Z (real F3 180), engine 180 faces +Z (real F3 0), west is 90 in both
ok('engine yaw 0 reads as F3 ±180',near(Math.abs(f3Yaw(0)),180));
ok('engine yaw 180° reads as F3 0',near(f3Yaw(Math.PI),0));
ok('engine yaw 90° (west) reads as F3 90',near(f3Yaw(90*D),90));
ok('engine yaw -90° (east) reads as F3 -90',near(f3Yaw(-90*D),-90));
ok('11.5° off -Z maps to the video\'s ±168.5',near(Math.abs(f3Yaw(11.5*D)),168.5)&&near(Math.abs(f3Yaw(-11.5*D)),168.5));
ok('11.5° off +Z maps to ±11.5',near(Math.abs(f3Yaw((180-11.5)*D)),11.5));
ok('21.5° off west maps to the video\'s 68.5 / 111.5',near(f3Yaw(111.5*D),68.5)&&near(f3Yaw(68.5*D),111.5));
ok('facing axis follows the camera',facingAxis(0)==='Z'&&facingAxis(90*D)==='X'&&facingAxis(30*D)==='Z'&&facingAxis(60*D)==='X');

// grid shift: neo line centre 0 → x edge at ±.363 reads as .863 / .137
{const a=gridShift({neo:{axis:'Z'}}),b=gridShift({neo:{axis:'X'}}),c=gridShift({});
 ok('Z neo shifts X, X neo shifts Z, others none',a.x===.5&&a.z===0&&b.x===0&&b.z===.5&&c.x===0&&c.z===0);
 const l1=overlayLines({x:.363,y:0,z:-4.7,yawRad:11.5*D,shift:a});
 ok('overlay shows X ending in .863 for a .363 offset',/^X: 0\.86300$/.test(l1[0]),l1[0]);
 const l2=overlayLines({x:-.363,y:0,z:-4.7,yawRad:11.5*D,shift:a});
 ok('overlay shows X ending in .137 for a -.363 offset',/^X: 0\.13700$/.test(l2[0]),l2[0]);}

// timing labels
{const mk=()=>createTimingTracker();
 let t=mk();t.step({forward:true,jump:true,ground:true});
 ok('same-tick Forward + Jump is a Jam',t.last==='Jam',t.last);
 t=mk();t.step({forward:true,ground:true});t.step({forward:true,jump:true,ground:true});
 ok('Forward one tick before Jump is HH 1 Tick (50ms)',t.last==='HH 1 Tick (50ms)',t.last);
 t=mk();t.step({forward:true,ground:true});t.step({forward:true,ground:true});t.step({forward:true,jump:true,ground:true});
 ok('Forward two ticks before Jump is HH 2 Ticks (100ms)',t.last==='HH 2 Ticks (100ms)',t.last);
 t=mk();for(let i=0;i<12;i++)t.step({forward:true,ground:true});t.step({forward:true,jump:true,ground:true});
 ok('a long-held Forward is not labelled as HH',/held/.test(t.last),t.last);
 t=mk();t.step({forward:false,jump:true,ground:true});
 ok('jump without Forward is labelled',/no forward/.test(t.last),t.last);
 t=mk();t.step({forward:true,jump:true,ground:false});
 ok('a jump press in the air does not change the reading',t.last==='-',t.last);
 t=mk();t.step({forward:true,ground:true});t.step({forward:false,ground:true});t.step({forward:true,jump:true,ground:true});
 ok('releasing Forward restarts the count',t.last==='Jam',t.last);
 t=mk();t.step({forward:true,jump:true,ground:true});t.step({forward:true,jump:true,ground:true});
 ok('holding Jump is not a second press',t.last==='Jam');
 t.reset();ok('reset clears the reading',t.last==='-');}


// Pessi, FMM and BW names (definitions from the fundamentals video captions)
{const mk=()=>createTimingTracker();
 let t=mk();t.step({jump:true,ground:true});
 ok('jump with no movement key waits for the key',t.last==='Jump (no forward)',t.last);
 t.step({forward:true,ground:false});
 ok('movement key one tick after Jump is Max Pessi',/^Max Pessi/.test(t.last),t.last);
 t=mk();t.step({jump:true,ground:true});for(let i=0;i<4;i++)t.step({});t.step({forward:true});
 ok('movement key five ticks after Jump is Pessi -5 Ticks (250ms)',t.last==='Pessi -5 Ticks (250ms)',t.last);
 t=mk();t.step({jump:true,ground:true});for(let i=0;i<14;i++)t.step({});t.step({forward:true});
 ok('a movement key far too late is not a Pessi',t.last==='Jump (no forward)',t.last);
 t=mk();t.step({forward:true,jump:true,ground:true});t.step({forward:true,sprint:true});
 ok('sprint one tick after a Jam is Max FMM',/^Max FMM/.test(t.last),t.last);
 t=mk();t.step({forward:true,jump:true,ground:true});t.step({forward:true});t.step({forward:true});t.step({forward:true,sprint:true});
 ok('sprint three ticks after a Jam is FMM 3 Ticks (150ms)',t.last==='FMM 3 Ticks (150ms)',t.last);
 t=mk();t.step({forward:true,sprint:true,jump:true,ground:true});t.step({forward:true,sprint:true});
 ok('a jump made while sprinting has no FMM',t.last==='Jam',t.last);
 t=mk();t.step({back:true,jump:true,ground:true});
 ok('Back + Jump on the same tick is BWJam',t.last==='BWJam',t.last);
 t=mk();t.step({back:true,ground:true});t.step({back:true,jump:true,ground:true});
 ok('Back one tick before Jump is BWHH 1 Tick (50ms)',t.last==='BWHH 1 Tick (50ms)',t.last);}

// keystroke display
{const B={f:'KeyW',b:'KeyS',l:'KeyA',r:'KeyD',jump:'Space',sneak:'ShiftLeft',sprint:'ControlLeft'};
 const held=new Set(['KeyW','Space','ShiftLeft']);
 const rows=keyRows(c=>held.has(c),B);
 const flat=rows.flat();
 ok('keystroke display has W, A, S, D, Sneak, Sprint and Space',['W','A','S','D','Sneak','Sprint','Space'].every(l=>flat.some(k=>k.label===l))&&flat.length===7);
 ok('W is on its own row above A S D',rows[0].length===1&&rows[0][0].label==='W'&&rows[1].map(k=>k.label).join('')==='ASD');
 ok('held keys are lit and others are not',flat.filter(k=>k.on).map(k=>k.label).sort().join(',')==='Sneak,Space,W');
 const B2={...B,f:'ArrowUp'};
 ok('follows rebinding',keyRows(c=>c==='ArrowUp',B2)[0][0].on===true&&keyRows(c=>c==='KeyW',B2)[0][0].on===false);}

import * as hud from '../src/practice-hud.js';
{
 const run=hud.createSplits();
 ok('first split has no invented comparison',run.mark(1,4).delta===null);
 run.mark(3,12);
 const first=run.finish(15);
 ok('first finish sets a record without a delta',first.pb&&first.delta===null);
 const saved=JSON.parse(JSON.stringify(first.record));
 const retry=hud.createSplits(15,saved);
 ok('ahead of PB is negative',retry.mark(1,3.75).delta===-.25);
 ok('a skipped checkpoint has no comparison',retry.mark(2,9).delta===null);
 ok('behind PB is positive',retry.mark(3,12.1).delta===.1);
 const slower=retry.finish(15.55);
 ok('a slower finish cannot replace the PB splits',!slower.pb&&!slower.record&&slower.delta===.55);
 const fast=hud.createSplits(15,saved);
 ok('skipped checkpoints do not shift comparisons',fast.mark(3,11).delta===-1);
 const next=fast.finish(14);
 ok('new PB compares against old finish',next.pb&&next.delta===-1);
 ok('new PB replaces the entire split set',hud.createSplits(14,next.record).mark(1,3).delta===null);
 const legacy=hud.createSplits(15);
 ok('legacy times never borrow a slower split',legacy.mark(1,5).delta===null&&!legacy.finish(16).record);
 const tie=legacy.finish(15);
 ok('matching an old PB can fill missing splits',!tie.pb&&tie.delta===0&&tie.record?.times[1]===5);
 ok('mismatched PB data ignored',hud.createSplits(10,saved).mark(1,3).delta===null);
 ok('equal splits round away clock drift',hud.createSplits(15,saved).mark(1,4.000000001).delta===0);
}
import {readFileSync} from 'node:fs';
{
 const page=readFileSync(new URL('../src/results.js',import.meta.url),'utf8');
 const helpers=page.slice(page.indexOf('function splitLabel('),page.indexOf('function finish(){'));
 const show=new Function('UI','G','PS','cpPads','PR','bestKey','fmt',helpers+';return {checkpointSplit,finishSplits}');
 const PR={best:{test:10}},pad={},UI={split:{}},G={course:{id:'test'},t:4,splits:hud.createSplits(10,{time:10,times:{2:5}})};
 const view=show(UI,G,{on:pad},[{},pad],PR,c=>c.id,t=>t.toFixed(2)+'s');
 view.checkpointSplit();
 ok('HUD shows a green lead at the correct checkpoint',UI.split.className==='ahead'&&UI.split.textContent.includes('CP 2')&&UI.split.textContent.includes('-1.00s'));
 ok('checkpoint changes stay in memory',!PR.splits);
 G.t=9;
 const result=view.finishSplits();
 ok('finish saves splits alongside the matching best',PR.best.test===9&&PR.splits.test.times[2]===4&&result.pb);
 ok('recap includes the original PB comparison',result.html.includes('CP 2')&&result.html.includes('Finish')&&result.html.includes('-1.00s'));
 G.splits=hud.createSplits(9,PR.splits.test);G.t=4.5;view.checkpointSplit();
 ok('HUD shows a red deficit',UI.split.className==='behind'&&UI.split.textContent.includes('+0.50s'));
}
console.log(`\n${pass} passed, ${fail} failed (practice HUD tests)`);
process.exit(fail?1:0);
