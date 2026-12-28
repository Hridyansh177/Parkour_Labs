// The checkpoint moved to the upper deck. Keep previous times for backups.
export function archiveRelay(p){
 if(p.relayVersion===3)return;
 const id='route-city-relay';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.relayVersion=3;
}

// All signal lights use the existing unlit batch, including the skyline.
export function relayScene(box,detail,solids){
 const night='20223e',iron='474664',white='dddce6',red='d24b5b',blue='66e8ff',gold='ffca55';
 const lamp=(x,y,z,w,h,d,color)=>box(x,y,z,w,h,d,color,true);
 box(14,-16,0,170,1,170,'171b35');
 // Tiny tail lights below the mast trace two levels of city traffic.
 box(14,-15,1,54,.38,4.6,'0e142b');
 box(17,-12.82,0,4.1,.54,50,night);
 for(const z of [-19,-6,8,20])box(17,-15,z,1.75,2.18,1,iron);
 for(let i=0;i<(detail?6:4);i++){
  const lane=i%2?1:-1;
  lamp(-9+(i*13)%46,-14.6,1+lane*.95,1.84,.055,.19,lane>0?'ff706e':'97cde4');
  lamp(17+lane*.82,-12.24,-21+(i*11)%43,.2,.052,2.13,lane>0?'ff706e':'97cde4');
 }
 for(const p of solids){
  if(p.kind!=='platform')continue;
  const pad=p.t==='slime',top=p.y-(pad?1.9:p.th||1);
  const w=p.w-.36,d=p.d-.36,signal=p.x<13&&p.z>0?gold:blue;
  box(p.x,-15,p.z,w,top+15,d,night);
  if(pad)continue;
  box(p.x,top-.65,p.z,p.w,.65,p.d,iron);
  if(p.t!=='start')lamp(p.x,top-.53,p.z,p.w+.04,.16,p.d+.04,signal);
  if(detail&&p.w>=3)for(let j=0;j<3;j++){
   const y=top-2-j*2.2;
   lamp(p.x,y,p.z,w+.03,.45,d+.03,j===0?signal:'686a99');
  }
 }
 function mast(x,y,z,h){
  box(x,-15,z,2.8,y+15,2.8,iron);
  box(x,y,z,3,.4,3,white);
  for(let j=0;j<6;j++)box(x,y+.4+j*h/6,z,.65,h/6,.65,j%2?white:red);
  for(let j=0;j<3;j++)box(x,y+.4+h*(.45+.18*j),z,4-j,.2,.22,iron);
  lamp(x,y+.4+h,z,.65,.65,.65,'ff526a');
 }
 mast(15,11,-20,9);
 mast(32.75,10,10,13);
 // A blue light on the first turn wall, and a gold gate across the long rebound.
 for(const x of [7,9,11]){
  box(x,8,-11.19,1.4,5,.12,night);
  lamp(x,8.3,-11.1,.38,4.4,.06,blue);
 }
 lamp(15,11.04,-18.5,2.8,.32,.22,blue);
 for(const x of [8,12])lamp(x,-3,12.06,.35,10,.12,gold);
 lamp(10,6.3,12.06,3.65,.35,.12,gold);
 // Light the outer edges of each ladder backing without crossing the rungs.
 for(const side of [-1,1]){
  lamp(1.65*side,3.6,-8.95,.16,1.2,.1,blue);
  lamp(11.95,9.6,-15+1.65*side,.1,2.2,.16,blue);
  lamp(20.95,6.6,17+1.65*side,.1,2.2,.16,gold);
 }
 // Lit bands below the pad rims show the exit side from above.
 lamp(12.55,2.75,-8.5,.24,.22,4.6,blue);
 lamp(10,-4.25,11.95,4.6,.22,.24,gold);
 // Carry the second signal over to the final mast.
 lamp(21.91,8.1,17,.12,.3,3.6,gold);
 if(!detail)return;
 for(let i=0;i<17;i++){
  const x=-14+i%9*7,z=i<9?-35:35,h=6+i*7%17;
  box(x,-15,z,6,h+15,7,iron);
  box(x,h,z,5,1,6,night);
  for(let j=0;j<2;j++)lamp(x,h-2-j*4,z-Math.sign(z)*3.55,4.6,.55,.1,(i+j)%3?'898bcc':'ffcb96');
 }
}
