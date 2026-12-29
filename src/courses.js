// The game's courses, in the named-property schema documented in course-builder.js.
// Steps are turtle-style: each platform is placed relative to the previous one (gap/rise/shift/width/length),
// starting from the default 6x6 start platform. Defaults: rise 0, shift 0, length by role (finish 6, checkpoint 4,
// ice 4, otherwise 2). Original positional tuples are still accepted by build() via src/course-legacy.js.
import {buildCourse,build,normalizeCourse,validateCourse,validateCourseSet} from './course-builder.js';
import {LIBRARY_DEFINITIONS} from './library-courses.js';
export {buildCourse,build,validateCourse,validateCourseSet};
export {fromLegacy} from './course-legacy.js';

// Mid-gap pillar (the original 'wall'): top 2 above the higher neighbouring platform, 6 thick.
const pillar=(lateral,length,width=1)=>({kind:'wall',anchor:'gap',lateral,length,width,height:6,topAbove:2});

const DEFINITIONS=[
  {id:'first', name:'First Steps', difficulty:'Beginner', category:'course', estimate:'1 min', medals:[45,30,20], requires:[],
   sections:[{id:'main', steps:[
    {gap:1, width:3},
    {gap:2, width:3},
    {gap:2, shift:2, width:2},
    {gap:2, rise:1, shift:-2, width:2},
    {gap:1, width:5, role:'checkpoint'},
    {gap:2, width:2},
    {gap:2, shift:2, width:2},
    {gap:2, rise:1, shift:-2, width:2},
    {gap:2, width:2},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'steps', name:'Staircase', difficulty:'Beginner', category:'course', estimate:'1 min', medals:[50,32,22], requires:['first'],
   sections:[{id:'main', steps:[
    {gap:1, rise:1, width:3},
    {gap:2, rise:1, width:3},
    {gap:2, rise:1, shift:1, width:3},
    {gap:2, shift:-1, width:3},
    {gap:2, rise:1, width:4, role:'checkpoint'},
    {gap:2, rise:1, width:3},
    {gap:2, rise:-1, width:2},
    {gap:2, rise:-1, shift:2, width:2},
    {gap:2, rise:1, shift:-2, width:2},
    {gap:2, rise:1, width:2},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'momentum', name:'Momentum', difficulty:'Intermediate', category:'course', estimate:'2 min', medals:[60,40,28], requires:['steps'],
   sections:[{id:'main', steps:[
    {gap:2, width:2},
    {gap:3, width:2},
    {gap:3, width:2},
    {gap:3, width:3, role:'checkpoint'},
    {gap:3, shift:2, width:2},
    {gap:3, shift:-2, width:2},
    {gap:2, rise:-1, width:2},
    {gap:2, rise:1, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2},
    {gap:3, width:2},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'slime', name:'Bounce House', difficulty:'Intermediate', category:'course', estimate:'2 min', medals:[60,40,28], requires:['momentum'],
   sections:[{id:'main', steps:[
    {gap:2, width:3},
    {gap:3, rise:-3, width:2, surface:'slime'},
    {gap:2, rise:2, width:3},
    {gap:3, rise:-2, shift:2, width:2, surface:'slime'},
    {gap:2, rise:1, shift:-2, width:3},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, rise:-3, width:2, surface:'slime'},
    {gap:2, rise:2, width:3},
    {gap:3, rise:-2, width:2, surface:'slime'},
    {gap:2, rise:1, width:3},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'neo', name:'Corner Clinic', difficulty:'Intermediate', category:'course', estimate:'2 min', medals:[90,60,40], requires:['slime'],
   sections:[{id:'main', steps:[
    {gap:2, width:3},
    {gap:2, shift:1, width:3, obstacles:[pillar(1,1)]},
    {gap:2, shift:-1, width:3, obstacles:[pillar(-1,1)]},
    {gap:2, shift:1, width:3, obstacles:[pillar(1,1)]},
    {gap:2, shift:-1, width:4, role:'checkpoint'},
    {gap:2, shift:2, width:3, obstacles:[pillar(1,1)]},
    {gap:2, shift:-2, width:3, obstacles:[pillar(-1,1)]},
    {gap:2, rise:1, shift:2, width:3, obstacles:[pillar(1,1)]},
    {gap:2, shift:-2, width:3, obstacles:[pillar(-1,1)]},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'ice', name:'Ice Rink', difficulty:'Intermediate', category:'course', estimate:'2 min', medals:[70,48,32], requires:['neo'],
   sections:[{id:'main', steps:[
    {gap:2, width:3},
    {gap:2, width:3, surface:'ice'},
    {gap:2, shift:1, width:3, surface:'ice'},
    {gap:2, shift:-1, width:3},
    {gap:2, width:4, role:'checkpoint'},
    {gap:2, width:3, surface:'ice'},
    {gap:2, shift:-2, width:3, surface:'ice'},
    {gap:2, width:3},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'narrow', name:'Tightrope', difficulty:'Advanced', category:'course', estimate:'2 min', medals:[90,60,40], requires:['ice'],
   sections:[{id:'main', steps:[
    {gap:2, width:1},
    {gap:3, width:1},
    {gap:2, shift:1, width:1},
    {gap:2, shift:-1, width:1},
    {gap:2, width:3, role:'checkpoint'},
    {gap:3, width:1},
    {gap:2, shift:-2, width:1},
    {gap:2, shift:2, width:1},
    {gap:2, rise:1, width:1},
    {gap:3, width:1},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'warrior', name:'Warrior Trial', difficulty:'Advanced', category:'course', estimate:'3 min', medals:[100,70,50], requires:['narrow'],
   sections:[{id:'main', steps:[
    {gap:2, width:2},
    {gap:3, shift:3, width:2},
    {gap:2, rise:1, shift:-3, width:2},
    {gap:3, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2},
    {gap:2, rise:1, shift:2, width:2},
    {gap:3, shift:-2, width:2},
    {gap:3, rise:-2, width:2, surface:'slime'},
    {gap:2, rise:1, width:3},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:1},
    {gap:2, rise:1, shift:2, width:2},
    {gap:3, shift:-2, width:2},
    {gap:2, rise:1, width:1},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'marathon', name:'Marathon', difficulty:'Expert', category:'course', estimate:'5 min', medals:[220,160,115], requires:['warrior'],
   sections:[{id:'main', steps:[
    {gap:2, width:2},
    {gap:3, width:2},
    {gap:3, shift:2, width:2},
    {gap:3, shift:-2, width:2},
    {gap:2, rise:1, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:2, shift:1, width:3, obstacles:[pillar(1,1)]},
    {gap:2, shift:-1, width:3, obstacles:[pillar(-1,1)]},
    {gap:3, rise:-2, width:2, surface:'slime'},
    {gap:2, rise:1, width:3},
    {gap:3, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, shift:2, width:2},
    {gap:3, shift:-2, width:2},
    {gap:2, rise:1, width:2},
    {gap:3, width:2},
    {gap:2, rise:1, shift:2, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, shift:-2, width:1},
    {gap:3, width:1},
    {gap:2, rise:-1, width:1},
    {gap:3, width:1},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'frostbite', name:'Frostbite', difficulty:'Expert', category:'course', estimate:'3 min', medals:[130,90,60], requires:['marathon'],
   sections:[{id:'main', steps:[
    {gap:2, width:2},
    {gap:3, width:3, surface:'ice'},
    {gap:3, shift:2, width:2, surface:'ice'},
    {gap:3, shift:-2, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2, surface:'ice'},
    {gap:2, shift:1, width:2},
    {gap:3, shift:-1, width:2, surface:'ice'},
    {gap:2, rise:1, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:1, surface:'ice'},
    {gap:2, width:2},
    {gap:3, rise:-1, shift:2, width:2, surface:'ice'},
    {gap:2, shift:-2, width:2},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'vertigo', name:'Vertigo', difficulty:'Expert', category:'course', estimate:'3 min', medals:[130,90,60], requires:['frostbite'],
   sections:[{id:'main', steps:[
    {gap:2, width:2},
    {gap:3, rise:-3, width:2, surface:'slime'},
    {gap:2, rise:2, width:2},
    {gap:3, rise:-4, shift:2, width:2, surface:'slime'},
    {gap:2, rise:2, shift:-2, width:2},
    {gap:2, rise:1, width:4, role:'checkpoint'},
    {gap:3, rise:-3, width:2, surface:'slime'},
    {gap:2, rise:1, shift:1, width:2},
    {gap:2, rise:1, shift:-1, width:2},
    {gap:3, rise:-2, width:4, role:'checkpoint'},
    {gap:3, rise:-3, width:2, surface:'slime'},
    {gap:2, rise:2, width:2},
    {gap:2, rise:1, width:2},
    {gap:3, width:2},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'gauntlet', name:'The Gauntlet', difficulty:'Master', category:'course', estimate:'4 min', medals:[175,120,82], requires:['vertigo'],
   sections:[{id:'main', steps:[
    {gap:2, width:2},
    {gap:3, shift:2, width:3, obstacles:[pillar(1,1)]},
    {gap:2, rise:1, shift:-2, width:2},
    {gap:3, width:2},
    {gap:3, rise:-3, width:2, surface:'slime'},
    {gap:2, rise:2, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2, surface:'ice'},
    {gap:3, shift:1, width:2},
    {gap:2, shift:-1, width:2, obstacles:[pillar(-1,1)]},
    {gap:3, width:1},
    {gap:2, rise:1, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2, obstacles:[pillar(1,1)]},
    {gap:3, rise:-2, width:2, surface:'slime'},
    {gap:2, rise:1, width:2},
    {gap:2, rise:1, shift:2, width:2},
    {gap:3, shift:-2, width:2},
    {gap:2, width:2},
    {gap:2, width:6, role:'finish'}
   ]}]},
  {id:'apex', name:'Apex Trial', difficulty:'Master', category:'course', estimate:'5 min', medals:[210,145,95], requires:['gauntlet'],
   sections:[{id:'main', steps:[
    {gap:2, width:2},
    {gap:3, width:2},
    {gap:3, shift:2, width:2, surface:'ice'},
    {gap:3, shift:-2, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2},
    {gap:2, rise:1, width:2},
    {gap:3, shift:1, width:1},
    {gap:2, shift:-1, width:1},
    {gap:3, rise:-3, width:2, surface:'slime'},
    {gap:2, rise:2, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2, surface:'ice'},
    {gap:3, shift:2, width:1, surface:'ice'},
    {gap:3, shift:-2, width:2},
    {gap:2, width:4, role:'checkpoint'},
    {gap:3, width:2, obstacles:[pillar(1,1)]},
    {gap:2, rise:1, shift:-1, width:2},
    {gap:3, width:1},
    {gap:3, width:1},
    {gap:2, rise:1, width:2},
    {gap:2, rise:1, shift:2, width:2},
    {gap:3, shift:-2, width:2},
    {gap:2, width:6, role:'finish'}
   ]}]}
];

export const COURSES=DEFINITIONS.map(normalizeCourse);

// Block-grid training library (15 courses, 3 tiers). Separate from COURSES so campaign ids and geometry are untouched.
export const LIBRARY_COURSES=LIBRARY_DEFINITIONS.map(normalizeCourse);
export const ALL_COURSES=[...COURSES,...LIBRARY_COURSES];

// The main campaign owns its layouts. Classic Remix still samples the original definitions above.
// World-space landings let a line double back. Indices include the automatic start at 0.
// The orange landing is appended after the finish so it never counts as a checkpoint.
const stepAt=(x,y,z,width=3,depth=width,surface='stone')=>({x,y,z,width,depth,surface});

// Dev comparison only. The regular line stays in traversal order for respawn and progress.
const ledge=(id,x,y,z,w,d,height=1,extra={})=>({id,...stepAt(x,y,z,w,d),height,...extra});
export const ROOFTOP=normalizeCourse({
  id:'pilot-rooftop',name:'Rooftop Escape',difficulty:'Beginner',estimate:'1 min',
  objective:'Climb left of the column. Take the blue awnings or jump from the edge of the orange sill.',
  medals:[60,40,28],shortcut:{from:4,to:7,finish:12},
  sections:[{id:'courtyard',platforms:[
    ledge('ramp',0,.5,-5,6,4,.5),
    ledge('low-wall',-2,.5,-8.5,2,3,3),
    ledge('landing',1,1,-14,5,4,3),
    ledge('balcony',1,7,-20,4,4,9,{role:'checkpoint'}),
    ledge('awning-west',4,7,-25,4,4,.5,{color:0x64bad1}),
    ledge('awning-east',10,7,-25,4,4,.5,{color:0x64bad1}),
    ledge('roof',12,7,-20,4,4,9),
    ledge('ridge',12,7,-14,3,5,9),
    ledge('chimney',9,8,-9,3,3,10),
    ledge('parapet',5,8,-5,3,4,10),
    ledge('canopy',1,8,0,6,6,.5),
    ledge('terrace',-6,5,-4,5,5,7,{role:'finish'}),
    ledge('cut',6,7,-19.25,1,1,.5,{color:0xff852e}),
    ledge('recovery',6.5,4,-18.5,7,3,1)
  ],statics:[
    {kind:'wall',x:1,y:7.5,z:-5,width:3,depth:2,height:7},
    {kind:'wall',x:1,y:7,z:-17,width:4,depth:2,height:9},
    {kind:'wall',x:6.5,y:6.5,z:-21,width:2,depth:2,height:8.5},
    // Extend the corner at jump height, leaving the recovery shelf clear below.
    {kind:'wall',x:6,y:10,z:-20.875,width:1,depth:2.25,height:3.5},
    {kind:'wall',x:7,y:10,z:-21,width:1,depth:2,height:3.5}
  ],volumes:[
    {id:'ascent',kind:'ladder',x:1,y:7,z:-15.5,width:1,depth:1,height:6,facing:'S'},
    {id:'return',kind:'ladder',x:3.5,y:7,z:-19,width:1,depth:1,height:3,facing:'E'}
  ]}]
});
// Main-route targets in seconds, [bronze, silver, gold]. Allow more recovery
// time in early chapters and extra aiming time for manual interactions.
function circuit(id,name,difficulty,objective,medals,main,checkpoint,from,to,cut,statics=[]){
  const platforms=main.map((p,i)=>({...p,id:'landing-'+(i+1),role:i===main.length-1?'finish':i+1===checkpoint?'checkpoint':'normal'}));
  platforms.push({...cut,id:'cut',color:0xff852e});
  const decor=[];
  for(let i=0;i<main.length-1;i++){
    const p=main[i],q=main[i+1],dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
    if(Math.min(p.width,p.depth)<2)continue;
    // At forks the two arrows start apart, leaving the centre of the landing clear.
    if(i+1===from){
      for(const [target,color] of [[q,'#fff6c2'],[cut,'#ff852e']]){
        const x=target.x-p.x,z=target.z-p.z,len=Math.hypot(x,z);
        const point=t=>({x:p.x+x*t/len,y:p.y+.12,z:p.z+z*t/len});
        decor.push({kind:'arrow',from:point(.34),to:point(1.22),color});
      }
      continue;
    }
    if(id==='switchback'&&![2,4,5,7,8,11,12,13,16,17].includes(i+1))continue;
    // Keep the pier clear of markers except at the fork and changes of direction.
    if(id==='quay-v2'&&![3,5,6,8,9,12,13].includes(i+1))continue;
    if(id==='spillway'&&![4,5,8,10,12,13,17].includes(i+1))continue;
    if(id==='bell'&&![1,3,4,6,8,9,11,12].includes(i+1))continue;
    if(id==='freight'&&![2,3,5,7,9,10,13].includes(i+1))continue;
    const point=k=>({x:p.x+k*dx/d,y:p.y+.12,z:p.z+k*dz/d});
    decor.push({kind:'arrow',from:point(-.55),to:point(.65),color:'#fff6c2'});
  }
  if(id==='switchback'){
    // Mark the fork and the ends of the narrow traverses.
    for(const [x,y,z,dx,dz] of [[-7.8,6,2.14,-.9,-.4],[6.4,10,-5.86,.86,-.46],[-3.84,13,-14,-1,.35]])
      decor.push({kind:'arrow',from:{x,y:y+.1,z},to:{x:x+dx,y:y+.1,z:z+dz},color:'#fff6c2'});
  }

  return normalizeCourse({id:'route-'+id,name,difficulty,objective,estimate:Math.ceil(medals[0]/60)+' min',
    boardId:'route-'+id+'-v5',
    medals,shortcut:{from,to,finish:main.length},
    sections:[{id:'main',platforms,statics,decor}]});
}

// A single line uses landing order for progress, including when it turns back over spawn.
// The checkpoint faces the next platform. Keep every landing ahead of the solid scenery.
const block=(x,y,z,width,depth,height)=>({kind:'block',x,y,z,width,depth,height});
const lintel=(x,base,z,width,depth,clearance=2)=>({...block(x,base+clearance+.5,z,width,depth,.5),kind:'ceiling'});
const ladder=(x,y,z,height,facing='S')=>({kind:'ladder',x,y,z,height,width:1,depth:1,facing});
const plinth=(x,y,z,w,d=w)=>({...stepAt(x,y,z,w,d),height:y+4});
const ice=(x,y,z)=>stepAt(x,y,z,1,1,'ice');
const bounce=(x,y,z,w=5)=>stepAt(x,y,z,w,w,'slime');
function stage(id,name,difficulty,objective,medals,checkpoint,line,statics=[],rungs=[],interactives=[]){
  const platforms=line.map((p,i)=>({...p,role:i===line.length-1?'finish':i+1===checkpoint?'checkpoint':'normal'}));
  const volumes=rungs.map((v,i)=>({...v,id:'ladder-'+i}));
  // Mark changes of direction at the takeoff, leaving straight runs clear.
  const decor=[];
  for(let i=0;i<line.length-1;i++){
    if(id==='wire')break; // Long beams turn at the ends, not their centres.
    if(line[i].surface==='ice')continue; // Keep the small landing faces clear.
    if((id==='thaw'&&(i===8||i===10))||(id==='beacon'&&i===8)||(id==='delta'&&i===5))continue;
    const a=line[i-1]||{x:0,z:0},p=line[i],q=line[i+1];
    const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z);
    if(!d||p.surface==='slime'||(p.x-a.x)*x+(p.z-a.z)*z>.85*d*Math.hypot(p.x-a.x,p.z-a.z))continue;
    const scale=Math.min(p.width,p.depth)<1.2 ? .74 : 1;
    const point=t=>({x:p.x+x*t*scale/d,y:p.y+.1,z:p.z+z*t*scale/d});
    decor.push({kind:'arrow',from:point(-.35),to:point(.55),color:'#fff6c2'});
  }
  if(id==='wire'){
    for(const [x,y,z,dx,dz] of [[0,0,-9.5,1,0],[8,0,-9.5,0,-1],[8,6,-24,1,0],
      [17,6,-24,.8,.6],[21,6,-22,1,0],[30,6,-22,0,.74],[30,0,-17.5,-.55,.83],[27,-1,-6.3,-.7,.7],[19,1,-3,-.5,.87]])
      decor.push({kind:'arrow',from:{x:x-dx*.4,y:y+.1,z:z-dz*.4},to:{x:x+dx*.6,y:y+.1,z:z+dz*.6},color:'#fff6c2'});
  }
  if(id==='beacon'||id==='spire'||id==='delta'||id==='skate'){
    // Mark the actual exit of long beams, where centre-to-centre arrows can point into air.
    const ends={
      beacon:[[-5.8,6,-25,-1,-.66]],
      spire:[[.2,9,-11,1.35,0],[-1,17,-16.6,0,-1.15]],
      delta:[[6,0,-31.2,-1.1,0]],
      skate:[[8.2,0,-32.5,1.25,0]]
    };
    for(const [x,y,z,dx,dz] of ends[id])
      decor.push({kind:'arrow',from:{x,y:y+.1,z},to:{x:x+dx,y:y+.1,z:z+dz},color:'#fff6c2'});
  }
  if(id==='thaw'){
    // Launch along the wall before turning around each blind corner.
    for(const [x,y,z,dx,dz] of [[19.5,2,-28,1.35,0],[22.75,3,-22.55,0,1.35]])
      decor.push({kind:'arrow',from:{x,y:y+.1,z},to:{x:x+dx,y:y+.1,z:z+dz},color:'#ffbb52'});
  }
  if(id==='summit'){
    // Mark the sideways rebound and the two late launches on the upper ridge.
    for(const [x,y,z,dx,dz] of [[-5,2,-25,0,1.6],[8,15,-4.88,1.2,-.3],[3.37,17,-15.43,-.74,-.14]])
      decor.push({kind:'arrow',from:{x,y:y+.1,z},to:{x:x+dx,y:y+.1,z:z+dz},color:'#ffb243'});
  }
  if(id==='relay'){
    // Show the exit direction on the pad while the player can still steer.
    for(const [x,y,z,dx,dz,color] of [[15,4,-8.5,-1,0,'#b6faff'],[10,9,2,0,1,'#ffcc54'],[10,-3,9.5,0,1,'#ffcc54']])
      decor.push({kind:'arrow',from:{x:x-dx*.8,y:y+.12,z:z-dz*.8},to:{x:x+dx*.8,y:y+.12,z:z+dz*.8},color});
  }
  if(id==='drift'){
    // Show the turn before reaching the corner and flag the two offset launches.
    for(const [x,y,z,dx,dz] of [[1.6,0,-8.1,-.2,-.8],[21.8,1,-19.35,.4,.7],[24,1,-15.9,0,.8],[31.16,2,3.65,-.32,.7],[11.65,1,15.5,-.8,-.2]])
      decor.push({kind:'arrow',from:{x,y:y+.1,z},to:{x:x+dx,y:y+.1,z:z+dz},color:'#fff6c2'});
  }
  if(id==='pinch'){
    // Point through each gap, including the diagonal that the bend markers miss.
    for(const [x,y,z,dx,dz] of [[0,0,-7,0,-1.6],[-10,1,-18,-2.4,-1.2],[-22,4,-8,0,1.6]])
      decor.push({kind:'arrow',from:{x,y:y+.1,z},to:{x:x+dx,y:y+.1,z:z+dz},color:'#fff6c2'});
  }
  if(id==='spring'){
    // Mark the exits on the facing walls so the turn is visible before the drop.
    for(const [x,y,z,side] of [[0,0,-9.4,1],[10,-4,-19.4,-1]])
      decor.push({kind:'arrow',from:{x:x-side,y:y+.8,z},to:{x:x+side,y:y+.8,z},color:'#89ffca'});
  }

  return normalizeCourse({id:'route-city-'+id,name,difficulty,objective,estimate:Math.ceil(medals[0]/60)+' min',
    medals,finishStep:line.length,
    ...(id==='spring'?{start:{width:2.5}}:{}),
    boardId:'route-city-'+id+'-v5',
    sections:[{id:'main',platforms,statics,volumes,interactives,decor}]});
}

// Original Fire Escape remains available in the dev comparison.
export const FIRE_ESCAPE=normalizeCourse({id:'route-lift',name:'Fire Escape',difficulty:'Beginner',estimate:'1 min',
  objective:'Climb the ladder, then step down the outside ledges.',medals:[30,21,15],sections:[{id:'main',
    platforms:[stepAt(0,0,-5,5,4),{...stepAt(0,7,-11.5,5),role:'checkpoint'},stepAt(2,6,-17,3,4),
      stepAt(4,4,-22,3,4),stepAt(2,2,-27,3,4),{...stepAt(0,0,-33,6),role:'finish'}],
    statics:[{...block(0,7,-8,5,2,7),kind:'wall'}],volumes:[{...ladder(0,7,-6.5,7),id:'rungs-0'}]}]});

export const MAIN_ROUTES=[
  // Find your feet
  circuit('quay-v2','Dockside Dash','Beginner','Hop across the boats. Follow the cargo pier to the ship or risk the orange crate. Cross the gangplank to the harbour gate.',[44,27,18],[
    stepAt(0,0,-7,4,5),stepAt(-2,0,-12,4,3),stepAt(0,0,-17,4),
    stepAt(5,0,-18,3,4),stepAt(9,1,-21,4),stepAt(10,2,-25,3,4),stepAt(6,3,-29,3.5,3),
    stepAt(0,1,-29,5,6),stepAt(0,1,-35,2,6),
    stepAt(-4,1,-40,4),stepAt(-9,2,-40,3),stepAt(-14,2,-39,4,2.5),
    stepAt(-18,1,-42,4),stepAt(-18,1,-49,6,6)
  ],8,3,8,stepAt(-1.5,0,-23,1)),
  stage('beacon','Beacon Walk','Beginner','Climb the ladder, follow the right balcony and jump up to the lantern room. Cross inside, then drop onto the pier.',[46,29,19],6,[
    plinth(0,0,-6,5,6),plinth(0,6,-13,5,4),stepAt(5,6,-13,5,3),
    stepAt(10,6,-15,3,3),stepAt(10,7,-20,3,4),stepAt(5.5,8,-20,5,4),
    stepAt(0,8,-20,6,4),stepAt(-5,8,-20,4,4),stepAt(-6,6,-25,3,4),
    stepAt(-11,4,-29,3,4),stepAt(-17,1,-29,3,4),plinth(-20,0,-24,5)
  ],[block(0,6,-10,5,2,10),block(0,13,-16.5,6,3,17),block(0,13,-23.5,6,3,17),
     block(0,7,-20,6,4,11),lintel(0,8,-20,6,4,3.2)],[ladder(0,6,-8.5,6)]),
  stage('spring','Spring Well','Beginner','Sprint off each rim without jumping. Steer right as you fall, then left at the second well. Release sneak to bounce.',[28,16,10.5],3,[
    bounce(0,-10,-6.5,6),stepAt(5.5,-4,-6.75,3.5,2.5),stepAt(10,-4,-10,4),
    bounce(10,-13,-16.5,6),stepAt(4.5,-9,-16.5,3.5,3.5),stepAt(.5,-8,-20,2.5),stepAt(-4,-7,-17.5,4)
  ],[block(0,5,-10,6,1,20),block(10,5,-20,6,1,20),block(3.5,5,-12,9,1,23),
    // The low sides force a drop below landing height before the player can turn out.
    block(1.75,5,3,.25,14,15),block(1.75,5,-6.75,.25,5.5,7.75),block(7.5,5,-16,.25,7,12.75)]),
  stage('delta','River Delta','Beginner','Skip across the stones. Follow the fallen tree around the bend, then climb past the waterfall to the high bank.',[42,26,17.5],5,[
    stepAt(-1,0,-6,3),stepAt(2,0,-10,3),stepAt(6,1,-13,3),stepAt(8,0,-18,3),
    plinth(6,0,-23,5,4),stepAt(6,0,-27.75,1.5,5.5),stepAt(3.75,0,-31.25,6,1.5),
    stepAt(-2,-1,-32,3),stepAt(-7,0,-29,3),stepAt(-12,1,-29,4),
    stepAt(-16,2,-33,3),stepAt(-17,3,-38,4),stepAt(-13,3,-43,3),plinth(-7,2,-43,5)
  ]),

  // Change of pace
  stage('tunnel','Express Tunnel','Intermediate','Sprint under the beams. Jump at the yellow edges, turn left onto the train and jump right to the station.',[33,22,15.5],3,[
    stepAt(0,0,-8,3,10),stepAt(0,0,-18,4),stepAt(-5,0,-19,4),
    stepAt(-11,0,-19,8,3),stepAt(-20,0,-18.5,4),stepAt(-23,1,-15,3),
    stepAt(-23,1,-9,3,6),stepAt(-23,2,0,3,7),stepAt(-23,1,10,3,7),
    stepAt(-29,1,13,5,7)
  ],[lintel(0,0,-7,3,8),block(2,3,-7,1,8,4),block(-2,3,-7,1,8,4),
    lintel(-8.5,0,-19,3,3,2.5),lintel(-12,0,-19,2,3),block(-10,3,-21,6,1,4),
    block(-10,3,-17,6,1,4),lintel(-23,1,-9.5,5,3),lintel(-23,2,-1,5,4,2.5),
    block(-24,3,-10,1,2,2),block(-22,4,0,1,2,2),block(-24,3,8,1,2,2)]),
  circuit('bell','Bell Tower','Intermediate','Climb the steps or risk the orange ledge. Turn through the arch at the checkpoint, then cross the beam beneath the bell.',[34,23,16.5],[
    stepAt(-.5,1,-6.5,4),stepAt(-5,2,-6),stepAt(-9,2,-9),stepAt(-9,2,-14),stepAt(-5,3,-17.5),
    stepAt(0,3,-18.5,4),stepAt(1,4,-12,3,6),stepAt(2,5,-5.5,3.5),
    stepAt(7,6,-4,2.5),stepAt(11,7,-7,2.5),stepAt(11,8,-12,2,3),stepAt(7,9,-14,3,2),
    stepAt(1,9,-12,9,1.5),stepAt(-7.5,10,-12,4)
  ],6,1,5,stepAt(-3.5,2,-12,2,3),[
    block(-1.25,8,-12,1.5,6,13),block(3.25,8,-12,1.5,6,13),
    block(1,3,-12,3,6,8),block(1,8,-12,3,6,1)
  ]),
  stage('duct','Vent Crawl','Intermediate','Sneak right through the vent. Stand on the striped edge to jump. Duck once more, then sprint across the exposed ducts to the rooftops.',[46,31,22],4,[
    stepAt(0,0,-5,3,4),stepAt(2.75,0,-5.5,2.5,3),stepAt(6,0,-5.5,4,3),
    plinth(11.5,0,-5.5,4),stepAt(11.5,0,-9,3,3),stepAt(11.5,0,-12.5,3,4),
    stepAt(11.5,0,-19,2,6),stepAt(15,0,-23,5,2),stepAt(20.5,1,-23,4),
    stepAt(23.5,2,-27,3),stepAt(20,2,-32,4),plinth(13,2,-32,6)
  ],[lintel(11.5,0,-19.5,2,1.5,2),block(20.5,5,-27.5,2,3,8),
    lintel(0,0,-5,3,4,1.5),lintel(2.75,0,-5.5,2.5,3,1.5),lintel(11.5,0,-9,3,3,1.5),
    block(-2,3,-5,1,4,4),block(1.25,3,-7.5,5.5,1,4),block(3.25,3,-3.5,3.5,1,4),block(9.5,3,-9,1,3,4),block(13.5,3,-9,1,3,4)]),
  stage('corner','Window Walk','Intermediate','Line up on the right sill. After the checkpoint, jump left to the high window and swing around the rooftop chimney.',[26,17,11.5],4,[
    stepAt(0,0,-6,2,6),stepAt(.5,0,-11.5,2,3),stepAt(4,1,-15,3),plinth(9,1,-15,4),
    stepAt(15.5,2,-17,5,2),stepAt(20.5,2,-17.5,3,2),stepAt(24,2,-21.5,3),
    plinth(24,3,-26,4),stepAt(19,3,-28.5,2,3),plinth(15,4,-32,4)
  ],[block(-.5,3,-9.5,2,1,4),block(-2,4,-9.5,1,1,5),block(3,4,-9.5,1,1,5),
    block(1.5,4,-9.5,2,1,.5),block(18.5,5,-16.5,1,2,5),block(18.5,6,-15,1,1,6),
    block(18.5,6,-20,1,1,6),block(18.5,6,-18.5,1,2,.5),block(21.5,7,-30,2,3,7),
    block(18.5,7,-31.5,2,2,7),
    {...block(1.5,0,-9.5,2,1,1),id:'first-sill'},
    {...block(18.5,2,-18.5,1,2,1),id:'second-sill'}]),

  // Around the bend
  stage('wire','Crane Operator','Advanced','Climb the mast. Jump right around the winch and clear the broken jib. Run off the tip onto the load. Jump to the thin rail.',[40,28,20.5],5,[
    stepAt(0,0,-6,1,6),stepAt(4,0,-9.5,9,1),stepAt(8,0,-12,1,4),stepAt(8,0,-18,3,4),
    stepAt(8,6,-24,4),stepAt(14,6,-24,8,1),stepAt(20.5,6,-22,3,1),
    stepAt(28,6,-22,6,1),stepAt(30,0,-17.5,3),stepAt(27,-1,-12.5,2),
    stepAt(27,-1,-7.5,1,4),stepAt(24,0,-3,2),stepAt(19,1,-3,3,2),stepAt(16,1,2,4)
  ],[block(8,6,-21,4,2,11),block(20.5,9,-24,3,2,4)],[ladder(8,6,-19.5,6)]),
  circuit('spillway','Spillway','Advanced','Hop down the frozen spillway. Take the outer bend or aim for the orange post. Follow the ice pillars through the last gate.',[43,30,21.5],[
    ice(0,0,-5),ice(1.5,0,-8.75),ice(2,-1,-13),stepAt(1,-1,-17,5),stepAt(7,-1,-18,4),
    ice(11,-1,-19),ice(13,-1,-22.5),stepAt(13,-2,-27,5),
    stepAt(19,-2,-27,3),stepAt(23,-1,-31,4),stepAt(23,-1,-36,3),stepAt(19,-2,-40,3),
    stepAt(13,-2,-40,5),ice(8,-2,-40),ice(4.5,-2,-41.75),ice(.5,-3,-43),stepAt(-5,-3,-42,5),
    ice(-5,-3,-47),ice(-5,-3,-51),ice(-5,-3,-55),stepAt(-5,-4,-62,6)
  ],13,8,13,stepAt(14.5,-2,-33.5,1)),
  stage('pinch','Needle Thread','Advanced','Jump straight through the first slit. Angle right through the second. Cross the narrow zigzag, then sprint through the low arch and turn left on landing.',[33,23,16.5],5,[
    stepAt(0,0,-6,3,6),stepAt(0,0,-13,2,3),stepAt(-4,1,-17,3),
    stepAt(-10,1,-18,6,3),plinth(-17,2,-21.5,4),stepAt(-21.65,2,-22.25,1.75,2),
    stepAt(-24.75,3,-18.75,2,1.75),stepAt(-22,4,-14,1.5,2.5),stepAt(-22,4,-7,2,6),
    stepAt(-22,0,0,2,3),stepAt(-18.5,1,3.75,1.5,2),stepAt(-14,2,2.25,2,1.5),stepAt(-9,2,6,4)
  ],[block(-2,5,-10,3,1,9),block(2,5,-10,3,1,9),
     block(-14,6,-22.25,.5,3,10),block(-14,6,-17.75,.5,3,10),
     block(-24,9,-3.5,3,1,13),block(-20,9,-3.5,3,1,13),lintel(-22,4,-4.5,1,3)]),
  stage('vault','The Vault','Advanced','Sneak under the shutter. Close the floor panels, zigzag up the gold stacks and climb out. Cross the hatch and sprint under the final beam.',[52,36,26],6,[
    stepAt(0,0,-6,3,6),plinth(0,0,-15,5,4),
    {...plinth(4,1,-19.15,2.5,2.5),color:0xffbf38},{...plinth(8.6,1,-16.5,2.75,2),color:0xffbf38},
    {...plinth(12,2,-22,4),color:0xffbf38},
    plinth(12,8,-28,4),stepAt(6.5,8,-29.5,3,1.75),stepAt(2,9,-26.5,2,3),
    stepAt(2,9,-20.5,2,3),stepAt(-3,9,-19,3,2),stepAt(-7,8,-16,2),
    stepAt(-7,9,-10,3,6),stepAt(-5,9,-2,4)
  ],[lintel(0,0,-5.5,3,3,1.5),lintel(0,0,-11,3,4),block(12,8,-25,4,2,12),
    lintel(2,9,-23.5,2,3),lintel(-7,9,-10.25,3,1.5),block(-4,12,-15.5,2,3,5)],
    [ladder(12,8,-23.5,6)],
    Array.from({length:7},(_,i)=>({kind:'trapdoor',id:'gate-'+i,state:'open',
      ...(i<4?{x:0,y:0,z:-9.5-i,hinge:'N'}:{x:2,y:9,z:i-28.5,hinge:'S'})}))),

  // Under pressure
  circuit('freight','Freight Yard','Expert','Race over the roofs or cut left via the orange crate. Pass under the signal before jumping up. Drop onto slime, steer right and sneak through the boxcar.',[40,29,22],[
    stepAt(0,0,-8,3,10),stepAt(0,0,-18,4),stepAt(0,1,-24,3,4),stepAt(-4.5,2,-28,6,3),
    stepAt(-12.5,2,-28,5,3),stepAt(-14,1,-23.5,2),stepAt(-13,0,-18,4.5,4),
    stepAt(-19,0,-18.75,5,2.5),stepAt(-25,1,-18,4),bounce(-25,-7,-11),
    stepAt(-31,-4,-11,4),stepAt(-31,-4,-6,3,6),stepAt(-31,-4,1,3,4),
    stepAt(-26,-3,2.5,2.5,2),stepAt(-20,-3,4,5,4)
  ],7,2,7,stepAt(-6.5,0,-17.5,1,1),[
    lintel(0,0,-7,3,6),lintel(-4.5,2,-28,1,3),lintel(-19,0,-18.75,1.25,2.5),lintel(-31,-4,-7,3,2.5,1.5),block(-28,4,-14.5,2,1,14),
    block(-16,5,-21.5,2,3,15),block(-21.5,5,-14,2,3,15),
    block(-32.75,-1,-6,.5,6,8),block(-29.25,-1,-6,.5,6,8)
  ]),
  stage('skate','Ice Slalom','Expert','Jump between ice posts past the flags. Reset your speed on the stone turn and follow the second slalom to the gold post.',[34,24,17.5],7,[
    ice(1,0,-5),ice(2,1,-8.5),ice(-.25,1,-12.25),ice(-2.75,0,-16),
    ice(-1,1,-19.5),ice(1.75,1,-23),plinth(3,0,-31,14,8),
    ice(12,0,-32.5),ice(16,0,-32.5),ice(19.25,1,-30.75),ice(23,1,-28.5),
    ice(26.5,0,-30.5),ice(30,0,-32.5),ice(34,1,-33.5),ice(38.75,0,-31.75),
    ice(43.5,0,-33),stepAt(50,0,-32,6)
  ],[block(-1.75,3,-8,4.5,1,3),block(1.25,3,-17,5.5,1,3),block(-1.5,3,-23,5,1,3),
     block(14,3,-29.5,1,4,3),block(23,3,-32.25,1,4.5,3),block(29,3,-29.25,1,3.5,3)]),
  stage('relay','Relay Tower','Expert','Climb to the blue beacon. Drop onto slime and steer right. Run straight off the next roof, bounce through the gold frame, then climb the transmitter and skirt its right side.',[49,35,26.5],5,[
    plinth(0,0,-6,4,6),plinth(0,5,-13,4),stepAt(4.5,6,-16.5,1.75,3),stepAt(10,6,-15,4),
    stepAt(15,12,-15,4),bounce(15,4,-8.5),stepAt(9,7,-7.5,3.5,3),
    stepAt(6.5,8,-3,2.5,1.5),stepAt(10,9,2,4),bounce(10,-3,9.5),stepAt(10,2,15,4),
    stepAt(14.5,3,14.25,2,1.5),stepAt(19,3,17,4),stepAt(24,9,17,4),
    stepAt(25.5,9,11,1.5,3),stepAt(29,10,10,4)
  ],[block(0,5,-10,4,2,9),block(12.5,12,-15,1,4,16),block(9.75,15,-11.75,7.5,1,19),
    block(8,7,12.5,1,.75,15),block(12,7,12.5,1,.75,15),block(10,7,12.5,3,.75,1),
    block(21.5,9,17,1,4,13),block(23,12,13.75,2,1,7)],
    [ladder(0,5,-8.5,5),ladder(11.5,12,-15,6,'W'),ladder(20.5,9,17,6,'W')]),
  stage('drift','Drift Landing','Expert','Carve an S across the ice. Circle the beacon and drift down to the last two ice posts.',[39,27,20.5],7,[
    ice(-1,0,-5),ice(1.5,0,-8.5),ice(1,0,-12.5),ice(2.75,0,-16.75),stepAt(4,0,-22,2.5,3),
    stepAt(9,1,-22,2.5,2),plinth(13.25,1,-19,3.5,4),
    ice(18,1,-19),ice(22,1,-19),ice(24,1,-15.5),ice(24.5,1,-11.5),stepAt(26,1,-6,2.5),
    stepAt(31,2,-5,2.5,2),ice(32.5,2,0),ice(31,2,4),ice(28.5,1,8),ice(28,1,12.5),
    stepAt(25,0,16,2),stepAt(20.5,1,16,2.5,2),ice(16,1,16),ice(11.25,1,15.5),stepAt(5.25,2,14,4)
  ],[block(21,5,-15.5,2,4,12)]),

  // Summit
  stage('thaw','Breakwater','Master','Follow the striped posts through the right side of the sea wall. Climb the ladder, swing wide around the lighthouse, then drop to the lifeboat.',[35,26,20.5],7,[
    stepAt(0,0,-6,3),stepAt(-3.25,-3,-11,1),stepAt(-.5,-5,-15.5,1),stepAt(4,-6,-14.25,1),
    stepAt(8,-6,-15,4),stepAt(8,-6,-22,3,4),plinth(8,2,-28,4),
    stepAt(13,2,-28,2),stepAt(18.5,2,-28,5,1),stepAt(22.75,2,-26,1.5,3),
    stepAt(22.75,3,-22,1.5,2),stepAt(19,3,-20.75,3,1.5),
    stepAt(17,0,-15.5,1),stepAt(22,-2,-12.25,1),stepAt(27,-4,-12,4,3),stepAt(31,-3,-9,4)
  ],[block(8,2,-25,3,2,12),block(3,3,-9,1,5,13),
    block(5,3,-18.5,3,2,13),block(11,3,-18.5,3,2,13),block(8,3,-18.5,3,2,5.75),block(7,-2.75,-18.5,1,2,7.25),
    block(19,11,-24.5,6,6,21)],[ladder(8,2,-23.5,8)]),
  stage('spire','Clockwork','Master','Climb the gear teeth. Cross the beam inside the clock, then scale the counterweights. Turn at the brass hub and follow the long hand to twelve.',[32,24,18.5],7,[
    stepAt(0,1,-6,2),stepAt(3.5,2,-8.5,1.5,2),stepAt(4.5,3,-12.5,1),stepAt(1,4,-15.5,3,1.5),
    stepAt(-4,5,-16,1),stepAt(-7.75,6,-13,2),stepAt(-9.5,7,-8,4),
    stepAt(-10.5,8,-11.5,2.75,2),stepAt(-2.375,9,-11,8.75,1.25),stepAt(5,10,-11,2),
    stepAt(6,10,-6.25,1.5),stepAt(2,11,-4.25,2,1.25),stepAt(-2.75,12,-5.75,1.5,2.5),
    stepAt(-7,13,-7.5,1.5,2.5),stepAt(-8,14,-11.5,2),
    stepAt(-4.5,15,-11,5,1),stepAt(-1,16,-11,2),stepAt(-1,17,-15,1,6),stepAt(-1,18,-22,4)
  ],[block(-2,6.5,-11,5,5,10.5),block(-2,12.5,-9.25,5,1.5,6),
    block(-2,12.5,-12.75,5,1.5,6),block(-2,13.5,-11,5,5,1)]),
  circuit('switchback','Switchback','Master','Climb the outer ridge or cut right via the orange ledge. Reverse at the flags and clear the broken bridge to the summit.',[36,27,21.5],[
    stepAt(0,1,-7,2,3),stepAt(3,2,-11,2),stepAt(8,2,-10.5,3),
    stepAt(13,3,-12,2,1.5),stepAt(16,3,-8,1.25,3),stepAt(13.5,4,-3,2,2.5),stepAt(9,4,-.5,3),
    stepAt(4,5,2,4),stepAt(-1,6,2,2),stepAt(-6,6,2,6,1),
    stepAt(-11,7,1,1.5,3),stepAt(-12,8,-4.5,2,2.5),stepAt(-6.75,9,-6.75,2.5,1.5),
    stepAt(-1.5,10,-6,2),stepAt(4.25,10,-6,6.5,1),stepAt(9,11,-9,2.5),
    stepAt(9,12,-14,2.5,1.5),stepAt(4.5,13,-15.25,1.5,2),stepAt(-2,13,-14,6,1.5),
    stepAt(-11,13,-12,6,1.5),stepAt(-18,14,-11,4)
  ],8,3,7,stepAt(8.5,3,-5.5,1,1.5),[
    block(-6.25,12,-2,5.5,4,21),block(3,16,-10,8,4,9),block(-.5,7,-11,1,2,16),
    block(5.5,7,-8.5,3,1,16),lintel(4,10,-6,2,4)
  ]),
  stage('summit','Summit Run','Master','Climb to the flags, then drop onto slime and steer left. Clear the arch, climb the summit ladder and launch late from the ice.',[44,33,26],6,[
    ice(-1,0,-5),ice(.75,0,-9.25),stepAt(3,0,-13.75,1.75,2.5),stepAt(5.5,1,-18,2),plinth(10,1,-21,4,6),
    plinth(10,8,-28,4),stepAt(5,8,-29,1.5,2),stepAt(1,9,-25.5,2,2),bounce(-5,2,-25,5),
    stepAt(-5,4,-19,2.75),stepAt(-8.5,5,-16.5,2,1.75),stepAt(-9,6,-10,2,6),stepAt(-9,7,-2,4,5),
    stepAt(-3,14,-2,4),stepAt(1.5,15,-4,1.5,2),stepAt(6.5,15,-5,6,1),
    stepAt(11,16,-7,2),stepAt(12,17,-12,2.5),ice(7.5,17,-14),ice(3,17,-15.5),stepAt(-3,18,-16,4)
  ],[block(10,8,-25,4,2,12),block(-1.5,12,-21.5,2,2,12),block(0,12,-27,3,1,12),
    lintel(-9,6,-10.5,2,2),block(-6,14,-2,2,4,18)],[ladder(10,8,-23.5,7),ladder(-7.5,14,-2,7,'W')]),
];
