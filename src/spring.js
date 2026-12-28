// The previous race times could bypass both bounces. Keep clears and backup history.
export function archiveSpring(p){
 if(p.springVersion===2)return;
 const id='route-city-spring';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v1']=table[id];
  delete table[id];
 }
 p.springVersion=2;
}

// Two static batches. The mint crystal seams are unlit geometry, not point lights.
export function springScene(box,detail,solids){
 const rock='493c68',deep='302b50',violet='725888',mint='70ffd2',gold='ffcb72';
 box(3,-28,-9,100,1,100,'0c2031');
 for(const p of solids){
  if(p.kind!=='platform')continue;
  const y=p.y-(p.th||1),slime=p.t==='slime';
  // Deep crystal strata underneath each bounce pad echo the colour of the shaft.
  if(slime){
   box(p.x,y-5,p.z,5.12,.24,5.12,'2c9487',true);
   if(detail){
    box(p.x,y-7,p.z,5.42,.18,5.42,'337781',true);
    box(p.x,y-9,p.z,5.68,.15,5.68,'444f77',true);
   }
  }
  box(p.x,-27,p.z,p.w*.78,y+26.6,p.d*.78,deep);
  const exit=p.id==='main.p2'||p.id==='main.p5';
  box(p.x,y-.4,p.z,p.w,.4,p.d,slime?mint:exit||p.t==='finish'?gold:violet,slime||exit);
 }
 // Follow the narrowing mint seams down the shaft. The gold seam opposite
 // the drop is visible from below, before the exit platform comes into view.
 for(const [x,z,y,depth,side] of [[0,-6.5,0,10,1],[10,-16.5,-4,9,-1]]){
  const edge=x-side*3.23;
  box(edge,y-depth,z,.24,depth,1.4,deep);
  for(let i=0;i<4;i++)
   box(edge+side*.14,y-1.4-2*i,z,.06,.32,1.28-.22*i,mint,true);
  box(x+side*3.23,y-depth,z,.26,1.65,1.9,rock);
  box(x+side*3.23,y-depth+1.65,z,.26,.22,1.9,gold,true);
 }
 // Tall basalt ribs around the perimeter leave the exits and both drops open.
 for(let i=0;i<6;i++){
  for(const side of [-1,1]){
   const x=side<0?-15:21,z=6-i*6,h=33+(i*7+side)%9;
   box(x,-27,z,6,h,6,i%2?rock:deep);
   box(x-side*3,-27,z,2,h-4,3,violet);
   if(detail)for(let j=0;j<3;j++)box(x-side*4,-19+j*8,z,.18,3.94,1.5,j%2?mint:'bd92ff',true);
  }
  box(-12+i*6,-27,-30,6,35+i%3*3,6,i%2?deep:rock);
  box(-12+i*6,-27,14,6,36-i%3,6,i%2?rock:deep);
 }
 // A pair of crystal clusters marks each drop, with a gold cluster beyond the finish.
 for(const [x,z,y,color] of [[-5,-7,-11,mint],[15,-16,-14,mint],[-10,-19,-10,gold]]){
  box(x,-27,z,3,y+27,3,rock);
  for(let i=-1;i<=1;i++){
   const h=i===0?7:3+(i+1)*.7;
   box(x+i,y,z,.85,h,.85,color,true);
   box(x+i,y+h,z,.54,.75,.54,'e1fff6',true);
  }
 }
 if(!detail)return;
 for(let i=0;i<24;i++){
  const x=-10+i*13%28,z=-25+i*11%31;
  box(x,10,z,1.8,6+i%4,1.8,rock);
  box(x,8-i%3,z,.8,2+i%3,.8,violet);
 }
}
