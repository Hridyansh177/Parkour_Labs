// Keep clears and archive times from the previous ice layout.
export function archiveSlalom(p){
 if(p.slalomVersion===3)return;
 const id='route-city-skate';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v'+(p.slalomVersion||1)]=table[id];
  delete table[id];
 }
 p.slalomVersion=3;
}

// The long axis of each barrier points across its rink. Mark the end beside the gap.
function gapSide(p){
 return p.w>p.d?Math.sign(-p.x):Math.sign(-31-p.z);
}
export const gateColor=p=>gapSide(p)>0?'cf3346':'225ba5';

export function slalomScene(box,detail,solids){
 const snow='ebf8ff',rock='5b7798',ink='203551',gold='ffad14';
 box(20,-14,-15,190,2,170,'295277');
 // The frozen ravine bends with the two legs. Keep the dark fissure on the valley floor.
 box(0,-11.98,-16,3.5,.06,35,ink);
 box(26,-11.98,-32,48.5,.06,3,ink);
 if(detail)for(let i=0;i<8;i++){
  const side=i%2?1:-1;
  box(side*2,-11.89,-3-i*3.8,2.8,.12,1.4,'539db6');
  box(7+i*5,-11.89,-32+side*1.7,2.8,.12,2.4,'539db6');
 }
 for(const p of solids){
  if(p.kind==='platform'){
   const y=p.y-(p.th||1);
   if(p.t==='ice'){box(p.x,-13,p.z,.48,y+13,.48,rock);continue}
   box(p.x,-13,p.z,p.w-.6,y+11.5,p.d-.6,rock);
   box(p.x,y-1.5,p.z,p.w,1.5,p.d,snow);
   continue;
  }
  const across=p.w>p.d,side=gapSide(p),color=gateColor(p);
  const x=across?p.x+side*(p.w/2-.2):p.x,z=across?p.z:p.z+side*(p.d/2-.2);
  // The end stripe stays visible when the player looks down at the next post.
  box(x,.03,z,across?.16:p.w+.06,2.95,across?p.d+.06:.16,snow);
  box(p.x,3,p.z,p.w,.13,p.d,snow);
  box(x,3.13,z,.18,1.25,.18,ink);
  box(x-(across?side*.6:0),3.65,z-(across?0:side*.6),across?1.2:.14,.65,across?.14:1.2,color);
 }
 // Point out of the broad checkpoint at the first two posts in the second lane.
 for(let i=-2;i<=2;i++)
  box(9.25-Math.abs(i)*.4,.005,-32.5+i*.46,.42,.012,.45,ink);
 for(const p of solids)if(p.t==='ice'&&p.x>=34)box(p.x+.3,p.y+.005,p.z,.18,.012,.96,gold);
 for(const z of [-35.6,-28.4]){
  box(48,-13,z,.65,18,.65,ink);
  box(48,3.6,z,.7,.8,.7,gold);
 }
 for(let i=0;i<10;i++)for(let j=0;j<2;j++)
  box(48,5+j*.72,-35.24+i*.72,.65,.72,.72,(i+j)%2?snow:ink);
 // Stepped ridgelines frame both directions.
 for(const [x,z,h] of [[-19,-6,27],[-20,-29,34],[-6,-55,33],[13,-57,26],
  [32,-56,31],[51,-55,27],[74,-40,36],[73,-20,27],[40,-8,24],[21,1,27]]){
  box(x,-13,z,18,h-7,18,rock);
  box(x,h-20,z,13,5,13,snow);
  box(x,h-15,z,8,3,8,snow);
  if(!detail)continue;
  for(let j=0;j<2;j++){
   const tx=x+(j-.5)*6,tz=z+(z<-30?10:-10),y=h-28-j;
   box(tx,-13,tz,4,y+13,4,rock);
   box(tx,y,tz,4,.5,4,snow);
   box(tx,y+.5,tz,2.6,3,2.6,'295868');
   box(tx,y+3.5,tz,1.5,1.5,1.5,snow);
  }
 }
}
