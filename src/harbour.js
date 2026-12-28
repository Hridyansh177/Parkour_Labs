// Dockside Dash silhouettes share one static scenery batch. All heights are from the bottom.
export function harbourScene(box,detailed){
 const oak='71412e',dark='382b32',cream='fff0c2',red='c84239',blue='20628a',gold='fab84a';
 const water=-8;
 box(-4,water-1.5,-24,170,1.5,175,'165a73');
 // Timber supports under the departure pier, cargo walk and quay.
 for(const [x,y,z,w,d] of [[0,0,0,6,6],[0,0,-7,4,5],[5,0,-18,3,4],[9,1,-21,4,4],
  [10,2,-25,3,4],[6,3,-29,3.5,3],[-4,1,-40,4,4],[-9,2,-40,3,3],[-14,2,-39,4,2.5],
  [-18,1,-42,4,4],[-18,1,-49,6,6]]){
  // A recessed foundation below the pier exposes the tide marks on its posts.
  box(x,water-.5,z,w-(detailed?1.3:.7),y-water-.8,d-(detailed?1.3:.7),detailed?dark:oak);
  if(detailed)for(const side of [-1,1]){
   const post=x+side*(w/2-.42);
   box(post,water-.5,z,.46,y-water-.8,d-.6,oak);
   box(post,water+.25,z,.5,.34,d-.56,'39737a');
  }
  box(x,y-1.3,z,w,.3,d,dark);
 }
 // Painted hulls below the two stepping boats and the checkpoint ship.
 for(const [x,y,z,w,d,color] of [[-2,0,-12,4,3,red],[0,0,-17,4,4,blue],[0,1,-29,5,6,red]]){
  box(x,water-.3,z,w-1.2,2.4,d-.6,dark);
  box(x,water+1.8,z,w-.5,y-water-3.4,d-.35,color);
  box(x,water+1.6,z,w-.45,.26,d-.31,cream);
  box(x,y-1.7,z,w,.7,d,color);
  box(x,y-1.25,z,w+.08,.18,d+.08,cream);
 }
 // Mast on the port side, clear of the crate approach and the gangplank.
 box(-3.2,-3.6,-30,.4,15,.4,oak);
 box(-3.2,8.8,-30,5,.25,.25,dark);
 for(let i=0;i<5;i++)box(-3.2,5+i,-30,4.6-i*.48,.99,.16,i===1?red:cream);
 box(-4.1,10.3,-30,2,.85,.18,red);
 // A dock crane holds the single orange shortcut crate. Cables stay outside the landing.
 box(-8,water-.1,-23,1.1,9.5-water,1.1,gold);
 box(-6,8,-23,11,1,1,gold);
 box(-10,6.6,-23,2,1.4,2,dark);
 for(const x of [-2.6,-.4])box(x,-.7,-23,.065,8.7,.065,dark);
 box(-1.5,-1.15,-23,2.3,.2,.32,oak);
 // Match the hoist to the shortcut. White rope fenders lead right to the easier pier.
 for(const x of [-2.6,-.4])box(x,1.65,-23,.14,.56,.14,'ff852e');
 for(const [x,y,z] of [[3.52,0,-18],[7.02,1,-21],[10,2,-23.2]]){
  for(const side of [-1,1]){
   const front=z<-23;
   box(x+(front?side*1.2:0),y-.94,z+(front?0:side*1.2),.26,.8,.26,cream);
  }
 }
 // Contrast the narrow walk-off with the red ship and mark the left-hand dismount.
 for(const x of [-.84,.84])box(x,-.38,-35,.28,.38,6,blue);
 box(-4,.58,-37.95,3.9,.22,.12,cream);
 // Frame the finish beam, leaving the centre open.
 for(const x of [-21.5,-14.5]){
  box(x,-4,-47,.8,9.8,.8,red);
  box(x,5.8,-47,1.2,1.2,1.2,cream);
  box(x,7,-47,.2,3,.2,oak);
  box(x+.95,9,-47,1.7,1,.15,gold);
 }
 box(-18,6,-47,7,.8,.65,red);
 if(detailed)for(let i=0;i<9;i++)box(-21.2+i*.8,5.4,-47,.8,.6,.55,i%2?red:cream);
 // Painted warehouse fronts and roofs give the horizon scale even on Performance.
 for(let i=0;i<7;i++){
  const z=-5-i*8,h=6+(i*7)%5;
  box(22,water-.5,z,9,h-3.5-water,7.9,i%2?red:blue);
  box(22,h-4,z,10,.6,8,dark);
  if(detailed)for(let j=0;j<3;j++)box(17.45,h-6,z-2+j*2,.12,1,1.1,cream);
 }
 if(!detailed)return;
 for(let i=0;i<26;i++)box(i*17%61-32.08,water+.02,-(i*23%71),1+i%4,.03,.13,i%3?'409aae':'95d8d2');
 for(let i=0;i<6;i++){
  const x=-38+i*9,h=8+i*13%9;
  box(x,water-.5,-68,8,h-3.5-water,8,i%2?'ab5d45':'547384');
  box(x,h-4,-68,9,1,9,dark);
  for(let j=-1;j<=1;j++)box(x+j*2,h-6,-63.95,1,1,.14,cream);
 }
}
