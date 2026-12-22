// Only these ten courses changed together. Never move records for future routes.
export const routeSkins={
 'route-city-vault':'metal','route-city-wire':'metal','route-freight':'wood',
 'route-city-pinch':'brick','route-city-drift':'stone_bricks','route-city-relay':'metal',
 'route-city-thaw':'wood','route-city-spire':'wood','route-switchback':'mossy_cobblestone',
 'route-city-summit':'stone_bricks'
};

export function archiveFinalRoutes(p){
 if(p.finalRoutesVersion===2)return;
 for(const id of Object.keys(routeSkins)){
  if(p.best[id]!==undefined)p.done[id]=true;
  for(const table of [p.best,p.splits])if(table?.[id]!==undefined){
   table[id+'@v1']=table[id];delete table[id];
  }
 }
 p.finalRoutesVersion=2;
}

// Fixed accents share the existing scenery batches. Keep the landing faces untouched.
export function routeDetails(id,solids,box){
 const brass='ffbf43',steel='384256',snow='e1faff',red='ec5336',cyan='55ecff';
 switch(id){
  case 'route-city-vault':
   // Recessed gold rails outline the two panels even before a door is closed.
   for(const p of solids)if(p.kind==='ceiling'&&p.z!==-10.25){
    const y=p.y-p.th;
    for(const side of [-1,1]){
     const x=p.x+side*(p.w/2+.1);
     box(x,y,p.z,.2,.22,p.d,brass,true);
     for(let j=0;j<p.d;j++)box(x,y+.22,p.z-p.d/2+j+.5,.2,.24,.14,steel);
    }
   }
   break;
  case 'route-city-wire':
   for(const p of solids)if(p.kind==='platform'&&Math.min(p.w,p.d)===1){
    box(p.x,p.y-1.36,p.z,p.w,.36,p.d,brass);
    const along=p.w>p.d,n=Math.max(p.w,p.d);
    for(let j=1;j<n;j+=2)box(p.x+(along?j-n/2:0),p.y-1.35,p.z+(along?0:j-n/2),along?.48:1.04,.32,along?1.04:.48,steel);
   }
   break;
  case 'route-freight':
   for(const p of solids)if(p.kind==='ceiling'&&p.z!==-18.75){
    const across=p.z===-28,h=p.th||1;
    for(const side of [-1,1])for(let i=0;i<6;i++){
     const offset=(i+.5)/6-.5,color=i%2?steel:brass;
     if(across)box(p.x+p.w*offset,p.y-h,p.z+side*(p.d/2+.125),p.w/6,h,.25,color);
     else box(p.x+side*(p.w/2+.125),p.y-h,p.z+p.d*offset,.25,h,p.d/6,color);
    }
   }
   break;
  case 'route-city-pinch':
   for(const p of solids)if(p.kind==='block'){
    box(p.x,p.y,p.z,p.w+.22,.3,p.d+.22,'f7d796');
    box(p.x,p.y+.3,p.z,p.w,.23,p.d,'803832');
   }
   break;
  case 'route-city-drift':
   for(const p of solids)if(p.t==='ice'){
    for(let j=0;j<3;j++)box(p.x,-1+p.y-.35*(j+1),p.z,p.w-.2*j,.35,p.d-.2*j,[snow,cyan,'3a799b'][j]);
   }
   break;
  case 'route-city-relay':
   for(const p of solids)if(p.t==='slime'){
    const signal=p.y>0?cyan:brass;
    for(let j=0;j<3;j++)box(p.x,p.y-1.9+j*.3,p.z,4+j*.5,.3,4+j*.5,j===1?signal:steel,j===1);
   }
   break;
  case 'route-city-thaw':
   for(const p of solids)if(p.w===1&&p.kind==='platform'){
    for(let j=0;j<4;j++)box(p.x,p.y-1.4-j*.4,p.z,.96,.4,.96,j%2?snow:red);
   }
   break;
  case 'route-city-spire':
   // Brass clock face on the exposed front of the central shaft.
   for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    box(-2+1.94*Math.sin(angle),7.85+1.94*Math.cos(angle),-8.42,.3,.3,.16,brass,true);
   }
   box(-2,8,-8.4,.17,1.55,.2,snow);
   box(-2.5,7.86,-8.38,1.18,.14,.24,snow);
   break;
  case 'route-switchback':
   for(const p of solids)if(p.kind==='platform'&&p.w===1){
    for(let i=0;i<3;i++)box(p.x,p.y-1.35-i*.35,p.z,.94-.23*i,.35,.2,i===1?snow:'3e9269');
   }
   break;
  case 'route-city-summit':
   for(const p of solids)if(p.t==='finish'){
    const y=p.y-(p.th||1);
    box(p.x,y-.25,p.z,p.w+.06,.25,p.d+.06,red);
    box(p.x,y-.4,p.z,p.w,.15,p.d,snow);
   }
 }
}
