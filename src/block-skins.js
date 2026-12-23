// Original grayscale tiles. The same pixels can be tinted by a regular
// material or by a Trials instance without creating a texture per dye.
export const skinNames=['stone','cobble','masonry','brick','plank','bark','wool','ice',
 'slime','metal','turf','dirt','sand','snow','basalt','grain'];

// Trials' instance colors are also the defaults for ordinary terrain. Keep
// palettes and matchers outside the lookup so every mode shares one copy.
const dyes={white:0xf8fbff,light_gray:0xc1c4cb,gray:0x606577,black:0x292338,brown:0x805135,
 red:0xd73944,orange:0xf98933,yellow:0xffd435,lime:0x96d34b,green:0x368352,cyan:0x28aead,
 light_blue:0x74d7ff,blue:0x3558ca,purple:0x9145bf,pink:0xf395c0,magenta:0xce5abc};
const colors={clay:0xc0c8dd,barrier:0,nether_portal:0xb252ff,
 water:0x37a5ee,honey_block:0xffb434,chain:0x464758,sea_lantern:0xbaffec,
 lantern:0xffcb54,red_glazed_terracotta:0xba3440,rail:0x684638,hay_block:0xe7ae34,
 magma_block:0xff6123,beehive:0xebae50,bee_nest:0xf4ad40,honeycomb_block:0xf18c26,lava:0xff7a24,
 fire:0xffbf46,cobweb:0xf3f4fa,bamboo:0x95c655,player_head:0xca9269,player_wall_head:0xce9a6c,
 flower_pot:0xb94e30,gravel:0x857f7b,obsidian:0x251c38};
const families=[
 [/prismarine|warped|oxidized/,0x349797],[/leaf|leaves|moss|grass|vine|azalea|cactus|lily|roots/,0x65a848],
 [/dark_oak/,0x60412b],[/spruce|barrel|ladder|chest/,0x98673d],[/birch|sandstone/,0xf7db9c],[/jungle|oak|planks|acacia/,0xc38b57],
 [/nether|crimson/,0x643744],[/granite|brick$|^brick|terracotta|copper/,0xb9614c],
 [/dirt|farmland|dripstone/,0x905935],[/diorite|calcite|quartz|wool/,0xf4efeb],[/glass/,0xb1e9ff],
 [/blackstone|coal|bedrock/,0x423e52],[/amethyst|purpur/,0xad82cb],[/andesite|cobble/,0x858691]
];
function defaultTint(name){
 if(Object.hasOwn(colors,name))return colors[name];
 const dye=name.match(/^(light_blue|light_gray|[a-z]+)_/);
 if(dye&&Object.hasOwn(dyes,dye[1]))return dyes[dye[1]];
 for(const [pattern,color] of families)if(pattern.test(name))return color;
 return 0xa2a2ad;
}
const aliases={
 wood:'oak_planks',plank:'oak_planks',boards:'oak_planks',trapdoor:'oak_trapdoor',
 fence:'oak_fence',gate:'oak_fence_gate',fence_gate:'oak_fence_gate',pot:'flower_pot',carpet:'white_carpet',
 cobble:'cobblestone',masonry:'stone_bricks',bark:'oak_log'
};

export function skinFor(name,tint){
 if(Object.hasOwn(aliases,name))name=aliases[name];
 const skin=(kind,color=tint??defaultTint(name))=>({tile:skinNames.indexOf(kind),color});
 if(name==='n'||/^stone(_slab|_stairs)?$/.test(name))return skin('stone',0xa6aaad);
 if(/andesite|diorite|granite|dripstone|deepslate/.test(name))return skin('stone');
 if(name==='smooth_stone'||name==='smooth_stone_slab')return skin('stone',0xc6c8c9);
 if(name.includes('cobblestone'))return skin('cobble',name.startsWith('mossy')?0x899677:0x939699);
 if(/stone_brick/.test(name))return skin('masonry',0x9fa3a4);
 if(/brick/.test(name))return skin('brick');
 if(name.includes('basalt'))return skin('basalt',tint??0x514f5f);
 if(/blackstone|coal|obsidian/.test(name))return skin('basalt');
 if(name==='gravel')return skin('dirt');
 if(/^oak_(planks|trapdoor|slab|stairs|fence|fence_gate)$/.test(name))return skin('plank',0xc79860);
 if(/wood|log|hyphae|stem/.test(name))return skin('bark');
 if(/leaves|grass$|vine|azalea|moss_block|moss_carpet/.test(name))return skin('turf');
 if(/^(oak|dark_oak|acacia|birch|spruce|jungle|mangrove|warped|crimson|cherry)_/.test(name)||
    /planks|ladder/.test(name))return skin('plank');
 if(name==='white_wool'||name==='white_carpet'||name==='wool')return skin('wool',0xffffff);
 if(name.endsWith('_wool')||name.endsWith('_carpet'))return skin('wool');
 if(name==='ice'||name==='packed_ice'||name==='blue_ice')return skin('ice',0x96dbff);
 if(name==='slime'||name==='slime_block')return skin('slime',0x85e973);
 if(/iron_|metal/.test(name))return skin('metal',0xdce2e6);
 if(/copper|chain|anvil/.test(name))return skin('metal');
 if(/quartz/.test(name))return skin('snow',0xf1eae1);
 if(/glazed_terracotta/.test(name))return skin('masonry');
 if(name==='flower_pot'||name.includes('terracotta'))return skin('brick');
 if(name==='grass_block'||name==='turf')return skin('turf',0x91cd60);
 if(name==='dirt')return skin('dirt',0x98643f);
 if(name==='sand')return skin('sand',tint??0xffdfa2);
 if(name.includes('sand'))return skin('sand');
 if(name.includes('snow'))return skin('snow',0xf0faff);
 return skin('grain');
}

// Fixed block-scale grain, chipped edges and highlights. Independent of the
// course seed, theme and graphics preset. Only evaluated on texture creation.
export function skinPixels(kind){
 const out=new Uint8Array(256);
 let seed=191;
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=(seed>>>28)-8,edge=Math.min(x,y,15-x,15-y);
  const row=y>>2,u=(x+(row%2)*4)%8,v=y%4;
  const fleck=(Math.imul((x>>1)+17*(y>>1),2654435761)>>>27)-16;
  let tone=230+fleck;
  switch(kind){
   case 'stone':{
    const line=(x+3*y)%17;
    tone=222+fleck+(line<3&&v===2?-21:line<4&&v===3?13:0);
    break;
   }
   case 'cobble':{
    const a=(x+row*3)%5;
    tone=!a||!v?154:a===1||v===1?250:211+fleck;
    break;
   }
   case 'masonry':tone=!u||!v?161:u===1||v===1?251:221+fleck;break;
   case 'brick':tone=!u||!v?246:v===1?159:197+fleck;break;
   case 'plank':tone=!v?157:v===1?250:(x+row*5)%16===1?163:220+(x+y*7)%4*6;break;
   case 'bark':tone=177+((x*5+(y>>3))%7)*11+fleck;break;
   case 'wool':tone=223+((x+(y>>1))%4===0?22:0)+fleck;break;
   case 'ice':{
    const d=(x+y)%16;
    tone=d===4||d===7||d===8&&x<7?255:d===5?197:220+fleck/2;
    break;
   }
   case 'slime':tone=edge===1?252:edge===2?176:217+fleck+(x<6&&y<6?25:0);break;
   case 'metal':tone=edge===1?247:edge===2?182:edge===3&&u===3?161:220+row*6;break;
   case 'turf':tone=212+fleck+(seed&31);break;
   case 'dirt':tone=206+fleck*2+(seed&15);break;
   case 'sand':tone=231+(seed&15)-(y%6===0?13:0);break;
   case 'snow':tone=245+fleck/2;break;
   case 'basalt':tone=182+((x>>2)*17+(y>>2)*11)%42+fleck;break;
  }
  if(!edge)tone=x===0||y===0?205:169;
  out[x+y*16]=Math.min(255,tone+noise);
 }
 return out;
}
