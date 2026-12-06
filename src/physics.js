// Pure, deterministic Minecraft Java Edition 1.18.1 movement engine (no DOM / Three.js).
// Units: blocks, blocks-per-tick, 20 TPS. Facing: yaw 0 looks toward -Z.
//
// Source anchors (decompiled 1.18.1):
//   LivingEntity.travel / handleRelativeFrictionAndCalculateMovement / handleOnClimbable
//   LivingEntity.aiStep / jumpFromGround / getFrictionInfluencedSpeed
//   Entity.move / collide / collideWithShapes / maybeBackOffFromEdge / getOnPos
//   LocalPlayer.aiStep / isHorizontalCollisionMinor / KeyboardInput.tick
//   Player.POSES / getStandingEyeHeight / updatePlayerPose / flyingSpeed
//   SlimeBlock / LadderBlock / TrapDoorBlock / BlockBehaviour.getCollisionShape
//
// The engine models vanilla only. There are no jump buffers, wall jumps, ladder
// jump-offs, sprint-slide assists or selectable physics profiles.
export const PROFILE={
  id:'1.18.1',
  // --- vertical (LivingEntity.jumpFromGround / travel) ---
  jumpV:.42, grav:.08, vdrag:.98,
  // --- horizontal ---
  adrag:.91,                    // 0.91F air friction in travel
  slip:.6, ice:.98, blueIce:.989, slime:.8,
  gAcc:.1, aAcc:.02,            // movementSpeed base / flyingSpeed
  sprintM:1.3, sneakM:.3, boost:.2,
  jumpCD:10,                    // noJumpDelay
  thr:.003,                     // MIN_MOVEMENT_DISTANCE
  // --- body ---
  w:.6, h:1.8, crouchH:1.5, swimH:.6,
  stepH:.6,                     // maxUpStep
  sneakProbe:.6, sneakStep:.05, // maybeBackOffFromEdge uses -maxUpStep
  // --- ladders (LivingEntity.handleOnClimbable) ---
  ladderUp:.2, ladderDown:.15, ladderThickness:3/16,
  // --- game rules (not vanilla physics) ---
  voidY:-25, landEventSpeed:.25
};
export const bounds=b=>[b.x-b.w/2,b.x+b.w/2,b.y-(b.th||1),b.y,b.z-b.d/2,b.z+b.d/2]; // y = TOP surface
export const createState=(x=0,y=0,z=0)=>({
  x,y,z,vx:0,vy:0,vz:0,ground:false,on:null,sprint:false,jcd:0,
  pose:'stand',fallDistance:0,ladder:null,lastHit:false,lastMinor:false
});

// ───────────────────────── AxisAlignedBB / VoxelShape-equivalent helpers ─────────────────────────
const bodyBox=(x,y,z,P,pose)=>{
  const h=pose==='crouch'?P.crouchH:pose==='swim'?P.swimH:P.h;
  return{minX:x-P.w/2,maxX:x+P.w/2,minY:y,maxY:y+h,minZ:z-P.w/2,maxZ:z+P.w/2};
};
const addCoord=(b,x,y,z)=>({minX:b.minX+(x<0?x:0),maxX:b.maxX+(x>0?x:0),minY:b.minY+(y<0?y:0),maxY:b.maxY+(y>0?y:0),minZ:b.minZ+(z<0?z:0),maxZ:b.maxZ+(z>0?z:0)});
const offsetBB=(b,x,y,z)=>({minX:b.minX+x,maxX:b.maxX+x,minY:b.minY+y,maxY:b.maxY+y,minZ:b.minZ+z,maxZ:b.maxZ+z});
const intersects=(a,b)=>a.maxX>b.minX&&a.minX<b.maxX&&a.maxY>b.minY&&a.minY<b.maxY&&a.maxZ>b.minZ&&a.minZ<b.maxZ;
const worldBox=b=>{const[x0,x1,y0,y1,z0,z1]=bounds(b);return{minX:x0,maxX:x1,minY:y0,maxY:y1,minZ:z0,maxZ:z1}};
function colliding(world,bb){const out=[];for(const b of world){const c=worldBox(b);if(intersects(bb,c))out.push(c)}return out}
const noCollision=(world,bb)=>colliding(world,bb).length===0;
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

// Entity.collideWithShapes: Y first, then X→Z when |dx| >= |dz|, otherwise Z→X.
function collideBox(world,bb,v,query=bb){
  const list=colliding(world,addCoord(query,v.x,v.y,v.z));
  let dx=v.x,dy=v.y,dz=v.z;
  if(dy!==0){for(const box of list)dy=calcY(box,bb,dy);if(dy!==0)bb=offsetBB(bb,0,dy,0)}
  const xFirst=Math.abs(dx)>=Math.abs(dz);
  if(xFirst){
    if(dx!==0){for(const box of list)dx=calcX(box,bb,dx);if(dx!==0)bb=offsetBB(bb,dx,0,0)}
    if(dz!==0){for(const box of list)dz=calcZ(box,bb,dz)}
  }else{
    if(dz!==0){for(const box of list)dz=calcZ(box,bb,dz);if(dz!==0)bb=offsetBB(bb,0,0,dz)}
    if(dx!==0){for(const box of list)dx=calcX(box,bb,dx)}
  }
  return{x:dx,y:dy,z:dz};
}
const hSqr=v=>v.x*v.x+v.z*v.z;

// Entity.move: sneak edge guard, 1.18.1 step-up, axis order, collision flags.
function moveBody(world,s,vx,vy,vz,P,sneak){
  const bb0=bodyBox(s.x,s.y,s.z,P,s.pose);
  let bx=vx,bz=vz;
  // Player.maybeBackOffFromEdge: only while sneaking and still above ground.
  if(sneak&&isAboveGround(world,bb0,s,P)){
    const q=P.sneakStep;
    for(;bx!==0&&noCollision(world,offsetBB(bb0,bx,-P.sneakProbe,0));){
      if(bx<q&&bx>=-q)bx=0;else if(bx>0)bx-=q;else bx+=q;
    }
    for(;bz!==0&&noCollision(world,offsetBB(bb0,0,-P.sneakProbe,bz));){
      if(bz<q&&bz>=-q)bz=0;else if(bz>0)bz-=q;else bz+=q;
    }
    for(;bx!==0&&bz!==0&&noCollision(world,offsetBB(bb0,bx,-P.sneakProbe,bz));){
      if(bx<q&&bx>=-q)bx=0;else if(bx>0)bx-=q;else bx+=q;
      if(bz<q&&bz>=-q)bz=0;else if(bz>0)bz-=q;else bz+=q;
    }
  }
  const base=collideBox(world,bb0,{x:bx,y:vy,z:bz});
  let out=base,hitY=base.y!==vy;
  const bl4=s.ground||(hitY&&vy<0);
  if(P.stepH>0&&bl4&&(base.x!==bx||base.z!==bz)){
    // 1.18.1 Entity.collide step candidates.
    let stepBoth=collideBox(world,bb0,{x:bx,y:P.stepH,z:bz});
    const stepUp=collideBox(world,bb0,{x:0,y:P.stepH,z:0},addCoord(bb0,bx,0,bz));
    if(stepUp.y<P.stepH){
      const movedUp=offsetBB(bb0,stepUp.x,stepUp.y,stepUp.z);
      const stepHoriz=collideBox(world,movedUp,{x:bx,y:0,z:bz});
      stepHoriz.x+=stepUp.x;stepHoriz.y+=stepUp.y;stepHoriz.z+=stepUp.z;
      if(hSqr(stepHoriz)>hSqr(stepBoth))stepBoth=stepHoriz;
    }
    if(hSqr(stepBoth)>hSqr(base)){
      const moved=offsetBB(bb0,stepBoth.x,stepBoth.y,stepBoth.z);
      const drop=collideBox(world,moved,{x:0,y:-stepBoth.y+vy,z:0});
      out={x:stepBoth.x+drop.x,y:stepBoth.y+drop.y,z:stepBoth.z+drop.z};
      hitY=out.y!==vy;
    }
  }
  s.x+=out.x;s.y+=out.y;s.z+=out.z;
  return{dx:out.x,dy:out.y,dz:out.z,hitX:out.x!==bx,hitY,hitZ:out.z!==bz};
}

// Player.isAboveGround: on the ground, or fallDistance < maxUpStep with support within maxUpStep below.
function isAboveGround(world,bb,s,P){
  return s.ground||(s.fallDistance<P.stepH&&noCollision(world,offsetBB(bb,0,s.fallDistance-P.stepH,0)));
}
// LivingEntity.onClimbable: the block at the feet position is climbable.
export function climbableAt(env,s){
  if(!env)return null;
  const list=env.climbables||env.ladders;
  if(!list)return null;
  for(const q of list){
    const[x0,x1,y0,y1,z0,z1]=bounds(q);
    if(s.x>=x0&&s.x<x1&&s.z>=z0&&s.z<z1&&s.y>=y0&&s.y<y1)return q;
  }
  return null;
}
// Entity.getOnPos: block at feet - 0.2, falling back to the highest block below.
function onPos(world,x,y,z){
  const py=y-.2;
  let best=null;
  for(const b of world){
    const[x0,x1,y0,y1,z0,z1]=bounds(b);
    if(x<x0||x>=x1||z<z0||z>=z1)continue;
    if(py>=y0&&py<y1)return b;
    if(y1<=py&&(!best||y1>bounds(best)[3]))best=b;
  }
  return best;
}
// Entity.getBlockPosBelowThatAffectsMyMovement: block at feet - 0.5.
function frictionBlock(world,x,y,z){
  const py=y-.5000001;
  let best=null;
  for(const b of world){
    const[x0,x1,y0,y1,z0,z1]=bounds(b);
    if(x<x0||x>=x1||z<z0||z>=z1)continue;
    if(py>=y0-1e-9&&py<y1)return b;
    if(y1<=py&&(!best||y1>bounds(best)[3]))best=b;
  }
  return best;
}
const slipOf=b=>b?(b.t==='ice'?PROFILE.ice:b.t==='blue-ice'||b.t==='blue'?PROFILE.blueIce:b.t==='slime'?PROFILE.slime:PROFILE.slip):PROFILE.slip;
const surfaceUnder=(world,x,y,z)=>onPos(world,x,y,z);

// Backwards-compatible pure swept-AABB query (used by tests/tools).
export function sweep(world,x,y,z,dx,dy,dz,P=PROFILE){
  const s={x,y,z,pose:'stand',ground:false,fallDistance:0};
  const r=moveBody(world,s,dx,dy,dz,P,false);
  return{x:s.x,y:s.y,z:s.z,dx:r.dx,dy:r.dy,dz:r.dz};
}

// input: {f,b,l,r,jump,sneak,sprintKey,yaw}. Mutates state `s`; returns events.
// env: {climbables:[full-block cells]} (legacy env.ladders is accepted).
export function tick(s,inp,world,P=PROFILE,env=null){
  const ev={jumped:false,landed:false,landSpeed:0,bounced:false,fell:false};
  const sneak=!!inp.sneak;
  // LocalPlayer.crouching drives KeyboardInput.tick(isMovingSlowly()).
  const standingFits=noCollision(world,bodyBox(s.x,s.y,s.z,P,'stand'));
  const crouchInput=sneak||!standingFits;
  // KeyboardInput.tick: raw ±1, then ×0.3 while moving slowly; EntityLivingBase.aiStep ×0.98.
  let fx=0,fz=0;
  if(inp.f)fz-=1;if(inp.b)fz+=1;if(inp.l)fx-=1;if(inp.r)fx+=1;
  if(crouchInput){fx*=P.sneakM;fz*=P.sneakM}
  fx*=.98;fz*=.98;
  const mag=Math.hypot(fx,fz);
  const c=Math.cos(inp.yaw),sn=Math.sin(inp.yaw);
  const wx=fx*c+fz*sn,wz=-fx*sn+fz*c;

  // LivingEntity.aiStep: MIN_MOVEMENT_DISTANCE zeroing.
  if(Math.abs(s.vx)<P.thr)s.vx=0;if(Math.abs(s.vy)<P.thr)s.vy=0;if(Math.abs(s.vz)<P.thr)s.vz=0;
  const wasG=s.ground,vy0=s.vy;

  // LocalPlayer.aiStep sprint start (before super.aiStep/travel).
  if(!inp.f)s.sprint=false;
  else if(!crouchInput&&inp.sprintKey)s.sprint=true;

  const climbStart=climbableAt(env,s);
  // LivingEntity.aiStep jump gate: onGround only; ladders climb via the 0.2 impulse below.
  if(s.jcd>0)s.jcd--;
  if(!inp.jump)s.jcd=0;
  if(inp.jump&&s.ground&&s.jcd<=0){
    s.vy=P.jumpV;s.jcd=P.jumpCD;ev.jumped=true;
    if(s.sprint){s.vx-=Math.sin(inp.yaw)*P.boost;s.vz-=Math.cos(inp.yaw)*P.boost}
  }

  // LivingEntity.travel: ground friction/acceleration, then air.
  const slip=wasG?slipOf(frictionBlock(world,s.x,s.y,s.z)):P.slip;
  const f4=wasG?slip*P.adrag:P.adrag;
  const f=P.gAcc?0.21600002/(slip*slip*slip):0; // algebraic equivalent of 1.8.9 0.16277136/(slip*0.91)^3
  const Mt=s.sprint?P.sprintM:1;
  const f5=wasG?P.gAcc*Mt*f:P.aAcc*Mt;
  if(mag>1e-7){const sc=f5/Math.max(mag,1);s.vx+=wx*sc;s.vz+=wz*sc}

  // LivingEntity.handleOnClimbable before move.
  if(climbStart){
    s.fallDistance=0;
    s.vx=Math.max(-P.ladderDown,Math.min(P.ladderDown,s.vx));
    s.vz=Math.max(-P.ladderDown,Math.min(P.ladderDown,s.vz));
    if(s.vy<-P.ladderDown)s.vy=-P.ladderDown;
    if(sneak&&s.vy<0)s.vy=0;
  }

  // Entity.move.
  const r=moveBody(world,s,s.vx,s.vy,s.vz,P,sneak);
  if(r.hitX)s.vx=0;
  if(r.hitZ)s.vz=0;

  // Block.updateEntityAfterFallOn / SlimeBlock.bounceUp.
  const below=surfaceUnder(world,s.x,s.y,s.z);
  const landed=r.hitY&&vy0<0;
  s.ground=landed;
  s.on=s.ground?below:null;
  if(r.hitY){
    if(below&&below.t==='slime'&&!sneak){
      if(vy0<0){s.vy=-vy0;ev.bounced=true}else s.vy=0;
    }else s.vy=0;
  }
  // LivingEntity.handleRelativeFrictionAndCalculateMovement: climb after move.
  const climbEnd=climbableAt(env,s);
  if((r.hitX||r.hitZ||inp.jump)&&climbEnd){s.vy=P.ladderUp;s.fallDistance=0}
  s.ladder=climbEnd;

  // SlimeBlock.stepOn: damp horizontal motion while resting.
  if(s.ground&&below&&below.t==='slime'&&!sneak&&Math.abs(s.vy)<.1){
    const d0=.4+Math.abs(s.vy)*.2;s.vx*=d0;s.vz*=d0;
  }
  if(!wasG&&s.ground&&vy0<-P.landEventSpeed){ev.landed=true;ev.landSpeed=vy0}

  // LocalPlayer.isHorizontalCollisionMinor + sprint cancellation.
  let minor=false;
  const i2=wx*wx+wz*wz,j2=r.dx*r.dx+r.dz*r.dz;
  if(i2>=1e-5&&j2>=1e-5){
    const dot=wx*r.dx+wz*r.dz;
    minor=Math.acos(Math.max(-1,Math.min(1,dot/Math.sqrt(i2*j2))))<0.13962634;
  }
  if((r.hitX||r.hitZ)&&!minor)s.sprint=false;
  s.lastHit=r.hitX||r.hitZ;s.lastMinor=minor;

  // Entity.travel gravity/drag (no artificial terminal clamp).
  s.vx*=f4;s.vz*=f4;s.vy=(s.vy-P.grav)*P.vdrag;
  // Entity.checkFallDamage: accumulate only the clipped downward movement, reset when grounded.
  if(s.ground)s.fallDistance=0;else if(r.dy<0)s.fallDistance-=r.dy;

  // Player.updatePlayerPose runs at the end of the player tick.
  const canStand=noCollision(world,bodyBox(s.x,s.y,s.z,P,'stand'));
  const canCrouch=noCollision(world,bodyBox(s.x,s.y,s.z,P,'crouch'));
  const canSwim=noCollision(world,bodyBox(s.x,s.y,s.z,P,'swim'));
  if(canSwim){
    let pose=sneak||!canStand?'crouch':'stand';
    if(pose==='crouch'&&!canCrouch)pose='swim';
    if(pose==='stand'&&!canStand)pose=canCrouch?'crouch':'swim';
    s.pose=pose;
  }

  if(s.y<P.voidY)ev.fell=true;
  return ev;
}
