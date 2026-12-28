// Keep clears and archive times from the previous ice layout.
export function archiveSpillway(p){
 if(p.spillwayVersion===3)return;
 const id='route-spillway';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v'+(p.spillwayVersion||1)]=table[id];
  delete table[id];
 }
 p.spillwayVersion=3;
}

// One static batch for the spill gates, frozen channels and distant gorge.
export function spillwayScene(box,detail,solids){
 const slate='435c72',rock='607c8a',rim='b1c8cc',snow='e2f2ed',amber='eea139';
 box(8,-16,-32,170,2,200,'164b68');
 // Spill channels radiate from the four gates. The old flood line sits far below the posts.
 for(let i=0;i<4;i++){
  const x=-12+i*7;
  box(x,-14,-38,1.1,2.4,67,slate);
  box(x,-11.6,-38,1.18,.24,67,'879ca1');
  if(detail)for(const z of [-54,-22])box(x,-11.36,z,1.2,.13,1.1,amber);
 }
 for(const p of solids){
  const y=p.y-(p.th||1);
  if(p.t==='ice'){
   box(p.x,-15,p.z,.56,y+15,.56,rock);
   // Cold collars pick out the slender supports against the dark water.
   box(p.x,y-.34,p.z,.84,.34,.84,'79d4ec');
  }else{
   box(p.x,-15,p.z,p.w*.7,y+14.5,p.d*.7,slate);
   box(p.x,y-.5,p.z,p.w,.5,p.d,p.id==='cut'?amber:rim);
  }
 }
 // A vertical hazard stripe identifies the optional single-post crossing
 // even when the top face is nearly edge-on at the fork.
 box(14.5,-8,-33.13,.46,4.47,.08,'ff852e');
 box(14.5,-6.4,-33.08,.5,.38,.04,snow);
 // A pair of striped markers frames the takeoff across the broken span.
 for(const x of [-7.65,-2.35]){
  box(x,-15,-55, .65,13,.65,slate);
  box(x,-3.1,-55,.7,.45,.7,amber);
  box(x,-2,-55,.8,.25,.8,snow);
 }
 // Gatehouse with stepped ice falls beyond the finish.
 for(let i=0;i<5;i++){
  const x=-19+i*7;
  box(x,-15,-74,3.5,23,6,slate);
  box(x,8,-74,4.5,1,7,snow);
  if(i===4)continue;
  box(x+3.5,-15,-74,3.5,20,3,'47aec9',false,true);
  box(x+3.5,-14.95,-71,3.6,1.4,4,'ace5eb');
  box(x+3.5,5,-74,3.5,1,5,amber);
 }
 box(-5,9,-74,32,.65,4,rim);
 for(const [x,z,h] of [[-15,-10,19],[-18,-30,24],[-20,-53,21],[24,-9,18],[38,-29,23],[34,-56,20]]){
  box(x,-15,z,12,h,22,rock);
  box(x,h-15,z,12,.75,22,snow);
  if(!detail)continue;
  for(let i=0;i<4;i++){
   const side=x>0?x-6:x+6;
   box(side,-15,z+i*5-8,3,h-2-i,4,slate);
   box(side,h-17-i,z+i*5-8,3,.5,4,snow);
  }
 }
 if(!detail)return;
 for(let i=0;i<43;i++)box(-12+i*13%43,-13.98,-(i*17%72),.28,.035,1+i%5,'7bcbd2');
 for(let i=0;i<4;i++)for(let j=0;j<3;j++)
  box(-16.5+i*7+j,-15,-72.45,.28,17+j,.18,'97e2ea');
}
