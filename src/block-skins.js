// Original grayscale tiles. The same pixels can be tinted by a regular
// material or by a Trials instance without creating a texture per dye.
export const skinNames=['stone','cobble','masonry','brick','plank','bark','wool','ice',
 'slime','metal','turf','dirt','sand','snow','basalt','grain'];

export function skinFor(name,tint){
 const skin=(kind,color=tint??0xaaaeb3)=>({tile:skinNames.indexOf(kind),color});
 if(name==='n'||/^stone(_slab|_stairs)?$/.test(name))return skin('stone',0xa6aaad);
 if(/andesite|diorite|granite|dripstone|deepslate/.test(name))return skin('stone');
 if(name==='smooth_stone')return skin('stone',0xc6c8c9);
 if(name.includes('cobblestone'))return skin('cobble',name.startsWith('mossy')?0x899677:0x939699);
 if(/stone_brick/.test(name))return skin('masonry',0x9fa3a4);
 if(/brick/.test(name))return skin('brick');
 if(/blackstone|basalt|coal/.test(name))return skin('basalt',tint??0x514f5f);
 if(name==='wood'||name==='oak_planks'||name==='trapdoor'||name==='oak_trapdoor')return skin('plank',0xc79860);
 if(/wood|log|hyphae|stem/.test(name))return skin('bark');
 if(/leaves|grass$|vine|azalea|moss_block/.test(name))return skin('turf');
 if(/^(oak|dark_oak|acacia|birch|spruce|jungle|mangrove|warped|crimson|cherry)_/.test(name)||
    /planks|ladder/.test(name))return skin('plank');
 if(name==='white_wool'||name==='wool')return skin('wool',0xffffff);
 if(name.endsWith('_wool'))return skin('wool');
 if(name==='ice'||name==='packed_ice')return skin('ice',0x96dbff);
 if(name==='slime'||name==='slime_block')return skin('slime',0x85e973);
 if(/iron_|metal/.test(name))return skin('metal',0xdce2e6);
 if(/copper|chain|anvil/.test(name))return skin('metal');
 if(/quartz/.test(name))return skin('snow',0xf1eae1);
 if(/glazed_terracotta/.test(name))return skin('masonry');
 if(/terracotta/.test(name))return skin('brick');
 if(name==='grass_block'||name==='turf')return skin('turf',0x91cd60);
 if(name==='dirt')return skin('dirt',0x98643f);
 if(name.includes('sand'))return skin('sand',tint??0xffdfa2);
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
