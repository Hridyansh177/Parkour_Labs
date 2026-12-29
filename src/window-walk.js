// Keep chapter credit but separate records from the shorter layout.
export function archiveWindows(p){
 if(p.windowVersion===2)return;
 const id='route-city-corner';
 if(p.best[id]!==undefined)p.done[id]=true;
 for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
  table[id+'@v1']=table[id];
  delete table[id];
 }
 p.windowVersion=2;
}

export function windowScene(box,detail,solids){
 const stucco='eabf91',tile='ba5742',cream='fff0c8',teal='257577',dark='383849';
 box(12,-13,-16,150,1,150,'694453');
 // The upper windows overlook a canal. Two bridges sit far below the
 // playable windows, bordered by narrow limestone towpaths.
 box(10,-12,-15,9,.16,52,'236073');
 for(const x of [4.6,15.4]){
  box(x,-12,-15,1.8,.79,52,'ad795c');
  if(detail)box(x,-11.21,-15,1.92,.15,52,'d7a97b');
 }
 for(const z of [-6.7,-25.7]){
  for(const x of [6.3,13.7])box(x,-11.84,z,1.43,2.6,2.88,'965547');
  box(10,-9.24,z,11.5,.38,3.1,'b16047');
  if(detail)for(const side of [-1,1])box(10,-8.86,z+1.4*side,11.5,.46,.24,'d39c6b');
 }
 if(detail)for(let i=0;i<14;i++)box(7+i*5%7,-11.83,7-i*3.3,.16,.035,1+i%3,'6db5b2');
 for(const p of solids){
  if(p.kind!=='platform')continue;
  const top=p.y-(p.th||1);
  box(p.x,-12,p.z,p.w-.18,top+12,p.d-.18,stucco);
  box(p.x,top-.28,p.z,p.w,.28,p.d,tile);
 }
 // Local horizontal axis runs along each wall. Positive depth faces the approach.
 function windowFrame(x,y,z,turned){
  const place=(u,v,r,w,h,d,c)=>turned?box(x-r,y+v,z+u,d,h,w,c):box(x+u,y+v,z+r,w,h,d,c);
  // Keep the shutters off the run-up where the wall meets the sill.
  const post=turned?-1.48:1.48;
  // Cream tips mark the lintel. A teal panel on the far jamb shows
  // which side is blocked without extending onto the narrow run-up.
  for(const sign of [-1,1])place(sign*.86,3.51,.56,.28,.47,.1,cream);
  const blocked=-Math.sign(post)*2.96;
  place(blocked,.2,.54,.68,3.05,.08,teal);
  for(const v of [.55,1.45,2.35])place(blocked,v,.61,.68,.12,.06,cream);
  for(const face of [-1,1]){
   place(post,.15,face*.55,.88,3.15,.1,teal);
   for(const v of [.45,2.85])place(post,v,face*.63,.88,.12,.06,dark);
  }
  for(let i=-3;i<=3;i++)place(i*.6,4,.42,.6,.28,2,i%2?tile:cream);
  // The solid sill and brick jambs fill the top course of the facade.
  place(0,-12-y,0,3.92,11+y,.92,stucco);
 }
 windowFrame(1.5,0,-9.5,false);
 windowFrame(18.5,2,-18.5,true);
 // The final blind turn passes the near face of the chimney.
 if(detail)for(const y of [3.4,4.45])box(21.5,y,-28.44,1.92,.16,.10,cream);
 for(let i=-2;i<=2;i++)box(22.06,3.93+i*.18,-29.03+Math.abs(i)*.17,.1,.18,.2,teal);
 box(21.5,7,-30,2.4,.35,3.4,cream);
 box(21.5,7.35,-30,2,.18,3,dark);
 for(let i=0;i<10;i++){
  const x=-8+i*4.5,y=4+(i*3)%7;
  box(x,-12,-41,4.5,y+12,6,[stucco,'c88069','dba668'][i%3]);
  box(x,y,-41,4.5,.55,6.6,tile);
  if(!detail)continue;
  for(const u of [-1,1]){
   box(x+u,y-3,-37.9,1.25,2,.2,teal);
   box(x+u,y-2.8,-37.77,.8,1.6,.06,i%3?dark:cream);
   box(x+u,y-3.2,-37.72,1.55,.2,.56,cream);
  }
 }
 if(detail){
  box(12,10,-23,42,.08,.08,dark);
  for(let i=0;i<26;i++)box(-8+i*1.6,9,-23,.95,1,.09,[teal,tile,cream][i%3]);
 }
}
