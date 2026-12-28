// Keep clears and archive times from the previous ice layout.
export function archiveSummit(p){
 if(p.summitVersion===4)return;
 const id='route-city-summit';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v'+(p.summitVersion||2)]=table[id];
  delete table[id];
 }
 p.summitVersion=4;
}

// Sunrise faces the final westbound jump. The ridges and cloud banks are
// static silhouettes, drawn in the same two batches as the trail markers.
export function summitScene(box,detail,solids){
 const rock='424c68',slate='687b99',snow='e8f5ff',blue='6fc6e6',red='eb4434',gold='ffd16b';
 const finish=solids.find(p=>p.t==='finish');
 box(0,-16,-12,180,2,180,'20385b');
 // A fault in the glacier under the climbing line. Jagged banks and
 // thin blue strata reveal the drop without a bright sheet of snow.
 const banks=detail?5:4,span=40/banks;
 for(let i=0;i<banks;i++){
  const z=5.5-(i+.5)*span,split=Math.round(Math.sin(i*1.4)*3);
  for(const side of [-1,1]){
   const width=12+(i*5+side+1)%4,x=split+side*(width/2+2.85);
   const h=2.8+(i*7+side+1)%5;
   box(x,-14,z,width,h,span-.01,'37557e');
   if(detail)box(x,h-14,z,width+.14,.47,span-.02,'769cba');
   if(detail)box(x-side*(width*.5),h-15.1,z,.13,.23,span-.13,'66b6d0');
  }
 }
 function peak(x,z,h,w){
  // Stagger neighboring snow lines so overlapping ridges never share a top face.
  h+=x*.021;
  box(x,-14,z,w,h+(detail?6:11),w,rock);
  if(detail)box(x,h-8,z,w*.78,5,w*.78,slate);
  box(x,h-3,z,w*.79,2,w*.79,snow);
  box(x,h-1,z,w*.48,3,w*.48,snow);
 }
 for(const [x,z,h,w] of [[-9,-48,21,22],[9,-49,14,18],[30,-36,20,19],[34,-10,26,20],
   [19,18,19,21],[-7,21,26,22],[-32,6,20,20],[-33,-33,17,20]])peak(x,z,h,w);
 // The red trim matches both flags and separates the low arch from the ice above.
 for(const x of [-10.16,-7.84])box(x,6.25,-10,.24,2.25,.32,red);
 // Pixel sun behind the summit pennant.
 for(let i=-4;i<=4;i++){
  const width=[13,13,11,9,5][Math.abs(i)];
  box(-49,21+1.5*i,-19,.25,1.5,width,i<0?'ffbc77':'fff1b6',true);
 }
 for(const p of solids){
  if(p.kind!=='platform')continue;
  const y=p.y-(p.th||1),ice=p.t==='ice',bridge=!ice&&p.y>=13&&Math.min(p.w,p.d)<=1.5;
  // Leave the lower run entirely open beneath the summit traverse.
  const base=p.y>=13?y-2:-14;
  if(p!==finish)box(p.x,y-.4,p.z,p.w,.4,p.d,ice?blue:p.t==='slime'?gold:rock);
  if(ice){
   box(p.x,base,p.z,.5,y-.4-base,.5,slate);
   box(p.x,y-.6,p.z,.65,.2,.65,p.y>10?gold:red,true);
  }else if(bridge){
   const along=p.w>=p.d;
   for(const side of [-1,1])box(p.x+(along?0:side*.34),y-.63,p.z+(along?side*.34:0),along?p.w:.14,.23,along?.14:p.d,gold);
  }else box(p.x,base,p.z,p.w-.28,y-.4-base,p.d-.28,ice?'3c8cac':slate);
 }
 function flag(x,y,z,side=-1){
  box(x,y,z,.16,3.8,.16,rock);
  box(x,y+2.3,z+side*.95,.14,1.4,1.8,red);
  box(x,y+2.55,z+side*2.09,.14,.9,.48,red);
  box(x,y+3.8,z,.24,.24,.24,gold,true);
 }
 flag(11.55,8,-25,1);
 flag(-6,14,-3.55);
 const x=finish.x-finish.w/2-.55,z=finish.z;
 box(x,finish.y-2,z,.96,2.55,.96,rock);
 box(x,finish.y+.55,z,.72,.42,.72,snow);
 flag(x,finish.y+.97,z);
 if(!detail)return;
 for(let i=0;i<6;i++)peak(i*12-35,-66,18+(i*7)%16,12);
 for(let i=0;i<13;i++){
  const a=2*Math.PI*i/13,cx=29*Math.cos(a),cz=-12+29*Math.sin(a),y=6.25+i%4;
  box(cx,y,cz,11,.58,4,'ccddec');
  box(cx+2,y+.58,cz,5,.64,3,snow);
 }
 // A distant trail of marker lights follows the ridgeline.
 for(let i=0;i<7;i++){
  const px=25+i*.28,pz=-24+3*i,py=6+i;
  box(px,-14,pz,2,py+14,2,slate);
  box(px,py,pz,2.1,.34,2.1,snow);
  box(px,py+.34,pz,.38,1,.38,gold,true);
 }
}
