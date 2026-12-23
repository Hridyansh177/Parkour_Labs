import assert from 'node:assert/strict';
import {appendBlockProp} from '../src/block-props.js';
import {skinFor,skinNames} from '../src/block-skins.js';
import {generateMixed,compileMixed} from '../src/mixed.js';

const empty=[];
for(const p of [{id:'mixed-deck'},{name:'oak_fence'},{name:'jungle_fence'}]){
 assert.equal(appendBlockProp(empty,p),false);
}
assert.equal(empty.length,0);

for(const slabs of [true,false]){
 const options={seed:'quay-Intermediate',difficulty:'Intermediate',slabs};
 const solids=compileMixed(generateMixed(options).course).solids;
 for(const id of ['mixed-fence','mixed-pot']){
  const p=Object.freeze(solids.find(p=>p.id===id));
  assert.ok(p,id);
  const boxes=[];
  assert.equal(appendBlockProp(boxes,p),true);
  assert.equal(boxes.length,id==='mixed-fence'?2:slabs?6:7);
  assert.equal(boxes.at(-1)[7],skinFor(id==='mixed-fence'?'oak_fence':'dirt').tile);
  for(const [i,box] of boxes.entries()){
   assert.equal(box.length,8);
   assert.ok(box.every(Number.isFinite));
   assert.ok(skinNames[box[7]]);
   // No solid overlap or competing exterior faces between the pieces.
   for(const other of boxes.slice(0,i)){
    assert.ok([0,1,2].some(a=>Math.abs(box[a]-other[a])+1e-9>=(box[a+3]+other[a+3])/2));
   }
  }
  for(const [a,low,high] of [[0,p.x-p.w/2,p.x+p.w/2],[1,p.y-(p.th||1),p.y],[2,p.z-p.d/2,p.z+p.d/2]]){
   assert.ok(Math.abs(Math.min(...boxes.map(b=>b[a]-b[a+3]/2))-low)<1e-9);
   assert.ok(Math.abs(Math.max(...boxes.map(b=>b[a]+b[a+3]/2))-high)<1e-9);
  }
 }
}
console.log('Mixed post and pot models fit the collision footprint with slabs on and off');
