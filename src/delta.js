// Keep the old layout's race data available in backups, separate from new clears.
export function archiveDelta(p){
 if(p.deltaVersion===2)return;
 const id='route-city-delta';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v1']=table[id];
  delete table[id];
 }
 p.deltaVersion=2;
}

// The waterfall and the river share one waterline.
export function deltaScene(box,detail,solids){
 const slate='536572',rock='687b7a',moss='779941',leaf='387b49',wood='65432e',foam='c4f5e7';
 const water=-10;
 box(-4,water-1,-22,170,1,170,'146870');
 // Stop at each real underside, including the deep checkpoint and finish plinths.
 for(const p of solids){
  if(p.kind!=='platform'||Math.min(p.w,p.d)<2)continue;
  const bottom=p.y-(p.th||1);
  box(p.x,water,p.z,p.w-.45,bottom-water,p.d-.45,p.id==='main.p8'?wood:rock);
  if(detail)box(p.x,water+.45,p.z,p.w-.31,.52,p.d-.31,'395664');
 }
 const tree=(x,y,z,h)=>{
  box(x,y,z,.9,h,.9,wood);
  box(x,y+h-1,z,4.6,2.2,4.6,leaf);
  box(x,y+h+1.2,z,3,1.6,3,'78ae43');
 };
 // Two riverbanks and a stepped cliff, leaving the whole bend visible from the log.
 for(const [x,z,w,d,y] of [[-11,-10,10,18,1],[18,-15,8,40,2],[10,-43,16,10,4],
  [-27,-28,8,36,6],[-21,-52,12,10,10],[-10,-53,10,8,14],[0,-52,10,9,8]]){
  box(x,water,z,w,y-water,d,slate);
  box(x,y,z,w,.6,d,moss);
  tree(x,y+.6,z,4+Math.abs(x)%3);
 }
 // Split the cascade into stepped ribbons, with foam at the foot of the cliff.
 for(let i=0;i<9;i++){
  const x=-14+i,z=-49.8+(i%3)*.35;
  box(x,water,z,1,14.7-water,2.6,i%3===0?'62cbd9':i%3===1?'4fabc9':'93e4e6',false,true);
  box(x,water,z+1.7,1.05,.8+i%3*.23,2+i%2,foam);
 }
 // Low shoals break the current. Keep them at the waterline so the two near
 // the waterfall cannot be mistaken for reachable stepping stones.
 for(const [x,z] of [[-5,-12],[13,-24],[-20,-35],[1,-40]]){
  box(x,water,z,2.5,.32,2.5,rock);
  box(x,water+.04,z+1.36,2.45,.12,.27,foam);
  for(const side of [-1,1])box(x+side*1.48,water+.08,z+2,.27,.08,3.4,'73c6bb');
 }
 // The bent log is one continuous walkway. Root stubs and a bark keel
 // distinguish it from the spaced stone jumps that resume on the far bank.
 box(6,-1.52,-27.75,1.08,.52,5.5,wood);
 box(3.75,-1.52,-31.25,6,.52,1.08,wood);
 for(const [x,z] of [[6,-25.7],[6,-29.7],[6,-31.25],[1.5,-31.25]]){
  box(x,water,z,.65,-1.52-water,.68,wood);
  box(x,-1.9,z,.85,.36,.84,'a07442');
 }
 // Pale mineral seams outline the uphill sequence beside the falls.
 for(const [x,y,z,w] of [[-12,1,-29,4],[-16,2,-33,3],[-17,3,-38,4],[-13,3,-43,3]]){
  box(x,y-1.3,z,w,.3,w,'d5c99e');
 }
 if(!detail)return;
 for(let i=0;i<45;i++){
  box(-21+i*17%35,water+.025,-(i*13%47),1+i%4,.035,.16,i%4?'50b5b1':foam);
 }
 for(const [x,z] of [[-9,-4],[-13,-16],[17,-4],[17,-27],[7,-42],[-27,-36],[-20,-51],[-1,-52]]){
  tree(x,0,z,9+Math.abs(z)%7);
 }
 for(const [x,y,z] of [[-21,10,-47],[0,8,-47.5]]){
  for(let i=0;i<6;i++){
   const h=2+i*3%5;
   box(x-4+i*1.6,y+.5-h,z,.38,h,.4,leaf);
  }
 }
}
