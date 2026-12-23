import assert from 'node:assert/strict';
import {skinFor,skinNames} from '../src/block-skins.js';
import {courseData} from '../src/mcc28.js';
import {routeSkins} from '../src/final-routes.js';
import {obstacleThemes} from '../src/obstacle-scenery.js';

// Atlas order is shared by per-material maps and instanced Trials geometry.
assert.equal(skinNames.length,16);
skinNames.forEach((name,index)=>assert.equal(skinFor(name).tile,index,name));
for(const name of [...Object.values(routeSkins),...Object.values(obstacleThemes).map(t=>t.palette[6])]){
 assert.notEqual(skinFor(name).tile,skinFor('grain').tile,name);
}
const names=new Set(courseData.keys.map(key=>key.split('|')[0]));
for(const name of names){
 const {tile,color}=skinFor(name);
 assert.ok(Number.isInteger(tile)&&tile>=0&&tile<16,name);
 assert.ok(Number.isInteger(color)&&color>=0&&color<=0xffffff,name);
}
for(const family of [
 ['wood','oak_planks','plank','boards','oak_slab','oak_stairs','trapdoor','oak_trapdoor','gate','oak_fence_gate','fence','oak_fence'],
 ['ladder','spruce_planks','spruce_slab','spruce_stairs','spruce_trapdoor'],
 ['dark_oak_planks','dark_oak_fence','dark_oak_stairs'],
 ['ice','packed_ice','blue_ice'],['smooth_stone','smooth_stone_slab'],
 ['pot','flower_pot'],['carpet','white_carpet','white_wool','wool'],
 ['red_wool','red_carpet'],['light_blue_wool','light_blue_carpet'],
 ['moss_carpet','moss_block'],['sandstone','sandstone_stairs','sandstone_slab']
]){
 const [parent,...variants]=family;
 for(const name of variants)assert.deepEqual(skinFor(name),skinFor(parent),name);
}
for(const [name,color] of [['ladder',0x98673d],['light_blue_wool',0x74d7ff],
 ['red_wool',0xd73944],['warped_planks',0x349797],['flower_pot',0xb94e30],
 ['lantern',0xffcb54],['barrier',0],['red_glazed_terracotta',0xba3440]]){
 assert.equal(skinFor(name).color,color,name);
}
assert.equal(skinFor('red_wool',0).color,0);
assert.equal(skinFor('red_wool').color,0xd73944);
assert.equal(skinFor('flower_pot').tile,skinFor('terracotta').tile);
assert.notEqual(skinFor('oak_planks').color,skinFor('dark_oak_planks').color);
assert.notEqual(skinFor('obsidian').tile,skinFor('gravel').tile);
console.log('Shared block palette passed for',names.size,'Trials names, route materials and obstacle themes');
