// Preserve completion and both previous sets of records.
export function archiveFreight(p){
 if(p.freightVersion===3)return;
 const id='route-freight';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.freightVersion=3;
}

const rust='aa422d',teal='286373',navy='263440',iron='52616a',cream='ffe6ad',amber='e69c36';
export function freightScene(box,detail,solids){
 const lamp=(x,y,z,w,h,d,c=cream)=>box(x,y,z,w,h,d,c,true);
 box(-14,-13,-12,165,1,165,'594f48');
 // In the low yard, strapped rail bundles line one side of a marked service lane.
 box(-8,-12,-11,4.1,.15,26,'373840');
 if(detail)for(let i=0;i<7;i++)box(-8,-11.85,-.8-i*3.7,.17,.04,1.6,'b99958');
 for(const z of [-4,-11]){
  box(-4,-12,z,2.38,1.43,5.32,iron);
  box(-4,-10.57,z,1.67,.74,5.27,'766254');
  for(const offset of [-1.52,1.52])box(-4,-11.93,z+offset,1.79,2.17,.31,navy);
 }
 // Each track has a ballast bed and a pair of continuous rails. The lower
 // siding sits below the viaduct so the drop is visible from the roof.
 function track(x,y,z,length,across=false){
  box(x,-12,z,across?length:2.9,y+11.75,across?2.9:length,'635d59');
  for(const side of [-.72,.72])
   box(x+(across?0:side),y-.25,z+(across?side:0),across?length:.16,.25,across?.16:length,'a09b8e');
  if(detail)for(let k=1;k<length;k+=2){
   const t=k-length/2;
   box(x+(across?t:0),y-.25,z+(across?0:t),across?.38:2.6,.1,across?2.6:.38,'3a322f');
  }
 }
 track(0,-5,-12,28);
 track(-9,-5,-28,15,true);
 track(-13,-5,-22.5,7);
 track(-19,-5,-18,17,true);
 track(-31,-9,-5,19);
 track(-23,-9,4,12,true);
 for(const [i,p] of solids.entries()){
  if(p.kind!=='platform')continue;
  const base=p.id==='cut'||i===0||i===10?-12:i<10?-5:-9;
  const top=p.y-(p.th||1),w=p.w-.12,d=p.d-.12;
  const paint=p.id==='cut'?amber:i===10?navy:[teal,rust,iron][i%3];
  // Wheels sit on the rails. Lift the chassis clear of their bottom faces.
  const chassis=detail&&base!==-12?base+.32:base;
  box(p.x,chassis,p.z,w,top-chassis-.55,d,paint);
  box(p.x,top-.55,p.z,p.w,.55,p.d,navy);
  if(p.id==='cut'||i===0||i===10)continue;
  box(p.x,base+.62,p.z,p.w,.19,p.d,cream);
  if(detail){
   const across=p.w>p.d;
   for(const side of [-1,1]){
    const dx=side*(w/2-.38),dz=side*(d/2-.38);
    box(p.x+(across?dx:0),base,p.z+(across?0:dz),across?.65:p.w-.02,.58,across?p.d-.02:.65,navy);
   }
  }
 }
 // Signal bridges, a green target light and the receiving warehouse.
 // The player looks down from the last high roof. Bracket the bounce pad
 // on the far side, then repeat the green signal at the low boxcar.
 for(const x of [-27.7,-22.3]){
  box(x,-12,-8.35,.22,5.6,.22,navy);
  lamp(x,-6.4,-8.35,.34,.36,.34,'6bfdaf');
 }
 for(const x of [-32.75,-29.25]){
  lamp(x,-4,-8.92,.46,1.5,.12,'6bfdaf');
  box(x,-2.5,-8.92,.46,.5,.12,amber);
 }
 for(const x of [-1.8,1.8])box(x,-12,-7,.28,15,.35,iron);
 box(-4.5,-12,-29.92,.38,17,.28,iron);
 box(-4.5,4.5,-29.8,1,.5,.5,iron);
 for(const [x,y,z] of [[2.15,2,-10],[-26.9,2,-20.6],[-33.55,-3,-11]]){
  box(x,-12,z,.19,y+12,.19,navy);
  box(x,y,z,.65,1.6,.65,navy);
  lamp(x,y+1,z,.68,.34,.68,'6bfdaf');
  box(x,y+.25,z,.68,.34,.68,'733d36');
 }
 box(-20,-12,9,12,11,5,rust);
 box(-20,-1,9,13,.4,5.8,navy);
 for(const x of [-23,-20,-17]){
  box(x,-5,6.44,2.6,3.35,.12,iron);
  lamp(x,-1.65,6.4,2.6,.24,.2);
 }
 if(!detail)return;
 // A shunting locomotive alongside the approach.
 box(6,-12,-14,3.2,8,24,iron);
 box(6,-4,-14,3.1,2.8,12,rust);
 box(6,-1.2,-17,3,2.3,4,teal);
 box(6,1.1,-17,3.4,.3,4.4,navy);
 box(6,-.7,-14.95,2.7,1.3,.1,'88acb3');
 box(6,-1.2,-11,1.1,2.2,1.1,navy);
 box(6,1,-11,1.45,.3,1.45,navy);
 lamp(6,-2,-7.9,.62,.62,.2);
 for(let j=0;j<6;j++){
  const x=2-7*j,h=4+(j*7)%9;
  box(x,-12,-40,6.8,h+12,7,iron);
  box(x,h,-40,7,.4,7.4,navy);
  lamp(x,h-2,-36.42,5.5,.72,.16);
 }
}
