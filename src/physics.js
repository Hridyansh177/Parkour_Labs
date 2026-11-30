// Pure, versioned Minecraft Java Edition 1.8.9 movement engine (no DOM / Three.js).
// Units: blocks, blocks-per-tick, 20 TPS. Facing: yaw 0 looks toward -Z.
//
// Source anchors (decompiled 1.8.9, MCP-919):
//   EntityLivingBase.moveEntityWithHeading  – friction, acceleration, ladder clamps, gravity/drag
//   Entity.moveEntity                        – swept collision, sneak edge guard, 0.6 step-up
//   AxisAlignedBB.calculateX/Y/ZOffset       – strict overlap / offset maths
//   EntityPlayer.onLivingUpdate              – movementSpeed 0.1, sprint *1.3, jumpMovementFactor
//   MovementInputFromOptions                 – ±1 inputs, sneak *0.3
//   BlockSlime                               – onLanded bounce + horizontal damping
//
// Every constant below is documented. "vanilla" = a 1.8.9 source value; "game" = a deliberate
// non-vanilla rule used by this simulator (always listed under "assists").
export const PROFILE={
  id:'1.8.9',
  // --- vertical (EntityLivingBase.jump / moveEntityWithHeading) ---
  jumpV:.42, grav:.08, vdrag:.98, term:-3.92,
  // --- horizontal ---
  adrag:.91,            // 0.91F air friction in moveEntityWithHeading
  slip:.6, ice:.98, slime:.8,   // Block.slipperiness (ground friction = slipperiness * 0.91)
  gAcc:.1, aAcc:.02,    // movementSpeed base / speedInAir (jumpMovementFactor)
  sprintM:1.3, sneakM:.3, boost:.2, // sprint attribute *1.3, sneak input *0.3, sprint-jump boost
  jumpCD:10,            // jumpTicks while holding jump
  thr:.005,             // motion threshold: |motion| < 0.005 is zeroed at the start of a tick
  // --- body ---
  w:.6, h:1.8, stepH:.6, // EntityLivingBase.stepHeight = 0.6F (client EntityPlayerSP uses 0.6)
  sneakProbe:1, sneakStep:.05, // sneak edge guard: probe box offset down 1.0, motion reduced in 0.05 steps
  // --- assists (off = vanilla) ---
  jumpBufferTicks:0,    // vanilla has no jump buffer; >0 is an assist
  sprintCancelAny:true, // vanilla cancels sprint on ANY horizontal collision; false = assist that only cancels on a >0.1 normal impact
  stepWhileFalling:true,// vanilla: flag1 = onGround || (clipped && motionY < 0)
  // --- game rules (not vanilla) ---
  voidY:-25, landEventSpeed:.25, // fall-out height; min impact speed that raises a 'landed' event
  slimeMinImpact:0,     // vanilla has no threshold; kept for save compatibility, 0 = source behaviour
  // --- advanced mechanics (game rules, not vanilla; used only when the course supplies ladders / wall-jump surfaces) ---
  ladderUp:.2, ladderDown:.15,     // vanilla ladder climb impulse / horizontal & downward clamp (see tick)
  ladderJump:.25, ladderCD:4,      // jump-off speed away from the wall; ticks before a ladder can be grabbed again
  ladderExit:.12,                  // hop toward the wall when topping out, so the player lands on the ledge
  ladderSnap:.1,                   // while attached the body slides this fast (blocks/tick) until it touches the wall
  wallJumpV:.42, wallJumpPush:.32, // wall jump: vertical speed (= jumpV) and speed away from the wall
  wallJumpReach:.2, wallJumpCD:6   // max gap to a wall that still counts as contact; cooldown in ticks
};
export const bounds=b=>[b.x-b.w/2,b.x+b.w/2,b.y-(b.th||1),b.y,b.z-b.d/2,b.z+b.d/2]; // y = TOP surface
export const createState=(x=0,y=0,z=0)=>({x,y,z,vx:0,vy:0,vz:0,ground:false,on:null,sprint:false,jcd:0,jumpBuffer:0,
  ladder:null,ladderCd:0,wjCd:0,wjLast:null,jumpPrev:false}); // ladder = attached ladder volume; wjLast = last wall-jump wall (reset on landing)

// ───────────────────────── AxisAlignedBB (exact 1.8.9 semantics) ─────────────────────────
// The engine stores a body as {x (centre), y (feet), z (centre)} and world boxes as top-surface
// platforms. These helpers mirror AxisAlignedBB: strict > / < overlap tests and no epsilon.
const bodyBox=(x,y,z,P)=>({minX:x-P.w/2,maxX:x+P.w/2,minY:y,maxY:y+P.h,minZ:z-P.w/2,maxZ:z+P.w/2});
const addCoord=(b,x,y,z)=>({minX:b.minX+(x<0?x:0),maxX:b.maxX+(x>0?x:0),minY:b.minY+(y<0?y:0),maxY:b.maxY+(y>0?y:0),minZ:b.minZ+(z<0?z:0),maxZ:b.maxZ+(z>0?z:0)});
const offsetBB=(b,x,y,z)=>({minX:b.minX+x,maxX:b.maxX+x,minY:b.minY+y,maxY:b.maxY+y,minZ:b.minZ+z,maxZ:b.maxZ+z});
const intersects=(a,b)=>a.maxX>b.minX&&a.minX<b.maxX&&a.maxY>b.minY&&a.minY<b.maxY&&a.maxZ>b.minZ&&a.minZ<b.maxZ;
const worldBox=b=>{const[x0,x1,y0,y1,z0,z1]=bounds(b);return{minX:x0,maxX:x1,minY:y0,maxY:y1,minZ:z0,maxZ:z1}};
// World.getCollidingBoundingBoxes: only boxes that intersect the query AABB (Block.addCollisionBoxesToList).
function colliding(world,bb){const out=[];for(const b of world){const c=worldBox(b);if(intersects(bb,c))out.push(c)}return out}
// AxisAlignedBB.calculateXOffset / YOffset / ZOffset: `box` is the block, `bb` the entity.
function calcX(box,bb,d){
  if(bb.maxY>box.minY&&bb.minY<box.maxY&&bb.maxZ>box.minZ&&bb.minZ<box.maxZ){
    if(d>0&&bb.maxX<=box.minX){const t=box.minX-bb.maxX;if(t<d)d=t}
    else if(d<0&&bb.minX>=box.maxX){const t=box.maxX-bb.minX;if(t>d)d=t}
  }
  return d;
}
function calcY(box,bb,d){
  if(bb.maxX>box.minX&&bb.minX<box.maxX&&bb.maxZ>box.minZ&&bb.minZ<box.maxZ){
    if(d>0&&bb.maxY<=box.minY){const t=box.minY-bb.maxY;if(t<d)d=t}
    else if(d<0&&bb.minY>=box.maxY){const t=box.maxY-bb.minY;if(t>d)d=t}
  }
  return d;
}
function calcZ(box,bb,d){
  if(bb.maxX>box.minX&&bb.minX<box.maxX&&bb.maxY>box.minY&&bb.minY<box.maxY){
    if(d>0&&bb.maxZ<=box.minZ){const t=box.minZ-bb.maxZ;if(t<d)d=t}
    else if(d<0&&bb.minZ>=box.maxZ){const t=box.maxZ-bb.minZ;if(t>d)d=t}
  }
  return d;
}

// Entity.moveEntity(x,y,z) — a direct port. Returns the accepted deltas and collision flags.
// Y is resolved first, then X, then Z; the 0.6 step-up tries two candidate paths and keeps the
// greater horizontal displacement (vanilla lines 721-813).
function moveBody(world,s,dx,dy,dz,P,sneak){
  const d4=dy;
  let d3=dx,d5=dz;
  const bb0=bodyBox(s.x,s.y,s.z,P);
  // Sneak edge guard (Entity.moveEntity lines 626-694): only while grounded + sneaking.
  if(s.ground&&sneak){
    const q=P.sneakStep;
    for(;dx!==0&&colliding(world,offsetBB(bb0,dx,-P.sneakProbe,0)).length===0;d3=dx){
      if(dx<q&&dx>=-q)dx=0;else if(dx>0)dx-=q;else dx+=q;
    }
    for(;dz!==0&&colliding(world,offsetBB(bb0,0,-P.sneakProbe,dz)).length===0;d5=dz){
      if(dz<q&&dz>=-q)dz=0;else if(dz>0)dz-=q;else dz+=q;
    }
    for(;dx!==0&&dz!==0&&colliding(world,offsetBB(bb0,dx,-P.sneakProbe,dz)).length===0;d5=dz){
      if(dx<q&&dx>=-q)dx=0;else if(dx>0)dx-=q;else dx+=q;
      d3=dx;
      if(dz<q&&dz>=-q)dz=0;else if(dz>0)dz-=q;else dz+=q;
    }
  }
  let bb=bb0;
  const list=colliding(world,addCoord(bb,dx,dy,dz));
  for(const box of list)dy=calcY(box,bb,dy);
  bb=offsetBB(bb,0,dy,0);
  const flag1=s.ground||(P.stepWhileFalling&&d4!==dy&&d4<0);
  for(const box of list)dx=calcX(box,bb,dx);
  bb=offsetBB(bb,dx,0,0);
  for(const box of list)dz=calcZ(box,bb,dz);
  bb=offsetBB(bb,0,0,dz);
  if(P.stepH>0&&flag1&&(d3!==dx||d5!==dz)){
    const d11=dx,d7=dy,d8=dz,bb3=bb;
    // Candidate A: raise by stepHeight, move horizontally, drop back down.
    const list2=colliding(world,addCoord(bb0,d3,P.stepH,d5));
    let bb4=bb0,y=P.stepH;
    const bb5=addCoord(bb0,d3,0,d5);
    let d9=y;
    for(const box of list2)d9=calcY(box,bb5,d9);
    bb4=offsetBB(bb4,0,d9,0);
    let d15=d3;
    for(const box of list2)d15=calcX(box,bb4,d15);
    bb4=offsetBB(bb4,d15,0,0);
    let d16=d5;
    for(const box of list2)d16=calcZ(box,bb4,d16);
    bb4=offsetBB(bb4,0,0,d16);
    // Candidate B: same, but the horizontal move happens before the vertical offset is applied.
    let bb14=bb0,d17=y;
    for(const box of list2)d17=calcY(box,bb14,d17);
    bb14=offsetBB(bb14,0,d17,0);
    let d18=d3;
    for(const box of list2)d18=calcX(box,bb14,d18);
    bb14=offsetBB(bb14,d18,0,0);
    let d19=d5;
    for(const box of list2)d19=calcZ(box,bb14,d19);
    bb14=offsetBB(bb14,0,0,d19);
    if(d15*d15+d16*d16>d18*d18+d19*d19){dx=d15;dz=d16;dy=-d9;bb=bb4}
    else{dx=d18;dz=d19;dy=-d17;bb=bb14}
    for(const box of list2)dy=calcY(box,bb,dy);
    bb=offsetBB(bb,0,dy,0);
    // Keep the normal move unless the step actually went further horizontally.
    if(d11*d11+d8*d8>=dx*dx+dz*dz){dx=d11;dy=d7;dz=d8;bb=bb3}
  }
  s.x=bb.minX+P.w/2;s.y=bb.minY;s.z=bb.minZ+P.w/2;
  return{dx,dy,dz,hitX:d3!==dx,hitZ:d5!==dz,hitY:d4!==dy};
}

// Backwards-compatible pure swept-AABB query (used by tests/tools).
export function sweep(world,x,y,z,dx,dy,dz,P=PROFILE){
  const s={x,y,z};const r=moveBody(world,s,dx,dy,dz,P,false);
  return{x:s.x,y:s.y,z:s.z,dx:r.dx,dy:r.dy,dz:r.dz};
}
// Surface under the player's CENTER (vanilla samples the block at posX, floor(minY-0.2), posZ).
const under=(world,x,y,z)=>world.find(b=>{const[x0,x1,,y1,z0,z1]=bounds(b);return Math.abs(y1-y)<1e-4&&x>x0&&x<x1&&z>z0&&z<z1})||null;

const FACE={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
// Valid wall contact: a box flagged `wallJump` whose side face is within `reach` of the player's body.
function wallContact(world,s,P){const w=P.w/2;let best=null;
 for(const b of world){if(!b.wallJump)continue;const[x0,x1,y0,y1,z0,z1]=bounds(b);
  if(!(s.y+P.h>y0&&s.y<y1))continue;
  const cand=[];
  if(s.z+w>z0&&s.z-w<z1){cand.push([x0-(s.x+w),-1,0,x0],[(s.x-w)-x1,1,0,x1])}
  if(s.x+w>x0&&s.x-w<x1){cand.push([z0-(s.z+w),0,-1,z0],[(s.z-w)-z1,0,1,z1])}
  for(const[gap,nx,nz,face]of cand)if(gap>=-1e-6&&gap<=P.wallJumpReach&&(!best||gap<best.gap))best={box:b,gap,nx,nz,key:nx+','+nz+','+face.toFixed(3)}}
 return best}
export function wallJumpAvailable(s,world,P=PROFILE){
 if(s.ground||s.ladder||s.wjCd>0)return false;
 const w=wallContact(world,s,P);return !!w&&w.key!==s.wjLast}

// Ladder volume containing the feet centre (a column of ladder blocks in vanilla).
function ladderHere(s,ladders){if(!ladders)return null;
 for(const q of ladders){const[x0,x1,y0,y1,z0,z1]=bounds(q);
  if(s.x>=x0&&s.x<=x1&&s.z>=z0&&s.z<=z1&&s.y>=y0-1e-9&&s.y<y1-1e-9)return q}
 return null}

// input: {f,b,l,r,jump,jumpPressed,sneak,sprintKey,yaw}. Mutates state `s`; returns events.
// env (optional): {ladders:[...]} non-solid volumes. Boxes in `world` flagged `wallJump:true` are wall-jump surfaces.
export function tick(s,inp,world,P=PROFILE,env=null){
 const ev={jumped:false,landed:false,landSpeed:0,bounced:false,fell:false,grabbed:false,ladderJumped:false,wallJumped:false};
 const sneak=!!inp.sneak;
 // --- input (MovementInputFromOptions): raw ±1, sneak *0.3, then *0.98 (EntityLivingBase line 2031) ---
 let fx=0,fz=0;
 if(inp.f)fz-=1;if(inp.b)fz+=1;if(inp.l)fx-=1;if(inp.r)fx+=1;
 if(sneak){fx*=P.sneakM;fz*=P.sneakM}
 fx*=.98;fz*=.98;
 const mag=Math.hypot(fx,fz);
 const c=Math.cos(inp.yaw),sn=Math.sin(inp.yaw);
 const wx=fx*c+fz*sn,wz=-fx*sn+fz*c; // world-space input (right/back basis, yaw 0 looks -Z)
 const ux=mag?wx/mag:0,uz=mag?wz/mag:0; // unit direction, for the ladder grab assist
 const edge=(!!inp.jump&&!s.jumpPrev)||(!!inp.jumpPressed&&!inp.jump);

 // --- start-of-tick motion threshold (EntityLivingBase lines 1974-1987) ---
 if(Math.abs(s.vx)<P.thr)s.vx=0;if(Math.abs(s.vy)<P.thr)s.vy=0;if(Math.abs(s.vz)<P.thr)s.vz=0;
 if(s.ladderCd>0)s.ladderCd--;if(s.wjCd>0)s.wjCd--;
 const wasG=s.ground;

 // --- ladder attachment (assist: the course supplies a zone instead of real ladder blocks) ---
 if(s.ladder&&!ladderHere(s,env&&env.ladders)){s.ladder=null}
 if(!s.ladder&&s.ladderCd<=0&&env&&env.ladders&&mag>.1){
  for(const q of env.ladders){const F=FACE[q.facing],[x0,x1,y0,y1,z0,z1]=bounds(q);
   if(s.x>=x0&&s.x<=x1&&s.z>=z0&&s.z<=z1&&s.y>=y0-1e-9&&s.y<y1-1e-9&&-(ux*F[0]+uz*F[1])>.5){s.ladder=q;ev.grabbed=true;s.sprint=false;break}}
 }
 const onLadder=!!s.ladder;
 if(onLadder){
  s.sprint=false;
  // Jump-off assist (vanilla 1.8.9 has no mid-air ladder jump).
  if(edge){const F=FACE[s.ladder.facing];s.ladder=null;s.ladderCd=P.ladderCD;s.vy=P.jumpV;s.vx=F[0]*P.ladderJump;s.vz=F[1]*P.ladderJump;
   ev.jumped=true;ev.ladderJumped=true}
  else{
   // Settle against the wall when the player is pushing into it (assist; keeps the climb responsive).
   const F=FACE[s.ladder.facing],zAxis=s.ladder.facing==='N'||s.ladder.facing==='S',sg=zAxis?F[1]:F[0];
   if(-(ux*F[0]+uz*F[1])>.5){
    const wall=zAxis?s.ladder.z-sg*s.ladder.d/2:s.ladder.x-sg*s.ladder.w/2;
    const gap=wall+sg*P.w/2-(zAxis?s.z:s.x),st=Math.max(-P.ladderSnap,Math.min(P.ladderSnap,gap));
    if(st!==0){const q=sweep(world,s.x,s.y,s.z,zAxis?0:st,0,zAxis?st:0,P);s.x=q.x;s.z=q.z}
   }
  }
 }

 // --- sprint state (EntityPlayerSP lines 801-821) ---
 if(!onLadder){
  if(!inp.f||sneak)s.sprint=false;
  if(inp.f&&!sneak&&inp.sprintKey)s.sprint=true;
 }
 // --- wall jump (assist) ---
 if(!onLadder){
  if(wasG)s.wjLast=null;
  else if(edge&&s.wjCd<=0){const w=wallContact(world,s,P);
   if(w&&w.key!==s.wjLast){const vn=s.vx*w.nx+s.vz*w.nz;s.vy=P.wallJumpV;s.vx+=w.nx*(P.wallJumpPush-vn);s.vz+=w.nz*(P.wallJumpPush-vn);
    s.wjCd=P.wallJumpCD;s.wjLast=w.key;s.jumpBuffer=0;ev.jumped=true;ev.wallJumped=true}}
 }
 // --- jump (EntityLivingBase.onLivingUpdate lines 2008-2027) ---
 if(inp.jumpPressed)s.jumpBuffer=Math.max(P.jumpBufferTicks,1);
 const jh=s.jumpBuffer>0||!!inp.jump;if(!inp.jump)s.jcd=0;if(s.jcd>0)s.jcd--;
 if(jh&&wasG&&s.jcd<=0){s.vy=P.jumpV;s.jcd=P.jumpCD;s.jumpBuffer=0;ev.jumped=true;
  if(s.sprint){s.vx-=Math.sin(inp.yaw)*P.boost;s.vz-=Math.cos(inp.yaw)*P.boost}}

 // --- friction + acceleration (moveEntityWithHeading lines 1610-1629) ---
 const slip=wasG&&s.on?(s.on.t==='ice'?P.ice:s.on.t==='slime'?P.slime:P.slip):P.slip;
 const f4=wasG?slip*P.adrag:P.adrag;
 const f=0.16277136/(f4*f4*f4);
 const Mt=s.sprint?P.sprintM:1;
 const f5=wasG?P.gAcc*Mt*f:P.aAcc*Mt;
 if(mag>1e-4){const sc=f5/Math.max(mag,1);s.vx+=wx*sc;s.vz+=wz*sc}
 // Ladder clamps (moveEntityWithHeading lines 1637-1655) — applied after moveFlying.
 if(onLadder){
  s.vx=Math.max(-P.ladderDown,Math.min(P.ladderDown,s.vx));s.vz=Math.max(-P.ladderDown,Math.min(P.ladderDown,s.vz));
  if(s.vy<-P.ladderDown)s.vy=-P.ladderDown;
  if(sneak&&s.vy<0)s.vy=0;
 }
 const vy0=s.vy,hvx=Math.abs(s.vx),hvz=Math.abs(s.vz);
 // --- move (Entity.moveEntity) ---
 const r=moveBody(world,s,s.vx,s.vy,s.vz,P,sneak);
 // Entity.moveEntity lines 841-849: motion is zeroed on a horizontal collision.
 if(r.hitX)s.vx=0;
 if(r.hitZ)s.vz=0;
 // Block.onLanded: any vertical collision cancels motionY; slime negates a downward one instead.
 // This happens inside moveEntity, i.e. BEFORE the ladder climb impulse (moveEntityWithHeading line 1659).
 const below=under(world,s.x,s.y,s.z);
 if(r.hitY){
  if(below&&below.t==='slime'&&!sneak){if(vy0<0){s.vy=-vy0;ev.bounced=true}}
  else s.vy=0;
 }
 // Ladder climb: a horizontal collision while on a ladder pushes motionY to 0.2 (line 1659).
 if(onLadder&&(r.hitX||r.hitZ))s.vy=P.ladderUp;
 const landed=r.hitY&&vy0<0;
 s.ground=landed;
 s.on=s.ground?below:null;
 // Slime: onEntityCollidedWithBlock damps horizontal motion while resting (BlockSlime lines 59-69).
 if(s.ground&&below&&below.t==='slime'&&!sneak&&Math.abs(s.vy)<.1){const d0=.4+Math.abs(s.vy)*.2;s.vx*=d0;s.vz*=d0}
 if(!wasG&&s.ground&&vy0<-P.landEventSpeed){ev.landed=true;ev.landSpeed=vy0}
 // --- sprint cancellation (EntityPlayerSP line 818) ---
 if(r.hitX||r.hitZ){if(P.sprintCancelAny||(r.hitX&&hvx>.1)||(r.hitZ&&hvz>.1))s.sprint=false}
 // --- gravity + drag (lines 1677-1682) ---
 s.vx*=f4;s.vz*=f4;s.vy=Math.max((s.vy-P.grav)*P.vdrag,P.term);
 if(s.jumpBuffer>0)s.jumpBuffer--;
 s.jumpPrev=!!inp.jump;
 if(s.y<P.voidY)ev.fell=true;
 return ev}
