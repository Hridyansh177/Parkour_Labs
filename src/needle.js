// Keep chapter credit and the two earlier layouts' records.
export function archiveNeedle(p){
 if(p.needleVersion===3)return;
 const id='route-city-pinch';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.needleVersion=3;
}

// The three gates face south, east and north. Local depth points toward
// the player so the glowing inlays stay on the approach side of the stone.
export function needleScene(box,detail,solids){
 const clay='a74d36',sand='f2ba7c',shade='663747',water='369b9e',ivory='ffe4ae';
 box(-12,-13,-8,150,1,150,shade);
 // Weathered, offset shelves flank the aqueduct deep in the gorge.
 box(-12,-12,-8,39,.4,41,'155364');
 const shelves=detail?3:2,span=40/shelves;
 for(const side of [-1,1])for(let i=0;i<shelves;i++){
  const width=3+(i*3+side+1)%5,height=1.4+(i*2+side+1)%4;
  const x=-12+side*(19-width/2),z=-28+(i+.5)*span;
  box(x,-11.62,z,width,height,span-.05,'883e39');
  if(detail)box(x,-11.62+height,z,width+.37,.37,span-.02,'c97c51');
  if(detail)box(x-side*(width*.5+.43),-11.58,z,.46,.042,5.4,'64c3b4');
 }
 if(detail)for(let i=0;i<6;i++)box(-21+i*7%19,-11.57,-24+i*6.2,.29,.043,2.16,water);
 for(const p of solids){
  const bottom=p.y-(p.th||1);
  if(p.kind==='block'){
   box(p.x,-12,p.z,p.w,bottom+12,p.d,clay);
  }else if(p.kind==='platform'){
   box(p.x,-12,p.z,p.w-.24,bottom+11.55,p.d-.24,clay);
   box(p.x,bottom-.45,p.z,p.w,.45,p.d,shade);
   if(detail)box(p.x,bottom-1.1,p.z,p.w-.12,.24,p.d-.12,sand);
  }
 }
 function gate(x,y,z,facing,depth,accent,count){
  const face=(u,v,r,w,h,d,c,lit=false)=>{
   if(facing===0)box(x+r,y+v,z+u,d,h,w,c,lit);
   else box(x+u,y+v,z+facing*r,w,h,d,c,lit);
  };
  face(0,.53,0,8,.48,depth+.45,shade);
  face(0,1.01,0,7,.36,depth+.28,sand);
  face(0,.25,0,1.8,1.42,depth+.55,clay);
  for(let i=0;i<count;i++)face((i-(count-1)/2)*.4,.48,depth/2+.32,.2,.88,.09,accent,true);
  for(const side of [-1,1]){
   face(side*1.38,-5,depth/2+.04,.56,5,.08,shade);
   face(side*1.38,-4.65,depth/2+.1,.18,4.3,.04,accent,true);
   face(side*2.9,1.37,0,.64,1.2,depth,sand);
   face(side*2.9,2.57,0,.43,.45,depth*.8,ivory,true);
  }
 }
 gate(0,5,-10,1,1,'ffbd48',1);
 gate(-14,6,-20,0,.5,'56f5db',2);
 gate(-22,9,-3.5,-1,1,'ff8271',3);
 // Trace the true inside edges rather than the centers of the pillars.
 // The second cut is half a block wider and approached on a diagonal.
 for(const side of [-1,1]){
  box(.57*side,.18,-9.47,.12,3,.06,'ffbd48',true);
  box(-13.72,1.3,-20+.82*side,.06,3,.12,'56f5db',true);
  box(-22+.49*side,4.08,-3.87,.04,1.86,.24,'ff8271',true);
  // Low lamps on the catch platform remain visible through the drop.
  box(-22+1.14*side,-12,.98,.18,12,.18,shade);
  box(-22+1.14*side,0,.98,.2,.34,.2,ivory,true);
 }
 // A solid-looking lintel above the low exit leaves the drop visible below.
 box(-22,6.5,-3.5,1,3.03,1,shade);
 for(const side of [-1,1]){
  const x=-12+side*21;
  for(let j=0;j<5;j++){
   const z=-28+j*9,h=12+(j*7+side*3+4)%10;
   box(x,-12,z,5,h,8.8,clay);
   box(x,h-12,z,5.6,.7,9,sand);
  }
 }
 if(!detail)return;
 for(let i=0;i<8;i++){
  const x=-32+i*5.7,h=14+i*5%9;
  box(x,-12,-34,5.6,h,6,clay);
  box(x,h-12,-34,5.8,.8,6.6,sand);
  box(x,h-11.2,-34,4.9,1.2,5,shade);
  if(i===2||i===5){
   box(x,-11.4,-30.45,2.4,h+.2,.5,water);
   box(x,-11.6,-29.8,3.6,.2,1.9,'96e2d1');
  }
 }
 for(let j=0;j<9;j++){
  const x=-29+j*4;
  box(x,-12,16,3.7,18,4,clay);
  box(x,6,16,4,.65,4.4,sand);
  box(x,6.65,16,1.3,3,1.3,shade);
  box(x,9.65,16,4,.65,2,sand);
 }
}
