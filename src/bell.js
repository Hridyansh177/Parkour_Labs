// Keep old times for backups only. Both layouts share chapter completion.
export function archiveBell(p){
 if(p.bellVersion===2)return;
 const id='route-bell';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v1']=table[id];
  delete table[id];
 }
 p.bellVersion=2;
}

// The upper beam crosses the same arch as the lower passage, so only support
// the outer steps from below. All ornaments use the existing static batches.
export function bellScene(box,detail,solids){
 const oak='633e36',slate='403949',copper='397b73',brick='9a5444',sand='e4b880';
 const bronze='ae6226',gold='f2b347',light='ffdf90';
 box(0,-11,-12,150,2,150,'503441');
 // Sunken cloister around the belfry. Its four low roofs leave a dark
 // courtyard inside, where the long supports cast their shadows.
 for(const side of [-1,1]){
  for(const across of [false,true]){
   const x=across?1:1+side*10.3,z=across?-12+side*10.3:-12;
   const span=across?16:23;
   box(x,-9,z,across?span:3.8,3.4,across?3.8:span,oak);
   box(x,-5.6,z,across?span:4.2,.53,across?4.2:span,'99483b');
   if(detail)box(x,-5.07,z,across?span:2.45,.49,across?2.45:span,'c56b43');
   if(detail)box(x,-4.58,z,across?span:.46,.26,across?.46:span,copper);
   if(detail)for(const i of [-5,0,5]){
    box(x+(across?i:-side*1.92),-7.65,z+(across?-side*1.92:i),
      across?.76:.09,1.27,across?.09:.76,'edac52',true);
   }
  }
 }
 for(const p of solids){
  if(p.kind!=='platform'||['landing-7','landing-8','landing-13'].includes(p.id))continue;
  const y=p.y-(p.th||1);
  box(p.x,y-.25,p.z,p.w,.25,p.d,oak);
  if(p.y<=3&&p.id!=='cut')box(p.x,-9,p.z,p.w*.72,y+8.75,p.d*.72,brick);
 }
 box(1,-9,-12,6,4,6,brick);
 // A lit portal at the checkpoint distinguishes the lower passage from
 // the high crossing. Repeat the bronze trim at the end of the beam.
 for(const x of [-.87,2.87]){
  box(x,4,-15.09,.5,3,.17,oak);
  box(x,5,-15.24,.42,.82,.14,light,true);
  if(detail)for(const y of [4.84,5.82])box(x,y,-15.24,.53,.16,.24,bronze);
 }
 for(const side of [-1,1]){
  box(-3.12,8.16,-12+side*.84,.72,.78,.16,bronze);
  box(-3.12,8.94,-12+side*.84,.72,.08,.16,gold);
 }
 // Suspend the shortcut on copper brackets instead of a full brick column.
 for(const z of [-13,-11]){
  box(-2.84,.45,z,1.68,.3,.28,copper);
  box(-2.48,.1,z,.96,.35,.28,copper);
 }
 for(const x of [-1.5,3.5])for(const z of [-14.5,-9.5]){
  box(x,8,z,.8,10,.8,oak);
  box(x,8,z,.92,.55,.92,sand);
  box(x,16.8,z,1,1.2,1,sand);
  box(x,12,z,.88,.4,.88,light,true);
 }
 // Flared bell, clapper, crown and crossbar. Leave headroom even at jump apex.
 box(1,17,-12,6,.8,.9,oak);
 box(1,16.4,-12,.8,.6,.8,bronze);
 box(1,15.9,-12,2,.5,2,gold);
 box(1,14.5,-12,2.6,1.4,2.6,bronze);
 box(1,14,-12,3.2,.5,3.2,gold);
 box(1,13.55,-12,3.9,.45,3.9,bronze);
 box(1,13.35,-12,4.2,.2,4.2,gold);
 box(1,12.65,-12,.7,.7,.7,slate);
 box(1,18,-12,8,.6,8,oak);
 for(let i=0;i<5;i++)box(1,18.6+i,-12,8-i*1.6,1,8-i*1.6,copper);
 box(1,23.6,-12,.28,2,.28,gold);
 box(2,24.6,-12,2,.85,.15,'bf3d32');
 // Terracotta roofs frame the sunset, leaving the sightline to the orange ledge clear.
 for(let i=0;i<12;i++){
  const x=1+Math.cos(i*Math.PI/6)*31,z=-12+Math.sin(i*Math.PI/6)*31,h=10+i*7%12;
  box(x,-9,z,10,h,10,i%2?brick:sand);
  box(x,h-9,z,11,1,11,i%3?brick:copper);
  if(!detail)continue;
  for(let j=0;j<3;j++)box(x,h-8+j,z,9-j*3,1,9-j*3,i%3?brick:copper);
  for(let j=-1;j<=1;j++){
   const side=Math.abs(x-1)>Math.abs(z+12);
   box(x+(side?-Math.sign(x-1)*5:j*3),h-12,z+(side?j*3:-Math.sign(z+12)*5),
    side?.15:1.2,2,side?1.2:.15,light,true);
  }
 }
}
