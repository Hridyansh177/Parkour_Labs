// Runtime layer for the interactive course objects. Pure logic (no DOM / Three.js), deterministic and testable.
//   createRuntime(compiledCourse) -> {world, env, ladders, trapdoors, interact, prompt, tick, reset, ...}
// The physics tick consumes `rt.world` (static solids + the CURRENT collision box of every trapdoor) and `rt.env` ({ladders}):
//   tick(state, input, rt.world, profile, rt.env)
// Ladders and wall-jump surfaces are handled inside physics.js; a trapdoor is just two solid boxes (closed slab / open plate)
// of which exactly one is in the world, so the swept collision code needs no special cases.
import {bounds,PROFILE} from './physics.js';

export const TRAPDOOR_REACH=3;       // blocks: fallback targeting (no look pitch): distance from the eye to the nearest point
export const TRAPDOOR_RAY_REACH=4.5; // blocks: crosshair targeting range
export const TRAPDOOR_COOLDOWN=6;    // ticks (0.3 s) before the same trapdoor can be toggled again
const EYE=1.62,EP=1e-6;

// The two boxes of a trapdoor, in the engine's record shape {x, y(top), z, w, d, th}. SINGLE SOURCE OF TRUTH: the physics world
// uses these very boxes and the renderer draws these very boxes, so what you see is what you collide with.
//   closed: the horizontal slab (w x d footprint, `th` thick, top face at td.y)
//   open:   the slab swung up 90 degrees about its hinge edge: a vertical plate `th` thick, `openHeight` tall (default: the
//           footprint size perpendicular to the hinge), flush with the hinge edge and standing on the slab's underside level.
export function trapdoorBoxes(td){
  const meta={t:'n',kind:'trapdoor',id:td.id,role:'normal',surface:'stone',section:td.section};
  const closed={x:td.x,y:td.y,z:td.z,w:td.w,d:td.d,th:td.th,...meta,state:'closed'};
  const nsHinge=td.hinge==='N'||td.hinge==='S',oh=td.openHeight??(nsHinge?td.d:td.w),base=td.y-td.th;
  const hz=td.hinge==='N'?td.z-td.d/2+td.th/2:td.hinge==='S'?td.z+td.d/2-td.th/2:td.z;
  const hx=td.hinge==='W'?td.x-td.w/2+td.th/2:td.hinge==='E'?td.x+td.w/2-td.th/2:td.x;
  const open={x:hx,y:base+oh,z:hz,w:nsHinge?td.w:td.th,d:nsHinge?td.th:td.d,th:oh,...meta,state:'open'};
  return{closed,open};
}

function makeTrapdoor(i){
  const td={id:i.id,x:i.x,y:i.y,z:i.z,w:i.w,d:i.d,th:i.th,hinge:i.hinge,openHeight:i.openHeight,enabled:i.enabled,open:i.open,initialOpen:i.open,cooldown:0,section:i.section};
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

export function createRuntime(compiled){
  const world=compiled.solids.slice();
  const ladders=compiled.volumes.filter(v=>v.kind==='ladder').map(v=>({...v}));
  const trapdoors=compiled.interactives.filter(i=>i.kind==='trapdoor').map(makeTrapdoor);
  const rt={world,ladders,trapdoors,env:{ladders:ladders.filter(l=>l.enabled)},onTrapdoor:null};
  for(const td of trapdoors)world.push(td.collider);

  const swap=(td,open)=>{const from=td.collider;td.open=open;const at=world.indexOf(from);if(at>=0)world.splice(at,1);world.push(td.collider)};
  const overlapsPlayer=(box,s,P)=>{const[x0,x1,y0,y1,z0,z1]=bounds(box),w=P.w/2;
    return s.x+w>x0+EP&&s.x-w<x1-EP&&s.y+P.h>y0+EP&&s.y<y1-EP&&s.z+w>z0+EP&&s.z-w<z1-EP};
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
// A ladder is drawn as a thin panel on the WALL side of its climb zone (opposite `facing`).
export function ladderPanelBox(l,thickness=.1){
  const ns=l.facing==='N'||l.facing==='S',f={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]}[l.facing],half=(ns?l.d:l.w)/2;
  return{cx:l.x-f[0]*(half-thickness/2),cy:l.y-l.th/2,cz:l.z-f[1]*(half-thickness/2),sx:ns?l.w:thickness,sy:l.th,sz:ns?thickness:l.d};
}
