// The new path crosses the clock housing instead of repeating the spiral.
export function archiveClock(p){
 if(p.clockVersion===3)return;
 const id='route-city-spire';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.clockVersion=3;
}

// Static brasswork and lamps reuse the two campaign instance batches.
export function clockScene(box,detail,solids){
 const oak='5e3635',iron='302739',brass='c7823c',gold='ffd477',green='35706a';
 const lamp=(x,y,z,w,h,d)=>box(x,y,z,w,h,d,gold,true);
 box(-2,-10,-11,120,1,120,iron);
 // Two horizontal winding drums in the pit. Recessed spokes and dark
 // bearing caps separate this brasswork from the climbable teeth above.
 const drums=[[-7.7,-6,3.7],[1.83,-4.62,3.15]];
 for(const [x,z,r] of detail?drums:[drums[0]]){
  box(x,-9,z,1.16,4.13,1.16,green);
  box(x,-4.87,z,1.69,.35,1.69,'744127');
  box(x,-7.73,z,2*r,.45,.66,'975631');
  box(x,-7.73,z,.66,.45,2*r,'975631');
  for(let i=0;i<8;i++){
   const angle=Math.PI*i/4,px=x+r*Math.sin(angle),pz=z+r*Math.cos(angle);
   box(px,-7.84,pz,r*.68,.73,r*.68,'ab6837');
  }
 }
 box(-2,-9,-11,5,5,5,oak);
 for(const p of solids){
  if(p.kind!=='platform')continue;
  const bottom=p.y-(p.th||1);
  if(p.y<=7||p.t==='finish'){
   box(p.x,-9,p.z,p.w-.24,bottom+9,p.d-.24,oak);
   box(p.x,bottom-.35,p.z,p.w,.35,p.d,brass);
  }else if(p.y<15){
   // The brass foot owns the exposed underside. Start the iron above it.
   const h=p.y>=10?1.3:.5,foot=.24;
   box(p.x,bottom-h+foot,p.z,p.w-.2,h-foot,p.d-.2,iron);
   box(p.x,bottom-h,p.z,p.w,foot,p.d,brass);
  }
 }
 // Recessed face behind the existing luminous hour marks.
 box(-2,5.65,-8.49,4.7,4.7,.02,iron);
 for(const x of [-4.42,.42])box(x,5.5,-8.46,.15,5,.08,brass);
 for(const y of [5.5,10.35])box(-2,y,-8.45,4.7,.15,.08,brass);
 box(-2,7.72,-8.22,.52,.52,.14,gold);
 for(const z of [-11.95,-10.05]){
  for(const x of [-4,-2,0])lamp(x,9.45,z,.16,2.35,.08);
 }
 // Edge lights frame both mouths of the narrow passage through the dial.
 for(const x of [-4.54,.54])for(const z of [-11.9,-10.1])lamp(x,9.32,z,.08,1.95,.14);
 // Match the hands to the brass hub, above the lower crossing.
 lamp(-4.5,13.86,-11,4.88,.14,.82);
 lamp(-1,15.84,-15,.82,.16,5.88);
 // The hub rises from the clock roof to the two playable hands.
 box(-1,13.5,-11,1.7,1.5,1.7,green);
 box(-1,14.65,-11,1.95,.35,1.95,brass);
 for(const x of [-2.35,.35])lamp(x,15.2,-19.96,.16,1.4,.08);
 // A clock at nine o'clock puts the short hand west and the long hand north.
 function wheel(x,y,z,r,n){
  box(x,y-.72,z,1.44,1.44,1,brass);
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,u=Math.cos(a),v=Math.sin(a),size=r*.37;
   box(x+r*u,y+r*v-size/2,z,size,size,i%2 ? .78 : .72,i%2?brass:oak);
   if(i%4===0)box(x+r*1.16*u,y+r*1.16*v-size*.43,z,size*.86,size*.86,.66,brass);
  }
  box(x,y-.22,z,r*2,.44,.5,brass);
  box(x,y-r,z,.44,r*2,.5,brass);
 }
 wheel(-10,9,-23,5,12);
 wheel(-17,3,-23,3.1,12);
 if(!detail)return;
 wheel(9,9,-23,4.5,16);
 for(let i=0;i<12;i++){
  const x=-24+4*i,h=6+(i*7)%13;
  box(x,-9,-32,3.96,h+9,6,oak);
  box(x,h,-32,4,.45,6.4,green);
  box(x,h+.45,-32,3,.8,5,green);
  for(let j=0;j<2;j++)lamp(x,h-2-j*4,-28.96,2.3,.64,.08);
 }
}
