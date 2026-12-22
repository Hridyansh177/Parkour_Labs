// Pure block-placing rules (Phase 2) on top of the BoxWorld. No DOM / Three.js.
// Placement happens at the start of a game tick, before physics, using the pose left by the previous
// tick. Everything vanilla-derived lives here so it can be retuned in one place.
import {PROFILE,blockViewVector} from './physics.js';

export const BUILD={
  // 1.18.1 MultiPlayerGameMode.getPickRange, Minecraft.startUseItem and Player eye heights.
  REACH:4.5,
  REPEAT_TICKS:4,
  EYE:{stand:1.62,crouch:1.27,swim:0.4},
  WOOL:{t:'wool',kind:'block',color:0xffffff}
};

// Physics pose, not the camera's smoothed eye height.
export function eyeOf(state){
  return state.pose==='crouch'?BUILD.EYE.crouch:state.pose==='swim'?BUILD.EYE.swim:BUILD.EYE.stand;
}

// Gameplay uses the physical pose at tick start, never the bobbed camera.
function pickForBuild(world,state,yaw,pitch){
  const origin=[state.x,state.y+Math.fround(eyeOf(state)),state.z];
  return world.clipBlocks(origin,blockViewVector(yaw,pitch),BUILD.REACH);
}

// Continuous ray helper for geometric queries. Same direction formula as the camera in index.html: yaw 0 looks toward -Z.
export function aimRay(state,yaw,pitch){
  const c=Math.cos(pitch);
  return{origin:[state.x,state.y+eyeOf(state),state.z],
    dir:[-Math.sin(yaw)*c,Math.sin(pitch),-Math.cos(yaw)*c]};
}

// Nearest piece along the ray, including placed blocks. The hit is BoxWorld.raycast's shape:
// {piece, src, t, face, point, cell}; reach is the eye-to-hit distance in blocks.
export function pickBlock(world,ray,reach=BUILD.REACH){
  return world.raycast(ray.origin,ray.dir,reach);
}

// The candidate cell is the cell beside the hit face. v1 only places against whole-cell faces, so a
// half-block slab or a 3/16 ladder panel (face not on an integer coordinate) has no cell.
export function placementCell(hit){
  if(!hit)return null;
  if(hit.inside)return hit.cell.map((v,i)=>v+hit.face[i]);
  const axis=hit.face[0]?0:hit.face[1]?1:2;
  const c=hit.point[axis];
  if(Math.abs(c-Math.round(c))>=1e-9)return null;
  return[hit.cell[0]+hit.face[0],hit.cell[1]+hit.face[1],hit.cell[2]+hit.face[2]];
}

// bounds = {x0,x1,y0,y1,z0,z1} in cells, half-open like Minecraft's block positions.
// Free, inside the build zone, and not strictly overlapping the player's current pose box
// EntityGetter.isUnobstructed joins the boxes. IndirectMerger collapses flush planes.
export function canPlace(world,cell,state,bounds,P=PROFILE){
  const[ix,iy,iz]=cell;
  if(!(bounds.x0<=ix&&ix<bounds.x1&&bounds.y0<=iy&&iy<bounds.y1&&bounds.z0<=iz&&iz<bounds.z1))
    return{ok:false,reason:'out_of_bounds'};
  if(!world.isCellFree(ix,iy,iz))return{ok:false,reason:'occupied'};
  const h=Math.fround(state.pose==='crouch'?P.crouchH:state.pose==='swim'?P.swimH:P.h),w=Math.fround(P.w)/2;
  const e=1e-7;
  if(state.x+w>ix+e&&state.x-w<ix+1-e&&state.y+h>iy+e&&state.y<iy+1-e&&state.z+w>iz+e&&state.z-w<iz+1-e)
    return{ok:false,reason:'in_player'};
  return{ok:true};
}

// On a diagonal, prefer the step just placed over the block across the corner.
// Choose the face by local cell lookups, then verify visibility with one ray.
function diagonalHit(world,state,dx,dz,pitch){
  const {x,y,z}=state,ix=Math.floor(x),iz=Math.floor(z),iy=y-1;
  const sx=Math.sign(dx),sz=Math.sign(dz);
  const ax=ix+(sx>0?1:0)-x,az=iz+(sz>0?1:0)-z;
  const nearX=Math.abs(ax)<=PROFILE.w/2,nearZ=Math.abs(az)<=PROFILE.w/2;
  if(!nearX&&!nearZ)return null;
  const acrossX=nearX&&!world.isCellFree(ix+sx,iy,iz);
  const acrossZ=nearZ&&!world.isCellFree(ix,iy,iz+sz);
  const corner=!acrossX&&!acrossZ;
  if(corner&&(!nearX||!nearZ||world.isCellFree(ix+sx,iy,iz+sz)))return null;
  const useX=corner?ax/dx>=az/dz:acrossX&&(!acrossZ||ax/dx>=az/dz);
  // Aim just inside the chosen face to avoid an ambiguous grid-line hit.
  let a=ax,c=az;
  if(useX)c=corner?az+sz*.04:sz*Math.min(Math.abs(ax*dz/dx),Math.max(0,Math.abs(az)-.04));
  else a=corner?ax+sx*.04:sx*Math.min(Math.abs(az*dx/dz),Math.max(0,Math.abs(ax)-.04));
  const eye=Math.fround(eyeOf(state)),drop=eye+.55;
  const len=Math.sqrt(a*a+c*c+drop*drop);
  // Limit the total correction across both yaw and pitch.
  const projection=(a*dx+c*dz)*Math.cos(pitch)-drop*Math.sin(pitch);
  if(projection<len*Math.cos(13*Math.PI/180))return null;
  const hit=world.clipBlocks([x,y+eye,z],[a/len,-drop/len,c/len],BUILD.REACH);
  return hit&&!hit.inside&&hit.cell[1]===iy&&hit.face[useX?0:2]===-(useX?sx:sz)?hit:null;
}

function bridgeHit(world,state,yaw,pitch){
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  if(Math.abs(dx)>=.4&&Math.abs(dz)>=.4)return diagonalHit(world,state,dx,dz,pitch);
  function crossing(pos,dir){
    if(Math.abs(dir)<1e-6)return 0;
    const offset=Math.round(pos)-pos;
    if(Math.abs(offset)>PROFILE.w/2)return 0;
    const d=offset/dir;
    return d>0&&d<=.43?d:0;
  }
  const distance=Math.max(crossing(state.x,dx),crossing(state.z,dz));
  if(!distance)return null;
  const corrected=-Math.atan2(eyeOf(state)+.35,distance);
  if(Math.abs(corrected-pitch)>10*Math.PI/180)return null;
  const hit=pickForBuild(world,state,yaw,corrected);
  return hit&&!hit.inside&&!hit.face[1]&&hit.cell[1]+1===state.y?hit:null;
}

// Builder state lives beside the world: placed solids in insertion order, and the repeat counter.
// Every call decrements a positive counter first. A click (`pressed`) ignores the counter; `held`
// only fires at 0. Every attempt, placed or refused, resets it, like the vanilla use item cadence.
export function createBuilder({world,bounds,onAdd,onRemove,bridgeAssist=false}){
  const placed=new Set(),added=onAdd||(()=>{}),removed=onRemove||(()=>{});
  const pending=[];
  let delay=0;
  function preview(state,yaw,pitch){
    const hit=pickForBuild(world,state,yaw,pitch);
    const cell=placementCell(hit);
    const check=cell?canPlace(world,cell,state,bounds):{ok:false,reason:hit?'no_face':'no_target'};
    // Never override a valid placement or redirect a removal.
    if(bridgeAssist&&state.ground&&pitch<-65*Math.PI/180&&
       (!hit||(check.reason==='in_player'&&hit.face[1]===1&&hit.cell[1]+1===state.y))){
      const side=bridgeHit(world,state,yaw,pitch),next=placementCell(side);
      if(next&&canPlace(world,next,state,bounds).ok)
        return {ok:true,assisted:true,cell:next,hit:side,selected:side.cell,edgeMiss:false,removable:!!hit&&placed.has(hit.src)};
    }
    // A steep downward miss while supported is a useful cue on a bridge lip.
    const edgeMiss=!hit&&state.ground&&state.pose==='crouch'&&pitch<-80*Math.PI/180;
    return {ok:check.ok,reason:check.reason,cell,hit,selected:hit?.cell??null,edgeMiss,removable:!!hit&&placed.has(hit.src)};
  }
  function attempt(state,yaw,pitch){
    const {ok,cell,reason}=preview(state,yaw,pitch);
    if(!ok)return cell?{placed:false,cell,reason}:{placed:false,reason};
    const[ix,iy,iz]=cell;
    const solid={x:ix+.5,z:iz+.5,y:iy+1,w:1,d:1,th:1,...BUILD.WOOL,id:`wool:${ix},${iy},${iz}`};
    world.add(solid);placed.add(solid);added(solid);
    return{placed:true,cell};
  }
  return{
    preview,
    setBridgeAssist(enabled){bridgeAssist=enabled},
    // Capture click direction at input time. Always check reach and occupancy
    // against the live world at the start of the simulation tick.
    click(yaw,pitch,remove=false){pending.push({yaw,pitch,remove})},
    cancel(){pending.length=0},
    tryPlace(state,yaw,pitch,{pressed=false,held=false}={}){
      if(delay>0)delay--;
      if(pending.length){
        // Resolve each ray after earlier edits. Report one action for audiovisual
        // feedback even when the mouse delivers several events between ticks.
        let result=null;
        for(const click of pending){
          if(click.remove){
            const hit=pickForBuild(world,state,click.yaw,click.pitch);
            if(!hit||!placed.has(hit.src))continue;
            world.remove(hit.src);placed.delete(hit.src);removed(hit.src);
            result={placed:false,removed:true,cell:hit.cell};
          }else{
            const next=attempt(state,click.yaw,click.pitch);
            delay=BUILD.REPEAT_TICKS;
            if(next.placed||!result)result=next;
          }
        }
        pending.length=0;
        return result||{placed:false,removed:false};
      }
      if(!(pressed||(held&&delay===0)))return{placed:false};
      const result=attempt(state,yaw,pitch);
      delay=BUILD.REPEAT_TICKS;
      return result;
    },
    clear(){
      for(const s of placed){world.remove(s);removed(s)}
      placed.clear();delay=0;pending.length=0;
    },
    count(){return placed.size},
    blocks(){return [...placed]},
    target(state,yaw,pitch){
      const result=preview(state,yaw,pitch);
      return result.ok?result.cell:null;
    }
  };
}
