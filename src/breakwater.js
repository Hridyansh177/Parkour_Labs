// Preserve chapter credit when moving the checkpoint above the sea wall.
export function archiveBreakwater(p){
 if(p.breakwaterVersion===3)return;
 const id='route-city-thaw';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.breakwaterVersion=3;
}

// Static harbour scenery uses the shared solid and lamp batches.
export function breakwaterScene(box,detail,solids){
 const stone='485962',iron='253844',foam='c9e7e1',red='be4034',white='f5ebd4',orange='fa762c';
 const light=(x,y,z,w,h,d,c='ffe296')=>box(x,y,z,w,h,d,c,true);
 box(13,-11,-13,180,1,180,'163e4b');
 // Paired channel buoys sit below the first descent and lead out past the stern.
 for(const [x,z,paint] of [[-6,-9,red],[3,-4,'208b77'],[21,-7,red],[23,-16,'208b77']]){
  box(x,-10,z,1.2,.55,1.2,iron);
  box(x,-9.45,z,.65,1.15,.65,paint);
  box(x,-9.1,z,.69,.26,.69,white);
  light(x,-8.3,z,.28,.35,.28,paint);
 }
 for(const p of solids){
  if(p.kind!=='platform'||p.x>=25)continue;
  if(p.w===1){
   // Stripes on the pilings are supplied by routeDetails.
   box(p.x,-10,p.z,.86,p.y+7.4,.86,iron);
  }else if(p.x>=18){
   // The gallery is cantilevered, with no posts hiding the next landing.
   box(p.x,p.y-1.25,p.z,p.w-.12,.25,p.d-.12,iron);
  }else{
   const bottom=p.y-(p.th||1);
   box(p.x,-10,p.z,p.w-.35,bottom+10,p.d-.35,stone);
   box(p.x,bottom-.32,p.z,p.w,.32,p.d,iron);
  }
 }
 // Two lights frame the navigable opening at water level.
 for(const side of [-1,1]){
  const x=8+side*3;
  box(x,3,-18.5,3,.36,2.3,white);
  box(x,3.36,-18.5,1.2,1.1,1.2,iron);
  light(x,4.46,-18.5,.94,.48,.94);
  light(8+side*1.75,-6,-17.43,.23,3.1,.14);
  for(let j=0;j<3;j++)box(x,-1+j*1.15,-17.41,2.6,.25,.18,stone);
 }
 box(8,3,-18.5,3,.36,2.3,white);
 // The two blind outside edges of the gallery carry paired navigation lights.
 for(const y of [3.25,3.85])light(21.83,y,-27.54,.28,.28,.08,'ffad4e');
 for(const y of [4.25,4.85])light(21.8,y,-21.46,.34,.28,.08,'ffad4e');
 // Reflective collars pick out the last two drops against the dark water.
 for(const [x,y,z] of [[17,0,-15.5],[22,-2,-12.25]])light(x,y-1.19,z,1.03,.12,1.03);
 // Keep all projecting bands well above the two wraparound jumps.
 for(const [y,h] of [[7,1.65],[10,.8]])box(19,y,-24.5,6.1,h,6.1,red);
 box(19,11,-24.5,7,.45,7,iron);
 box(19,11.45,-24.5,5,.65,5,white);
 light(19,12.1,-24.5,4,2.2,4);
 for(const x of [17,21])for(const z of [-26.5,-22.5])box(x,12.1,z,.28,2.2,.28,iron);
 box(19,14.3,-24.5,5,.42,5,iron);
 box(19,14.72,-24.5,4,.75,4,red);
 box(19,15.47,-24.5,2,.6,2,red);
 box(19,16.07,-24.5,.18,2.2,.18,iron);
 light(19,18.27,-24.5,.38,.38,.38,'ff6349');
 // The stern and cabin roof are the final two solid landings.
 box(29.5,-10,-10.25,8,2.8,5.5,iron);
 box(29.5,-7.2,-10.25,9,1.8,6.5,orange);
 box(29.5,-5.4,-10.25,9,.4,6.5,iron);
 box(31,-5,-9,4,1,4,white);
 box(31,-4.8,-11.04,3.6,.55,.08,'386578');
 box(34.5,-9,-10.25,1,3.9,4.5,orange);
 for(const side of [-1,1]){
  light(33.64,-4.98,-10.25+side*2,.32,.38,.32,side<0?'ff5544':'6bfad5');
 }
 box(34,-5,-10.25,.16,5,.16,iron);
 box(34,-.8,-9.43,.1,.75,1.5,red);
 for(const side of [-1,1])for(let i=0;i<5;i++){
  box(26-2*i,-9.95,-10.25+side*(2.86+i*.62),1.94,.09,.66,i%2?foam:'75a6ac');
 }
 if(!detail)return;
 // Foam and distant stepped cliffs stay below or outside the route.
 for(let j=0;j<42;j++){
  const x=(j*17)%63-15,z=(j*11)%49-37;
  if(Math.abs(x-19)<5.5&&Math.abs(z+24.5)<3.5)continue;
  box(x,-10,z,1+j%5,.08,.18+j%3*.13,j%3?foam:'5d9298');
 }
 for(let j=0;j<12;j++){
  const x=-15+j*5,h=10+(j*7)%9;
  box(x,-10,-44,5,h,8,stone);
  box(x,h-10,-44,5,.55,8.1,'768676');
  box(x,-10,-37,4.8,h*.42,6,iron);
 }
 for(let j=0;j<7;j++){
  const z=-33+j*6;
  box(-15,-10,z,6,13,5.9,stone);
  box(-15,3,z,6.3,.5,6,iron);
  box(-15,3.5,z,3.5,2.5,4,white);
  box(-15,6,z,4,.65,4.5,red);
  light(-13.22,4.2,z,.06,1,1.6);
 }
}
