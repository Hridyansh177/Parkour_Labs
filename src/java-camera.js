import {PROFILE} from './physics.js';

const rad=Math.PI/180;
const mix=(a,b,t)=>a+(b-a)*t;
const f=Math.fround;

// Java 1.18.1 MouseHandler.turnPlayer and Entity.turn. The menu shows 0–200%.
export function mouseRadians(delta,percent){
  const scale=percent/200*f(.6)+f(.2);
  return f(f(delta*scale*scale*scale*8)*f(.15))*rad;
}

// Keep the 20 Hz history independent of the display refresh rate.
export function javaCamera(){
  const out={};
  const camera={
    reset(yaw=0,pitch=0){
      this.walk=this.delta=this.oldBob=this.bob=0;
      this.eye=this.oldEye=1.62;
      this.factor=this.oldFactor=1;
      this.yaw=this.oldYaw=yaw;this.pitch=this.oldPitch=pitch;
    },
    tick(s,distance,yaw,pitch){
      this.oldEye=this.eye;
      this.eye=mix(this.eye,s.pose==='swim'?.4:s.pose==='crouch'?1.27:1.62,.5);
      this.oldFactor=this.factor;
      this.factor=mix(this.factor,s.sprint?(1+PROFILE.sprintM)/2:1,.5);
      this.oldBob=this.bob;
      const speed=s.ground&&s.pose!=='swim'?Math.min(.1,Math.hypot(s.vx,s.vz)):0;
      this.bob=mix(this.bob,speed,.4);
      this.delta=distance*.6;
      this.walk+=this.delta;
      this.oldYaw=this.yaw;this.oldPitch=this.pitch;
      this.yaw=mix(this.yaw,yaw,.5);this.pitch=mix(this.pitch,pitch,.5);
    },
    sample(alpha,yaw,pitch,settings,reduced){
      out.eye=mix(this.oldEye,this.eye,alpha);
      const effects=reduced?0:(settings.fovEffects??(settings.fovk?100:0))/100;
      out.fov=settings.fov*mix(1,mix(this.oldFactor,this.factor,alpha),effects);
      out.waterScale=mix(1,6/7,effects);
      // GameRenderer.bobView advances from the current walk distance.
      const amplitude=settings.bob&&!reduced?mix(this.oldBob,this.bob,alpha):0;
      const phase=-(this.walk+this.delta*alpha)*Math.PI;
      const sway=Math.sin(phase)*amplitude;
      out.x=sway*.5;out.y=-Math.abs(Math.cos(phase)*amplitude);
      out.roll=sway*3*rad;out.tilt=Math.abs(Math.cos(phase-.2)*amplitude)*5*rad;
      // LocalPlayer smooths the arm independently. Our input axes have opposite signs.
      out.handYaw=reduced?0:(mix(this.oldYaw,this.yaw,alpha)-yaw)*.1;
      out.handPitch=reduced?0:(mix(this.oldPitch,this.pitch,alpha)-pitch)*.1;
      return out;
    }
  };
  camera.reset();
  return camera;
}

// Intersect a camera segment with the same clipped boxes used by BoxWorld.
// Return the fraction along the segment, so the ray needs no normalization.
function entry(b,x,y,z,dx,dy,dz){
  let lo=-Infinity,hi=1;
  if(dx===0){if(x<b.minX||x>b.maxX)return Infinity}
  else{
    lo=((dx>0?b.minX:b.maxX)-x)/dx;
    hi=Math.min(hi,((dx>0?b.maxX:b.minX)-x)/dx);
  }
  if(dy===0){if(y<b.minY||y>b.maxY)return Infinity}
  else{
    lo=Math.max(lo,((dy>0?b.minY:b.maxY)-y)/dy);
    hi=Math.min(hi,((dy>0?b.maxY:b.minY)-y)/dy);
  }
  if(dz===0){if(z<b.minZ||z>b.maxZ)return Infinity}
  else{
    lo=Math.max(lo,((dz>0?b.minZ:b.maxZ)-z)/dz);
    hi=Math.min(hi,((dz>0?b.maxZ:b.minZ)-z)/dz);
  }
  return lo>=0&&lo<=hi?lo:Infinity;
}

// Camera.getMaxZoom probes the eight camera corners only in third person.
export function thirdPersonDistance(world,eye,dir){
  let distance=4;
  // A single empty sweep rules out all eight rays in open space.
  const x2=eye.x-dir.x*distance,y2=eye.y-dir.y*distance,z2=eye.z-dir.z*distance;
  const boxes=world.query({minX:Math.min(eye.x,x2)-.21,maxX:Math.max(eye.x,x2)+.21,
    minY:Math.min(eye.y,y2)-.11,maxY:Math.max(eye.y,y2)+.11,
    minZ:Math.min(eye.z,z2)-.11,maxZ:Math.max(eye.z,z2)+.11});
  if(!boxes.length)return distance;
  for(let i=0;i<8&&distance>0;i++){
    const x=i&1?.1:-.1,y=i&2?.1:-.1,z=i&4?.1:-.1;
    // This version adds the Z corner offset to the ray's X endpoint too.
    const dx=-dir.x*distance+z,dy=-dir.y*distance,dz=-dir.z*distance;
    let t=Infinity;
    for(const b of boxes)t=Math.min(t,entry(b,eye.x+x,eye.y+y,eye.z+z,dx,dy,dz));
    if(t<=1)distance=Math.min(distance,Math.hypot(x+dx*t,y+dy*t,z+dz*t));
  }
  return distance;
}
