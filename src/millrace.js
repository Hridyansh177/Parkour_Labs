// Cloudcatcher. Coordinates are block centres and walking heights.
import {BoxWorld} from './box-world.js';
import {trialMotion} from './trials.js';
import {composite,outlines} from './trial-tiles.js';
import {buildOrchards} from './hanging-orchards.js';
import {buildCanal} from './hanging-canal.js';
import {buildReservoir} from './glass-reservoir.js';
import {buildSkyworks} from './skyworks.js';

import {buildRainwalk} from './rainwalk.js';
import {buildSunFunnel} from './sun-funnel.js';
import {buildStormCrown} from './storm-crown.js';

const endings=[
  {name:'Easy',ids:['e1e'],factor:1.25,turn:1,portal:[65,32,640]},
  {name:'Medium',ids:['e1m','e2m','e3m'],factor:1.5,turn:-2,portal:[0,39,790]},
  {name:'Hard',ids:['e1h','e2h','e3h'],factor:2,turn:-1,portal:[-124,54,640]}
];
const zones=['Millrace','Hanging Orchards','Hanging Canal','Glass Reservoir','Skyworks'];
const portals=[[103,1,0],[-103,10,106],[103,15,212],[-150,20,318],[150,27,468]];
const finish=zones.length*20;
const stops={
  0:[0,0,0,'Main ahead · Bonus left'],
  11:[0,0,15,'Loose Cargo · Go right around the load, then cross the slings'],
  12:[0,1,44,'Missing Paddle · Cross the broken axle under the hub'],
  13:[0,3,76,'Raceway · Follow the paddles back to the ladder'],
  1:[15,0,0,'Ropewalk · Thread the hanging sacks on alternating rails'],
  2:[43,1,0,'Balance Arm · Cross after the beams swap'],
  3:[76,1,0,'Outboard Bearing · Wrap both bearings and climb the collars'],

  20:[0,6,106,'Main ahead · Bonus right'],
  31:[0,6,121,'Orchard Rows · Drop through the first trellis, climb the next'],
  32:[0,8,151,'Irrigation Locks · Step through the slot and jump between hatches'],
  33:[0,9,181,'Spill Basket · Walk off onto slime and steer left'],
  21:[-15,6,106,'Fruit Crates · Zigzag around the fruit trees'],
  22:[-45,8,106,'Glasshouse Eaves · Follow the sills around the glass'],
  23:[-76,9,106,'Graft Line · Round the glass corner and climb the ladder'],

  40:[0,12,212,'Main ahead · Bonus left'],
  51:[0,12,227,'Split Current · Cross the water and bank around the spillway'],
  52:[0,13,257,'Outside Bend · Follow the plates to the ladder on your left'],
  53:[0,15,287,'Suspended Trough · Bank up the steps, then jump under both braces'],
  41:[15,12,212,'Rivet Row · Pause on the rivets between swaps'],
  42:[45,12,212,'Sight Glass · Wrap the post and slide right on the ladders'],
  43:[76,14,212,'Bellmouth · Run off onto slime, then steer right'],
  60:[0,17,318,'Main ahead · Bonus right'],
  71:[0,17,333,'First Frost · Chain three ice tips, brake on white stone'],
  72:[0,18,378,'Windbreak · Swing around alternating snow fins'],
  73:[0,20,423,'Thaw Line · Drop to each sill and climb back across the spill'],
  61:[-15,17,318,'Skipping Stones · Follow the curve, reset on the gold cap'],
  62:[-60,18,318,'Icebreaker · Cross the rotating fins between stone brakes'],
  63:[-105,19,318,'Spill Lip · Catch the side ladders and climb to each lip'],

  80:[0,22,468,'Main ahead · Bonus left'],
  91:[0,22,483,'Pipe Organ · Follow the pipe mouths across three cyan waves'],
  92:[0,24,528,'Filter Press · Jump from each brass lip under the press'],
  93:[0,26,573,'Twin Intake · Switch flumes at the spine, then bounce up'],
  81:[15,22,468,'Drain Teeth · Jump from fixed caps as the teeth swap'],
  82:[60,23,468,'Gauge Glass · Climb each gauge and turn onto its hatch'],
  83:[105,25,468,'Pressure Lock · Wrap the locks on the striped side'],
  100:[0,29,618,'Follow the bridge to the three endings'],
  101:[0,29,640,'Left · Easy ×1.25 / Ahead · Medium ×1.5 / Right · Hard ×2'],
  e1e:[15,29,640,'Rainwalk · Follow the gutters around three waterfalls'],
  e1m:[0,29,655,'Canvas Sails · Climb the sail edges and cross each ridge'],
  e2m:[0,32,700,'Brass Ring · Catch the outside ladders and turn inward'],
  e3m:[0,35,745,'Sun Funnel · Run off onto slime, then climb the lit steps'],
  e1h:[-15,29,640,'Lightning Rods · Jump from the lamps onto the lit ladders. Hold jump to climb.'],
  e2h:[-60,33,640,'Storm Shutters · Follow the openings in pairs, then chain the last three.'],
  e3h:[-105,36,640,'Eye of the Storm · Climb the lit rims around all four faces to the roof']
};
function checkpoint(id,from){
  const [x,y,z]=stops[id],step=id%20;
  if(Number.isNaN(step))return {x,y,z,turn:endings.find(e=>e.ids.includes(id)).turn};
  if(+id===101)return {x,y,z,turn:from&&Math.abs(from.x)>Math.max(3,Math.abs(from.z-z))?Math.sign(from.x):-2};
  const side=step===0&&+id<finish&&from&&from.x*Math.sign(stops[+id+1][0])>Math.max(3,Math.abs(from.z-z));
  return {x,y,z,turn:side?Math.sign(from.x):step>0&&step<4?Math.sign(x):-2};
}
function near(p,id){
  const [x,y,z]=stops[id];
  return (p.x-x)**2+(p.y-y)**2+(p.z-z)**2<=36;
}
export const millraceRows=zones.flatMap((zone,i)=>[11,1].map(first=>({
  label:zone+(first===1?' · Bonus':' · Main'),
  drills:[0,1,2].map(j=>{
    const id=20*i+first+j;
    return {id:'mill-'+id,name:stops[id][3].split(' · ')[0]};
  })
})));
for(const e of endings)millraceRows.push({
  label:e.name+' ending · ×'+e.factor,
  drills:e.ids.map(id=>({id:'mill-'+id,name:stops[id][3].split(' · ')[0]}))
});
function crossed(p,e){
  const [x,y,z]=e.portal,straight=e.turn===-2;
  return Math.abs(p.x-x)<=(straight?1.5:.7)&&Math.abs(p.z-z)<=(straight?.7:1.5)&&p.y>=y&&p.y<y+3.4;
}
function reached(p,id){
  if(id%20===3){
    const [x,y,z]=portals[Math.floor(id/20)];
    return Math.abs(p.x-x)<=.7&&Math.abs(p.z-z)<=1.5&&p.y>=y&&p.y<y+4;
  }
  return near(p,id%20===13?id+7:id+1);
}
export function createMillrace(drill){
  if(drill){
    const leg=millraceRows.findIndex(row=>row.drills.some(d=>d.id===drill));
    if(leg<0)throw new RangeError('Unknown Cloudcatcher challenge');
    const {label,drills}=millraceRows[leg],index=drills.findIndex(d=>d.id===drill);
    const cp=drill.slice(5);
    return {millrace:true,practice:true,phase:'practice',leg,cp,checkpoint,createCourse,
      drill,label,name:drills[index].name,title:stops[cp][3],next:drills[index+1]?.id,
      move(p){
        const e=endings[leg-10];
        if(e?(e.ids[index+1]?near(p,e.ids[index+1]):crossed(p,e)):reached(p,+cp))this.phase='done';
      }};
  }
  const paid=new Set(),saved=[];
  function summit(id){
    r.cp=String(id);r.phase=id===100?'approach':'pick';r.zone='Cloud Crown';
    r.title=stops[id][3];r.leg=8;r.ending=null;
  }
  function choose(index,id){
    const e=endings[index];
    saved[index]=id;
    r.ending=e;r.cp=id;r.phase='ending';r.leg=10+index;
    r.zone=e.name+' · ×'+e.factor;r.title=stops[id][3];
  }
  function complete(factor){
    r.phase='done';r.multiplier=factor;r.score=r.points*factor;
  }
  function enter(id){
    const zone=Math.floor(id/20),step=id%20;
    r.cp=String(id);
    r.zone=zones[zone];
    r.title=stops[id][3];
    r.phase=step===0?'fork':step<4?'bonus':'main';
    r.leg=zone*2+(r.phase==='bonus'?1:0);
  }
  function pay(id,medal){
    if(paid.has(id))return;
    paid.add(id);r.medals[medal]++;r.points+=medal||1;
  }
  const r={millrace:true,checkpoint,createCourse,restart:createMillrace,
    remaining:900,medals:[0,0,0,0],points:0,maxPoints:zones.length*9,mainCount:zones.length*3,
    advance(dt){
      if(r.phase==='done')return;
      r.remaining=Math.max(0,r.remaining-dt);
      if(!r.remaining)complete(1);
    },
    leave(){
      if(r.phase==='bonus')enter((r.leg-1)*10);
      else if(r.phase==='ending')summit(101);
    },
    move(p){
      if(r.phase==='done')return;
      if(r.phase==='approach'){
        if(near(p,101))summit(101);
        return;
      }
      if(r.phase==='pick'){
        for(let i=0;i<endings.length;i++){
          const start=endings[i].ids[0];
          if(near(p,start)){
            choose(i,saved[i]||start);
            return r.cp!==start;
          }
        }
        return;
      }
      if(r.phase==='ending'){
        const e=r.ending,next=e.ids[e.ids.indexOf(r.cp)+1];
        if(near(p,101))summit(101);
        else if(next){if(near(p,next))choose(r.leg-10,next)}
        else if(crossed(p,e))complete(e.factor);
        return;
      }
      const id=+r.cp,step=id%20,base=id-step;
      if(!step){
        if(near(p,id+1))enter(id+1);
        else if(near(p,id+11))enter(id+11);
      }else if((step<=3||step===11)&&near(p,base))enter(base);
      else if(reached(p,id)){
        pay(id,step<=3?step:0);
        if(step===3){enter(base);return true}
        const next=step===13?base+20:id+1;
        if(next===finish)summit(100);
        else enter(next);
      }
    }
  };
  enter(0);
  return r;
}

const wood='oak_planks',dark='dark_oak_planks',log='spruce_log',stone='stone_bricks';
const main='cyan_wool',bonus='yellow_wool',light='sea_lantern',sack='white_wool';
const surface=name=>name==='packed_ice'||name==='ice'?'ice':name==='slime_block'?'slime':'n';
const distanceAlong=(id,p)=>id==='62'||id==='e2h'?-p.x:id==='52'||id==='91'?p.z:p.x;
const inRange=(g,x,z,r)=>g.minX<=x+r&&g.maxX>=x-r&&g.minZ<=z+r&&g.maxZ>=z-r;
function createCourse(){
  const tiles=new Map(),climbables=[];
  function box(x,y,z,w,th,d,name,solid=true){
    const i=Math.floor(x/16),j=Math.floor(z/16),key=i+','+j;
    if(!tiles.has(key))tiles.set(key,{key,i,j,blocks:[],solids:[],effects:[]});
    const b={x,y,z,w,th,d,name,t:surface(name)};
    tiles.get(key).blocks.push(b);
    if(solid)tiles.get(key).solids.push(b);
  }
  function pad(x,y,z,w,d,name=wood){
    for(let i=0;i<w;i++)for(let j=0;j<d;j++)box(x+i,y,z+j,1,1,1,name);
  }
  function post(x,y,z,h,name=log){box(x,y,z,1,h,1,name)}
  // Flush direction inlays sit just above the boards and have no hitbox.
  function arrow(x,y,z,dx,dz,color){
    for(let i=0;i<3;i++)for(const sign of i?[-1,1]:[1]){
      const along=.4-i*.2,across=sign*i*.2;
      box(x+dx*along+dz*across,y+.012,z+dz*along-dx*across,.20,.012,.20,color,false);
    }
  }
  function arch(x,y,z,side,color){
    for(const sign of [-1,1]){
      const a=side?x:x+2*sign,b=side?z+2*sign:z;
      post(a,y+4,b,4);box(a,y+5,b,1,1,1,color);
      box(a,y+3,b,.65,.65,1.12,'lantern',false);
    }
    box(x,y+5,z,side?1:3,1,side?3:1,color);
    box(x,y+4,z,.6,.6,.6,light,false);
  }
  // Quay and two distinctly marked approaches. Gold returns to this deck.
  pad(-3,0,-3,7,7,dark);
  for(const s of [-1,1]){
    pad(s,0,4,1,4,main);pad(4,0,s,4,1,bonus);
    post(3*s,1,-3,9);box(3*s,1.7,-3,.6,.7,.6,'lantern');
  }
  pad(0,0,4,1,4);pad(4,0,0,4,1);
  arrow(0,0,2,0,1,light);arrow(2,0,0,1,0,bonus);
  pad(-2,0,9,5,8);arch(0,0,10,false,main);
  pad(9,0,-2,8,5);arch(10,0,0,true,bonus);

  // Two cranes carry offset loads. Cross the slings between them.
  pad(-2,0,19,2,2,log);arrow(-2,0,20,-1,0,light);
  pad(-5,1,22,2,2,log);pad(-5,1,26,2,2,wood);
  for(const [x,z] of [[1,23],[-1,31]]){
    const dir=Math.sign(x);
    box(x,4,z,7,8,3,'barrel');
    box(x,5,z,7,1,3,'red_wool');
    for(const edge of [-1,1]){
      box(x+edge*2,8,z,.25,3,.25,'chain');
      post(edge*7,8,z,16,dark);
    }
    box(0,9,z,15,1,1,log);
    box(x-dir*3,3,z+1.6,.65,.65,.2,'lantern',false);
  }
  for(const [x,y] of [[-1,2],[2,1],[5,1]]){
    pad(x,y,26,1,2,main);post(x,y-1,27,8);
  }
  // Timber braces sit below the catches, leaving no walkable bypass.
  box(0,-3,27,12,.75,1,log);
  for(const [x,y,z] of [[-2,0,19],[-5,1,22],[-5,1,27],[5,2,30],[2,2,34],[-1,1,36]]){
    post(x,y-1,z,8,log);
    box(x,y-1.1,z,1.2,.3,1.2,dark,false);
  }
  arrow(-4,1,27,1,0,light);
  pad(4,2,30,2,2,wood);pad(2,2,34,2,1,log);
  pad(-1,1,36,2,1,'birch_planks');
  pad(-2,1,39,5,8,dark);arch(0,1,40,false,main);
  for(const x of [-2,2])post(x,0,45,11);

  // Missing Paddle. Twin rims in the direction of travel, with a broken
  // spoke on the near side. The walkable axle crosses from left to right.
  for(const x of [-5,5]){
    for(const [dz,dy,len] of [[0,8,7],[0,-6,7],[-4,7,2],[4,7,2],[-4,-5,2],[4,-5,2]]){
      box(x,dy,57+dz,1,1,len,dark);
    }
    for(const s of [-1,1]){
      post(x,5,57+s*6,9,dark);
      for(const y of [-4,6])post(x,y,57+s*5,1,dark);
    }
    post(x,7,57,13,log);
    for(const sign of [-1,1]){
      box(x,2.5,57+sign*3,1,.7,5,log);
      for(let i=2;i<=4;i++){
        for(const dy of [-1,1])box(x,2.5+dy*i,57+sign*i,.8,1,1,wood);
      }
    }
    box(x,3,57,1.3,2,1.3,bonus);
    post(x*1.4,2,57,12,stone);
    box(x*1.2,2.4,57,1,.8,.8,dark);
  }
  // Climb the paddle tips and cross the hub on three separate teeth.
  pad(1,2,49,2,2);pad(3,3,52,1,2,log);
  pad(3,4,56,2,2,'birch_planks');arrow(3,4,56,-1,0,main);
  pad(0,4,57,1,2,main);pad(-4,4,56,2,2,'birch_planks');
  box(0,8,57,2,.8,4,dark);
  box(0,9,57,9,1,1,log);
  for(const x of [-3,0,3])post(x,3,57,7,log);
  arrow(-3,4,57,0,1,main);
  pad(-4,5,60,1,2,log);pad(-2,4,64,2,1,main);
  post(1,3,66,12,wood);
  pad(-2,3,69,5,9);arch(0,3,70,false,main);

  // Raceway. Paddle ends sweep right and turn back across the open flume.
  arrow(-1,3,77,-1,0,main);
  box(0,0,83,6,.5,12,'water',false);
  for(const x of [-3.5,3.5])box(x,.5,83,1,4,12,dark);
  for(const [x,y,z,side] of [[-2,3,80,-1],[-4,4,83,-1],[-1,4,85,-1],[2,3,87,1]]){
    const pivot=side*3.5;
    box(pivot,y-1,z,.65,y+.5,.65,log);
    box((pivot+x)/2,y-.5,z,Math.abs(pivot-x)+.6,.5,.6,dark);
    pad(x,y,z,1,2,side<0?'birch_planks':main);
  }
  arrow(-4,4,84,1,0,main);
  pad(-1,3,90,3,2,wood);
  for(let x=-1;x<=1;x++){
    post(x,6,92,13,stone);
    for(let y=4;y<=6;y++){
      box(x,y,91.5-3/32,1,1,3/16,'ladder');
      climbables.push({x,y,z:91,w:1,th:1,d:1,facing:'N'});
    }
  }
  // The chimney divides the roof. Traverse the flashing to the left.
  pad(0,6,93,3,1,'brick');arrow(1,6,93,1,0,light);
  box(0,12,95,5,13,3,'brick');box(0,13,95,5.4,1,3.4,stone);
  box(3,6,95,1,3/16,2,'oak_trapdoor');
  post(4,6,97,15,stone);pad(4,7,97,1,2,main);pad(-3,6,99,7,10,'brick');
  arch(0,6,100,false,main);pad(-1,6,109,3,1,light);
  for(const x of [-3,3])post(x,5,104,15,stone);

  // Ropewalk. Narrow outriggers on the sides of suspended flour sacks.
  for(const [x,z,y] of [[20,-1,0],[23,-1,1],[26,1,1],[29,1,2],[32,-1,2],[35,0,1]]){
    box(x,y,z,1.5,.5,.75,log);
    if(x===35)continue;
    box(x,y+3,0,1.5,5,1,sack);
    box(x,y+4,0,1.5,1,1,dark);
    box(x,8,0,.17,4-y,.17,'chain');
    if(x===23||x===29)arrow(x,y,z,1,0,bonus);
  }
  box(26,9,0,15,1,1,dark);
  pad(37,1,-2,9,5);arch(39,1,0,true,bonus);

  // Balance Arm. Fixed counterweight, two moving spans and a safe pivot.
  pad(48,2,-1,3,3,stone);pad(55,2,-1,1,3,bonus);
  pad(61,2,-1,2,3,stone);post(65,2,2,12,log);
  post(64,6,0,12,dark);post(68,1,0,11,log);pad(70,1,-2,9,5);arch(71,1,0,true,bonus);
  for(const x of [49,55,61])post(x,1,0,11);
  for(const x of [50,60]){
    for(const s of [-1,1])post(x,6,s*4,15);
    box(x,7,0,1,1,9,dark);
    for(const s of [-1,1])box(x,6,s*3,.65,.9,.65,'lantern');
  }
  // Two tall bearings force opposite wraps. Cross behind the housing
  // on single collars, then jump down to the portal.
  for(const [x,s] of [[84,-1],[92,1]]){
    box(x,7,0,1,14,1,stone);
    box(x,8,0,1.4,1,1.4,bonus);
    box(x,6,-s*2,1,11,3,dark);
    pad(x-3,1,0,3,1,log);pad(x+1,1,0,1,1,bonus);
    arrow(x-2,1,0,0,s,bonus);
  }
  post(87,2,-2,11,wood);
  post(95,2,2,10);post(98,3,0,11);
  box(96.5,-1,1,4,1,3,stone);
  for(const x of [84,92]){
    box(x,9,0,1,1,9,dark);
    for(const z of [-4,4])post(x,8,z,16,log);
  }
  box(88,10,0,9,1,1,log);
  pad(101,1,-2,5,5,dark);arch(103,1,0,true,bonus);

  box(103,4.4,0,.25,3.4,3,'nether_portal',false);

  // Mill buildings, channels and the low tailwater stay outside the course.
  for(const [x,z,h] of [[-12,24,6],[13,41,10],[-14,74,9],[11,93,13]]){
    box(x,h,z,7,h+10,10,stone);
    for(let j=0;j<4;j++)box(x,h+j+1,z,8-j*2,1,11,'red_wool');
    for(const dz of [-3,0,3])box(x-Math.sign(x)*3.51,h-1,z+dz,.1,2,1,light);
  }
  for(let i=0;i<7;i++){
    box(0,-8,i*16,15,.4,16,'water',false);
    if(i)box(i*16,-8,0,16,.4,13,'water',false);
    for(const s of [-1,1]){
      if(i)box(s*8,-6,i*16,1,5,16,stone,false);
      if(i)box(i*16,-6,s*7,16,5,1,stone,false);
    }
  }
  // Build each possible position once. A swap changes the active tile in
  // both the collision window and the renderer on the same simulation tick.
  const groups=[];
  const unit=([x,y,z,name])=>({x,y,z,name,w:1,d:1,th:1,t:surface(name)});
  function group(id,period,phase,frames,prefix,cells){
    const xs=cells.map(p=>Math.floor(p.x/16)),zs=cells.map(p=>Math.floor(p.z/16));
    const variants=frames.map((blocks,i)=>({key:prefix+i,blocks,effects:[]}));
    const g={id,tiles:variants,period,phase,index:-1,lines:[],
      end:Math.max(...cells.map(p=>distanceAlong(id,p)))+.5,
      minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
    groups.push(g);
    return g;
  }
  function animated(id,period,frames,phase){
    const number=groups.filter(g=>g.id===id).length;
    const prefix=id==='2'?'arm':id+'-'+number+'-';
    const variants=frames.map(frame=>frame.map(unit));
    group(id,period,phase??number*7,variants,prefix,variants.flat());
  }
  // Advance one row every three ticks. Empty rows represent permanent
  // islands and still count towards the spacing between the waves.
  let bridge=[];
  function wave(rows){
    bridge=rows.map(row=>({blocks:row.map(unit)}));
    const cells=bridge.flatMap(row=>row.blocks);
    const phase=(i,index)=>(i+index+10)%18;
    const frames=Array.from({length:18},(_,index)=>
      bridge.flatMap((row,i)=>phase(i,index)>=5?row.blocks:[]));
    const g=group('91',3,0,frames,'wave',cells);
    g.signal=(p,beat)=>{
      const i=bridge.findIndex(row=>row.blocks.length&&p.z<=row.blocks[0].z+.5);
      if(i<0)return;
      const index=g.index,step=phase(i,index),solid=step>=5;
      const lines=g.lines[index]??=bridge.flatMap((row,j)=>{
        const v=phase(j,index);
        if(v<14&&v!==4)return [];
        return row.blocks.map(b=>({x:b.x,y:b.y+.025,z:b.z,w:v===4?.48:.98,
          h:.04,d:.12,type:v===4?'next':'leaving'}));
      });
      return {action:solid?'Drops':'Returns',period:solid?39:15,
        ticks:(solid?18-step:5-step)*3-beat%3,lines,key:g.tiles[index].key};
    };
  }
  animated('2',41,[-1,1].map(side=>[53,59].flatMap(x=>
    [-1,0,1].map(i=>[x+i,2,x===53?side:-side,bonus]))));
  const kit={box,pad,post,arch,arrow,climbables,wood,dark,log,stone,main,bonus,light,animated,wave};
  buildOrchards(kit);
  buildCanal(kit);
  buildReservoir(kit);
  buildSkyworks(kit);

  // Cloud Crown. The last Stone is banked before the lookout.
  const ivory='quartz_block',rim='oxidized_copper';
  pad(-1,29,621,3,15,ivory);
  for(const sign of [-1,1]){
    pad(2*sign,29,621,1,15,rim);
    for(const z of [624,632]){
      post(sign*2,30,z,15,stone);
      box(sign*2,30.6,z,.6,.6,.6,light);
    }
  }
  pad(-4,29,636,9,9,ivory);
  box(0,28,640,8,1,8,rim);box(0,27,640,5,15,5,stone);
  for(const x of [-4,4])for(const z of [636,644]){
    post(x,31,z,2,rim);box(x,32,z,1,1,1,light);
  }
  for(const [dx,dz,color] of [[1,0,'lime_wool'],[0,1,'orange_wool'],[-1,0,'red_wool']]){
    for(let k=5;k<=8;k++)for(const s of [-1,0,1]){
      pad(dx*k+dz*s,29,640+dz*k+dx*s,1,1,s?color:ivory);
    }
    arrow(3*dx,29,640+3*dz,dx,dz,color);
  }
  buildRainwalk(kit);
  buildSunFunnel(kit);
  buildStormCrown(kit);

  const world=composite(),env={climbables:[]};
  const rt={world,env,devices:[],tick(){},prompt(){},interact(){return {ok:false}}};
  let lastX,lastZ,lastRadius,visible=[],nearby=[],active=[];
  const map={millrace:true,rt,bridge,beat:0,draw:[],motion:trialMotion({effects:[]},rt),
    near(p){
      const x=Math.floor(p.x/16),z=Math.floor(p.z/16),radius=map.detail?4:2;
      let changed=x!==lastX||z!==lastZ||radius!==lastRadius;
      if(changed){
        lastX=x;lastZ=z;lastRadius=radius;
        visible=[];nearby=[];
        for(let i=x-radius;i<=x+radius;i++)for(let j=z-radius;j<=z+radius;j++){
          const t=tiles.get(i+','+j);
          if(!t)continue;
          visible.push(t);
          if(Math.abs(i-x)<=1&&Math.abs(j-z)<=1){
            t.world??=BoxWorld.fromSolids(t.solids);
            nearby.push(t);
          }
        }
        env.climbables=climbables.filter(c=>Math.abs(c.x-p.x)<32&&Math.abs(c.z-p.z)<32);
        active=groups.filter(g=>inRange(g,x,z,radius));
      }
      for(const g of active){
        const index=Math.floor((map.beat+g.phase)/g.period)%g.tiles.length;
        if(g.index!==index){g.index=index;changed=true}
      }
      if(!changed)return;
      map.draw=visible.slice();
      world.tiles=nearby.slice();
      for(const g of active){
        const frame=g.tiles[g.index];
        map.draw.push(frame);
        if(inRange(g,x,z,1)){
          frame.world??=BoxWorld.fromSolids(frame.blocks);
          world.tiles.push(frame);
        }
      }
      map.onDraw?.(map.draw);
    },
    rhythm(id,p){
      for(const g of active){
        if(g.id!==id||distanceAlong(id,p)>g.end+.3)continue;
        if(g.signal)return g.signal(p,map.beat);
        const lines=g.lines[g.index]??=outlines(g,g.index);
        return {action:id==='e2h'?(g.tiles[g.index].blocks.length?'Opens':'Closes'):id==='52'?'Shifts':id==='62'?'Rotates':'Swaps',period:g.period,
          ticks:g.period-(map.beat+g.phase)%g.period,lines,key:g.tiles[g.index].key};
      }
    }
  };
  return map;
}
