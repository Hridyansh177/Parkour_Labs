import {skinFor} from './block-skins.js';

// Visual instances only. Each tuple describes a centered box in the shared
// texture atlas, ready for the same batch as the surrounding blocks.
const ladderTile=skinFor('ladder').tile;

export function appendLadder(boxes,x,cy,z,w,h,d){
 const side=w<d,span=Math.max(w,d);
 const rail=Math.min(.11,span*.11,w,d);
 for(const sign of [-1,1]){
  const offset=sign*.39*span;
  boxes.push([x+(side?0:offset),cy,z+(side?offset:0),rail,h,rail,0xa36b36,ladderTile]);
 }
 // Tall panels use continuous rails. Partial heights keep the same density
 // of rungs without extending past the ends of the panel.
 const count=Math.max(1,Math.round(h*3)),pitch=h/count;
 const thickness=Math.min(.105,pitch*.315);
 for(let j=0;j<count;j++){
  boxes.push([x,cy+h/2-(j+.5)*h/count,z,w,thickness,d,0xf5be6d,ladderTile]);
 }
}

export function appendTrapdoor(boxes,x,cy,z,w,h,d,name='oak_trapdoor',fallback,vertical=h>Math.min(w,d)){
 const {color,tile}=skinFor(name,fallback);
 // Trials uses three 5/16 boards separated by two 1/32 gaps. Split along
 // X when flat and along Y when upright, regardless of the hinge side.
 for(let k=-1;k<=1;k++){
  const offset=k*.34375;
  boxes.push([x+(vertical?0:offset*w),cy+(vertical?offset*h:0),z,
   vertical?w:w*.3125,vertical?h*.3125:h,d,color,tile]);
 }
}
