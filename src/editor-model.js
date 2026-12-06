// Course Builder data model. Pure data (no DOM / Three.js). Compiles integer voxels into the existing
// named-property course schema (explicit `platforms`); collision is the engine's own, nothing is added.
// Cell (x,y,z) occupies [x,x+1] x [y,y+1] x [z,z+1]; its platform record has centre (x+.5, z+.5) and top y+1.
import {buildCourse,validateCourse} from './course-builder.js';

export const CATEGORIES=['Natural','Stone & building','Wood','Decorative','Ice & special','Parkour'];
// surface = the engine surface (stone|ice|slime). Every other block is a full block with normal 0.6 friction (same as
// vanilla 1.18.1 for these full blocks); `color` is visual only. Blocks whose vanilla behaviour the engine lacks are NOT offered.
const B=(name,cat,color,surface='stone',role='normal')=>({name,cat,color,surface,role});
export const BLOCKS={
  grass:B('Grass','Natural',0x5d9c3c),dirt:B('Dirt','Natural',0x86603f),sand:B('Sand','Natural',0xdbcf9a),gravel:B('Gravel','Natural',0x857f7b),snow:B('Snow block','Natural',0xf4f8fa),
  stone:B('Stone','Stone & building',0x7a8794),cobble:B('Cobblestone','Stone & building',0x6b6b6b),stonebrick:B('Stone bricks','Stone & building',0x777d83),bricks:B('Bricks','Stone & building',0x96553f),quartz:B('Quartz','Stone & building',0xe9e4dc),obsidian:B('Obsidian','Stone & building',0x1b1428),
  oak:B('Oak planks','Wood',0xa9783f),spruce:B('Spruce planks','Wood',0x6b4e2e),birch:B('Birch planks','Wood',0xcbb97c),darkoak:B('Dark oak planks','Wood',0x40291a),
  wool_white:B('White wool','Decorative',0xeeeeee),wool_red:B('Red wool','Decorative',0xb02e26),wool_blue:B('Blue wool','Decorative',0x3c44aa),wool_yellow:B('Yellow wool','Decorative',0xf9c627),wool_black:B('Black wool','Decorative',0x1d1d21),
  ice:B('Ice','Ice & special',0xa8e6ff,'ice'),packedice:B('Packed ice','Ice & special',0x8cb8e8,'ice'),slime:B('Slime block','Ice & special',0x59d86b,'slime'),
  checkpoint:B('Checkpoint','Parkour',0x35e0e8,'stone','checkpoint'),finish:B('Finish','Parkour',0xffd23f,'stone','finish'),spawn:B('Player spawn','Parkour',0x8be02a,'stone','start')
};
export const DIFFICULTIES=['Beginner','Intermediate','Advanced'];
export const key=(x,y,z)=>x+','+y+','+z;
export const unkey=k=>k.split(',').map(Number);

export function newCourse(name='Untitled course'){
  return {id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name,description:'',difficulty:'Beginner',heading:'N',
    sections:[{id:'main',name:'Main'}],boundary:null,markers:[],blocks:new Map()};  // blocks: key -> {b, s, n?}
}

const isInt=Number.isInteger;
export function compile(m){
  const errs=[],cells=[...m.blocks].map(([k,v])=>({p:unkey(k),...v}));
  const spawns=cells.filter(c=>c.b==='spawn'),fins=cells.filter(c=>c.b==='finish');
  if(spawns.length!==1)errs.push(spawns.length?'Only one player spawn is allowed':'Place a player spawn block');
  if(!fins.length)errs.push('Place at least one finish block');
  if(errs.length)return{errors:errs};
  const secId=c=>m.sections.some(s=>s.id===c.s)?c.s:m.sections[0].id;
  const plat=(c,id)=>{const d=BLOCKS[c.b];return{id,x:c.p[0]+.5,y:c.p[1]+1,z:c.p[2]+.5,width:1,depth:1,height:1,surface:d.surface,role:d.role==='start'?'normal':d.role,color:d.color}};
  // merge plain blocks of one section/level/block type into maximal-ish rectangles (X runs, then equal runs stacked in Z)
  const plain=cells.filter(c=>BLOCKS[c.b].role==='normal');const groups=new Map();
  for(const c of plain){const g=secId(c)+'|'+c.p[1]+'|'+c.b;(groups.get(g)||groups.set(g,[]).get(g)).push(c)}
  const secs=new Map(m.sections.map((s,i)=>[s.id,{id:s.id,order:i,platforms:[]}]));let n=0;
  for(const [g,list] of groups){
    const [sid,y,b]=g.split('|'),d=BLOCKS[b],occ=new Set(list.map(c=>c.p[0]+','+c.p[2])),used=new Set(),Y=+y;
    const sorted=list.map(c=>c.p).sort((a,b2)=>a[2]-b2[2]||a[0]-b2[0]);
    for(const [x,,z] of sorted){
      if(used.has(x+','+z))continue;let w=1;while(occ.has((x+w)+','+z)&&!used.has((x+w)+','+z))w++;
      let dz=1;grow:for(;;){for(let i=0;i<w;i++)if(!occ.has((x+i)+','+(z+dz))||used.has((x+i)+','+(z+dz)))break grow;dz++}
      for(let i=0;i<w;i++)for(let j=0;j<dz;j++)used.add((x+i)+','+(z+j));
      secs.get(sid).platforms.push({id:'b'+(++n),x:x+w/2,y:Y+1,z:z+dz/2,width:w,depth:dz,height:1,surface:d.surface,role:'normal',color:d.color});
    }
  }
  const cps=cells.filter(c=>c.b==='checkpoint').sort((a,b)=>(a.n||0)-(b.n||0));
  const sections=[...secs.values()].filter(s=>s.platforms.length).sort((a,b)=>a.order-b.order);
  if(cps.length)sections.push({id:'checkpoints',order:1000,platforms:cps.map((c,i)=>plat(c,'cp'+(i+1)))});
  sections.push({id:'finish',order:1001,platforms:fins.map((c,i)=>plat(c,'finish'+(i+1)))});
  if(m.markers.length)sections.push({id:'markers',order:1002,decor:m.markers.map((k,i)=>({kind:'sign',id:'m'+(i+1),x:k.x+.5,y:k.y+.5,z:k.z+.5,width:2,height:1,facing:k.facing||'S',title:k.title||(k.kind==='section'?'Section':'Technique'),lines:[k.text||k.kind]}))});
  const s=spawns[0].p;
  const def={id:m.id,name:m.name,difficulty:m.difficulty,category:'course',estimate:'',description:m.description,medals:[120,80,50],requires:[],custom:true,
    start:{x:s[0]+.5,y:s[1]+1,z:s[2]+.5,width:1,depth:1,heading:m.heading},sections,
    ...(m.boundary?{boundary:m.boundary}:{}),editor:serialize(m)};
  const v=validateCourse(def);if(v.length)return{errors:v};
  try{buildCourse(def)}catch(e){return{errors:e.errors||[e.message]}}
  return{course:def};
}

// Editable source stored alongside the compiled course; this is what re-opening a course reads.
export function serialize(m){return{version:1,heading:m.heading,sections:m.sections,boundary:m.boundary,markers:m.markers,
  blocks:[...m.blocks].map(([k,v])=>[...unkey(k),v.b,v.s,v.n||0])}}
export function fromCourse(c){
  const e=c&&c.editor;if(!e||e.version!==1||!Array.isArray(e.blocks))throw new Error('Not a Course Builder course (no editor data)');
  const m=newCourse(c.name);Object.assign(m,{id:c.id,name:c.name,description:c.description||'',difficulty:c.difficulty||'Beginner',heading:e.heading||'N',
    sections:e.sections&&e.sections.length?e.sections:m.sections,boundary:e.boundary||null,markers:e.markers||[]});
  for(const [x,y,z,b,s,n] of e.blocks){if(![x,y,z].every(isInt)||!BLOCKS[b])throw new Error('Bad block entry');m.blocks.set(key(x,y,z),{b,s,...(n?{n}:{})})}
  return m;
}
