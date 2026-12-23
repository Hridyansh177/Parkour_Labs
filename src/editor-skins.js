import {BLOCKS} from './editor-model.js';
import {skinFor} from './block-skins.js';

// Compiled editor platforms retain the original palette color as their type
// identifier. Resolve that color at render time so existing saves still work.
const names={
 grass:'grass_block',snow:'snow_block',cobble:'cobblestone',stonebrick:'stone_bricks',
 quartz:'quartz_block',oak:'oak_planks',spruce:'spruce_planks',birch:'birch_planks',
 darkoak:'dark_oak_planks',packedice:'packed_ice',slime:'slime_block'
};
const skins=new Map();
for(const [id,{color,role}] of Object.entries(BLOCKS)){
 const name=names[id]??id.replace(/^wool_(.+)$/,'$1_wool');
 const skin=role==='normal'?skinFor(name):{tile:skinFor('metal').tile,color};
 skins.set(color,skin);
}

export function editorSkin(color){
 return skins.get(color)??null;
}
