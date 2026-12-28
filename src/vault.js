// Run after the shared chapter migration so original records keep their @v1 slot.
export function archiveVault(p){
 if(p.vaultVersion===3)return;
 const id='route-city-vault';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.vaultVersion=3;
}

// The security corridor leads into a sunken reserve. Keep its walls below
// the catwalks so the skyline opens up as soon as the player climbs out.
export function vaultScene(box,detail){
 const coal='182032',steel='344155',silver='83919f',gold='ffb537',bronze='b56c28',light='ffdf93';
 const lamp=(x,y,z,w,h,d,c=light)=>box(x,y,z,w,h,d,c,true);
 box(0,-11,-12,170,1,170,'111628');
 // A recessed bank of safe drawers in the pit. Brass catches shrink to
 // dashes when seen through the gaps between the actual gold platforms.
 for(const x of [2.5,7.1,11.7]){
  box(x,-10,-18.4,3.44,1.38,4.5,coal);
  for(const z of [-19.5,-17.3]){
   box(x,-8.62,z,3.22,.17,2.02,steel);
   if(detail)box(x,-8.45,z,1.13,.12,.25,bronze);
  }
 }
 if(detail)for(const y of [-8.4,-5.1]){
  box(9,y,-13.08,12.9,.26,.2,bronze);
  box(.25,y,-21.42,6.94,.26,.2,bronze);
 }
 // Leave the approach and the floor-panel trench open.
 for(const side of [-1,1]){
  box(side*2.25,-10,-8,1,15,10,steel);
  for(const z of [-3.6,-8.25,-12.7]){
   box(side*1.65,-10,z,.2,14,.45,coal);
   lamp(side*1.53,.12,z,.04,2.6,.15);
  }
  box(side*1.84,-10,-5.5,.68,11.5,3,coal);
 }
 box(0,4,-8,3.5,1,10,coal);
 for(const z of [-3.6,-8.25,-12.7])lamp(0,3.88,z,2.8,.12,.2);
 for(const x of [-1.65,1.65])for(let j=0;j<5;j++)box(x,j*.36,-3.34,.28,.36,.06,j%2?gold:coal);
 // Strongroom walls and the recessed lock at the end of the entry sightline.
 box(-3.75,-10,-22.5,1,16.5,19,steel);
 box(16,-10,-22.5,1,16.5,19,steel);
 box(6,-10,-32.5,21,16.5,1,coal);
 box(9,-10,-12.5,13,16.5,1,steel);
 box(.25,-10,-22,7,16.5,1,coal);
 for(const [w,h,z,c] of [[6,3,-21.35,bronze],[5,5,-21.34,bronze],[3,6,-21.33,bronze],
  [5.4,2.6,-21.05,steel],[4.4,4.4,-21.04,steel],[2.6,5.4,-21.03,steel]]){
  box(0,3-h/2,z,w,h,.32,c);
 }
 for(let j=0;j<8;j++){
  const a=j*Math.PI/4;
  lamp(2.08*Math.cos(a),2.85+2.08*Math.sin(a),-20.81,.3,.3,.12);
 }
 box(0,2.85,-20.7,3,.3,.24,silver);
 box(0,1.5,-20.69,.3,3,.24,silver);
 box(0,2.55,-20.45,.9,.9,.3,gold);
 // The lock is a dead end. Lead the eye right at the same height as the first jump.
 lamp(2.78,1.61,-20.78,.82,.18,.1,'75f5db');
 lamp(3.18,1.42,-20.78,.2,.56,.1,'75f5db');
 lamp(3.38,1.55,-20.78,.2,.30,.1,'75f5db');
 // Gold ingots in the reserve flank the jump line. The three playable
 // stacks are real course solids, with no decorative ledges on their edges.
 for(const x of [5,9,13]){
  box(x,-10,-14.25,3,10,2,coal);
  for(let j=0;j<3;j++)for(let k=0;k<3-j;k++)
   box(x+(k-1+j*.5)*.94,j*.48,-14.25,.9,.47,1.6,j%2?'82512e':bronze);
 }
 for(const x of [10.75,13.25])lamp(x,5.6,-23.95,.16,2.3,.1,'75f5db');
 // Rooftop housings terminate at the undersides of the actual jump pads.
 box(-7,-10,-16,1.9,17,1.9,steel);
 box(-7,-10,-10,2.9,18,5.9,coal);
 box(-5,-10,-2,3.9,18,3.9,steel);
 for(const x of [-8.45,-5.55])lamp(x,7.6,-10,.08,.21,5.8);
 // Match the ladder lights at the roof hatch, visible before the blind turn.
 for(const z of [-16.65,-15.35])lamp(-5.94,6.8,z,.08,1.2,.17,'75f5db');
 for(const x of [-8.55,-5.45])lamp(x,8.1,-12.7,.08,.78,.18,'75f5db');
 for(let j=0;j<5;j++)box(-4,7.35+j*.8,-17.04,1.7,.22,.08,silver);
 if(!detail)return;
 // Deposit boxes and a dusk skyline use the same two static batches.
 for(let row=0;row<4;row++)for(let col=0;col<6;col++){
  const z=-16-col*2,y=row*1.45;
  box(15.42,y,z,.16,1.34,1.89,silver);
  box(15.3,y+.58,z,.08,.18,.52,gold);
 }
 for(let j=0;j<12;j++){
  const x=j<6?-21:26,z=-37+j%6*9,h=9+(j*7)%13;
  box(x,-10,z,7,h+10,7,j%2?coal:steel);
  box(x,h,z,5,.6,5,steel);
  for(let k=0;k<3;k++)lamp(x-Math.sign(x)*3.54,h-2-k*2,z,.08,.55,5,k===1?'73a9c4':light);
 }
}
