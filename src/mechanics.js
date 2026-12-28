// Runtime layer for the interactive course objects. Pure logic (no DOM / Three.js), deterministic and testable.
//   createRuntime(compiledCourse) -> {world, env, ladders, ladderCells, trapdoors, interact, prompt, tick, reset, ...}
// The physics tick consumes `rt.world` (static solids + the CURRENT collision box of every trapdoor + every ladder
// panel) and `rt.env` ({climbables}) exactly as Minecraft Java 1.18.1 does:
//   * a ladder is a real block with a 3/16 collision panel mounted on the wall side; the block cell is CLIMBABLE;
//   * a trapdoor is a 3/16 slab (closed) or a full-height 3/16 plate on the hinge side (open); both solid.
import {bounds,PROFILE} from './physics.js';
import {BoxWorld} from './box-world.js';

export const TRAPDOOR_REACH=3;       // blocks: fallback targeting (no look pitch): distance from the eye to the nearest point
export const TRAPDOOR_RAY_REACH=4.5; // blocks: crosshair targeting range
export const TRAPDOOR_COOLDOWN=6;    // ticks (0.3 s) before the same trapdoor can be toggled again
export const LADDER_THICKNESS=3/16;  // vanilla LadderBlock collision shape
const EYE=1.62,EP=1e-6;

// ───────────────────────────── ladders ─────────────────────────────
// A ladder volume is authored as {x, y(top), z, width, depth, height, facing}. `facing` points from the wall toward
// the climber, so the 3/16 panel sits on the OPPOSITE side. We split the volume into one-block-high cells because
// LivingEntity.onClimbable() asks whether the block at the feet position is climbable.
export function ladderCells(l){
  if(l.enabled===false)return[];
  const th=l.th??l.height??1,out=[];
  for(let top=l.y;top>l.y-th+1e-9;top-=1){
    const bottom=Math.max(top-1,l.y-th);
    out.push({kind:'ladder',id:`${l.id??'ladder'}@${top}`,x:l.x,y:top,z:l.z,w:l.w,d:l.d,th:top-bottom,facing:l.facing,
      bottom,enabled:l.enabled!==false,section:l.section});
  }
  return out;
}
// The solid 3/16 panel of one ladder cell, on the wall side (opposite `facing`).
export function ladderPanel(cell){
  const th=LADDER_THICKNESS,ns=cell.facing==='N'||cell.facing==='S';
  const hz=cell.facing==='S'?cell.z-cell.d/2+th/2:cell.facing==='N'?cell.z+cell.d/2-th/2:cell.z;
  const hx=cell.facing==='E'?cell.x-cell.w/2+th/2:cell.facing==='W'?cell.x+cell.w/2-th/2:cell.x;
  return{x:hx,y:cell.y,z:hz,w:ns?cell.w:th,d:ns?th:cell.d,th:cell.th,t:'ladder',kind:'ladder',
    id:`${cell.id}.panel`,facing:cell.facing,section:cell.section};
}

// ───────────────────────────── trapdoors ─────────────────────────────
// The two boxes of a trapdoor, in the engine's record shape {x, y(top), z, w, d, th}. SINGLE SOURCE OF TRUTH: the
// physics world uses these very boxes and the renderer draws these very boxes.
//   closed: a 3/16 slab in the bottom half (default, HALF=BOTTOM) or top half of its block; `td.y` is its top face.
//   open:   a full-block-height 3/16 plate standing on the hinge side (1.18.1 TrapDoorBlock open shapes).
export function trapdoorBoxes(td){
  const th=td.th??LADDER_THICKNESS,half=td.half==='top'?'top':'bottom',openH=td.openHeight??1;
  const meta={t:'n',kind:'trapdoor',id:td.id,role:'normal',surface:'stone',section:td.section};
  const closed={x:td.x,y:td.y,z:td.z,w:td.w,d:td.d,th,...meta,state:'closed'};
  const blockBottom=td.y-(half==='top'?1:th);
  const nsHinge=td.hinge==='N'||td.hinge==='S';
  const hz=td.hinge==='N'?td.z-td.d/2+th/2:td.hinge==='S'?td.z+td.d/2-th/2:td.z;
  const hx=td.hinge==='W'?td.x-td.w/2+th/2:td.hinge==='E'?td.x+td.w/2-th/2:td.x;
  const open={x:hx,y:blockBottom+openH,z:hz,w:nsHinge?td.w:th,d:nsHinge?th:td.d,th:openH,...meta,state:'open'};
  return{closed,open};
}

function makeTrapdoor(i){
  const td={id:i.id,x:i.x,y:i.y,z:i.z,w:i.w,d:i.d,th:i.th,half:i.half,hinge:i.hinge,openHeight:i.openHeight,enabled:i.enabled,open:i.open,initialOpen:i.open,cooldown:0,section:i.section};
  const b=trapdoorBoxes(td);td.closedBox=b.closed;td.openBox=b.open;
  Object.defineProperty(td,'collider',{get(){return td.open?td.openBox:td.closedBox},enumerable:false});
  return td;
}

// slab-method ray / AABB test; returns the entry distance or null
function rayBox(o,d,box){
  const[x0,x1,y0,y1,z0,z1]=bounds(box),lo=[x0,y0,z0],hi=[x1,y1,z1];let t0=0,t1=Infinity;
  for(let k=0;k<3;k++){
    if(Math.abs(d[k])<1e-12){if(o[k]<lo[k]||o[k]>hi[k])return null;continue}
    let a=(lo[k]-o[k])/d[k],b=(hi[k]-o[k])/d[k];if(a>b)[a,b]=[b,a];
    t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return null}
  return t0}

// Trials uses the current outline for picking, including open gates. Keep
// legacy course targeting and cooldown rules separate from these interactions.
function trialDevices(rt,items){
  const {world,env,ladderCells}=rt;
  const devices=rt.devices=items.map(i=>{
    const gate=i.kind==='gate',ns=i.hinge==='N'||i.hinge==='S';
    const outline={x:i.x,y:i.y,z:i.z,w:ns?1:.25,d:ns?.25:1,th:1};
    const {closed,open}=gate?{closed:{...outline,y:i.y+.5,th:1.5,t:'n',kind:'gate'},open:null}:trapdoorBoxes(i);
    const td={...i,initialOpen:i.open,closedBox:closed,openBox:open,outline,collider:null};
    if(!gate){
      // Trapdoor facing is opposite the occupied edge. Only a matching
      // ladder directly below makes the open cell climbable.
      const facing={N:'S',S:'N',E:'W',W:'E'}[i.hinge];
      const top=i.y+(i.half==='bottom'?13/16:0);
      if(ladderCells.some(c=>c.facing===facing&&c.y===top-1&&Math.abs(i.x-c.x)<=c.w/2-.5&&Math.abs(i.z-c.z)<=c.d/2-.5))
        td.extension={x:i.x,y:top,z:i.z,w:1,d:1,th:1,facing,kind:'ladder'};
    }
    return td;
  });
  let local=ladderCells;
  rt.setNearby=cells=>{
    local=cells;env.climbables=cells.concat(devices.filter(d=>d.extension&&d.open).map(d=>d.extension));
  };
  rt.setOpen=(td,open)=>{
    if(td.collider)world.remove(td.collider);
    td.open=open;td.collider=open?td.openBox:td.closedBox;
    if(td.collider)world.add(td.collider);
    if(td.extension)rt.setNearby(local);
    if(rt.onTrapdoor)rt.onTrapdoor(td);
  };
  rt.reset=()=>{for(const td of devices)rt.setOpen(td,td.initialOpen)};
  rt.reset();
  rt.tick=()=>{};
  rt.prompt=(s,yaw,pitch=0)=>{
    const eye=[s.x,s.y+(s.pose==='swim'?.4:s.pose==='crouch'?1.27:EYE),s.z];
    const dir=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
    let best=null,dist=TRAPDOOR_RAY_REACH;
    for(const td of devices){
      const hit=rayBox(eye,dir,td.kind==='gate'?td.outline:td.collider);
      if(hit!==null&&hit<=dist){dist=hit;best=td}
    }
    if(!best)return null;
    const hit=world.raycast(eye,dir,dist);
    if(hit&&hit.src!==best.collider&&hit.t<dist-EP)return null;
    return {td:best,action:best.open?'close':'open'};
  };
  rt.interact=(s,yaw,pitch)=>{
    const target=rt.prompt(s,yaw,pitch);
    if(!target)return {ok:false,reason:'none'};
    const {td}=target;
    if(td.kind==='gate'&&!td.open)td.reverse=td.turn?Math.sin(yaw)*td.turn>0:Math.cos(yaw)<0;
    // Allow an overhead hatch to close over the player. updatePlayerPose
    // resolves the new clearance at the end of the movement tick.
    rt.setOpen(td,!td.open);
    return {ok:true,td,open:td.open};
  };
  return rt;
}

export function mouseInteracts(mode='both',button){
  return button===0?(mode==='both'||mode==='left'):button===2&&(mode==='both'||mode==='right');
}

// Split static terrain once, relative to each authored origin. Fractional
// footprints fit equal tiles without moving either edge or stretching a slab.
function terrainBlocks({id,solids}){
  const classic=id?.startsWith('remix-')&&id.endsWith('-classic');
  const blocks=[];
  let budget=32768;
  for(const p of solids){
    const h=p.th||1,nx=Math.ceil(p.w),nz=Math.ceil(p.d),ny=Math.ceil(h);
    const count=nx*ny*nz;
    // Timed platforms are removed and reinserted by identity on a beat.
    // Keep custom mega-planes bounded and preserve modeled/interactable shapes.
    if(p.timed||!['platform','wall','ceiling','block'].includes(p.kind)||p.id==='mixed-fence'||
       p.id==='mixed-pot'||p.name==='flower_pot'||!(count>1&&count<=Math.min(budget,4096))){
      blocks.push(p);
      continue;
    }
    budget-=count;
    const w=p.w/nx,d=p.d/nz,th=h/ny,x0=p.x-p.w/2,z0=p.z-p.d/2;
    const ice=classic&&p.t==='ice'&&ny===1&&w===1&&d===1;
    for(let layer=0;layer<ny;layer++)for(let row=0;row<nz;row++)for(let col=0;col<nx;col++){
      // Adjacent tiles share exact boundaries even at fractional coordinates.
      const left=x0+col*w,right=col===nx-1?p.x+p.w/2:x0+(col+1)*w;
      const back=z0+row*d,front=row===nz-1?p.z+p.d/2:z0+(row+1)*d;
      const y=p.y-layer*th,bottom=layer===ny-1?p.y-h:p.y-(layer+1)*th;
      const faces=(col===nx-1?1:0)|(col===0?2:0)|(layer===0?4:0)|
                  (layer===ny-1?8:0)|(row===nz-1?16:0)|(row===0?32:0);
      blocks.push({...p,id:p.id+(ice?'.ice.':'.block.'+layer+'.')+row+'.'+col,
        x:(left+right)/2,y,z:(back+front)/2,w,d,th,faces,
        tileBounds:[left,right,bottom,y,back,front],sourcePlatform:p,
        // Classic ice has always reported the exact tile underfoot.
        landing:ice?null:p});
    }
  }
  return blocks;
}

export function createRuntime(compiled){
  const terrainSolids=terrainBlocks(compiled);
  const world=BoxWorld.fromSolids(terrainSolids);
  const ladders=compiled.volumes.filter(v=>v.kind==='ladder').map(v=>({...v}));
  const cells=ladders.flatMap(ladderCells);
  const climbables=cells.filter(c=>c.enabled);
  const trapdoors=compiled.trial?[]:compiled.interactives.filter(i=>i.kind==='trapdoor').map(makeTrapdoor);
  const rt={world,terrainSolids,ladders,ladderCells:cells,trapdoors,env:{climbables},onTrapdoor:null};
  for(const c of climbables)world.add(ladderPanel(c));
  if(compiled.trial)return trialDevices(rt,compiled.interactives);
  for(const td of trapdoors)world.add(td.collider);

  // remove + add also moves the collider to the end of seq order, like the old splice + push.
  const swap=(td,open)=>{const from=td.collider;td.open=open;world.remove(from);world.add(td.collider)};
  const overlapsPlayer=(box,s,P)=>{const[x0,x1,y0,y1,z0,z1]=bounds(box),w=P.w/2,h=s.pose==='crouch'?P.crouchH:s.pose==='swim'?P.swimH:P.h;
    return s.x+w>x0+EP&&s.x-w<x1-EP&&s.y+h>y0+EP&&s.y<y1-EP&&s.z+w>z0+EP&&s.z-w<z1-EP};
  // Would switching `td` put the new collision box inside the player? (never allowed: the player would be stuck in a solid)
  const blocksPlayer=(td,s,P)=>overlapsPlayer(td.open?td.closedBox:td.openBox,s,P);

  const setOpen=(td,open)=>{
    if(td.open===open)return;
    swap(td,open);td.cooldown=TRAPDOOR_COOLDOWN;
    if(rt.onTrapdoor)rt.onTrapdoor(td);
  };
  // Which trapdoor does the player mean?
  //  - with a look pitch: whatever the crosshair points at (ray vs the slab footprint and, when open, the plate), nearest first;
  //  - without: the nearest one within TRAPDOOR_REACH that the player roughly faces (very close ones count regardless).
  const target=(s,yaw,pitch)=>{
    const ex=s.x,ey=s.y+EYE,ez=s.z;let best=null,bd=Infinity;
    if(pitch!==null&&pitch!==undefined){
      const d=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
      for(const td of trapdoors){
        for(const box of td.open?[td.closedBox,td.openBox]:[td.closedBox]){
          const t=rayBox([ex,ey,ez],d,box);
          if(t!==null&&t<=TRAPDOOR_RAY_REACH&&t<bd){bd=t;best=td}}}
      return best}
    const lx=-Math.sin(yaw),lz=-Math.cos(yaw);
    for(const td of trapdoors){
      const[x0,x1,y0,y1,z0,z1]=bounds(td.closedBox);
      const dx=Math.max(x0-ex,0,ex-x1),dy=Math.max(y0-ey,0,ey-y1),dz=Math.max(z0-ez,0,ez-z1),dist=Math.hypot(dx,dy,dz);
      if(dist>TRAPDOOR_REACH)continue;
      const hx=td.x-ex,hz=td.z-ez,h=Math.hypot(hx,hz);
      if(h>.8&&(hx*lx+hz*lz)/h<.3)continue;
      if(dist<bd){bd=dist;best=td}}
    return best};

  // Toggle the targeted trapdoor. Returns {ok, reason?, td?, open?}. reason: none | locked | cooldown | blocked
  rt.interact=(s,yaw,pitch=null,P=PROFILE)=>{
    const td=target(s,yaw,pitch);
    if(!td)return{ok:false,reason:'none'};
    if(!td.enabled)return{ok:false,reason:'locked',td};
    if(td.cooldown>0)return{ok:false,reason:'cooldown',td};
    if(blocksPlayer(td,s,P))return{ok:false,reason:'blocked',td};
    setOpen(td,!td.open);
    return{ok:true,td,open:td.open}};
  // HUD helper: what would pressing the interact key do right now?
  rt.prompt=(s,yaw,pitch=null,P=PROFILE)=>{
    const td=target(s,yaw,pitch);if(!td||!td.enabled)return null;
    return{td,action:td.open?'close':'open',blocked:blocksPlayer(td,s,P),cooldown:td.cooldown>0}};
  rt.tick=()=>{for(const td of trapdoors)if(td.cooldown>0)td.cooldown--};
  rt.setOpen=setOpen;
  rt.reset=()=>{for(const td of trapdoors){setOpen(td,td.initialOpen);td.cooldown=0}};
  return rt;
}

// ---- render helper (pure geometry so the game and tests agree on what is drawn) ----
// A ladder is drawn as a 3/16 panel on the WALL side of its volume (opposite `facing`).
export function ladderPanelBox(l,thickness=LADDER_THICKNESS){
  const ns=l.facing==='N'||l.facing==='S',f={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]}[l.facing],half=(ns?l.d:l.w)/2;
  return{cx:l.x-f[0]*(half-thickness/2),cy:l.y-l.th/2,cz:l.z-f[1]*(half-thickness/2),sx:ns?l.w:thickness,sy:l.th,sz:ns?thickness:l.d};
}
