import assert from 'node:assert/strict';
import {appendLadder,appendTrapdoor} from '../src/block-models.js';
import {skinFor} from '../src/block-skins.js';
import {ladderPanelBox,trapdoorBoxes} from '../src/mechanics.js';

// The original Trials unit models are the reference for all other sizes.
const plank=skinFor('ladder').tile;
for(const [w,d] of [[1,3/16],[3/16,1]]){
 const boxes=[],side=w<d;
 appendLadder(boxes,0,.5,0,w,1,d);
 assert.deepEqual(boxes,[
  ...[-.39,.39].map(offset=>[side?0:offset,.5,side?offset:0,.11,1,.11,0xa36b36,plank]),
  ...[0,1,2].map(i=>[0,1-(i+.5)/3,0,w,.105,d,0xf5be6d,plank])
 ]);
}
const iron=skinFor('iron_trapdoor'),flat=[];
appendTrapdoor(flat,0,0,0,1,3/16,1,'iron_trapdoor');
assert.deepEqual(flat,[-11/32,0,11/32].map(x=>[x,0,0,5/16,3/16,1,iron.color,iron.tile]));

function checkBounds(parts,cx,cy,cz,w,h,d){
 for(const [axis,center,size] of [[0,cx,w],[1,cy,h],[2,cz,d]]){
  const lows=parts.map(p=>p[axis]-p[axis+3]/2);
  const highs=parts.map(p=>p[axis]+p[axis+3]/2);
  assert.ok(Math.abs(Math.min(...lows)-(center-size/2))<1e-9);
  assert.ok(Math.abs(Math.max(...highs)-(center+size/2))<1e-9);
 }
}
for(const facing of ['N','S','E','W']){
 for(const th of [.125,.5,1,2.25,7]){
  const q=ladderPanelBox({x:2,y:6,z:-3,w:1.5,d:1.25,th,facing}),boxes=[];
  const bounds=[q.cx,q.cy,q.cz,q.sx,q.sy,q.sz];
  appendLadder(boxes,...bounds);
  assert.equal(boxes.length,2+Math.max(1,Math.round(th*3)));
  checkBounds(boxes,...bounds);
 }
 for(const half of ['top','bottom']){
  const doors=trapdoorBoxes({x:3,y:5,z:-2,w:.75,d:1.5,hinge:facing,half,openHeight:.625});
  for(const b of [doors.closed,doors.open]){
   const bounds=[b.x,b.y-b.th/2,b.z,b.w,b.th,b.d],boxes=[];
   appendTrapdoor(boxes,...bounds);
   assert.equal(boxes.length,3);
   checkBounds(boxes,...bounds);
   for(const part of boxes){
    assert.deepEqual(part.slice(6),[skinFor('oak_trapdoor').color,skinFor('oak_trapdoor').tile]);
    assert.equal(part[4],b===doors.open?b.th*5/16:b.th);
   }
  }
 }
}
console.log('Trials model parity and ladder/trapdoor bounds passed');
