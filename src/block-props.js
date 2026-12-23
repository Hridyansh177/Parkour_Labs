import {skinFor} from './block-skins.js';

const oak=skinFor('oak_fence',0xc38b57);
const clay=skinFor('flower_pot',0xb94e30);
const soil=skinFor('dirt');

// Emit the entire landing into the opaque atlas batch. The caller skips the
// regular terrain box only when this returns true. Physics keeps the original.
export function appendBlockProp(boxes,p){
 const pot=p.id==='mixed-pot'||p.name==='flower_pot';
 if(!pot&&p.id!=='mixed-fence')return false;
 const {x,y,z,w,d,th:h=1}=p;
 if(!pot){
  // Mixed uses the exact top of the post as its jump target. Never apply
  // the visual height reduction used by connected fences in the Trials map.
  const cap=Math.min(h/4,2/16);
  boxes.push([x,y-(h+cap)/2,z,w,h-cap,d,oak.color,oak.tile],
             [x,y-cap/2,z,w,cap,d,0xf5bd69,oak.tile]);
  return true;
 }
 // A full-height platform (slabs disabled) supports the same six-pixel pot.
 const height=Math.min(h,6/16),rim=height/3;
 if(h>height)boxes.push([x,y-(h+height)/2,z,w,h-height,d,oak.color,oak.tile]);
 boxes.push([x,y-(height+rim)/2,z,w,height-rim,d,clay.color,clay.tile]);
 // Four non-overlapping lip pieces surround a slightly recessed soil surface.
 const px=w/6,pz=d/6;
 for(const sign of [-1,1]){
  boxes.push([x,y-rim/2,z+sign*(d-pz)/2,w,rim,pz,0xf08451,clay.tile],
             [x+sign*(w-px)/2,y-rim/2,z,px,rim,d-2*pz,0xf08451,clay.tile]);
 }
 boxes.push([x,y-rim*.625,z,w-2*px,rim*.75,d-2*pz,0x673d2b,soil.tile]);
 return true;
}
