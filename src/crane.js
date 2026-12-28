// Preserve chapter credit while separating the two flat-jib layouts from the climb.
export function archiveCrane(p){
 if(p.craneVersion===3)return;
 const id='route-city-wire';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.craneVersion=3;
}

// Static port scenery. Keep the middle of the rig open for the player's drop.
export function craneScene(box,detail){
 const yellow='efa632',orange='cb552e',dark='283347',iron='485569',glass='386581',white='f1e6cc';
 const lamp=(x,y,z,w,h,d,c='ffdc83')=>box(x,y,z,w,h,d,c,true);
 box(14,-15,-10,190,1,190,'254963');
 // The harbor tug and stepped wake give the suspended load a scale reference.
 box(17,-14,-12,3.6,1.35,8.8,dark);
 box(17,-12.65,-12,3.72,.32,8.92,orange);
 box(17,-12.33,-10.7,2.76,1.14,3.12,white);
 box(17,-11.19,-10.7,2.84,.68,3.18,glass);
 box(17,-10.51,-10.7,3.05,.23,3.4,white);
 box(17,-12.33,-13.34,.85,2.48,.84,dark);
 box(17,-9.85,-13.34,.9,.4,.89,orange);
 for(const side of [-1,1])for(let i=0;i<(detail?4:2);i++)
  box(17+side*(2.1+i*.68),-13.96,-10.7-i*2,.31,.04,1.72,i%2?'447894':'79aeba');
 box(0,-14,0,6,13,6,iron);
 box(8,-14,-18,3,13,4,dark);
 // Mast, counterweight and cab behind the checkpoint.
 for(const x of [6.4,9.6])for(const z of [-25.6,-22.4])box(x,-14,z,.55,19,.55,yellow);
 for(let i=0;i<6;i++)box(8,-13+i*3,-24,3.9,.4,3.9,yellow);
 box(8,4,-27.5,4,2,3,dark);
 box(8,6,-28,3.8,2.3,2.8,glass);
 box(8,8.3,-28,4.3,.35,3.3,yellow);
 for(const x of [6.2,8,9.8])box(x,6,-26.54,.19,2.3,.12,yellow);
 lamp(8,8.65,-28,.46,.48,.46,'ff4933');
 box(8,8.65,-28.6,1,3.35,1,yellow);
 box(15,12,-24,34,.65,1.1,yellow);
 box(8,12,-26.55,1,.65,4,yellow);
 box(0,9,-24,4,3,2,iron);
 for(let j=0;j<11;j++)box(.4+j*3,12.65,-24,.32,1.2,.55,yellow);
 box(15,13.85,-24,34,.28,.6,yellow);
 // Winch housing and suspension cables. The exit faces the short side.
 box(20.5,9,-24,1,3,1,dark);
 // Approach face of the winch. The opening is on the right (+Z).
 for(let i=-2;i<=2;i++)
  lamp(18.96,7.4+i*.22,-23.45-Math.abs(i)*.24,.08,.22,.26,'fff6bb');
 for(let i=0;i<5;i++)box(19.3+i*.6,8.3,-22.96,.6,.6,.08,i%2?dark:yellow);
 box(30,11.45,-20.5,3.6,.55,8,yellow);
 box(30,11,-17.5,3.8,.45,3.3,dark);
 for(const x of [28.39,31.61])for(const z of [-18.8,-16.2]){
  box(x,-1,z,.12,12,.12,dark);
  // Match the landing lamps to the winch indicators. Tick marks on the
  // near cables give the six-block drop a visible scale from the jib.
  lamp(x,.1,z,.18,.35,.18,'fff6bb');
  if(z<-17.5)for(const y of [2,4])box(x,y,z,.18,.24,.18,yellow);
 }
 box(30,-3.5,-17.5,3,2.5,3,orange);
 for(const x of [28.63,31.37])box(x,-3.46,-17.5,.24,2.46,3.08,yellow);
 // Container stair and the destination quay.
 for(const [x,y,z,w,d,c] of [[27,-1,-12.5,2,2,glass],[24,0,-3,2,2,orange],
  [19,1,-3,3,2,glass],[16,1,2,4,4,iron]]){
  box(x,-14,z,w,y+13,d,c);
  for(let j=0;j<(detail?3:1);j++)box(x,y-1.3-2.7*j,z,w+.04,.23,d+.04,dark);
 }
 box(16,-14,9,18,12,10,iron);
 for(const x of [13.8,18.2]){
  box(x,-14,3.65,.24,16,.24,dark);
  lamp(x,2,3.65,.3,.45,.3,'6bf8c1');
 }
 for(let i=0;i<9;i++)box(8+i*2,-2,4.3,2,.35,.6,i%2?yellow:dark);
 if(!detail)return;
 // A moored cargo ship, stacked containers and broken reflections at dusk.
 box(45,-14,-12,10,6,39,dark);
 box(45,-8,-12,10,.6,39,white);
 box(45,-7.4,3,8,6,6,white);
 box(45,-1.4,3,9,1,7,glass);
 box(45,-.4,3,.4,6,.4,dark);
 lamp(45,5.6,3,.5,.5,.5,'ff4933');
 for(let j=0;j<5;j++)for(let k=0;k<3;k++)for(let h=0;h<1+(k+j)%3;h++)
  box(42+k*3,-7.4+h*2.5,-27+j*5.5,2.9,2.48,5.4,[orange,glass,yellow,iron][(j+k+h)%4]);
 for(let j=0;j<11;j++){
  const x=-18+j*6,y=2+(j*7)%16;
  box(x,-14,-43,5.8,y+14,6,iron);
  box(x,y,-43,4,.6,4,dark);
  for(let k=0;k<2;k++)lamp(x,y-2-k*3,-39.95,4,.52,.1,k===1?'80aac8':'ffc988');
  box(x,-13.97,-33+j%3,3,.04,.25,'668397');
 }
}
