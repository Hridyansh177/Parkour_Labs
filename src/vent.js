// Retain old records for backups while starting the longer route with fresh splits.
export function archiveVent(p){
 if(p.ventVersion===2)return;
 const id='route-city-duct';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v1']=table[id];
  delete table[id];
 }
 p.ventVersion=2;
}

// Shared static batches. Floor paint sits just above the metal and never affects collision.
export function ventScene(box,detail){
 const dark='243140',steel='566471',rust='ad4733',gold='ffb134',cream='ffe2a1';
 box(10,-13,-14,170,1,170,dark);
 // Lower utility runs cross the open shaft under the exposed duct.
 // Stagger the two heights so the return pipe passes under the feed.
 for(const [x,c] of [[6.5,rust],[7.6,'397782']]){
  box(x,-9.55,-19,.74,.74,24,c);
  if(detail)for(const z of [-9,-16,-23,-30])box(x,-9.62,z,.88,.88,.38,steel);
 }
 for(const z of [-18,-26]){
  box(10,-10.9,z,29,.78,.9,'374759');
  if(detail)for(const x of [3,16])box(x,-12,z,.62,1.1,.72,steel);
  box(7.05,-10.12,z,1.65,.57,.52,steel);
 }
 if(detail)for(const z of [-10,-22,-29]){
  box(7,-12,z,2.8,2.4,.5,dark);
  box(7,-9.6,z,2.8,.44,.19,steel);
 }
 // Floor lights at both low openings. A mint threshold marks headroom
 // returning, leaving the striped gold launch edges unambiguous.
 for(const [x,z] of [[0,-2.96],[11.5,-7.46]]){
  box(x,.002,z,2.9,.009,.22,dark);
  for(const offset of [-1,1])box(x+offset,.011,z,.62,.01,.16,cream,true);
 }
 box(4.15,.003,-5.5,.13,.013,2.96,'74e8d8');
 box(11.5,.003,-10.65,2.96,.013,.13,'74e8d8');
 // Anchor trim to the underside. The checkpoint and finish extend down to -4.
 for(const [x,bottom,z,w,d] of [[0,-1,0,6,6],[11.5,-4,-5.5,4,4],[20.5,0,-23,4,4],
  [23.5,1,-27,3,3],[20,1,-32,4,4],[13,-4,-32,6,6]]){
  box(x,-12,z,w-.2,bottom+12,d-.2,steel);
  box(x,bottom-.4,z,w,.4,d,rust);
  if(detail)for(let j=0;j<3;j++)box(x,bottom-2-j*3,z,w+.04,.45,d+.04,j===1?cream:dark,j===1);
 }
 const stripe=detail?.375:.75;
 for(let i=0;i<3/stripe;i++){
  box(7.8,0,-6.9975+(i+.5)*stripe,.33,.014,stripe,i%2?dark:gold);
  box(10.0025+(i+.5)*stripe,0,-14.3,stripe,.014,.33,i%2?dark:gold);
 }
 // A suspended elbow spans the alley. Bands and brackets break up the underside.
 for(const z of [-16.3,-19,-21.7]){
  box(11.5,-1.2,z,2.06,.24,.28,dark);
  for(const x of [10.56,12.44])box(x,-.96,z,.18,.92,.28,gold);
 }
 box(15,-1.25,-23,5,.25,2,dark);
 for(const x of [13,15,17])box(x,-1.3,-23,.26,.4,2.08,gold);
 // Carry the hazard paint across the exposed elbow and final roof launch.
 for(let i=0;i<4;i++){
  box(12.31,.003,-21.8+i*.34,.32,.013,.34,i%2?dark:gold);
  box(18.2,.003,-33.58+i*.8,.32,.013,.8,i%2?dark:gold);
 }
 // A painted extractor on the far wall faces the player as they exit the second vent.
 box(10,-12,-41,20,20,7,steel);
 box(11.5,0,-37.4,7,7,.2,dark);
 for(const [x,y,w,h] of [[0,5.2,1,2.3],[0,1.8,1,2.3],[1.7,3.5,2.3,1],[-1.7,3.5,2.3,1]])
  box(11.5+x,y-h/2,-37.23,w,h,.2,'94a8ad');
 box(11.5,2.8,-37,1.4,1.4,.3,gold);
 for(const [x,z,h] of [[-10,-9,16],[-9,-20,22],[26,-7,15],[36,-23,20],[28,-46,15]]){
  box(x,-12,z,9,h,9,steel);
  box(x,h-12,z,9.6,.6,9.6,dark);
  box(x,h-11.4,z,2,5,2,rust);
  box(x,h-8,z,2.1,.8,2.1,cream);
  box(x,h-6.4,z,.55,.35,.55,'ff6742',true);
  if(detail)for(let i=0;i<4;i++)box(x,h-14-i*3,z,9.05,.5,9.05,i%2?dark:'ffcf80',i%2===0);
 }
 if(!detail)return;
 for(let i=0;i<16;i++){
  const x=-43+i*7,h=12+i*13%20;
  box(x,-12,-65,7,h,8,i%2?'455363':'394659');
  box(x,h-12,-65,4,2,5,dark);
  box(x,h-14,-60.9,5,.5,.2,cream,true);
 }
}
