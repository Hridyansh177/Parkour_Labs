// Keep both previous ridge layouts in backups without racing their times.
export function archiveSwitchback(p){
 if(p.switchbackVersion===3)return;
 const id='route-switchback';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v2']=table[id];
  delete table[id];
 }
 p.switchbackVersion=3;
}

export function switchbackScene(box,detail,solids){
 const rock='5b6165',moss='628252',pine='25584d',oak='754434',red='d6432c',cream='ffdf9a';
 box(0,-11,-6,150,1,150,'223e3e');
 // Whitewater snakes beneath the ridge. Stagger the rapids so the
 // angular bends read clearly even from the upper rope bridge.
 const bends=detail?5:4,span=44/bends;
 for(let i=0;i<bends;i++){
  const x=-26+(i+.5)*span,z=-6+Math.round(Math.sin(i*1.2)*3),y=-9.88+i*.1;
  box(x,-10,z,span,10+y,6.4,'1e6574');
  for(const side of [-1,1]){
   const height=1.3+(i*5+side+1)%3;
   box(x,-10,z+side*5.2,span-.02,height,4,'3b5750');
   if(detail)box(x,height-10,z+side*5.2,span-.08,.15,3.94,'507348');
  }
  if(i%2===0)box(x-.4,y,z,.29,.06,2.91,'89c9ba');
 }
 for(const [i,p] of solids.entries()){
  if(p.kind!=='platform')continue;
  const y=p.y-1;
  if(i===19||i===20){
   // Missing planks and hanging ropes mark the gap between the two halves.
   for(let j=0;j<6;j++)box(p.x+j-2.5,y-.23,p.z,.92,.23,1.68,oak);
   for(const side of [-1,1])box(p.x,y-.36,p.z+side*.64,6,.13,.13,cream);
   box(p.x,-10,p.z,.8,y+9.77,.8,oak);
   continue;
  }
  // The upper traverse crosses the approach. Stop its brackets above head height.
  const bottom=i===8||i===9?3.6:i>=14&&i<=18?7:-10;
  box(p.x,bottom,p.z,p.w-.22,y-bottom,p.d-.22,rock);
  box(p.x,y-.42,p.z,p.w,.42,p.d,i===10||i===15?oak:moss);
 }
 for(const [x,z,y,dir] of [[-12.7,0,7,-1],[-13.45,-4.5,8,-1],[10.9,-9,11,1],[10.9,-14,12,1]]){
  box(x,y-3,z,.15,6,.15,oak);
  box(x+dir*.74,y+1.85,z,1.4,1,.12,red);
  box(x+dir*1.6,y+2.1,z,.32,.5,.12,cream);
 }
 // Frayed rope ends hang from opposite lips of the offset bridge.
 for(const [x,z] of [[-4.84,-14],[-8.16,-12]])for(const side of [-1,1]){
  box(x,10.85,z+side*.64,.13,.8,.13,cream);
  box(x,10.66,z+side*.64,.2,.2,.2,red);
 }
 // Summit gate beyond the goal. Its lanterns face the broken bridge.
 for(const z of [-13.45,-8.55]){
  box(-19,-10,z,.5,29,.5,red);
  box(-19,13,z,.75,1.5,.75,rock);
  box(-18.5,16.8,z,.56,.85,.56,cream,true);
 }
 box(-19,18,-11,1,.48,7,red);
 box(-19,19,-11,1.6,.5,8,oak);
 box(-19,19.5,-11,1.9,.38,9,pine);
 for(const [x,y,z,w] of [[-6.25,12,-2,5.5],[3,16,-10,8]]){
  box(x,y,z,w,.28,4,moss);
  box(x,y+.28,z,5,1.2,3,rock);
  box(x,y+1.48,z,5,.18,3,moss);
 }
 if(!detail)return;
 for(let i=0;i<10;i++){
  const x=-31+(i%5)*15,z=i<5?-33:23,h=9+(i*5)%14;
  box(x,-10,z,15,h+10,10,rock);
  box(x,h,z,15,.42,10,moss);
  box(x,h+.42,z,6,3,7,'576967');
  box(x,h+3.42,z,4,1.4,5,'ccd9cb');
 }
 for(let i=0;i<8;i++){
  const x=i<4?-25:22,z=-23+i%4*9,h=5+(i*5)%9;
  box(x,-10,z,5,h+10,5,moss);
  box(x,h,z,.65,4,.65,oak);
  for(let j=0;j<3;j++)box(x,h+1+j*1.5,z,4-j,1.65,4-j,j===1?'39765a':pine);
 }
}
