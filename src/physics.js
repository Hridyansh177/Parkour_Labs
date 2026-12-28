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
// Java promotes these float intermediates to double only after each operation.
// Mth uses one compact lookup table, including the float offset for cosine.
const F=Math.fround,EPS=1e-7,MINOR=F(1e-5);
const SIN=new Float32Array(65536);
for(let i=0;i<SIN.length;i++)SIN[i]=Math.sin(i*Math.PI*2/65536);
const indexFor=inp=>F(F(F(inp.javaYaw??(180-inp.yaw*180/Math.PI))*F(Math.PI/180))*F(10430.378));
// Entity.calculateViewVector. Negate yaw before the float lookup, since
// Mth.cos adds its offset before truncating the table index.
export function blockViewVector(yaw,pitch){
  const unit=F(Math.PI/180),scale=F(10430.378);
  const y=F(F(-F(180-yaw*180/Math.PI)*unit)*scale);
  const p=F(F(F(-pitch*180/Math.PI)*unit)*scale);
  const c=SIN[F(p+16384)&65535];
  return [F(SIN[y&65535]*c),-SIN[p&65535],F(SIN[F(y+16384)&65535]*c)];
}
export const bounds=b=>b.tileBounds||[b.x-b.w/2,b.x+b.w/2,b.y-(b.th||1),b.y,b.z-b.d/2,b.z+b.d/2]; // y = TOP surface
export const createState=(x=0,y=0,z=0)=>({
  x,y,z,vx:0,vy:0,vz:0,ground:false,on:null,sprint:false,jcd:0,
  pose:'stand',fallDistance:0,ladder:null,lastHit:false,lastMinor:false,
  sprintWindow:0,priorForward:false,priorSneak:false
});

// ───────────────────────── AxisAlignedBB / VoxelShape-equivalent helpers ─────────────────────────
export const bodyBox=(x,y,z,P,pose)=>{
  const h=F(pose==='crouch'?P.crouchH:pose==='swim'?P.swimH:P.h),r=F(P.w)/2;
  return{minX:x-r,maxX:x+r,minY:y,maxY:y+h,minZ:z-r,maxZ:z+r};
};
const addCoord=(b,x,y,z)=>({minX:b.minX+(x<0?x:0),maxX:b.maxX+(x>0?x:0),minY:b.minY+(y<0?y:0),maxY:b.maxY+(y>0?y:0),minZ:b.minZ+(z<0?z:0),maxZ:b.maxZ+(z>0?z:0)});
const offsetBB=(b,x,y,z)=>({minX:b.minX+x,maxX:b.maxX+x,minY:b.minY+y,maxY:b.maxY+y,minZ:b.minZ+z,maxZ:b.maxZ+z});
const intersects=(a,b)=>a.maxX>b.minX&&a.minX<b.maxX&&a.maxY>b.minY&&a.minY<b.maxY&&a.maxZ>b.minZ&&a.minZ<b.maxZ;
const worldBox=b=>{const[x0,x1,y0,y1,z0,z1]=bounds(b);return{minX:x0,maxX:x1,minY:y0,maxY:y1,minZ:z0,maxZ:z1}};
// Array path scans authored boxes directly. A BoxWorld is asked for the pieces that
// strictly overlap the query box instead. Pieces of one source are merged back into a single box
// (spec 7.3 rule 6): sweeps must behave like the whole solid even when the body starts inside it,
// otherwise a cell seam inside a large platform can clamp movement the array would allow.
function boxesIn(world,bb){
  if(!Array.isArray(world)){
    const out=[],bySrc=new Map();
    for(const p of world.query(bb)){
      const source=p.src.sourcePlatform||p.src;
      let m=bySrc.get(source);
      if(!m){m={minX:p.minX,maxX:p.maxX,minY:p.minY,maxY:p.maxY,minZ:p.minZ,maxZ:p.maxZ};bySrc.set(source,m);out.push(m)}
      else{
        if(p.minX<m.minX)m.minX=p.minX;if(p.maxX>m.maxX)m.maxX=p.maxX;
        if(p.minY<m.minY)m.minY=p.minY;if(p.maxY>m.maxY)m.maxY=p.maxY;
        if(p.minZ<m.minZ)m.minZ=p.minZ;if(p.maxZ>m.maxZ)m.maxZ=p.maxZ;
      }
    }
    return out;
  }
  const out=[];
  let previous;
  for(const b of world){
    const source=b.sourcePlatform||b;
    if(source===previous)continue;
    previous=source;
    const c=worldBox(source);
    if(intersects(bb,c))out.push(c);
  }
  return out
}
function colliding(world,bb){return boxesIn(world,bb)}
export function noCollision(world,bb){
  bb.minX+=EPS;bb.minY+=EPS;bb.minZ+=EPS;bb.maxX-=EPS;bb.maxY-=EPS;bb.maxZ-=EPS;
  // Pose and support checks don't need merged solids or a full contact list.
  if(!Array.isArray(world))return world.query(bb).length===0;
  for(const b of world)if(intersects(bb,worldBox(b)))return false;
  return true;
}
function calcX(box,bb,d){
  if(bb.maxY>box.minY+EPS&&bb.minY<box.maxY-EPS&&bb.maxZ>box.minZ+EPS&&bb.minZ<box.maxZ-EPS){
    if(d>0&&bb.maxX<=box.minX+EPS){const t=box.minX-bb.maxX;if(t<d)d=t}
    else if(d<0&&bb.minX>=box.maxX-EPS){const t=box.maxX-bb.minX;if(t>d)d=t}
  }
  return d;
}
function calcY(box,bb,d){
  if(bb.maxX>box.minX+EPS&&bb.minX<box.maxX-EPS&&bb.maxZ>box.minZ+EPS&&bb.minZ<box.maxZ-EPS){
    if(d>0&&bb.maxY<=box.minY+EPS){const t=box.minY-bb.maxY;if(t<d)d=t}
    else if(d<0&&bb.minY>=box.maxY-EPS){const t=box.maxY-bb.minY;if(t>d)d=t}
  }
  return d;
}
function calcZ(box,bb,d){
  if(bb.maxX>box.minX+EPS&&bb.minX<box.maxX-EPS&&bb.maxY>box.minY+EPS&&bb.minY<box.maxY-EPS){
    if(d>0&&bb.maxZ<=box.minZ+EPS){const t=box.minZ-bb.maxZ;if(t<d)d=t}
    else if(d<0&&bb.minZ>=box.maxZ-EPS){const t=box.maxZ-bb.minZ;if(t>d)d=t}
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
function moveBody(world,s,vx,vy,vz,P,sneak,classicSneak=false){
  const bb0=bodyBox(s.x,s.y,s.z,P,s.pose);
  let bx=vx,bz=vz;
  // Player.maybeBackOffFromEdge: only while sneaking and still above ground.
  if(sneak&&isAboveGround(world,bb0,s,P,classicSneak)){
    const q=P.sneakStep;
    for(;bx!==0&&noCollision(world,offsetBB(bb0,bx,-F(P.sneakProbe),0));){
      if(bx<q&&bx>=-q)bx=0;else if(bx>0)bx-=q;else bx+=q;
    }
    for(;bz!==0&&noCollision(world,offsetBB(bb0,0,-F(P.sneakProbe),bz));){
      if(bz<q&&bz>=-q)bz=0;else if(bz>0)bz-=q;else bz+=q;
    }
    for(;bx!==0&&bz!==0&&noCollision(world,offsetBB(bb0,bx,-F(P.sneakProbe),bz));){
      if(bx<q&&bx>=-q)bx=0;else if(bx>0)bx-=q;else bx+=q;
      if(bz<q&&bz>=-q)bz=0;else if(bz>0)bz-=q;else bz+=q;
    }
  }
  const base=collideBox(world,bb0,{x:bx,y:vy,z:bz});
  let out=base,hitY=base.y!==vy;
  const bl4=s.ground||(hitY&&vy<0);
  if(P.stepH>0&&bl4&&(base.x!==bx||base.z!==bz)){
    // 1.18.1 Entity.collide step candidates.
    let stepBoth=collideBox(world,bb0,{x:bx,y:F(P.stepH),z:bz});
    const stepUp=collideBox(world,addCoord(bb0,bx,0,bz),{x:0,y:F(P.stepH),z:0});
    if(stepUp.y<F(P.stepH)){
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
  if(hSqr(out)+out.y*out.y>EPS){s.x+=out.x;s.y+=out.y;s.z+=out.z}
  return{dx:out.x,dy:out.y,dz:out.z,hitX:out.x!==bx,hitY,hitZ:out.z!==bz};
}

// Player.isAboveGround: on the ground, or fallDistance < maxUpStep with support within maxUpStep below.
function isAboveGround(world,bb,s,P,classicSneak){
  // The original game applied the sneak brake over open air during a short fall.
  if(classicSneak)return s.ground||(s.fallDistance<P.stepH&&noCollision(world,offsetBB(bb,0,s.fallDistance-P.stepH,0)));
  return s.ground||(s.fallDistance<F(P.stepH)&&!noCollision(world,offsetBB(bb,0,F(s.fallDistance-F(P.stepH)),0)));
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
// Entity.getOnPos and getBlockPosBelowThatAffectsMyMovement share this scan. The array branch is
// the original loop; the BoxWorld branch applies spec 7.3 rules 2-4 to the point's column pieces:
// lowest seq wins a containing hit, otherwise the highest top at or below (earliest seq on ties).
function supportIn(world,x,z,py,tolBelow){
  let best=null;
  if(!Array.isArray(world)){
    let hit=null;
    for(const p of world.columnPieces(x,z)){
      if(py>=p.minY-tolBelow&&py<p.maxY){
        if(!hit||p.seq<hit.seq)hit=p;
      }else if(p.maxY<=py&&(!best||p.maxY>best.maxY||(p.maxY===best.maxY&&p.seq<best.seq)))best=p;
    }
    return hit?hit.src:best?best.src:null;
  }
  for(const b of world){
    const[x0,x1,y0,y1,z0,z1]=bounds(b);
    if(x<x0||x>=x1||z<z0||z>=z1)continue;
    if(py>=y0-tolBelow&&py<y1)return b;
    if(y1<=py&&(!best||y1>bounds(best)[3]))best=b;
  }
  return best;
}
// Entity.getOnPos: block at feet - 0.2, falling back to the highest block below.
function onPos(world,x,y,z){return supportIn(world,x,z,y-.2,0)}
// Entity.getBlockPosBelowThatAffectsMyMovement: block at feet - 0.5.
function frictionBlock(world,x,y,z){return supportIn(world,x,z,y-.5000001,1e-9)}
const slipOf=b=>b?(b.t==='ice'?PROFILE.ice:b.t==='blue-ice'||b.t==='blue'?PROFILE.blueIce:b.t==='slime'?PROFILE.slime:PROFILE.slip):PROFILE.slip;
const surfaceUnder=(world,x,y,z)=>onPos(world,x,y,z);

// Backwards-compatible pure swept-AABB query (used by tests/tools).
export function sweep(world,x,y,z,dx,dy,dz,P=PROFILE){
  const s={x,y,z,pose:'stand',ground:false,fallDistance:0};
  const r=moveBody(world,s,dx,dy,dz,P,false);
  return{x:s.x,y:s.y,z:s.z,dx:r.dx,dy:r.dy,dz:r.dz};
}

// LocalPlayer.aiStep consumes the previous move's collision and counts taps in ticks.
export function sprintInput(s,inp,slow,underwater=false){
  const forward=!!inp.f&&!inp.b,eligible=forward&&(!slow||underwater);
  if(s.sprintWindow>0)s.sprintWindow--;
  if(inp.sneak||inp.sprintAllowed===false)s.sprintWindow=0;
  if(inp.sprintAllowed===false||!forward)s.sprint=false;
  else{
    if((s.ground||underwater)&&!s.priorForward&&!s.priorSneak&&eligible&&!s.sprint){
      if(s.sprintWindow>0||inp.sprintKey)s.sprint=true;
      else s.sprintWindow=7;
    }
    if(eligible&&inp.sprintKey)s.sprint=true;
    if(s.lastHit&&!s.lastMinor&&!underwater)s.sprint=false;
  }
  s.priorForward=eligible;s.priorSneak=!!inp.sneak;
}

// Entity.getInputVector uses normalized keyboard input, then rotates it by Java yaw.
export function movementInput(inp,slow=false){
  let x=Number(!!inp.r)-Number(!!inp.l),z=Number(!!inp.b)-Number(!!inp.f);
  const factor=slow?F(F(.3)*F(.98)):F(.98);
  x*=factor;z*=factor;
  const len=x*x+z*z;
  if(len>1){const m=Math.sqrt(len);x/=m;z/=m}
  const a=indexFor(inp);
  return {x,z,sin:SIN[a&65535],cos:-SIN[F(a+16384)&65535]};
}

// input: {f,b,l,r,jump,sneak,sprintKey,yaw}. Mutates state `s`; returns events.
// env: {climbables:[full-block cells]} (legacy env.ladders is accepted).
export function tick(s,inp,world,P=PROFILE,env=null){
  const ev={jumped:false,landed:false,landSpeed:0,bounced:false,fell:false};
  const sneak=!!inp.sneak;
  // LocalPlayer.crouching drives KeyboardInput.tick(isMovingSlowly()).
  const standingFits=noCollision(world,bodyBox(s.x,s.y,s.z,P,'stand'));
  const crouchInput=sneak||!standingFits;
  const {x:fx,z:fz,cos:c,sin:sn}=movementInput(inp,crouchInput);

  // LivingEntity.aiStep: MIN_MOVEMENT_DISTANCE zeroing.
  if(Math.abs(s.vx)<P.thr)s.vx=0;if(Math.abs(s.vy)<P.thr)s.vy=0;if(Math.abs(s.vz)<P.thr)s.vz=0;
  const wasG=s.ground,wasSprint=s.sprint;
  sprintInput(s,inp,crouchInput);
  const support=wasG?frictionBlock(world,s.x,s.y,s.z):null;

  const climbStart=climbableAt(env,s);
  // LivingEntity.aiStep jump gate: onGround only; ladders climb via the 0.2 impulse below.
  if(s.jcd>0)s.jcd--;
  if(!inp.jump)s.jcd=0;
  if(inp.jump&&s.ground&&s.jcd<=0){
    s.vy=F(P.jumpV)*(support?.t==='honey'?.5:1);s.jcd=P.jumpCD;ev.jumped=true;
    if(s.sprint){s.vx-=F(sn*F(P.boost));s.vz-=F(c*F(P.boost))}
  }

  // LivingEntity.travel: ground friction/acceleration, then air.
  const slip=F(slipOf(support));
  const f4=wasG?F(slip*F(P.adrag)):F(P.adrag);
  // Player.aiStep sets flyingSpeed after travel, for use on the following tick.
  const f5=wasG?F(F(F(P.gAcc)*(s.sprint?P.sprintM:1))*F(F(.21600002)/F(F(slip*slip)*slip))):
    F(F(P.aAcc)*(wasSprint?P.sprintM:1));
  const ax=fx*f5,az=fz*f5;
  s.vx+=ax*c+az*sn;s.vz+=az*c-ax*sn;

  // LivingEntity.handleOnClimbable before move.
  if(climbStart){
    s.fallDistance=0;
    const limit=F(P.ladderDown);
    s.vx=Math.max(-limit,Math.min(limit,s.vx));
    s.vz=Math.max(-limit,Math.min(limit,s.vz));
    if(s.vy<-limit)s.vy=-limit;
    if(sneak&&s.vy<0)s.vy=0;
  }

  // Entity.move.
  let vy0=s.vy,dx=s.vx,dz=s.vz;
  if(env?.web){
    dx*=.25;dz*=.25;vy0*=F(.05);
    s.vx=s.vy=s.vz=s.fallDistance=0;
  }
  const r=moveBody(world,s,dx,vy0,dz,P,sneak,inp.classicSneak);
  if(r.hitX)s.vx=0;
  if(r.hitZ)s.vz=0;

  // Block.updateEntityAfterFallOn / SlimeBlock.bounceUp.
  const below=surfaceUnder(world,s.x,s.y,s.z);
  const landed=r.hitY&&vy0<0;
  s.ground=landed;
  s.on=s.ground?(below?.landing||below):null;
  if(r.hitY){
    if(below&&below.t==='slime'&&!sneak){
      if(vy0<0){s.vy=-vy0;ev.bounced=true}else s.vy=0;
    }else s.vy=0;
  }
  // LivingEntity.handleRelativeFrictionAndCalculateMovement: climb after move.
  const climbEnd=climbableAt(env,s);
  const hit=(r.hitX&&Math.abs(dx-r.dx)>=MINOR)||(r.hitZ&&Math.abs(dz-r.dz)>=MINOR);
  if((hit||inp.jump)&&climbEnd){s.vy=P.ladderUp;s.fallDistance=0}
  s.ladder=climbEnd;

  // SlimeBlock.stepOn: damp horizontal motion while resting.
  if(s.ground&&below&&below.t==='slime'&&!sneak&&Math.abs(s.vy)<.1){
    const d0=.4+Math.abs(s.vy)*.2;s.vx*=d0;s.vz*=d0;
  }
  if(!wasG&&s.ground&&vy0<-P.landEventSpeed){ev.landed=true;ev.landSpeed=vy0}

  // LocalPlayer.isHorizontalCollisionMinor + sprint cancellation.
  let minor=false;
  const wx=fx*c+fz*sn,wz=-fx*sn+fz*c;
  const i2=wx*wx+wz*wz,j2=r.dx*r.dx+r.dz*r.dz;
  if(hit&&i2>=MINOR&&j2>=MINOR){
    const dot=wx*r.dx+wz*r.dz;
    minor=Math.acos(Math.max(-1,Math.min(1,dot/Math.sqrt(i2*j2))))<0.13962634;
  }
  s.lastHit=hit;s.lastMinor=minor;

  // Entity.move applies inside-block effects and speed factors before travel drag.
  if(!landed&&s.vy<-.08&&env?.honey){
    const radius=F(P.w)/2;
    for(const h of env.honey){
      const d=Math.max(Math.abs(s.x-h.x),Math.abs(s.z-h.z));
      if(s.y>=h.y-EPS||s.y+F(s.pose==='swim'?P.swimH:s.pose==='crouch'?P.crouchH:P.h)<=h.y-h.th+.001||
         d<=7/16+radius+EPS||d>=.5+radius-.001)continue;
      if(s.vy<-.13){const k=-.05/s.vy;s.vx*=k;s.vz*=k}
      s.vy=-.05;s.fallDistance=0;break;
    }
  }
  if(below&&(below.t==='honey'||below.t==='soul')&&s.y<below.y+(below.t==='honey'?9/16:5/8)+EPS){
    s.vx*=F(.4);s.vz*=F(.4);
  }
  // Entity.travel gravity/drag (no artificial terminal clamp).
  s.vx*=f4;s.vz*=f4;s.vy=(s.vy-P.grav)*F(P.vdrag);
  // Entity.checkFallDamage: accumulate only the clipped downward movement, reset when grounded.
  if(s.ground)s.fallDistance=0;else if(r.dy<0)s.fallDistance=F(s.fallDistance-r.dy);

  // Player.updatePlayerPose runs at the end of the player tick.
  const canStand=noCollision(world,bodyBox(s.x,s.y,s.z,P,'stand'));
  const canCrouch=canStand||noCollision(world,bodyBox(s.x,s.y,s.z,P,'crouch'));
  const canSwim=canCrouch||noCollision(world,bodyBox(s.x,s.y,s.z,P,'swim'));
  if(canSwim){
    let pose=sneak||!canStand?'crouch':'stand';
    if(pose==='crouch'&&!canCrouch)pose='swim';
    if(pose==='stand'&&!canStand)pose=canCrouch?'crouch':'swim';
    s.pose=pose;
  }

  if(s.y<P.voidY)ev.fell=true;
  return ev;
}
