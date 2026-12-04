// Training library: 15 focused courses, separate from the campaign in src/courses.js.
//
// Every course is unlocked, tagged with technique ids from src/techniques.js, and carries optional
// drill metadata (objective / attempts / success / fail) for the training menu. Courses are ordered
// Beginner -> Intermediate -> Advanced. They use only mechanics the engine already supports:
//   - basic / sprint / diagonal jumps, 3-block jumps
//   - 4-block jumps from fixed run-ups (the late-jump tick; see docs/mc-1.8.9-parity.md)
//   - head-hitters (2-high ceilings)
//   - momentum chains on stone / ice
//   - mid-gap pillars for neo / corner routing
//   - ladder ascent (climb only; the non-vanilla jump-off assist is deliberately not required)
//
// The `quad` tag on "Quad Run" is a training label for four consecutive 4-block gaps. The technique
// registry still marks `quad` unproven as a separate technique; this course only claims the verified
// 4-block jump. `ladder` is not tagged because the current jump-off model is an assist.
import {normalizeCourse} from './course-builder.js';

// Mid-gap pillar, same shape as the campaign helper: a 6-high wall whose top is 2 above the
// higher neighbouring platform. `lateral` is measured from the pre-shift centre line.
const pillar=(lateral,length,width=1)=>({kind:'wall',anchor:'gap',lateral,length,width,height:6,topAbove:2});
const ceiling=(width,length=3)=>({kind:'ceiling',anchor:'platform',clearance:2,length,width});

const DEFINITIONS=[
  // ───────────────────────────── BEGINNER ─────────────────────────────
  {id:'t-gap-basics', name:'Gap Basics', difficulty:'Beginner', category:'skill', estimate:'1 min',
   medals:[60,45,30], requires:[], techniques:['basic','sprint','diagonal'],
   drill:{objective:'Land every 2-block gap without stopping.', attempts:10, resetTo:'start',
     success:'Reach the checkpoint with no falls.', fail:['fell','stopped before the gap']},
   sections:[{id:'main', steps:[
     {gap:1.5, width:3},
     {gap:2, width:3},
     {gap:2, shift:1, width:3},
     {gap:2, shift:-1, width:3},
     {gap:2, width:5, role:'checkpoint'},
     {gap:2.5, width:2},
     {gap:2.5, shift:1.5, width:2},
     {gap:2, rise:1, width:2},
     {gap:2.5, width:2},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-sprint-launch', name:'Sprint Launch', difficulty:'Beginner', category:'skill', estimate:'1 min',
   medals:[65,48,32], requires:[], techniques:['sprint','jump-3'],
   drill:{objective:'Sprint-jump each 3-block gap from a running start.', attempts:10, resetTo:'start',
     success:'Clear the checkpoint without losing sprint.', fail:['fell','jumped from a standstill']},
   sections:[{id:'main', steps:[
     {gap:2, width:3, length:4},
     {gap:2.5, width:3},
     {gap:3, width:2},
     {gap:3, width:3, role:'checkpoint'},
     {gap:3, shift:1, width:2},
     {gap:3, shift:-1, width:2},
     {gap:2.5, width:2},
     {gap:2, rise:1, width:2},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-diagonal-drift', name:'Diagonal Drift', difficulty:'Beginner', category:'skill', estimate:'1 min',
   medals:[65,48,32], requires:[], techniques:['diagonal','basic','sprint'],
   drill:{objective:'Use diagonal input to land the offset platforms.', attempts:10, resetTo:'start',
     success:'Reach the finish with every landing on the platform.', fail:['fell','landed on the side']},
   sections:[{id:'main', steps:[
     {gap:2, shift:1.5, width:2},
     {gap:2, shift:1.5, width:2},
     {gap:2, shift:-1.5, width:2},
     {gap:2, shift:-1.5, width:2},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2.5, shift:1.5, width:2},
     {gap:2.5, shift:-1.5, width:2},
     {gap:2, rise:1, shift:1, width:2},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-upward-bound', name:'Upward Bound', difficulty:'Beginner', category:'skill', estimate:'2 min',
   medals:[70,52,36], requires:[], techniques:['sprint','basic'],
   drill:{objective:'Climb the one-block rises without losing sprint.', attempts:8, resetTo:'start',
     success:'Reach the checkpoint without stopping.', fail:['fell','lost sprint on a rise']},
   sections:[{id:'main', steps:[
     {gap:2, rise:1, width:3},
     {gap:2, rise:1, width:3},
     {turn:'right', gap:2, rise:1, width:3, length:3},
     {gap:2, width:3, length:3},
     {turn:'left', gap:2, rise:1, width:4, role:'checkpoint'},
     {gap:2, rise:1, width:3},
     {gap:2.5, rise:-1, width:2},
     {gap:2, rise:-1, width:2},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-ladder-ascent', name:'Ladder Ascent', difficulty:'Beginner', category:'skill', estimate:'1 min',
   medals:[60,45,30], requires:[], techniques:['basic'],
   drill:{objective:'Climb the ladder to the top; jump-off is not required.', attempts:6, resetTo:'start',
     success:'Stand on the top checkpoint, then finish the short route.', fail:['fell','left the ladder early']},
   sections:[
     {id:'approach', steps:[{gap:2, width:5, length:7}],
      platforms:[{id:'ladder-top', x:0, y:6, z:-16, width:5, depth:4, role:'checkpoint'}],
      statics:[{kind:'block', id:'ladder-wall', x:0, y:6, z:-13, width:5, depth:2, height:6}],
      volumes:[{kind:'ladder', id:'ladder-zone', x:0, y:6, z:-11.5, width:1, depth:1, height:6, facing:'S'}]},
     {id:'top-route', origin:{x:0, y:6, z:-18, heading:'N'}, steps:[
       {gap:2, width:3, length:3},
       {gap:2.5, width:2},
       {gap:2, rise:1, width:2},
       {gap:2.5, width:2},
       {gap:2, width:6, role:'finish'}
     ]}
   ]},

  // ─────────────────────────── INTERMEDIATE ───────────────────────────
  {id:'t-three-block', name:'Three-Block Line', difficulty:'Intermediate', category:'skill', estimate:'2 min',
   medals:[80,60,42], requires:[], techniques:['jump-3','sprint'],
   drill:{objective:'Clear every 3-block gap with a sprint jump.', attempts:12, resetTo:'start',
     success:'Reach the finish with no falls.', fail:['fell','short landing']},
   sections:[{id:'main', steps:[
     {gap:2, width:3, length:4},
     {gap:3, width:2},
     {gap:3, width:2},
     {gap:3, width:3, role:'checkpoint'},
     {gap:3, shift:1, width:2},
     {gap:3, shift:-1, width:2},
     {gap:2, rise:1, width:2},
     {gap:3, width:1.5},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-neo-intro', name:'Neo Intro', difficulty:'Intermediate', category:'skill', estimate:'2 min',
   medals:[90,65,45], requires:[], techniques:['neo-1','diagonal','sprint'],
   drill:{objective:'Route around the mid-gap pillars without stopping.', attempts:12, resetTo:'start',
     success:'Pass the checkpoint and finish the line.', fail:['fell','hit the pillar']},
   sections:[{id:'main', steps:[
     {gap:2, width:3},
     {gap:2, shift:1, width:3, obstacles:[pillar(.8,1)]},
     {gap:2, shift:-1, width:3, obstacles:[pillar(-.8,1)]},
     {gap:2, shift:1, width:3, obstacles:[pillar(.8,1)]},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2.5, shift:1.5, width:3, obstacles:[pillar(1,1.2)]},
     {gap:2.5, shift:-1.5, width:3, obstacles:[pillar(-1,1.2)]},
     {gap:2, rise:1, width:3},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-corner-cut', name:'Corner Cut', difficulty:'Intermediate', category:'skill', estimate:'2 min',
   medals:[95,70,48], requires:[], techniques:['corner','diagonal','sprint'],
   drill:{objective:'Turn the corners and carry speed around the pillars.', attempts:12, resetTo:'start',
     success:'Complete the route after the checkpoint.', fail:['fell','stopped at a corner']},
   sections:[{id:'main', steps:[
     {gap:2, width:3},
     {gap:2, shift:1, width:3, obstacles:[pillar(1,1)]},
     {turn:'right', gap:2, width:3, length:3},
     {gap:2, shift:1, width:3, obstacles:[pillar(1,1)]},
     {turn:'left', gap:2, width:3, length:3},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2.5, shift:-1.5, width:3, obstacles:[pillar(-1,1.2)]},
     {turn:'right', gap:2, width:3, length:3},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-low-ceiling', name:'Low Ceiling', difficulty:'Intermediate', category:'skill', estimate:'2 min',
   medals:[90,65,45], requires:[], techniques:['head-hitter','sprint','jump-3'],
   drill:{objective:'Run under the low ceilings and jump after clearing them.', attempts:12, resetTo:'start',
     success:'Finish without bumping the ceiling mid-gap.', fail:['fell','jumped into the ceiling']},
   sections:[{id:'main', steps:[
     {gap:2, width:4, length:6, obstacles:[ceiling(4)]},
     {gap:3, width:3, length:3},
     {gap:2, width:4, length:6, obstacles:[ceiling(4)]},
     {gap:3, width:3, length:3},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2, width:4, length:6, obstacles:[ceiling(4)]},
     {gap:3, width:3, length:3},
     {gap:2, rise:1, width:3},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-momentum-line', name:'Momentum Line', difficulty:'Intermediate', category:'skill', estimate:'2 min',
   medals:[85,62,42], requires:[], techniques:['momentum','sprint'],
   drill:{objective:'Chain sprint jumps on ice without resetting.', attempts:12, resetTo:'start',
     success:'Keep speed through the checkpoint and finish.', fail:['fell','stopped on the ice']},
   sections:[{id:'main', steps:[
     {gap:2, width:3, length:4},
     {gap:2, width:3, surface:'ice'},
     {gap:2.5, shift:1, width:3, surface:'ice'},
     {gap:2, shift:-1, width:3},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2, width:3, surface:'ice'},
     {gap:2.5, width:3, surface:'ice'},
     {gap:2, rise:1, width:3},
     {gap:2.5, width:2},
     {gap:2, width:6, role:'finish'}
   ]}]},

  // ───────────────────────────── ADVANCED ─────────────────────────────
  {id:'t-double-neo', name:'Double Neo', difficulty:'Advanced', category:'skill', estimate:'3 min',
   medals:[120,90,60], requires:[], techniques:['neo-2','neo-1','diagonal','sprint'],
   drill:{objective:'Clear the wider pillars with diagonal air control.', attempts:15, resetTo:'start',
     success:'Pass both checkpoint halves without touching a pillar.', fail:['fell','hit the pillar']},
   sections:[{id:'main', steps:[
     {gap:2, width:3},
     {gap:2, shift:1.5, width:5, obstacles:[pillar(1.5,1.2,2)]},
     {gap:2.5, shift:-1.5, width:5, obstacles:[pillar(-1.5,1.2,2)]},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2.5, shift:1.5, width:5, obstacles:[pillar(1.5,1.4,2)]},
     {gap:2.5, shift:-1.5, width:5, obstacles:[pillar(-1.5,1.4,2)]},
     {gap:2, rise:1, shift:1, width:2},
     {gap:2.5, width:1.5},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-four-block', name:'Four-Block Window', difficulty:'Advanced', category:'skill', estimate:'3 min',
   medals:[120,90,60], requires:[], techniques:['jump-4','sprint'],
   drill:{objective:'Clear each 4-block gap from the long runway.', attempts:15, resetTo:'checkpoint',
     success:'Land every 4-block jump and reach the finish.', fail:['fell','jumped too early']},
   sections:[{id:'main', steps:[
     {gap:2, width:4, length:4},
     {gap:2, width:4, length:10},
     {gap:4, width:3, length:4},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2, width:4, length:10},
     {gap:4, width:3, length:4},
     {gap:2, width:4, length:10},
     {gap:4, width:3, length:4},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-quad-run', name:'Quad Run', difficulty:'Advanced', category:'skill', estimate:'3 min',
   medals:[130,95,65], requires:[], techniques:['jump-4','quad','sprint'],
   drill:{objective:'Clear four 4-block gaps from short, fixed runways.', attempts:20, resetTo:'checkpoint',
     success:'Finish all four 4-block jumps.', fail:['fell','jumped too early']},
   sections:[{id:'main', steps:[
     {gap:2, width:4, length:5},
     {gap:4, width:3, length:3},
     {gap:1.5, width:4, length:5},
     {gap:4, width:3, length:3},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2, width:4, length:5},
     {gap:4, width:3, length:3},
     {gap:1.5, width:4, length:5},
     {gap:4, width:3, length:3},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-ice-chain', name:'Ice Chain', difficulty:'Advanced', category:'skill', estimate:'2 min',
   medals:[110,82,55], requires:[], techniques:['momentum','sprint','jump-3'],
   drill:{objective:'Hold sprint through the ice chain and keep momentum.', attempts:15, resetTo:'start',
     success:'Reach the finish without stopping on ice.', fail:['fell','slid off the edge']},
   sections:[{id:'main', steps:[
     {gap:2, width:3, length:4},
     {gap:2, width:3, surface:'ice'},
     {gap:2.5, shift:1, width:2, surface:'ice'},
     {gap:2.5, shift:-1, width:2, surface:'ice'},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2.5, width:3, surface:'ice'},
     {gap:2.5, shift:1.5, width:2, surface:'ice'},
     {gap:2, rise:1, width:2},
     {gap:2.5, width:1.5},
     {gap:2, width:6, role:'finish'}
   ]}]},

  {id:'t-final-mix', name:'Final Mix', difficulty:'Advanced', category:'skill', estimate:'3 min',
   medals:[140,105,70], requires:[],
   techniques:['combo','sprint','neo-1','corner','head-hitter','jump-3','momentum'],
   drill:{objective:'Combine a neo, a head-hitter, a 3-gap and an ice chain.', attempts:20, resetTo:'checkpoint',
     success:'Complete the whole route after the checkpoint.', fail:['fell','hit a pillar','jumped into the ceiling']},
   sections:[{id:'main', steps:[
     {gap:2, width:3},
     {gap:2, shift:1, width:3, obstacles:[pillar(.8,1)]},
     {gap:3, width:2},
     {gap:2, width:4, length:6, obstacles:[ceiling(4)]},
     {gap:3, width:3, length:3},
     {gap:2, width:4, role:'checkpoint'},
     {gap:2, width:3, surface:'ice'},
     {gap:2.5, shift:-1.5, width:3, obstacles:[pillar(-1,1.2)]},
     {gap:2, rise:1, width:2},
     {gap:3, width:1.5},
     {gap:2, width:6, role:'finish'}
   ]}]}
];

export const TRAINING_COURSES=DEFINITIONS.map(normalizeCourse);
export const TRAINING_BY_ID=Object.fromEntries(TRAINING_COURSES.map(c=>[c.id,c]));
export const TRAINING_DIFFICULTIES=['Beginner','Intermediate','Advanced'];
