// Obstacles mode: four whole-block bridging tiers (Phase 3).
//
// These are ordinary course definitions plus `mode:'obstacles'`, integer `buildBounds`, `par` and `timeLimit`.
// The movement tests build each crossing with real placement rays.
import {layout} from './block-grid.js';
import {normalizeCourse} from './course-builder.js';

// Default 6x6 start at the origin. The layout frame starts on its front edge (z -3) and runs north.
function obstacleCourse({id,name,difficulty,estimate,par,timeLimit,medals,requires,buildBounds,hints,build}){
  const L=layout({});L.frame(0,-3,'N',0);build(L);
  return{id,name,difficulty,category:'course',estimate,medals,requires,
    mode:'obstacles',par,timeLimit,buildBounds,hints,
    start:{x:0,y:0,z:0,width:6,depth:6,heading:'N'},
    sections:[
      ...(L.out.statics.length?[{id:'obstacles',order:-1,statics:L.out.statics}]:[]),
      {id:'route',order:0,platforms:L.out.route}
    ]};
}

const DEFINITIONS=[
  // The oak screen blocks the diagonal from spawn. Turn east from the island.
  obstacleCourse({id:'obs-1',name:'Brook Bend',difficulty:'Beginner',estimate:'1 min',par:24,timeLimit:120,
    hints:['Bridge north to the grass island, then turn right.'],
    medals:[75,50,32],requires:[],buildBounds:{x0:-6,x1:16,y0:-4,y1:5,z0:-18,z1:6},
    build:L=>{
      L.next({gap:6,l:-2,wl:4,fl:4});
      L.wall({f:-3,l:3,fl:8,wl:2,y0:-4,y1:8});
      L.frame(2,-11,'E').next({gap:6,l:-3,wl:6,fl:6,role:'finish'});
    }}),

  // Alternating fins double as anchors for placing wool against their sides.
  obstacleCourse({id:'obs-2',name:'Canyon Weave',difficulty:'Intermediate',estimate:'2 min',par:32,timeLimit:180,
    hints:['Pass right, left, then right. Build off the walls.'],
    medals:[130,85,48],requires:['obs-1'],buildBounds:{x0:-7,x1:7,y0:-4,y1:5,z0:-30,z1:6},
    build:L=>{
      L.next({gap:18,l:-1,wl:6,fl:6,role:'finish'});
      for(const f of [3,9,15])L.wall({f,l:f===9?-1:-7,fl:1,wl:8,y0:-4,y1:8});
    }}),

  // A high sill and a low lintel make a level bridge impossible.
  obstacleCourse({id:'obs-3',name:'Summit Drop',difficulty:'Advanced',estimate:'2 min',par:37,timeLimit:180,
    hints:['Build up three blocks, then drop onto blue.','Stack back up three blocks to gold.'],
    medals:[150,95,55],requires:['obs-2'],buildBounds:{x0:-8,x1:8,y0:-5,y1:6,z0:-40,z1:6},
    build:L=>{
      L.next({gap:6,l:-5,wl:5,fl:4,y:3});
      L.next({gap:6,l:-3,wl:6,fl:5,role:'checkpoint'});
      L.next({gap:6,l:1,wl:5,fl:5,y:3,role:'finish'});
      L.wall({f:4,l:-8,fl:1,wl:16,y0:-5,y1:2});
      L.ceil({f:19,l:-8,fl:1,wl:16,y0:2,y1:9});
    }}),

  // Two narrow windows. Build low through the first and raise the bridge
  // in the open space after the checkpoint before entering the second.
  obstacleCourse({id:'obs-4',name:'Forge Locks',difficulty:'Expert',estimate:'3 min',par:40,timeLimit:210,
    hints:['Keep the bridge level through the left window.','Climb two blocks and thread the right window.'],
    medals:[180,110,60],requires:['obs-3'],buildBounds:{x0:-7,x1:7,y0:-4,y1:6,z0:-34,z1:6},
    build:L=>{
      L.next({gap:8,l:-4,wl:8,fl:4,role:'checkpoint'});
      L.next({gap:9,l:0,wl:5,fl:6,y:2,role:'finish'});
      for(const [f,x,y] of [[3,-3,0],[16,2,2]]){
        L.wall({f,l:-7,fl:2,wl:x+7,y0:-4,y1:9});
        L.wall({f,l:x+2,fl:2,wl:5-x,y0:-4,y1:9});
        L.wall({f,l:x,fl:2,wl:2,y0:-4,y1:y-1});
        L.ceil({f,l:x,fl:2,wl:2,y0:y+2,y1:9});
      }
    }})
];

export const OBSTACLE_COURSES=DEFINITIONS.map(normalizeCourse);
