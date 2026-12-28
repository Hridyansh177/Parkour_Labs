// The renderer supplies creation and disposal. A round pins its assets until
// teardown. Only idle entries may be evicted, even on unusually large maps.
export function createRoundPool(limit,release){
 const active=new Map(),idle=new Map(),owned=new WeakSet();
 function trim(){
  while(idle.size&&idle.size+active.size>limit){
   const key=idle.keys().next().value,item=idle.get(key);
   idle.delete(key);owned.delete(item);release(item);
  }
 }
 return {
  get size(){return active.size+idle.size},
  owns(item){return owned.has(item)},
  get(key,create){
   if(active.has(key))return active.get(key);
   const item=idle.has(key)?idle.get(key):create();
   idle.delete(key);active.set(key,item);owned.add(item);trim();
   return item;
  },
  endRound(){
   for(const [key,item] of active)idle.set(key,item);
   active.clear();trim();
  }
 };
}

// Keep distant stretches independently cullable. A color override must stay
// separate from a coincidentally identical theme color when detail changes.
export function groupTerrain(solids,surfaceFor){
 const groups=new Map();
 for(const p of solids){
  if(p.faces===0)continue;
  const origin=p.sourcePlatform||p,material=surfaceFor(origin);
  const key=[material.uuid??material,p.t,p.kind,p.color,Math.floor(origin.z/64),Math.floor((origin.x+32)/64)].join('|');
  if(!groups.has(key))groups.set(key,{material,blocks:[]});
  groups.get(key).blocks.push(p);
 }
 return [...groups.values()];
}

// Expand a single immutable unit cube directly into the final GPU buffers.
// Box faces are laid out in axis pairs. Mixed widths can end between tiles.
export function packTerrain(cube,blocks,outline,cull=false){
 // Tiles stay consecutive within their parent's batch. Keep one outer
 // silhouette per platform and let the tile textures supply internal seams.
 let faces=0,lines=0,last=null;
 for(const b of blocks){
  const source=cull&&b.sourcePlatform||b;
  if(source!==last)lines++;
  last=source;
  if(!cull||b.faces===undefined)faces+=6;
  else for(let bits=b.faces;bits;bits&=bits-1)faces++;
 }
 const position=new Float32Array(faces*12),normal=new Float32Array(faces*12);
 const uv=new Float32Array(faces*8),index=new (faces*4>65535?Uint32Array:Uint16Array)(faces*6);
 const edges=outline?new Float32Array(lines*cube.edges.length):null;
 let f=0,e=0;
 last=null;
 for(const b of blocks){
  const source=cull&&b.sourcePlatform||b;
  if(edges&&source!==last){
   const {x,y,z,w,d,th=1}=source;
   for(let i=0;i<cube.edges.length;i+=3){
    edges[e++]=x+cube.edges[i]*w;
    edges[e++]=y-th/2+cube.edges[i+1]*th;
    edges[e++]=z+cube.edges[i+2]*d;
   }
   last=source;
  }
  const {x,y,z,w,d,th=1}=b;
  const across=Math.max(1,Math.round(w)),deep=Math.max(1,Math.round(d));
  const mask=cull?b.faces??63:63;
  for(let face=0;face<6;face++){
   if(!(mask&(1<<face)))continue;
   for(let j=0;j<4;j++){
    const i=face*4+j,v=f*4+j;
    position[v*3]=x+cube.position[i*3]*w;
    position[v*3+1]=y-th/2+cube.position[i*3+1]*th;
    position[v*3+2]=z+cube.position[i*3+2]*d;
    normal[v*3+(face>>1)]=face%2?-1:1;
    uv[v*2]=cube.uv[i*2]*(face<2?deep:across);
    uv[v*2+1]=cube.uv[i*2+1]*(face===2||face===3?deep:th);
   }
   for(let j=0;j<6;j++)index[f*6+j]=(f-face)*4+cube.index[face*6+j];
   f++;
  }
 }
 return {position,normal,uv,index,edges};
}

// Keep nearby Trials meshes attached, a short return path warm, and defer
// only distant scenery. Animated tiles are keyed by their frame object.
export function createTileWindow(limit,{build,attach,detach,release}){
 const live=new Map(),idle=new Map(),pending=[];
 function show(tile){
  if(live.has(tile))return;
  const meshes=idle.get(tile)??build(tile);
  idle.delete(tile);live.set(tile,meshes);attach(meshes);
 }
 return {
  get pending(){return pending.length},
  prepare(){if(pending.length)show(pending.pop())},
  update(tiles){
   pending.length=0;
   const wanted=new Set(tiles);
   for(const [tile,meshes] of live)if(!wanted.has(tile)){
    detach(meshes);live.delete(tile);idle.set(tile,meshes);
   }
   for(const tile of wanted){
    if(live.has(tile))continue;
    if(!tile.world&&!idle.has(tile)&&tile.key.includes(','))pending.push(tile);
    else show(tile);
   }
   while(idle.size>limit){
    const tile=idle.keys().next().value;
    release(idle.get(tile));idle.delete(tile);
   }
  },
  clear(){
   for(const meshes of live.values()){detach(meshes);release(meshes)}
   for(const meshes of idle.values())release(meshes);
   live.clear();idle.clear();pending.length=0;
  }
 };
}
