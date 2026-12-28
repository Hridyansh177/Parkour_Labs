// Keep clears and archive times from the previous ice layout.
export function archiveDrift(p){
 if(p.driftVersion===4)return;
 const id='route-city-drift';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v'+(p.driftVersion||2)]=table[id];
  delete table[id];
 }
 p.driftVersion=4;
}

// Everything in the fjord is static, including the aurora. Ice undersides
// come from routeDetails, leaving the exposed rock distinct at a distance.
export function driftScene(box,detail,solids){
 const navy='23374f',slate='425977',snow='e2f6ff',red='c84432',orange='ff8c39';
 const lamp=(x,y,z,w,h,d,c='ffdf94')=>box(x,y,z,w,h,d,c,true);
 const sea=-12;
 box(15,sea-1,0,160,1,160,'092545');
 for(const p of solids){
  if(p.kind!=='platform')continue;
  if(p.t==='ice'){box(p.x,sea,p.z,.48,p.y-sea-(p.th||1),.48,slate);continue}
  const y=p.y-(p.th||1);
  box(p.x,sea,p.z,p.w-.16,y-.6-sea,p.d-.16,navy);
  box(p.x,y-.6,p.z,p.w,.6,p.d,slate);
  if(p.t==='n')box(p.x,y-.4,p.z,p.w+.04,.28,p.d+.04,orange);
 }
 // The tower sits on the solid inside corner, never over the racing line.
 box(21,sea,-15.5,2.12,-7-sea,4.12,navy);
 // Fragmented teal reflections underneath the aurora, visible down both lanes.
 for(const x of [-2,11,29])lamp(x,sea+.04,-24,1.6,.05,8,'276684');
 box(21,5,-15.5,2.4,.32,4.4,snow);
 box(21,5.32,-15.5,1.6,1.5,1.6,red);
 box(21,6.82,-15.5,1.8,.32,1.8,navy);
 lamp(21,7.14,-15.5,1.3,1.1,1.3);
 box(21,8.24,-15.5,1.9,.4,1.9,red);
 box(21,8.64,-15.5,.15,2,.15,navy);
 // A horizontal band wraps the inside corner at eye level, ending in
 // two bright stripes on the side that faces the outgoing ice posts.
 box(21,2.15,-17.53,2,.26,.06,snow);
 box(22.03,2.15,-15.5,.06,.26,4,snow);
 for(const z of [-14.5,-13.85])lamp(22.05,2,z,.08,.56,.16);
 // The lower pair is easiest to lose against the water after the descent.
 for(const [x,y,z] of [[28.5,1,8],[28,1,12.5]])lamp(x,y-2.4,z,.56,.32,.56,'75f5db');
 // Station windows face the final westward approach.
 box(-1,sea,14,8,2-sea,7,navy);
 box(-1,2,14,7,4,6,red);
 box(-1,6,14,8,.48,7,snow);
 box(-1,6.48,14,5,.5,7,snow);
 for(const z of [11.8,16.2]){
  box(2.55,3.2,z,.1,1.8,1.35,navy);
  lamp(2.65,3.35,z,.1,1.5,1.1);
 }
 box(2.56,2,14,.12,2.8,1.8,navy);
 lamp(2.68,4.9,14,.2,.23,2);
 box(-3,6.98,13,.19,4,.19,slate);
 lamp(-3,10.98,13,.35,.35,.35,'ff644e');
 // Bands of ice cliff and a fixed curtain of light above the first channel.
 for(let j=0;j<9;j++){
  const x=-10+j*6,h=9+(j*7)%10;
  box(x,sea,-38,6,h-6-sea,7,slate);
  box(x,h-6,-38,6,1,7.5,snow);
 }
 for(let i=0;i<25;i++){
  const h=2+1.35*Math.cos(i*.6);
  lamp(i*2-8,14+2.3*Math.sin(i*.33),-43,2,h,.35,i%7<3?'64c9c0':'79e2ce');
 }
 if(!detail)return;
 for(const side of [-1,1])for(let j=0;j<8;j++){
  const x=15+side*(32+j%3),z=-28+j*8,h=9+(j*5+side)%9;
  box(x,sea,z,7,h-6-sea,8,navy);
  box(x,h-6,z,7.5,1,8,snow);
  box(x,h-5,z,4,2,6,slate);
  box(x,h-3,z,4.2,.7,6.2,snow);
 }
 for(let i=0;i<18;i++){
  const x=(i*19)%43-6,z=(i*13)%47-26;
  lamp(x,sea+.1,z,.25+i%3*.2,.08,2+i%5,i%2?'32868f':'41608e');
 }
 for(let i=0;i<18;i++)
  lamp(45,11+2*Math.sin(i*.4),-25+i*3,.35,2+i%3,3,'63b2c4');
}
