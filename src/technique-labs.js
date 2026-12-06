// Technique labs: staged training environments for Minecraft Java 1.18.1 parkour.
//
// Pure data + geometry helpers. No DOM, no Three.js, no physics overrides.
// Every lab compiles through the same course schema as the campaign, so the game, the editor,
// the tests and the save file all keep using one course pipeline.
//
// Honest scope:
//   - Every setup below is clearable by the current 1.18.1 engine. tests/lab-tests.js proves the
//     momentum/head-hitter cases by simulation and checks the neo/recovery geometry for sanity.
//   - Guidance (rings, yaw hints, briefing text) is display-only. It is never fed to the physics.
//   - The reference-video labels "3+1", "5-2" and "one-block momentum" are defined explicitly in
//     each lab, because the terms are not standardised. They are not claimed to be the only reading
//     of the source material. The old sub-block pad drill became a whole-block pad: a half-block
//     platform is not a vanilla block shape.
//   - Platform and gap dimensions are whole blocks. The no-jump drill deliberately uses a bottom
//     slab (0.5 rise), and ladders/trapdoors use their real 3/16 collision panels; those are vanilla
//     block shapes, not arbitrary sub-block authoring.
//   - No jump buffer, wall jump, double jump or other non-vanilla assists. The engine follows
//     1.18.1 input, sprint and collision rules, including the cases where vanilla cancels sprint.
import {buildCourse,normalizeCourse} from './course-builder.js';

const RUN_DEPTH=8;
const RUN_WIDTH=6;

const startRec=(depth=RUN_DEPTH,width=RUN_WIDTH,y=0)=>({kind:'platform',id:'start',x:0,y,z:0,width,depth,role:'start'});

// Turtle lane: platforms are placed north of the previous one. `steps` use the same vocabulary as
// the course builder (gap / rise / shift / width / depth / role / surface) plus optional absolute x/z.
function lane(steps,{startDepth=RUN_DEPTH,startWidth=RUN_WIDTH,startY=0,statics}={}){
  let y=startY,x=0,edge=-startDepth/2;
  const platforms=[];
  steps.forEach((s,i)=>{
    y+=s.rise||0;x+=s.shift||0;
    const depth=s.depth??4,width=s.width??4,gap=s.gap??0;
    const near=edge-gap,z=s.z??(near-depth/2),px=s.x??x;
    platforms.push({kind:'platform',id:s.id??`p${i+1}`,x:px,y,z,width,depth,role:s.role||'normal',surface:s.surface||'stone'});
    edge=near-depth;
  });
  const st=startRec(startDepth,startWidth,startY);
  const boxes=typeof statics==='function'?statics(platforms,st):(statics||[]);
  return {start:{x:0,y:startY,z:0,width:startWidth,depth:startDepth,heading:'N'},sections:[{id:'lab',platforms,statics:boxes}]};
}

// 1.18.1 line neo. Geometry taken from the reference frames: one continuous 1-wide line with a
// 2-high wall sitting flush on it. The wall is 1 block wide across the line and `wall` blocks long
// along travel, so it cannot be jumped over (the 1.18.1 apex is 1.252203) and cannot be bypassed
// sideways on the ground. The only route is around its side, using per-axis airborne collision.
//
// `landWidth` is the width of the landing behind the wall. The single and double neos use the real
// layout (1-wide landing, `runDepth` 3 so the spawn is 1.5 blocks from the wall), which the engine
// clears from the tutorial's offset and angle (tests/lab-tests.js). The triple neos still use a wider
// tray (3 base / 2 mastery) because a 1-wide triple was not clearable in testing.
// `drop` lowers the landing (0 = same level, as in the reference video).
function lineNeo({axis='Z',wall=1,landWidth=1,drop=0,runDepth=10,landDepth=10,id='neo'}={}){
  const zAxis=axis==='Z';
  // The line is one block wide and the wall/run/landing lengths are whole blocks. Centring a
  // 1-wide line on the lab origin puts its edges on half-block boundaries, which is still a
  // block-grid layout: the block itself is whole, only the world-space origin is offset.
  const sx=0,sz=0;
  const at=a=>(zAxis?{x:sx,z:sz-a}:{x:sx-a,z:sz});
  const size=(along,across)=>(zAxis?{width:across,depth:along}:{width:along,depth:across});
  const edge=runDepth/2;                       // far edge of the start platform, from its centre
  const lineMid=edge+wall/2;
  const landMid=edge+wall+landDepth/2;
  const line={kind:'platform',id:`${id}-wall-line`,...at(lineMid),y:0,...size(wall,1),role:'normal'};
  const land={kind:'platform',id:`${id}-landing`,...at(landMid),y:-drop,...size(landDepth,landWidth),role:'finish'};
  const block={kind:'wall',id:`${id}-wall`,...at(lineMid),y:2,...size(wall,1),height:2};
  return {
    start:{x:sx,y:0,z:sz,...size(runDepth,1),heading:zAxis?'N':'W'},
    sections:[{id:'lab',platforms:[line,land],statics:[block]}]
  };
}

// Ceiling whose underside sits `clearance` blocks above the highest platform in the span.
function ceilingSpan(platforms,{id='ceiling',clearance=2,pad=1}={}){
  const x0=Math.min(...platforms.map(p=>p.x-p.width/2))-pad;
  const x1=Math.max(...platforms.map(p=>p.x+p.width/2))+pad;
  const z0=Math.min(...platforms.map(p=>p.z-p.depth/2))-pad;
  const z1=Math.max(...platforms.map(p=>p.z+p.depth/2))+pad;
  const top=Math.max(...platforms.map(p=>p.y));
  return {kind:'ceiling',id,x:(x0+x1)/2,y:top+clearance+1,z:(z0+z1)/2,width:x1-x0,depth:z1-z0,height:1};
}

// A tall side wall used by the wall-constrained lane. `from`/`to` are world Z values.
const sideWall=(id,x,from,to,{top=4,height=4,width=1}={})=>({
  kind:'wall',id,x,y:top,z:(from+to)/2,width,depth:Math.abs(from-to),height
});

// A flat ceiling over an explicit world-Z range (used by the multi-height head-hitter lab).
const ceilingZ=(id,x,z0,z1,y,width)=>({kind:'ceiling',id,x,y,z:(z0+z1)/2,width,depth:Math.abs(z0-z1),height:1});

// Real-game neo reference. Source: the 1.8.9 neo tutorial video supplied with the project (captions read
// frame by frame). Yaw numbers are F3 readout values (the F3 convention is unchanged in 1.18.1, where yaw 0
// faces +Z); the engine's own yaw 0 faces -Z, so the lab setup lines use "degrees off the line". Nothing
// below feeds the physics. The tutorial has not been re-recorded in 1.18.1, so these are input hints and
// engine-tested starting values, not a 1.18.1 client witness.
const NEO_REF_NOTE='Reference lines come from a real 1.8.9 tutorial, not from a 1.18.1 recording. The setup and input lines are the starting values this engine clears in its tests (from a short run-in). The engine does not yet clear a neo from a standing start at the wall, so the real corner technique may still differ.';
const NEO_REF_NOTE_UNCONFIRMED='Reference lines come from a real 1.8.9 tutorial, not from a 1.18.1 recording. The tutorial triple starts from a 3x3 platform; this lab is a simplified wall on a line with a wider landing, and the engine could not clear a 1-wide triple in testing.';
const NEO_REF={
  z1:[
    'Go right up to the corner of the neo. Look almost straight ahead, but slightly outward, then jump.',
    'HH timing is not necessary for this jump. After you jump you can start facing back inward.',
    'Do not press A or D while you jump; it slows you down.'
  ],
  z2:[
    'The first steps are the same as the single: go up to the very corner and face slightly outward.',
    'The difference: use headhitter (HH) timing when you jump, meaning W is pressed one tick (50 ms) before Jump.',
    'Do not press A or D while you jump.'
  ],
  z3:[
    'Start on the 3x3 platform and go outward from the border between two blocks until your X coordinate ends in .863 or .137.',
    'Look right next to the neo at F3 yaw ±168.5° or ±11.5°.',
    'Use HH timing. Make sure not to start turning before the third jump. Do not press A or D while you jump.'
  ],
  x1:[
    'Do it almost exactly like the Z-facing single. The only difference: move slightly away from the corner so you do not hit it.',
    'Do not press A or D while you jump.'
  ],
  x2:[
    'Same as the Z-facing double, except you have to move away from the corner before you jump.',
    'Remember to use HH timing for this one (W one tick, 50 ms, before Jump).'
  ],
  x3:[
    'This time go to the very corner of the 3x3 platform and face F3 yaw ±68.5° or ±111.5°.',
    'The rest is exactly the same as the Z-facing triple: HH timing, do not turn before the third jump, no A or D while you jump.'
  ]
};

// ─────────────────────────────────────────────────────────────────────────────
// Lab catalogue. Each entry carries the learn brief, the guided hints, a base
// environment, and a harder mastery environment.
// ─────────────────────────────────────────────────────────────────────────────
const RAW=[
  // ═════════════════════════ MOMENTUM JUMPS ═════════════════════════
  {
    id:'lab-mom-3plus1', group:'momentum', order:1, name:'3 + 1 Jump',
    difficulty:'Intermediate', estimate:'1 min', techniques:['jump-3','basic'],
    summary:'Three blocks of gap with one block of rise: sprint momentum, then a late jump.',
    learn:{
      goal:'Clear a 3-block gap onto a platform one block higher.',
      why:'The rise cuts your landing window. You must jump late enough to reach the ledge while still keeping enough height to clear it.',
      setup:['Run-up: 8 blocks of flat stone.','Facing: straight north, yaw 0°.','Position: jump in the last half-block before the edge.'],
      inputs:['Hold Sprint and Forward from the start.','Tap Jump once, close to the edge — do not hold it into the gap.','Keep Forward held through the landing.'],
      tips:['Early jumps lose the rise; late jumps clip the lip.','A 3 + 1 is not a 4-block: do not try to cross it flat.'],
      variations:['Mastery narrows the landing to 2 blocks and shifts it one block right.']
    },
    guided:{yaw:0,note:'Aim at the centre of the upper ledge, not the horizon.'},
    base:lane([{gap:3,rise:1,depth:4,width:4,role:'finish'}]),
    mastery:lane([{gap:3,rise:1,depth:4,width:2,shift:1,role:'finish'}])
  },
  {
    id:'lab-mom-4x1', group:'momentum', order:2, name:'4-Block / 1-Block Momentum',
    difficulty:'Advanced', estimate:'1 min', techniques:['jump-4','sprint','momentum'],
    summary:'Land on a 1-block-deep momentum pad, then clear a real 4-block gap from it.',
    learn:{
      goal:'Chain a short landing into a 4-block jump without losing sprint.',
      why:'A 4-block gap needs the late-jump tick. The 1-block pad removes your run-up, so the jump must launch from the pad edge with the speed you arrived with.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: land on the pad, then jump from its far edge.'],
      inputs:['Hold Sprint + Forward before the first jump.','Jump the 2-block gap and land on the pad.','Immediately tap Jump again at the pad edge; keep Forward held.'],
      tips:['Do not sneak on the pad — it kills sprint.','The pad is a take-off point, not a rest stop.'],
      variations:['Mastery shrinks the 4-block landing to 2 blocks.']
    },
    guided:{yaw:0,note:'The pad is one block deep. Treat landing and jumping as one motion.'},
    base:lane([{gap:2,depth:1,width:4},{gap:4,depth:4,width:4,role:'finish'}]),
    mastery:lane([{gap:2,depth:1,width:4},{gap:4,depth:4,width:2,role:'finish'}])
  },
  {
    id:'lab-mom-5m2', group:'momentum', order:3, name:'5 - 2 Jump',
    difficulty:'Advanced', estimate:'1 min', techniques:['jump-5-2','sprint','momentum'],
    summary:'A long five-block gap that drops two blocks: use the extra airtime.',
    learn:{
      goal:'Cross a 5-block gap onto a platform two blocks lower.',
      why:'The drop extends your airtime. A flat 5-block jump is impossible; the descent is what makes it work.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: jump at the edge and let the drop carry you.'],
      inputs:['Hold Sprint + Forward.','Tap Jump at the edge.','Do not steer upward or release Forward — fall forward, not down.'],
      tips:['Jumping too early drops you into the gap before the ledge.','Landing low then climbing back out is the recovery; avoid it.'],
      variations:['Mastery narrows the lower landing to 2 blocks.']
    },
    guided:{yaw:0,note:'The target is two blocks below the take-off. Aim through it.'},
    base:lane([{gap:5,rise:-2,depth:5,width:4,role:'finish'}]),
    mastery:lane([{gap:5,rise:-2,depth:4,width:2,role:'finish'}])
  },
  {
    id:'lab-mom-sub1', group:'momentum', order:4, name:'One-Block Momentum',
    difficulty:'Expert', estimate:'1 min', techniques:['momentum','sprint','jump-3'],
    summary:'A one-block-deep pad gives you a single block of runway for the next jump.',
    learn:{
      goal:'Land on a 1-block pad and convert the arrival speed into a 3-block jump.',
      why:'Real momentum jumps are limited by the ground you have left. A 1-block pad is the shortest block-grid landing that still counts as a platform: the jump timing comes almost entirely from the previous arc.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: touch the pad and jump in the same beat.'],
      inputs:['Sprint-jump the first gap.','Tap Jump again as soon as the pad registers under you.','Keep Forward and Sprint held throughout.'],
      tips:['A jump buffer would trivialise this; the lab runs with vanilla input (no buffer).','Do not try to stop on the pad.'],
      variations:['Mastery shrinks the final landing to 2 blocks.']
    },
    guided:{yaw:0,note:'Aim to graze the pad, not stand on it.'},
    base:lane([{gap:2,depth:1,width:4},{gap:3,depth:4,width:4,role:'finish'}]),
    mastery:lane([{gap:2,depth:1,width:4},{gap:3,depth:4,width:2,role:'finish'}])
  },
  {
    id:'lab-mom-wall', group:'momentum', order:5, name:'Wall-Constrained Momentum',
    difficulty:'Intermediate', estimate:'1 min', techniques:['jump-3','sprint','momentum'],
    summary:'A 4-block-wide corridor removes lateral correction. Keep the line straight.',
    learn:{
      goal:'Clear a 3-block gap inside a narrow corridor without scraping a wall.',
      why:'1.18.1 keeps sprint through a minor collision but cancels it after a solid hit. A constrained lane teaches you to set your yaw before take-off instead of correcting mid-air.',
      setup:['Run-up: 8 blocks inside the corridor.','Facing: yaw 0°.','Position: centre of the lane, jump at the edge.'],
      inputs:['Hold Sprint + Forward.','Do not strafe; the walls are closer than they look.','Tap Jump at the edge and land centred.'],
      tips:['A hard wall hit can still cancel sprint, so keep the input line clean.','Third-person view helps you see both walls.'],
      variations:['Mastery narrows the corridor to 2 blocks and the landing to 2 blocks.']
    },
    guided:{yaw:0,note:'Look at the corridor exit, not the walls.'},
    base:lane([{gap:3,depth:4,width:4,role:'finish'}],{
      statics:p=>{const end=p[0].z-p[0].depth/2-1;return[sideWall('wall-l',-2.5,4,end),sideWall('wall-r',2.5,4,end)]}
    }),
    mastery:lane([{gap:3,depth:4,width:2,role:'finish'}],{
      statics:p=>{const end=p[0].z-p[0].depth/2-1;return[sideWall('wall-l',-1.5,4,end),sideWall('wall-r',1.5,4,end)]}
    })
  },
  {
    id:'lab-mom-diagonal', group:'momentum', order:6, name:'Diagonal Momentum',
    difficulty:'Intermediate', estimate:'1 min', techniques:['diagonal','jump-3','momentum'],
    summary:'A 3-block gap with a 1-block lateral shift: jump and drift diagonally.',
    learn:{
      goal:'Carry forward momentum while moving sideways onto an offset platform.',
      why:'Diagonal input is normalised, so a 45° line is not faster than a straight one. The skill is committing the yaw before take-off and holding it.',
      setup:['Run-up: 8 blocks.','Facing: about 18° right of north for the base target.','Position: start on the left half of the runway.'],
      inputs:['Hold Sprint + Forward and aim diagonally across the gap.','Tap Jump at the edge.','Keep Forward; do not tap strafe keys mid-air.'],
      tips:['Turning after take-off costs acceleration because air control is only 0.02.','Aim at the near half of the landing platform.'],
      variations:['Mastery increases the shift to 2 blocks on a 3-block landing.']
    },
    guided:{yaw:-18,note:'Yaw -18° steers right of north in this HUD; start left of the lane centre and hold it.'},
    base:lane([{gap:3,shift:1,depth:4,width:2,role:'finish'}]),
    mastery:lane([{gap:3,shift:2,depth:4,width:3,role:'finish'}])
  },
  {
    id:'lab-mom-thin', group:'momentum', order:7, name:'Thin-Platform Momentum',
    difficulty:'Advanced', estimate:'1 min', techniques:['jump-4','jump-3','momentum'],
    summary:'A long gap onto a 2-block-wide strip: precision landing at speed.',
    learn:{
      goal:'Clear 3 blocks and land on a narrow strip without losing sprint.',
      why:'The gap is within a sprint jump, but the landing width removes the margin for a late or diagonal correction.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: jump at the last tick that still reaches.'],
      inputs:['Hold Sprint + Forward.','Tap Jump at the edge.','Do not sneak on landing.'],
      tips:['Landing on the strip and sliding off is a fall; aim slightly past the near edge.','A hard side hit can still cancel sprint; a minor clip does not.'],
      variations:['Mastery is a 4-block gap onto a 2-block strip.']
    },
    guided:{yaw:0,note:'Aim at the far half of the strip so your feet clear the near edge.'},
    base:lane([{gap:3,depth:4,width:2,role:'finish'}]),
    mastery:lane([{gap:4,depth:4,width:2,role:'finish'}])
  },

  // ═════════════════════════ HEAD HITTERS ═════════════════════════
  {
    id:'lab-hh-straight', group:'head-hitter', order:1, name:'Straight Head-Hitter',
    difficulty:'Beginner', estimate:'1 min', techniques:['head-hitter','sprint'],
    summary:'A 2-block ceiling caps your jump at 0.2 blocks. Jump low and keep moving.',
    learn:{
      goal:'Cross a 1-block gap under a 2-high ceiling.',
      why:'In 1.18.1 a head hit cancels upward motion. The jump still gives you horizontal airtime, which is exactly enough for a short gap.',
      setup:['Run-up: 8 blocks under the ceiling.','Facing: yaw 0°.','Position: jump in the last half-block.'],
      inputs:['Hold Sprint + Forward.','Tap Jump at the edge.','Keep Forward; the ceiling will stop your rise for you.'],
      tips:['Do not jump early: the capped arc is short.','Sprint-crouching is not used here; the drill keeps the input vanilla.'],
      variations:['Mastery keeps the 1-block gap and narrows the landing to 2 blocks.']
    },
    guided:{yaw:0,note:'The ceiling is a tool, not an obstacle: jump into it and travel forward.'},
    base:lane([{gap:1,depth:4,width:4,role:'finish'}],{statics:(p,s)=>[ceilingSpan([s,...p],{clearance:2,pad:1})]}),
    mastery:lane([{gap:1,depth:4,width:2,role:'finish'}],{statics:(p,s)=>[ceilingSpan([s,...p],{clearance:2,pad:1})]})
  },
  {
    id:'lab-hh-diagonal', group:'head-hitter', order:2, name:'Diagonal Head-Hitter',
    difficulty:'Intermediate', estimate:'1 min', techniques:['head-hitter','diagonal','sprint'],
    summary:'A low ceiling plus a one-block shift: the capped jump must drift sideways.',
    learn:{
      goal:'Clear a 1-block gap with a 1-block lateral offset under a 2-high ceiling.',
      why:'The ceiling removes vertical recovery, so the sideways component has to be set before take-off. Air control cannot rescue a late line.',
      setup:['Run-up: 8 blocks.','Facing: about 12° right of north.','Position: start slightly left of the target centre line.'],
      inputs:['Hold Sprint + Forward, aimed at the landing.','Tap Jump at the edge.','Keep the same yaw through the short arc.'],
      tips:['A head-hit does not cancel horizontal motion.','The arc is short: do not feather the keys.'],
      variations:['Mastery narrows the landing to 2 blocks.']
    },
    guided:{yaw:-12,note:'Commit to the diagonal yaw before the jump.'},
    base:lane([{gap:1,shift:1,depth:4,width:4,role:'finish'}],{statics:(p,s)=>[ceilingSpan([s,...p],{clearance:2,pad:1})]}),
    mastery:lane([{gap:1,shift:1,depth:4,width:2,role:'finish'}],{statics:(p,s)=>[ceilingSpan([s,...p],{clearance:2,pad:1})]})
  },
  {
    id:'lab-hh-nojump', group:'head-hitter', order:3, name:'No-Jump Method',
    difficulty:'Beginner', estimate:'1 min', techniques:['head-hitter','basic'],
    summary:'A 0.5-block step under a low ceiling: the 0.6 step height does the work.',
    learn:{
      goal:'Walk up a half-block rise under a 2-high ceiling without jumping.',
      why:'1.18.1 steps up ledges up to 0.6 blocks. Jumping under the ceiling adds nothing and can cost you the line; the no-jump route is the clean one.',
      setup:['Run-up: 8 blocks under the ceiling.','Facing: yaw 0°.','Position: walk straight into the step.'],
      inputs:['Hold Forward (sprint optional).','Do not press Jump.','Keep walking through the step and onto the finish.'],
      tips:['The step is 0.5, below the 0.6 step height, so it is automatic.','This is a control drill: no jump, no ceiling bump.'],
      variations:['Mastery adds a second 0.5 step under the same ceiling.']
    },
    guided:{yaw:0,note:'No jump. Let the step-up move you onto the higher platform.'},
    base:lane([{gap:0,rise:.5,depth:4,width:4,role:'finish'}],{statics:(p,s)=>[ceilingSpan([s,...p],{clearance:2,pad:1})]}),
    mastery:lane([{gap:0,rise:.5,depth:3,width:4},{gap:0,rise:.5,depth:4,width:4,role:'finish'}],{statics:(p,s)=>[ceilingSpan([s,...p],{clearance:2,pad:1})]})
  },
  {
    id:'lab-hh-heights', group:'head-hitter', order:4, name:'Ceiling Heights',
    difficulty:'Intermediate', estimate:'1 min', techniques:['head-hitter','sprint'],
    summary:'A 2-high cap followed by a 3-high opening: feel the difference in the arc.',
    learn:{
      goal:'Clear a capped 1-block gap, then a normal 1-block gap under a higher ceiling.',
      why:'A 2-high ceiling caps the jump at 0.2; a 3-high ceiling does not touch the 1.252203 apex. The second jump needs a normal take-off, not a head-hit.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: first jump at the low exit, second at the next edge.'],
      inputs:['Hold Sprint + Forward.','First gap: tap Jump under the low ceiling.','Second gap: normal sprint jump; do not drag the first arc into it.'],
      tips:['The ceiling changes the jump, not your speed.','Watch the ceiling line change overhead.'],
      variations:['Mastery narrows both landing platforms to 3 blocks.']
    },
    guided:{yaw:0,note:'Low ceiling = short arc. High ceiling = normal sprint jump.'},
    base:lane([{gap:1,depth:4,width:4},{gap:1,depth:4,width:4,role:'finish'}],{
      statics:(p,start)=>[
        ceilingZ('ceil-low',0,start.z+start.depth/2+1,p[0].z-p[0].depth/2-1,p[0].y+3,7),
        ceilingZ('ceil-high',0,p[0].z+p[0].depth/2+1,p[1].z-p[1].depth/2-1,p[1].y+4,7)
      ]
    }),
    mastery:lane([{gap:1,depth:4,width:2},{gap:1,depth:4,width:2,role:'finish'}],{
      statics:(p,start)=>[
        ceilingZ('ceil-low',0,start.z+start.depth/2+1,p[0].z-p[0].depth/2-1,p[0].y+3,7),
        ceilingZ('ceil-high',0,p[0].z+p[0].depth/2+1,p[1].z-p[1].depth/2-1,p[1].y+4,7)
      ]
    })
  },

  // ═════════════════════════ NEO JUMPS ═════════════════════════
  // Six setups from the reference video: Z/X facing × single/double/triple wall.
  // `neo` carries the authored dimensions so the tests can verify the geometry without guessing.
  {
    id:'lab-neo-z1', group:'neo', order:1, name:'Z-Facing Single Neo',
    difficulty:'Intermediate', estimate:'1 min', techniques:['neo-1','diagonal','sprint'],
    neo:{axis:'Z',wall:1,landWidth:1,masteryLandWidth:1,drop:0,runDepth:3,videoSetup:true},
    summary:'A 2-high, one-block wall sits on a 1-wide line. Round its side and land behind it.',
    learn:{
      reference:NEO_REF.z1,referenceNote:NEO_REF_NOTE,
      goal:'Clear a 1-block-long, 2-high wall on a 1-wide line.',
      why:'A 1.18.1 jump peaks at 1.252203 blocks, so a 2-high wall cannot be jumped over. It is only one block wide, so the route is around its side. Per-axis collision lets the wall stop one axis while the other keeps carrying you forward.',
      setup:['Run-up: 1.5 blocks on the 1-wide line.','Camera: about 11.5° off the line, toward the side you will pass on (yaw 0° is straight down the line).','Position: strafe to the block edge first. The overlay X should end in .863 or .137.'],
      inputs:['Strafe to the block edge until X ends in .863 or .137, then stop strafing.','Set the camera slightly off the line (11.5° clears in this engine), toward the side you are standing on.','Sprint + Forward into the corner and press Jump at the wall. HH timing is not needed. No A or D from here.','Keep the angle until you leave the ground, then turn back past the line toward the landing.'],
      tips:['Starting centred leaves 0.8 blocks to clear; the edge setup turns that into about 0.3.','The sprint jump adds +0.2 toward your facing on the take-off tick, so aim before you leave the ground.','A minor clip keeps sprint in 1.18.1; a hard wall hit can cancel it, but not the jump. One axis of contact is survivable.'],
      variations:['Base and mastery use the same layout: a 1-wide landing and a 1.5-block run-up, like a hand-built neo.']
    },
    guided:{yaw:0,freeYaw:true,note:'Strafe to X .863/.137, aim slightly off the line, sprint into the corner and jump (no HH needed), then turn back toward the line. No A/D while jumping.'},
    base:lineNeo({axis:'Z',wall:1,landWidth:1,runDepth:3,id:'neo-z1'}),
    mastery:lineNeo({axis:'Z',wall:1,landWidth:1,runDepth:3,id:'neo-z1'})
  },
  {
    id:'lab-neo-z2', group:'neo', order:2, name:'Z-Facing Double Neo',
    difficulty:'Advanced', estimate:'1 min', techniques:['neo-2','neo-1','diagonal','sprint'],
    neo:{axis:'Z',wall:2,landWidth:1,masteryLandWidth:1,drop:0,runDepth:3,videoSetup:true},
    summary:'A two-block-long wall on a 1-wide line: the corner is the same, but you stay beside it longer.',
    learn:{
      reference:NEO_REF.z2,referenceNote:NEO_REF_NOTE,
      goal:'Clear a 2-block-long, 2-high wall on a 1-wide line.',
      why:'The wall now takes two blocks of your airtime. The take-off and the return both get tighter, so the line has to be committed before the edge instead of corrected at the corner.',
      setup:['Run-up: 1.5 blocks on the 1-wide line.','Camera: 11.5° off the line, toward the side you will pass on.','Position: strafe to the block edge first (overlay X ending in .863 or .137).'],
      inputs:['Strafe to the block edge, then stop strafing.','Set the camera slightly off the line (11.5° clears in this engine).','Sprint + Forward into the corner with HH timing (W one tick before Jump). No A or D.','Hold the angle until the wall is mostly past, then turn back toward the landing.'],
      tips:['A centred take-off cannot reach both ends of a 2-block wall. Start on the edge.','The wall is a rail, not a wall to clear: let it hold your lateral position while forward motion continues.','Release Forward only after the finish registers.'],
      variations:['A 1-wide landing and a 1.5-block run-up. Cleared by this engine; not checked against the 1.18.1 client.']
    },
    guided:{yaw:0,freeYaw:true,note:'Same corner and angle as the single, but use HH timing, and hold the angle longer before turning back. No A/D while jumping.'},
    base:lineNeo({axis:'Z',wall:2,landWidth:1,runDepth:3,id:'neo-z2'}),
    mastery:lineNeo({axis:'Z',wall:2,landWidth:1,runDepth:3,id:'neo-z2'})
  },
  {
    id:'lab-neo-z3', group:'neo', order:3, name:'Z-Facing Triple Neo',
    difficulty:'Expert', estimate:'1 min', techniques:['neo-3','neo-2','diagonal','sprint'],
    neo:{axis:'Z',wall:3,landWidth:3,masteryLandWidth:2,drop:0},
    summary:'Three blocks of wall on a 1-wide line. The edge setup and the return are the whole jump.',
    learn:{
      reference:NEO_REF.z3,referenceNote:NEO_REF_NOTE_UNCONFIRMED,
      goal:'Clear a 3-block-long, 2-high wall on a 1-wide line.',
      why:'Three blocks is the edge of the 1.18.1 jump envelope. A centred jump runs out of airtime beside the wall; the line must start at the edge and the return must be planned before take-off.',
      setup:['Run-up: 5 blocks on the line.','Facing: yaw 0° on the approach.','Position: use the run-up to reach the edge with full speed.'],
      inputs:['Sprint + Forward; jam from the edge with a strong outward angle.','Hold the diagonal while the wall is beside you.','When the wall ends, turn and strafe back immediately; land on the tray, not beside it.'],
      tips:['This is a commitment jump: there is no second correction after the wall.','The 2-wide mastery tray is deliberate — the return, not the corner, is the hard part.','If you clip the wall face instead of its side, you jumped too late.'],
      variations:['Mastery narrows the landing tray to 2 blocks; the 1-wide triple is not used because the engine cannot test it as clearable.']
    },
    guided:{yaw:0,freeYaw:true,note:'Edge, jam, hold the rail, then return hard. Do not jump from the centre.'},
    base:lineNeo({axis:'Z',wall:3,landWidth:3,runDepth:10,id:'neo-z3'}),
    mastery:lineNeo({axis:'Z',wall:3,landWidth:2,runDepth:10,id:'neo-z3'})
  },
  {
    id:'lab-neo-x1', group:'neo', order:4, name:'X-Facing Single Neo',
    difficulty:'Intermediate', estimate:'1 min', techniques:['neo-1','diagonal','sprint'],
    neo:{axis:'X',wall:1,landWidth:1,masteryLandWidth:1,drop:0,runDepth:3,videoSetup:true},
    summary:'The same one-block wall, faced along X. The corner is mirrored; the technique is not.',
    learn:{
      reference:NEO_REF.x1,referenceNote:NEO_REF_NOTE,
      goal:'Clear a 1-block-long, 2-high wall on an X-facing 1-wide line.',
      why:'X-facing neos use the same per-axis collision but a different corner. The wall is 1 wide along Z, so the approach line runs along X and the lateral clearance is on the Z axis.',
      setup:['Run-up: 1.5 blocks on the 1-wide line, travelling west.','Camera: about 21.5° off the line (yaw 90° is straight west), toward the side you will pass on.','Position: strafe to the block edge first, slightly away from the corner. The overlay Z should end in .863 or .137.'],
      inputs:['Strafe to the block edge, slightly away from the corner, then stop strafing.','Set the camera slightly off the line (21.5° clears in this engine) toward the side you are standing on.','Sprint + Forward into the corner and press Jump at the wall. No A or D from here.','Keep the angle until you leave the ground, then turn back past the line toward the landing.'],
      tips:['Do not reuse a Z-facing mouse line: the camera yaw is rotated 90°.','The sprint boost follows your facing, not the strafe key; aim the jump first.','The wall still cancels only one axis at a time.'],
      variations:['Base and mastery use the same layout: a 1-wide landing and a 1.5-block run-up, like a hand-built neo. Cleared by this engine; not checked against the 1.18.1 client.']
    },
    guided:{yaw:90,freeYaw:true,note:'Travel west. Strafe to the block edge, slightly away from the corner, aim slightly off the line, sprint into the corner and jump, then turn back toward the line. No A/D while jumping.'},
    base:lineNeo({axis:'X',wall:1,landWidth:1,runDepth:3,id:'neo-x1'}),
    mastery:lineNeo({axis:'X',wall:1,landWidth:1,runDepth:3,id:'neo-x1'})
  },
  {
    id:'lab-neo-x2', group:'neo', order:5, name:'X-Facing Double Neo',
    difficulty:'Advanced', estimate:'1 min', techniques:['neo-2','neo-1','diagonal','sprint'],
    neo:{axis:'X',wall:2,landWidth:1,masteryLandWidth:1,drop:0,runDepth:3,videoSetup:true},
    summary:'A two-block-long X-facing wall: the rail is longer, so the exit turn comes sooner.',
    learn:{
      reference:NEO_REF.x2,referenceNote:NEO_REF_NOTE,
      goal:'Clear a 2-block-long, 2-high wall on an X-facing 1-wide line.',
      why:'The X corner leaves less visual room than the Z corner. The wall length is two blocks, so the return turn has to start while the wall is still beside you.',
      setup:['Run-up: 1.5 blocks on the 1-wide line, travelling west.','Camera: 21.5° off the line, toward the side you will pass on.','Position: strafe to the block edge first.'],
      inputs:['Strafe to the block edge, away from the corner, then stop strafing.','Set the camera slightly off the line (21.5° clears in this engine).','Sprint + Forward into the corner with HH timing. No A or D.','Hold the angle until the wall is mostly past, then turn back toward the landing.'],
      tips:['Watch the wall’s far corner, not the start of it.','A late jump hits the face; a centred jump hits the side and stalls.','The 1-wide landing is the target; the wall is a rail, not something to clear.'],
      variations:['A 1-wide landing and a 1.5-block run-up. Cleared by this engine; not checked against the 1.18.1 client.']
    },
    guided:{yaw:90,freeYaw:true,note:'West-facing double: move away from the corner, use HH timing, hold the angle longer before turning back. No A/D while jumping.'},
    base:lineNeo({axis:'X',wall:2,landWidth:1,runDepth:3,id:'neo-x2'}),
    mastery:lineNeo({axis:'X',wall:2,landWidth:1,runDepth:3,id:'neo-x2'})
  },
  {
    id:'lab-neo-x3', group:'neo', order:6, name:'X-Facing Triple Neo',
    difficulty:'Expert', estimate:'1 min', techniques:['neo-3','neo-2','diagonal','sprint'],
    neo:{axis:'X',wall:3,landWidth:3,masteryLandWidth:2,drop:0},
    summary:'The full three-block X-facing wall. The hardest corner in the set.',
    learn:{
      reference:NEO_REF.x3,referenceNote:NEO_REF_NOTE_UNCONFIRMED,
      goal:'Clear a 3-block-long, 2-high wall on an X-facing 1-wide line.',
      why:'The X-facing triple combines the longest wall with the harder corner. The jump is decided at take-off: edge position, outward angle and the return line.',
      setup:['Run-up: 5 blocks, travelling west.','Facing: yaw 90°.','Position: edge setup with full sprint speed.'],
      inputs:['Sprint + Forward; jam from the edge with a strong outward angle.','Stay beside the wall for all three blocks.','Turn and strafe back immediately when the wall ends; land on the tray.'],
      tips:['Do not straighten out while the wall is still beside you.','The return is the limiting part, not the corner itself.','Use the mastery tray as the target, not the void beside it.'],
      variations:['Mastery narrows the landing tray to 2 blocks; the 1-wide triple is not used because the engine cannot test it as clearable.']
    },
    guided:{yaw:90,freeYaw:true,note:'West-facing triple: edge, jam, hold the rail, return hard.'},
    base:lineNeo({axis:'X',wall:3,landWidth:3,runDepth:10,id:'neo-x3'}),
    mastery:lineNeo({axis:'X',wall:3,landWidth:2,runDepth:10,id:'neo-x3'})
  },

  // ═════════════════════════ RECOVERY & EDGE CONTROL ═════════════════════════
  {
    id:'lab-edge-sneak', group:'recovery', order:1, name:'Sneak Edge Control',
    difficulty:'Beginner', estimate:'1 min', techniques:['edge-control','basic'],
    summary:'A 2-block beam: sneak at the edge instead of walking off it.',
    learn:{
      goal:'Cross a narrow beam, stop safely at the edge, then jump the final gap.',
      why:'1.18.1 sneak probes 0.6 blocks below the feet and refuses the step that would leave ground. Sneak is a position tool, not a speed tool.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: centre the beam before sneaking.'],
      inputs:['Hold Forward to reach the beam.','Hold Sneak near the landing edge; the guard stops you from slipping off.','Release Sneak, then jump the last gap.'],
      tips:['Sneak slows movement to 30%; do not cross the whole beam sneaking unless you need to.','The guard only works while grounded.'],
      variations:['Mastery narrows the beam to 1 block.']
    },
    guided:{yaw:0,note:'Sneak is your brake at the edge. Release it before the final jump.'},
    base:lane([{gap:1,depth:4,width:2,role:'checkpoint'},{gap:2,depth:4,width:4,role:'finish'}]),
    mastery:lane([{gap:1,depth:4,width:1,role:'checkpoint'},{gap:2,depth:4,width:4,role:'finish'}])
  },
  {
    id:'lab-back-jump', group:'recovery', order:2, name:'Backwards Jump',
    difficulty:'Beginner', estimate:'1 min', techniques:['backwards-jump','edge-control'],
    summary:'Face away from the drop and jump backwards to the lower ledge behind you.',
    learn:{
      goal:'Jump backwards off the start ledge onto a platform behind you.',
      why:'Sprint only enables while moving forward, so a backwards jump uses walking speed. The drop is what makes the distance work.',
      setup:['Start on the raised ledge.','Facing: keep looking north (yaw 0°); the target is behind you.','Position: walk backwards to the south edge.'],
      inputs:['Hold Back (S) to approach the south edge.','Tap Jump while still holding Back.','Keep Back held; do not turn around.'],
      tips:['This is a recovery tool: it lets you leave an edge without turning.','A backwards sprint is not a vanilla technique; the lab does not pretend it is.'],
      variations:['Mastery moves the landing one block farther back and narrows it to 2 blocks.']
    },
    guided:{yaw:0,note:'Keep yaw 0°. The cyan ring is behind you.'},
    base:{start:{x:0,y:1,z:0,width:6,depth:8,heading:'N'},sections:[{id:'lab',platforms:[{kind:'platform',id:'back',x:0,y:0,z:7,width:5,depth:4,role:'finish'}]}]},
    mastery:{start:{x:0,y:1,z:0,width:6,depth:8,heading:'N'},sections:[{id:'lab',platforms:[{kind:'platform',id:'back',x:0,y:0,z:8,width:2,depth:4,role:'finish'}]}]}
  },
  {
    id:'lab-edge-landing', group:'recovery', order:3, name:'Edge Landing',
    difficulty:'Advanced', estimate:'1 min', techniques:['edge-control','momentum','jump-3'],
    summary:'Land near the far edge of a short platform to keep the next jump alive.',
    learn:{
      goal:'Clear a 3-block gap onto a 3-deep platform, then immediately clear 3 more.',
      why:'The middle platform is too short to rebuild speed from its centre. Landing near the far edge preserves the arc and gives you the next take-off.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: aim past the near edge of the middle platform.'],
      inputs:['Sprint + Forward.','Jump at the edge and land long, near the far edge.','Jump again immediately; do not stop to re-centre.'],
      tips:['A centre landing leaves under two blocks of runway.','The checkpoint sits on the short platform; use it if you fall.'],
      variations:['Mastery shortens the middle platform to 2 blocks and narrows the final landing.']
    },
    guided:{yaw:0,note:'Land long. The far edge is the next take-off, not a danger.'},
    base:lane([{gap:3,depth:3,width:4,role:'checkpoint'},{gap:3,depth:4,width:4,role:'finish'}]),
    mastery:lane([{gap:3,depth:2,width:4,role:'checkpoint'},{gap:3,depth:4,width:2,role:'finish'}])
  },
  {
    id:'lab-recovery-ice', group:'recovery', order:4, name:'Ice Stop Recovery',
    difficulty:'Intermediate', estimate:'1 min', techniques:['edge-control','momentum'],
    summary:'Land on ice, kill the slide with sneak, then make the last jump.',
    learn:{
      goal:'Cross a gap onto a narrow ice ledge, stop before the far edge, and finish.',
      why:'Ice friction is 0.98, so releasing the keys is not enough. Sneak both slows the input and applies the edge guard.',
      setup:['Run-up: 8 blocks.','Facing: yaw 0°.','Position: land on the ice on the near half.'],
      inputs:['Sprint + Forward to the first gap.','Tap Jump, then release Forward and hold Sneak on the ice.','Line up and jump the final gap without sliding off.'],
      tips:['Do not sneak in mid-air as a speed control; sneak only affects your input and edge guard once grounded.','The ice ledge is a checkpoint, so a failed stop is recoverable.'],
      variations:['Mastery narrows the ice ledge to 2 blocks.']
    },
    guided:{yaw:0,note:'Land early on the ice so sneak has room to stop you.'},
    base:lane([{gap:2,depth:5,width:4,surface:'ice',role:'checkpoint'},{gap:2,depth:4,width:4,role:'finish'}]),
    mastery:lane([{gap:2,depth:5,width:2,surface:'ice',role:'checkpoint'},{gap:2,depth:4,width:4,role:'finish'}])
  }
];

export const LAB_GROUPS=Object.freeze([
  {id:'momentum',name:'Momentum Jumps',tagline:'Run-up, take-off tick and speed retention.',
   blurb:'Seven setups from a 3+1 to a one-block momentum pad. Every one is a real 1.18.1 jump, not a scripted success.'},
  {id:'head-hitter',name:'Head Hitters',tagline:'Use the 2-high ceiling cap instead of fighting it.',
   blurb:'Straight and diagonal caps, a no-jump step-up, and a side-by-side ceiling-height comparison. No sprint-crouch.'},
  {id:'neo',name:'Neo Jumps',tagline:'Per-axis airborne collision and diagonal commitment.',
   blurb:'Six line neos from the reference tutorial: Z- and X-facing, single, double and triple walls. Each is a 2-high wall on a 1-wide line. Briefings include the setup values from the 1.8.9 reference video (position, yaw, HH timing), which have not been re-recorded in 1.18.1; physics still decides.'},
  {id:'recovery',name:'Recovery & Edge Control',tagline:'Sneak guards, backwards exits and landing long.',
   blurb:'Practice the unglamorous skills that keep a long course alive: edge brakes, backwards jumps, long landings and ice stops.'}
]);

const MEDALS=[90,70,50];
const stageCourse=(lab,stage)=>{
  const def=stage==='mastery'?lab.mastery:lab.base;
  const c=normalizeCourse({
    ...def,
    id:stage==='mastery'?`${lab.id}-mastery`:lab.id,
    name:stage==='mastery'?`${lab.name} — Mastery`:lab.name,
    difficulty:lab.difficulty,
    category:'skill',
    estimate:lab.estimate,
    medals:MEDALS,
    requires:[],
    techniques:lab.techniques,
    drill:{objective:lab.summary,resetTo:'start',success:'Reach the finish to record a clear.',fail:['fell']}
  });
  buildCourse(c); // fail fast at import if a lab is malformed
  return c;
};

export const TECHNIQUE_LABS=Object.freeze(RAW.map(l=>Object.freeze({
  ...l,
  groupName:LAB_GROUPS.find(g=>g.id===l.group).name,
  baseCourse:stageCourse(l,'base'),
  masteryCourse:stageCourse(l,'mastery')
})));
export const LAB_BY_ID=Object.freeze(Object.fromEntries(TECHNIQUE_LABS.map(l=>[l.id,l])));
export const LAB_STAGES=Object.freeze(['guided','free','mastery']);
export const labsInGroup=id=>TECHNIQUE_LABS.filter(l=>l.group===id).sort((a,b)=>a.order-b.order);
