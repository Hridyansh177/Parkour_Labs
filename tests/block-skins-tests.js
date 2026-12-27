import assert from 'node:assert/strict';
import {skinFor,skinPixels,skinNames} from '../src/block-skins.js';
import {MAIN_ROUTES,buildCourse} from '../src/courses.js';
import {courseData} from '../src/mcc28.js';

for(const [a,b] of [['n','stone'],['stone','stone_slab'],['stone','stone_stairs'],['ice','packed_ice'],['slime','slime_block'],['wood','oak_planks'],['wool','white_wool'],['trapdoor','oak_trapdoor']]){
 assert.deepEqual(skinFor(a),skinFor(b),a+' / '+b);
}
assert.notEqual(skinFor('stone').tile,skinFor('stone_bricks').tile);
assert.notEqual(skinFor('stone').tile,skinFor('cobblestone').tile);
assert.notEqual(skinFor('stone').tile,skinFor('blackstone').tile);
assert.equal(skinFor('red_wool',0xff0000).color,0xff0000);
const patterns=new Set();
for(const kind of skinNames){
 const pixels=skinPixels(kind);
 assert.deepEqual(pixels,skinPixels(kind));
 assert.equal(pixels.length,256);
 assert.ok(new Set(pixels).size>3);
 patterns.add(pixels.join());
}
assert.equal(patterns.size,skinNames.length);
for(const name of courseData.keys){
 const {tile}=skinFor(name.split('|')[0]);
 assert.ok(tile>=0&&tile<16);
}
for(const course of MAIN_ROUTES)for(const p of buildCourse(course).solids){
 if(p.t==='n'&&p.surface==='stone'&&p.color===undefined)assert.deepEqual(skinFor(p.t),skinFor('stone'));
}
console.log('Shared material palette, Campaign and Trials mappings passed');

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const page=readFileSync(new URL('../src/world-renderer.js',import.meta.url),'utf8');
const lookup=page.slice(page.indexOf('function surfaceFor('),page.indexOf('function updateDetail('));
for(const mixed of [false,true]){
 const backdrop={top:'theme',side:'wall'};
 const surface=runInNewContext(lookup+';surfaceFor',{backdrop,G:{course:{remix:{mixed}}},mat:k=>k,cmat:c=>c,skinMaterial:skinFor});
 for(const [t,name] of [['n','stone'],['ice','packed_ice'],['slime','slime_block']]){
  assert.deepEqual(surface({kind:'platform',t}),skinFor(name));
 }
 assert.equal(surface({kind:'platform',t:'n',color:123}),123);
 assert.equal(surface({kind:'platform',t:'cp'}),'cp');
 backdrop.pads={finish:'finish'};
 assert.equal(surface({kind:'platform',t:'n'}),'theme');
}
console.log('Regular and Remix surfaces match Trials while preserving signs, colors and pads');

for(const [name,kind] of [['andesite_stairs','stone'],['warped_slab','plank'],['jungle_stairs','plank'],
 ['azalea_leaves','turf'],['stripped_warped_hyphae','bark'],['iron_trapdoor','metal'],['sand','sand']]){
 assert.equal(skinNames[skinFor(name).tile],kind,name);
}
assert.ok(!page.includes('function blockTexture('),'Obstacles uses the shared pixel generator');
console.log('Obstacle textures and Trials families passed');
