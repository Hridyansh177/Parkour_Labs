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
  const material=surfaceFor(p);
  const key=[material.uuid??material,p.t,p.kind,p.color,Math.floor(p.z/64),Math.floor((p.x+32)/64)].join('|');
  if(!groups.has(key))groups.set(key,{material,blocks:[]});
  groups.get(key).blocks.push(p);
 }
 return [...groups.values()];
}

// Expand a single immutable unit cube directly into the final GPU buffers.
// Box faces are laid out in axis pairs. Mixed widths can end between tiles.
export function packTerrain(cube,blocks,outline){
 const n=blocks.length,position=new Float32Array(n*72),normal=new Float32Array(n*72);
 const uv=new Float32Array(n*48),index=new (n*24>65535?Uint32Array:Uint16Array)(n*36);
 const edges=outline?new Float32Array(n*cube.edges.length):null;
 function put(dst,at,src,x,y,z,w,h,d){
  for(let i=0;i<src.length;i+=3){
   dst[at+i]=x+src[i]*w;dst[at+i+1]=y+src[i+1]*h;dst[at+i+2]=z+src[i+2]*d;
  }
 }
 for(let b=0;b<n;b++){
  const {x,y,z,w,d,th}=blocks[b],h=th||1;
  put(position,b*72,cube.position,x,y-h/2,z,w,h,d);
  if(edges)put(edges,b*cube.edges.length,cube.edges,x,y-h/2,z,w,h,d);
  normal.set(cube.normal,b*72);
  // Fit complete rows across fractional footprints. Keep slab sides half-height.
  const across=Math.max(1,Math.round(w));
  const deep=Math.max(1,Math.round(d));
  for(let i=0;i<48;i+=2){
   uv[b*48+i]=cube.uv[i]*(i<16?deep:across);
   uv[b*48+i+1]=cube.uv[i+1]*(i>=16&&i<32?deep:h);
  }
  for(let i=0;i<36;i++)index[b*36+i]=b*24+cube.index[i];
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
