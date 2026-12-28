// Preserve earned progress but keep the old tunnel's splits out of station races.
export function archiveTunnel(p){
 if(p.tunnelVersion===2)return;
 const id='route-city-tunnel';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v1']=table[id];
  delete table[id];
 }
 p.tunnelVersion=2;
}

// The car roofs are the actual platforms. Carriage bodies, rails and city are static batches.
export function tunnelScene(box,detail,solids){
 const navy='28334b',steel='536077',red='bd4036',gold='ffb834',cream='ffdfa2';
 box(-13,-14,0,160,2,150,navy);
 // A perpendicular lower line cuts under the elevated carriages.
 box(-17,-12,-5,48,1.26,3.9,'1c2336');
 for(const z of [-6,-4])box(-17,-10.74,z,48,.2,.17,'9297a4');
 if(detail)for(const x of [-34,-16,-7,5]){
  box(x,-12,-7.42,.24,4.2,.24,steel);
  box(x,-7.8,-7.42,.52,.25,.49,'eb8350',true);
 }
 if(detail)for(let i=0;i<14;i++)
  box(-40+i*3.4,-10.74,-5,.42,.09,3.24,'554450');
 for(const p of solids){
  if(p.kind!=='platform')continue;
  const bottom=p.y-(p.th||1);
  if(p.x===-23&&p.d>=6){
   box(p.x,bottom-3,p.z,p.w-.12,3,p.d-.15,red);
   box(p.x,bottom-1.8,p.z,p.w-.06,1.35,p.d-.3,navy);
   box(p.x,bottom-2.1,p.z,p.w,.25,p.d-.24,cream);
   for(const end of [-1,1]){
    const z=p.z+end*(p.d/2-.06);
    box(p.x,bottom-1.55,z,2.35,1,.08,navy);
    for(const side of [-1,1])box(p.x+side*.88,bottom-2.5,z,.38,.32,.1,cream,true);
   }
   if(detail)for(const side of [-1,1])for(let i=-1;i<=1;i++)
    box(p.x+side*1.48,bottom-1.6,p.z+i*1.85,.08,.95,1.4,i===0?'729bb8':cream,true);
  }else{
   box(p.x,bottom-.45,p.z,p.w,.45,p.d,steel);
   box(p.x,-12,p.z,p.w*.62,bottom+11.55,p.d*.62,navy);
  }
 }
 // Inset paint avoids coplanar faces at the lip of each takeoff.
 for(const [x,y,z,w,d] of [[0,0,-12.7,2.94,.34],[-14.7,0,-19,.34,2.94],
  [-23,1,-6.3,2.94,.34],[-23,2,3.2,2.94,.34],[-24.2,1,11.3,.34,4.2]])
  box(x,y+.004,z,w,.012,d,gold,true);
 // The white lane lines end precisely where the low ceilings clear.
 // Yellow marks the actual takeoff, leaving a short acceleration zone.
 for(const side of [-1,1]){
  box(side*1.35,.004,-7,.10,.012,8,cream,true);
  box(-10,.004,-19+side*1.35,6,.012,.10,cream,true);
 }
 // A final station chevron redirects the eye sideways off the last car.
 for(let i=-2;i<=2;i++)
  box(-23.68+Math.abs(i)*.26,1.004,11.8+i*.32,.28,.012,.32,gold,true);
 for(const x of [-24,-22])box(x,-3.5,1,.18,.35,33,steel);
 for(const z of [-9.5,-1]){
  const top=z===-1?5:3.5;
  for(const x of [-25.3,-20.7]){
   box(x,-12,z,.35,top+11.5,.45,steel);
   box(x,2.05,z-.33,.58,.85,.25,navy);
   box(x,2.25,z-.5,.38,.38,.14,'65edb5',true);
  }
 }
 // The platform canopy, clock and warm lights mark the side exit.
 for(const z of [9,17])box(-31,-12,z,.5,18,.5,red);
 box(-29,6,13,7,.55,9,navy);
 box(-29,5.8,13,6.5,.2,8.6,cream,true);
 box(-32,2,13,.4,3,3,navy);
 box(-31.74,2.25,13,.16,2.5,2.5,cream,true);
 box(-31.6,3.45,13,.15,1,.14,navy);
 box(-31.6,3.4,13.32,.15,.16,.78,navy);
 for(let i=0;i<9;i++){
  const x=-42+i*7,h=12+(i*7)%17;
  box(x,-12,-34,7,h,8,i%2?steel:navy);
  if(detail)box(x,h-12,-34,5,1,6,red);
  if(detail)for(let j=0;j<3;j++)box(x,h-14-j*3,-29.95,5,.55,.14,cream,true);
 }
 if(!detail)return;
 for(let i=0;i<21;i++)box(-23,-3.8,-14+i*1.5,3.4,.3,.4,'755358');
 for(let i=0;i<10;i++){
  const x=-52+i*9,h=14+(i*5)%13;
  box(x,-12,32,9,h,8,steel);
  box(x,h-14,27.96,7,.7,.14,cream,true);
 }
}
