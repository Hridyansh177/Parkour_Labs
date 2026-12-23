import assert from 'node:assert/strict';
import {BLOCKS} from '../src/editor-model.js';
import {skinFor} from '../src/block-skins.js';
import {editorSkin} from '../src/editor-skins.js';

const aliases={
 grass:'grass_block',dirt:'dirt',sand:'sand',gravel:'gravel',snow:'snow_block',
 stone:'stone',cobble:'cobblestone',stonebrick:'stone_bricks',bricks:'bricks',
 quartz:'quartz_block',obsidian:'obsidian',oak:'oak_planks',spruce:'spruce_planks',
 birch:'birch_planks',darkoak:'dark_oak_planks',wool_white:'white_wool',
 wool_red:'red_wool',wool_blue:'blue_wool',wool_yellow:'yellow_wool',wool_black:'black_wool',
 ice:'ice',packedice:'packed_ice',slime:'slime_block'
};
const colors=new Set();
for(const [id,{color,role}] of Object.entries(BLOCKS)){
 assert.ok(!colors.has(color),id+' must have a unique saved palette color');
 colors.add(color);
 const expected=role==='normal'?skinFor(aliases[id]):{tile:skinFor('metal').tile,color};
 assert.deepEqual(editorSkin(color),expected,id);
 assert.equal(editorSkin(color),editorSkin(color),'cached '+id);
}
assert.equal(editorSkin(undefined),null);
assert.equal(editorSkin(0x123456),null);
console.log(colors.size,'editor block skins match the shared palette');
