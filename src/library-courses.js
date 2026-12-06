// Training library: 15 block-grid parkour courses (Beginner / Intermediate / Advanced, 5 each).
//
// Every solid edge is on an integer block boundary (see block-grid.js). No mechanic is invented: the courses use only
// flat / ascending / descending jumps, solid walls and solid ceilings, all resolved by the unmodified physics engine.
// Ladders, slime, ice and trapdoors are deliberately NOT used (see README "Training library" for why).
//
// Naming used in the descriptions:
//   "N-block gap"  = N empty blocks between the two platform edges, measured along the jump.
//   "Neo"          = community name for a jump AROUND a wall: a solid wall stands dead ahead of a 1-wide take-off block, so the
//                    straight line is blocked and the landing block lies beside the wall's far end. "1-block"/"2-block" =
//                    wall width. This is a naming convention, not something the 1.18.1 source defines: the geometry is real
//                    block collision, the LABEL is community usage. See README.
//   "head-hitter"  = jump under a solid ceiling low enough that the player's head hits it before the jump apex.
import {libraryCourse} from './block-grid.js';

// start platform: x -1..2, z -4..4 (front edge z = -4); the route frame starts at its front edge, lateral 0 = x 0.
const START={x0:-1,z0:-4,w:3,d:8};
const F0=L=>L.frame(0,-4,'N',0);
const W3={l:-1,wl:3};                                     // 3-wide lane x -1..2
const sign=(L,title,lines)=>L.sign({id:'intro',x:.5,y:3.6,z:-3.2,width:4.6,height:2.2,facing:'S',title,lines});

// Neo module: 1-wide take-off runway, wall (width w) dead ahead, landing beside the wall's far end.
//   lane = left edge x of the runway; ln = wall length; ga = extra gap after the wall (forward gap = ln+ga);
//   side 'L' | 'R' = which side of the wall the landing is on; dy = landing height relative to the runway.
function neo(L,{lane,run=4,gapIn=1,ln=1,ga=0,side='L',w=1,bw=3,fl=3,dy=0,y=0,gate=true,ceilY0=null,role='normal'}){
  L.next({gap:gapIn,l:lane,wl:1,fl:run,y});
  const front=L.at().cursor, wl0=side==='L'?lane+1-w:lane;
  L.wall({f:front,l:wl0,fl:ln,wl:w,y0:Math.min(y,y+dy)-3,y1:ceilY0!==null?ceilY0:y+4});   // under a ceiling the wall runs flush up to it
  const bl=side==='L'?wl0-bw:wl0+w;
  if(ceilY0!==null)L.ceil({f:front-2,l:Math.min(bl,wl0),fl:2+ln+ga+2,wl:bw+w,y0:ceilY0,y1:ceilY0+1});
  L.next({gap:ln+ga,l:bl,wl:bw,fl,y:y+dy,gate,role});
  return side==='L'?{x0:bl,x1:bl+bw}:{x0:bl,x1:bl+bw};
}
// Head-hitter module: ceiling over the last `pre` blocks of the take-off platform, the gap and the first `post` blocks of the landing.
function hh(L,{gap,l,wl,fl,y=0,dy=0,c=3,pre=2,post=2,cl=null,cw=null,gate=true,role='normal'}){
  const f0=L.at().cursor, top=Math.min(y,y+dy), y0=top+c;
  L.next({gap,l,wl,fl,y:y+dy,gate,role});
  L.ceil({f:f0-pre,l:cl??l,fl:pre+gap+post,wl:cw??wl,y0,y1:y0+1});
}

export const LIBRARY_DEFINITIONS=[
 // ───────────────────────────── TIER 1 · BEGINNER ─────────────────────────────
 libraryCourse({id:'b1-hops',name:'Block Hops',tier:'Beginner',difficulty:'Beginner',estimate:'2 min',medals:[90,55,35],requires:[],
  description:'Judge 1-, 2- and 3-block gaps on wide platforms. Jump from the edge and land well inside the next block.',
  techniques:['single-block jumps','1-3 block gaps','sprint jump'],training:'Gap judgement and take-off timing',start:START,
  build:L=>{F0(L);sign(L,'BLOCK HOPS',['Hold W + Sprint, press Space at the edge','Gaps grow from 1 to 3 blocks']);
   L.next({gap:1,...W3,fl:3}).next({gap:1,...W3,fl:3}).next({gap:2,...W3,fl:3})
    .next({gap:2,l:0,wl:2,fl:2}).next({gap:1,...W3,fl:3,role:'checkpoint'})
    .next({gap:2,l:0,wl:2,fl:2}).next({gap:2,l:0,wl:2,fl:2}).next({gap:3,...W3,fl:3})
    .next({gap:2,l:0,wl:2,fl:2}).next({gap:3,...W3,fl:3}).next({gap:1,...W3,fl:4,role:'finish'})}}),
 libraryCourse({id:'b2-sprint',name:'Sprint Start',tier:'Beginner',difficulty:'Beginner',estimate:'2 min',medals:[115,70,45],requires:['b1-hops'],
  description:'Use long platforms as run-ups for repeated 3-block sprint jumps.',
  techniques:['sprint jump','3-block gaps','run-up control'],training:'Building speed before a jump',start:START,
  build:L=>{F0(L);sign(L,'SPRINT START',['Use the whole platform to build speed','Every long gap here is 3 blocks']);
   L.next({gap:3,l:-1,wl:3,fl:6}).next({gap:3,l:-1,wl:3,fl:6,role:'checkpoint'})
    .next({gap:3,l:0,wl:2,fl:5}).next({gap:3,l:0,wl:2,fl:5}).next({gap:3,l:-1,wl:3,fl:6,role:'checkpoint'})
    .next({gap:2,l:0,wl:2,fl:3}).next({gap:3,l:0,wl:2,fl:5}).next({gap:3,l:-1,wl:3,fl:4,role:'finish'})}}),
 libraryCourse({id:'b3-levels',name:'Up and Down',tier:'Beginner',difficulty:'Beginner',estimate:'2 min',medals:[90,55,35],requires:['b2-sprint'],
  description:'Jump up and down one block at a time: going up costs distance, going down gives you extra reach.',
  techniques:['ascending jumps','descending jumps','1-3 block gaps'],training:'Height changes in a jump',start:START,
  build:L=>{F0(L);sign(L,'UP AND DOWN',['Going up costs distance','Going down gives you distance']);
   L.next({gap:1,...W3,fl:3,y:1}).next({gap:2,...W3,fl:3,y:2}).next({gap:2,...W3,fl:3,y:2,role:'checkpoint'})
    .next({gap:3,...W3,fl:3,y:1}).next({gap:3,l:0,wl:2,fl:2,y:0}).next({gap:2,l:0,wl:2,fl:2,y:1})
    .next({gap:2,l:0,wl:2,fl:2,y:2}).next({gap:3,l:0,wl:2,fl:2,y:1}).next({gap:3,...W3,fl:4,y:0,role:'finish'})}}),
 libraryCourse({id:'b4-diagonals',name:'Diagonal Intro',tier:'Beginner',difficulty:'Beginner',estimate:'2 min',medals:[90,55,35],requires:['b3-levels'],
  description:'Zig-zag across the course: turn towards the next block and jump diagonally.',
  techniques:['basic diagonal jumps','sprint jump','direction change'],training:'Aiming a jump sideways',start:START,
  build:L=>{F0(L);sign(L,'DIAGONAL INTRO',['Turn towards the next block, then jump','The path zig-zags left and right']);
   L.next({gap:1,l:-4,wl:3,fl:3}).next({gap:1,l:1,wl:3,fl:3}).next({gap:1,l:-4,wl:3,fl:3,role:'checkpoint'})
    .next({gap:2,l:-2,wl:2,fl:2}).next({gap:2,l:1,wl:2,fl:2}).next({gap:2,l:-3,wl:2,fl:2})
    .next({gap:2,l:1,wl:3,fl:3,role:'checkpoint'}).next({gap:2,l:-2,wl:2,fl:2}).next({gap:2,l:0,wl:2,fl:2})
    .next({gap:2,l:-2,wl:4,fl:4,role:'finish'})}}),
 libraryCourse({id:'b5-chains',name:'Stepping Stones',tier:'Beginner',difficulty:'Beginner',estimate:'2 min',medals:[90,55,35],requires:['b4-diagonals'],
  description:'Chain jumps over small blocks, then meet a first gentle Neo: a wall dead ahead that you must jump around.',
  techniques:['consecutive jumps','landing accuracy','introductory 1-block Neo'],training:'Momentum between jumps and landing on small blocks',start:START,
  build:L=>{F0(L);sign(L,'STEPPING STONES',['Land, then jump again straight away','Then go around the wall']);
   L.next({gap:1,l:0,wl:2,fl:2}).next({gap:1,l:0,wl:2,fl:2}).next({gap:2,l:0,wl:2,fl:2,role:'checkpoint'})
    .next({gap:1,l:0,wl:1,fl:1}).next({gap:1,l:0,wl:1,fl:1}).next({gap:2,l:0,wl:1,fl:1}).next({gap:1,l:0,wl:1,fl:1})
    .next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   neo(L,{lane:0,run:4,ln:1,ga:0,side:'L',bw:3,dy:-1});            // gentle: 1-block forward gap, landing one block lower
   L.next({gap:2,l:-3,wl:3,fl:4,y:-1,role:'finish'})}}),

 // ─────────────────────────── TIER 2 · INTERMEDIATE ───────────────────────────
 libraryCourse({id:'i1-neos',name:'Neo Foundations',tier:'Intermediate',difficulty:'Intermediate',estimate:'3 min',medals:[145,90,55],requires:['b5-chains'],
  description:'1-block Neos in both directions: leave the take-off block at an angle so you clear the wall and land beside it.',
  techniques:['1-block Neo','left and right Neos','descending Neo','sprint jump'],training:'Going around a wall at speed',start:START,
  build:L=>{F0(L);sign(L,'NEO FOUNDATIONS',['A wall blocks the straight line','Jump around its corner']);
   L.next({gap:2,l:-1,wl:3,fl:3});
   neo(L,{lane:0,ln:1,ga:0,side:'L',bw:3});
   L.next({gap:1,l:-4,wl:3,fl:3,role:'checkpoint'});
   neo(L,{lane:-3,ln:1,ga:0,side:'R',bw:3});
   L.next({gap:1,l:-2,wl:3,fl:3});
   neo(L,{lane:-1,ln:1,ga:1,side:'L',bw:3,dy:-1,y:0});
   L.next({gap:1,l:-5,wl:3,fl:3,y:-1,role:'checkpoint'});
   neo(L,{lane:-5,ln:1,ga:1,side:'R',bw:3,y:-1});
   L.next({gap:2,l:-3,wl:3,fl:4,y:-1,role:'finish'})}}),
 libraryCourse({id:'i2-corners',name:'Around the Corner',tier:'Intermediate',difficulty:'Intermediate',estimate:'3 min',medals:[145,90,55],requires:['i1-neos'],
  description:'Corner jumps: block-corner to block-corner diagonals, then a 90° turn mid-course.',
  techniques:['corner jumps','diagonal jumps','narrow landings','route turn'],training:'Diagonal reach and aiming at a corner',start:START,
  build:L=>{F0(L);sign(L,'AROUND THE CORNER',['Aim for the far corner of the next block','Then the course turns left']);
   L.next({gap:2,l:0,wl:2,fl:2}).next({gap:2,l:2,wl:2,fl:2}).next({gap:2,l:-1,wl:2,fl:2}).next({gap:2,l:2,wl:2,fl:2,role:'checkpoint'})
    .next({gap:1,l:0,wl:1,fl:1}).next({gap:2,l:2,wl:1,fl:1}).next({gap:2,l:0,wl:1,fl:1}).next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   // turn left (west): the next leg starts level with the checkpoint's west edge (x -1), lanes measured from its south side (z -30)
   L.frame(-1,-30,'W',0);
   L.next({gap:3,l:0,wl:2,fl:2}).next({gap:2,l:2,wl:2,fl:2}).next({gap:2,l:0,wl:2,fl:2}).next({gap:2,l:2,wl:1,fl:1})
    .next({gap:2,l:0,wl:1,fl:1}).next({gap:2,l:-1,wl:4,fl:4,role:'finish'})}}),
 libraryCourse({id:'i3-threes',name:'Three-Block Club',tier:'Intermediate',difficulty:'Intermediate',estimate:'3 min',medals:[170,105,65],requires:['i2-corners'],
  description:'3-block gaps on level ground, uphill and downhill, chained so that speed carries from one jump into the next.',
  techniques:['3-block jumps','ascending 3-block gap','momentum carry','sprint timing'],training:'Reliable 3-block jumps and keeping speed',start:START,
  build:L=>{F0(L);sign(L,'THREE-BLOCK CLUB',['Every gap is 3 blocks (some go uphill)','Jump again as soon as you land']);
   L.next({gap:3,l:-1,wl:3,fl:3}).next({gap:3,l:-1,wl:3,fl:3}).next({gap:3,l:-1,wl:2,fl:2}).next({gap:3,l:0,wl:2,fl:2,role:'checkpoint'})
    .next({gap:3,l:0,wl:2,fl:2,y:-1}).next({gap:3,l:-1,wl:2,fl:2,y:-1}).next({gap:3,l:0,wl:2,fl:2,y:-1,role:'checkpoint'})
    .next({gap:3,l:-1,wl:3,fl:3,y:0}).next({gap:2,l:-1,wl:3,fl:3,y:1}).next({gap:3,l:0,wl:2,fl:2,y:1}).next({gap:3,l:-1,wl:3,fl:3,y:1,role:'checkpoint'})
    .next({gap:3,l:-1,wl:2,fl:2,y:0}).next({gap:3,l:-1,wl:2,fl:2,y:0}).next({gap:3,l:-1,wl:4,fl:4,y:0,role:'finish'})}}),
 libraryCourse({id:'i4-ceilings',name:'Low Ceilings',tier:'Intermediate',difficulty:'Intermediate',estimate:'2 min',medals:[130,80,50],requires:['i3-threes'],
  description:'Head-hitters: a solid ceiling cuts your jump short, so the same gap needs different timing under it.',
  techniques:['head-hitter jumps','ceiling collision','2-3 block gaps','ascending head-hitter'],training:'Jumping with limited head room',start:START,
  build:L=>{F0(L);sign(L,'LOW CEILINGS',['You will bump your head: stay calm','Gaps are shorter under a ceiling']);
   L.next({gap:2,l:-1,wl:3,fl:4});
   hh(L,{gap:2,l:-1,wl:3,fl:4,c:3,cl:-1,cw:3});
   L.next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   hh(L,{gap:3,l:-1,wl:3,fl:4,c:3,cl:-1,cw:3});
   hh(L,{gap:1,l:-1,wl:3,fl:4,c:2,cl:-1,cw:3,pre:2,post:2});
   L.next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   hh(L,{gap:2,l:-1,wl:3,fl:4,dy:1,y:0,c:4,cl:-1,cw:3});
   hh(L,{gap:2,l:-1,wl:3,fl:4,y:1,dy:0,c:3,cl:-1,cw:3});
   L.next({gap:2,l:-1,wl:4,fl:4,y:1,role:'finish'})}}),
 libraryCourse({id:'i5-combos',name:'Combo Lines',tier:'Intermediate',difficulty:'Intermediate',estimate:'2 min',medals:[130,80,50],requires:['i4-ceilings'],
  description:'Short sequences that mix diagonals, narrow landings, 3-block gaps, a head-hitter and a first 2-block Neo.',
  techniques:['combination sequences','narrow landings','3-block jump','head-hitter','introductory 2-block Neo'],training:'Switching technique mid-route',start:START,
  build:L=>{F0(L);sign(L,'COMBO LINES',['Read the next jump before you land','Finish with a 2-block Neo']);
   L.next({gap:2,l:0,wl:1,fl:1}).next({gap:2,l:2,wl:1,fl:1}).next({gap:3,l:0,wl:2,fl:2,role:'checkpoint'})
    .next({gap:1,l:-2,wl:1,fl:1}).next({gap:2,l:0,wl:1,fl:1}).next({gap:3,l:-1,wl:3,fl:3,role:'checkpoint'});
   hh(L,{gap:2,l:-1,wl:3,fl:3,c:3,cl:-1,cw:3});
   L.next({gap:3,l:-1,wl:2,fl:2}).next({gap:2,l:1,wl:2,fl:2,role:'checkpoint'});
   // 2-block Neo: 2-wide wall, landing three blocks lower, 1-block forward gap (the only 2-block geometry the engine allows with a smaller drop)
   neo(L,{lane:1,ln:1,ga:0,side:'L',w:2,bw:3,dy:-3,run:4});
   L.next({gap:2,l:-3,wl:3,fl:4,y:-3,role:'finish'})}}),

 // ───────────────────────────── TIER 3 · ADVANCED ─────────────────────────────
 libraryCourse({id:'a1-neo-gauntlet',name:'Neo Gauntlet',tier:'Advanced',difficulty:'Advanced',estimate:'4 min',medals:[235,145,90],requires:['i5-combos'],
  description:'Hard Neos: two with a 3-block forward gap, an uphill Neo and a 2-block Neo, with precision corner jumps between them.',
  techniques:['1-block Neo (3-block forward gap)','descending Neo','ascending Neo','2-block Neo','precision corner jumps'],training:'Precise Neos near the reach limit',start:START,
  notes:['The flat 3-block-forward-gap Neo at the end is the hardest jump in the library (about 1% of sampled take-offs succeed).'],
  build:L=>{F0(L);sign(L,'NEO GAUNTLET',['Neos at the edge of what is possible','Checkpoints are your friends']);
   L.next({gap:2,l:-1,wl:3,fl:3});
   neo(L,{lane:0,ln:1,ga:2,side:'L',bw:3,dy:-1});                  // 3-block forward gap, landing one block lower
   L.next({gap:1,l:-4,wl:3,fl:3,y:-1,role:'checkpoint'});
   neo(L,{lane:-3,ln:1,ga:1,side:'R',bw:3,y:-1,dy:0});             // flat, 2-block forward gap, mirrored
   L.next({gap:2,l:-1,wl:1,fl:1,y:-1}).next({gap:2,l:-4,wl:1,fl:1,y:-1})   // precision corner jumps: 2-block lateral gap
    .next({gap:2,l:-2,wl:3,fl:3,y:-1,role:'checkpoint'});
   neo(L,{lane:-1,ln:1,ga:0,side:'L',bw:3,dy:1,y:-1});             // uphill Neo
   L.next({gap:1,l:-5,wl:3,fl:3,y:0,role:'checkpoint'});
   neo(L,{lane:-4,ln:1,ga:0,side:'R',w:2,bw:3,dy:-2,y:0});         // 2-block Neo (landing two blocks lower)
   L.next({gap:1,l:-1,wl:3,fl:3,y:-2,role:'checkpoint'});
   neo(L,{lane:0,ln:1,ga:2,side:'L',bw:3,y:-2});                   // flat 3-block forward gap: the hardest jump here
   L.next({gap:2,l:-5,wl:4,fl:4,y:-2,role:'finish'})}}),
 libraryCourse({id:'a2-hh-neos',name:'Head-Hitter Neos',tier:'Advanced',difficulty:'Advanced',estimate:'4 min',medals:[210,130,80],requires:['a1-neo-gauntlet'],
  description:'Neos under a low ceiling, and head-hitter jumps that chain into one another.',
  techniques:['head-hitter Neo','head-hitter jumps','ceiling collision','ascending head-hitter'],training:'Neos and gaps with limited head room',start:START,
  build:L=>{F0(L);sign(L,'HEAD-HITTER NEOS',['Ceilings are low: expect to bump','Neo + ceiling together']);
   L.next({gap:2,l:-1,wl:3,fl:3});
   neo(L,{lane:0,ln:1,ga:0,side:'L',bw:3,ceilY0:3});
   L.next({gap:1,l:-4,wl:3,fl:3,role:'checkpoint'});
   neo(L,{lane:-3,ln:1,ga:1,side:'R',bw:3,ceilY0:3});
   L.next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   hh(L,{gap:3,l:-1,wl:3,fl:4,c:3,cl:-1,cw:3});
   hh(L,{gap:2,l:-1,wl:2,fl:3,y:0,dy:1,c:4,cl:-1,cw:2});
   L.next({gap:2,l:-1,wl:3,fl:3,y:1,role:'checkpoint'});
   neo(L,{lane:0,ln:1,ga:0,side:'L',bw:3,y:1,ceilY0:4});
   L.next({gap:2,l:-3,wl:3,fl:4,y:1,role:'finish'})}}),
 libraryCourse({id:'a3-fours',name:'Four-Block Frontier',tier:'Advanced',difficulty:'Advanced',estimate:'4 min',medals:[220,135,85],requires:['a2-hh-neos'],
  description:'The longest jumps the engine allows: 4-block gaps need a long run-up and a take-off at the very last pixel.',
  techniques:['4-block jump','descending 4-block jump','ascending 3-block jump','sprint timing'],training:'Last-pixel take-offs at maximum reach',start:START,
  notes:['Flat 4-block gaps are at the engine reach limit: 5-block gaps are impossible.'],
  build:L=>{F0(L);sign(L,'FOUR-BLOCK FRONTIER',['Use the whole run-up','Jump from the very last pixel']);
   L.next({gap:3,l:-1,wl:3,fl:6}).next({gap:3,l:-1,wl:3,fl:6,y:1,role:'checkpoint'})
    .next({gap:4,l:-1,wl:3,fl:6,y:0,gate:true}).next({gap:4,l:-1,wl:3,fl:6,y:-1,role:'checkpoint'})
    .next({gap:4,l:-1,wl:3,fl:6,y:-1,gate:true}).next({gap:3,l:-1,wl:3,fl:6,y:0})
    .next({gap:4,l:0,wl:3,fl:6,y:-1,role:'checkpoint'}).next({gap:4,l:1,wl:3,fl:6,y:-2}).next({gap:3,l:-1,wl:4,fl:4,y:-1,role:'finish'})}}),
 libraryCourse({id:'a4-quads',name:'Quad Chains',tier:'Advanced',difficulty:'Advanced',estimate:'4 min',medals:[210,130,80],requires:['a3-fours'],
  description:'Four jumps in a row over single 1x1 blocks. There is no room for a run-up, so you must land and jump again at once.',
  techniques:['quad jump chains','consecutive jumps without run-up','sprint timing','route control on 1x1 blocks'],training:'Keeping speed through consecutive jumps',start:START,
  notes:['The engine also allows these 3-block gaps from a standing start at the block edge, so chains are momentum-friendly rather than momentum-only.'],
  build:L=>{F0(L);sign(L,'QUAD CHAINS',['Four jumps without stopping','Do not slow down between blocks']);
   L.next({gap:3,l:-1,wl:3,fl:3,role:'checkpoint'});
   [0,0,0,0].forEach((_,i)=>L.next({gap:3,l:0,wl:1,fl:1,gate:i===3}));
   L.next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   [[-1,1],[1,1],[-1,1],[1,1]].forEach(([a],i)=>L.next({gap:2,l:a===-1?-2:1,wl:1,fl:1,gate:i===3}));
   L.next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   [0,1,2,3].forEach(i=>L.next({gap:4,l:0,wl:1,fl:1,y:-(i+1),gate:i===3}));
   L.next({gap:3,l:-1,wl:4,fl:4,y:-4,role:'finish'})}}),
 libraryCourse({id:'a5-finale',name:'Grand Finale',tier:'Advanced',difficulty:'Advanced',estimate:'5 min',medals:[300,185,115],requires:['a4-quads'],
  description:'A long mixed route: 4-block jumps, Neos, a 2-block Neo, head-hitters, corner jumps and a quad chain.',
  techniques:['4-block jump','1-block Neo','2-block Neo','head-hitter','corner jumps','quad chain','route control'],training:'Everything together, with checkpoints between sections',start:START,
  build:L=>{F0(L);sign(L,'GRAND FINALE',['Everything you have practised','Five checkpoints on the way']);
   L.next({gap:3,l:-1,wl:3,fl:6}).next({gap:4,l:-1,wl:3,fl:6,gate:true,role:'checkpoint'});
   neo(L,{lane:0,run:4,ln:1,ga:1,side:'L',bw:3});
   L.next({gap:2,l:-5,wl:1,fl:1}).next({gap:2,l:-3,wl:1,fl:1}).next({gap:2,l:-5,wl:1,fl:1}).next({gap:2,l:-3,wl:3,fl:3,role:'checkpoint'});
   hh(L,{gap:3,l:-4,wl:3,fl:4,c:3,cl:-4,cw:3});
   neo(L,{lane:-3,run:4,ln:1,ga:0,side:'R',bw:3,ceilY0:3});
   L.next({gap:2,l:-1,wl:3,fl:3,role:'checkpoint'});
   neo(L,{lane:0,run:4,ln:1,ga:0,side:'L',w:2,bw:3,dy:-2});
   L.next({gap:2,l:-3,wl:3,fl:3,y:-2});
   [0,1,2,3].forEach(i=>L.next({gap:3,l:-1,wl:1,fl:1,y:-2,gate:i===3}));
   L.next({gap:4,l:-2,wl:3,fl:6,y:-3,role:'checkpoint'}).next({gap:4,l:-2,wl:3,fl:4,y:-4,role:'finish'})}}),
];
