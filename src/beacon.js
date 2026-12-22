// Completion and clean flags still belong to Beacon Walk. Only race data changed.
export function archiveBeacon(p){
 if(p.beaconVersion===2)return;
 const id='route-city-beacon';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v1']=table[id];
  delete table[id];
 }
 p.beaconVersion=2;
}

// Boxes use bottom Y. The climb, passage walls and balcony floors are solid course geometry.
export function beaconScene(box,detail){
 const red='c43835',white='fff1ce',iron='283748',oak='805436',brass='e79c43';
 box(-5,-5,-17,180,1.5,180,'246783');
 // Striping wraps the solid tower below the passage and above its lintel.
 for(const [y,h,color] of [[-3.5,3,iron],[-.5,3,white],[2.5,2,red],[4.5,1.46,white],[11.5,1.5,red]])
  box(0,y,-20,6.06,h,10.06,color);
 box(0,13,-20,7,.55,10.6,iron);
 box(0,13.55,-20,5,.55,5,brass);
 box(0,14.1,-20,4,3,4,'ffe488',true);
 for(const x of [-2,2])for(const z of [-22,-18])box(x,14,z,.33,3.2,.33,iron);
 for(let i=0;i<4;i++)box(0,17.1+i*.65,-20,6-i*1.35,.65,6-i*1.35,red);
 box(0,19.7,-20,.18,3,.18,iron);
 box(1,21.55,-20,2,1,.14,red);
 // Recessed bands and a row of warm lights lead through the tower.
 for(const z of [-18.6,-21.4]){
  box(0,11.06,z,5.9,.15,.55,red);
  for(const x of [-2,0,2])box(x,11,z,.7,.1,.45,'ffde92',true);
 }
 // Pier pilings and striped landing edges below the playable surfaces.
 for(const [x,y,z,w,d] of [[0,0,0,6,6],[0,0,-6,5,6],[5,6,-13,5,3],[10,6,-15,3,3],
  [10,7,-20,3,4],[-5,8,-20,4,4],[-6,6,-25,3,4],[-11,4,-29,3,4],[-17,1,-29,3,4],[-20,0,-24,5,5]]){
  // The departure and finish pilings have solid sides below deck height.
  const lip=(z===-6||z===-24) ? .06 : 0;
  box(x,y-1.3,z,w+lip,.3,d+lip,brass);
  for(const side of [-1,1])box(x+side*(w/2-.45),-4,z,.55,y+2.7,.7,oak);
 }
 // Red and ivory daymarks beside the switch to the descending piers.
 // Keep them beyond the far edge so the nearest landing stays visible from above.
 for(const [x,y,z] of [[-6,6,-27.42],[-11,4,-31.42],[-17,1,-31.42]]){
  box(x,-4,z,.42,y+4.8,.42,red);
  box(x,y+.8,z,.46,.42,.46,white);
 }
 // Show the right turn at the top of the ladder against the red tower wall.
 for(const x of [3.5,7.5])box(x,5.44,-10.96,.54,.38,.12,white);
 // The finish pier points out into a sheltered fishing port.
 for(const x of [-23,-17]){
  box(x,-4,-22,.4,8,.4,oak);
  box(x,4,-22,.7,.8,.7,'ffda82',true);
  box(x,4.8,-22,.8,.2,.8,iron);
 }
 for(let i=0;i<7;i++){
  const x=-38+i*10,h=6+(i*5)%9;
  box(x,-4,-49,10,h,11,'465465');
  box(x,h-4,-49,10,.6,11,'6b947e');
 }
 if(!detail)return;
 for(let i=0;i<55;i++)box(i*31%79-43,-3.49,-(i*17%50),1+i%3,.025,.1,i%2?'69a5ba':'90c4cd');
 for(const [x,z] of [[-12,-9],[-29,-15],[21,-24],[15,-34]]){
  box(x,-4,z,6,1.6,2,oak);
  box(x,-2.4,z,.2,8,.2,iron);
  for(let j=0;j<5;j++)box(x+1.6-j*.3,-2+j*1.4,z,3-j*.6,1.4,.14,j===1?red:white);
 }
}
