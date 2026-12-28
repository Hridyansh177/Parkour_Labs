// One camera-centred horizon, built only when Quality is selected. A single
// vertex-coloured batch paints far ridges first, then the closer silhouettes.
// It never writes depth, so even a very long route draws in front of it.
export function distantVista(THREE,scene){
 const columns=160,capacity=640,step=Math.PI*2/columns;
 let mesh,positions,colors,count=0,active=false;
 function allocate(){
  positions=new THREE.BufferAttribute(new Float32Array(capacity*12),3);
  colors=new THREE.BufferAttribute(new Float32Array(capacity*12),3);
  const geometry=new THREE.BufferGeometry(),indices=new Uint16Array(capacity*6);
  for(let i=0;i<capacity;i++){
   const j=i*4;
   indices.set([j,j+1,j+2,j,j+2,j+3],i*6);
  }
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',colors);
  mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,depthWrite:false}));
  mesh.frustumCulled=false;
  mesh.renderOrder=-500;
  mesh.visible=false;
  scene.add(mesh);
 }
 function band(start,end,base,top,tint,foot=tint){
  const j=count++*4,a=start*step,b=end*step;
  const x=235*Math.sin(a),z=-235*Math.cos(a),u=235*Math.sin(b),v=-235*Math.cos(b);
  positions.setXYZ(j,x,base,z);positions.setXYZ(j+1,u,base,v);
  positions.setXYZ(j+2,u,top,v);positions.setXYZ(j+3,x,top,z);
  colors.setXYZ(j,foot.r,foot.g,foot.b);colors.setXYZ(j+1,foot.r,foot.g,foot.b);
  colors.setXYZ(j+2,tint.r,tint.g,tint.b);colors.setXYZ(j+3,tint.r,tint.g,tint.b);
 }
 function set(id,palette){
  if(!mesh)allocate();
  const [sky,haze,ground,deck,frame,accent,tile]=palette;
  const fog=new THREE.Color(parseInt(haze,16));
  const tint=(hex,mix)=>new THREE.Color(parseInt(hex,16)).lerp(fog,mix);
  const ridge=tint(sky,.62),shade=tint(frame,.49),rock=tint(ground,.51);
  const glow=tint(accent,.38),snow=tint('ffffff',.42),ledge=tint(deck,.55);
  const coast=['quay','beacon','delta','port','balloon','blossom','obs-1','obs-5'].includes(id);
  const city=tile==='grate'||['corner','bell','freight','wire','relay','spire','keep','pagoda'].includes(id);
  const frozen=tile==='snow'||['drift','summit','thaw','skate','frost'].includes(id);
  const phase=parseInt(deck,16)%31;
  let seed=parseInt(frame,16);
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  count=0;
  // Integer harmonics meet at the seam. Four-block steps keep the voxel outline.
  for(let i=0;i<columns;i++){
   const a=i*step;
   const wave=Math.sin(a*5+phase)+.65*Math.sin(a*11)+.36*Math.cos(a*19+phase);
   const h=4*Math.round((coast?3:city?5:8)+(coast?1.6:3.7)*wave);
   band(i,i+1,-12,h,ridge,fog);
   if(frozen&&h>=44)band(i,i+1,h-6,h,snow);
  }
  if(city){
   for(let i=0;i<columns;i+=2){
    const h=8+Math.floor(random()*9)*4;
    band(i,i+2,-12,h,random()<.5?shade:rock,fog);
    band(i+1.6,i+2,-12,h,ridge,fog);
    if(h>=28){
     band(i+.4,i+1.6,h,h+4,shade);
     band(i+.9,i+1.1,h+4,h+12,shade);
     band(i+.9,i+1.1,h+10,h+12,glow);
    }
    if(random()<.6)band(i+.2,i+1.35,h-5,h-3,ledge);
   }
  }else if(coast){
   for(let i=0;i<columns;i+=10){
    const h=4+Math.floor(random()*3)*4,x=i+1+Math.floor(random()*3);
    band(i,i+7,-8,h,rock,fog);
    band(i+1,i+6,h,h+3,ledge);
    band(x+.8,x+1.2,h+3,h+13,shade);
    band(x,x+2,h+11,h+17,rock);
    band(x+.5,x+1.5,h+17,h+21,rock);
   }
  }else{
   for(let i=0;i<columns;i++){
    const a=i*step;
    const h=4*Math.round(4+2*Math.sin(a*7+phase)+1.5*Math.cos(a*13));
    band(i,i+1,-12,h,shade,fog);
    if(h>20)band(i,i+1,h-3,h,frozen?snow:rock);
   }
  }
  positions.needsUpdate=colors.needsUpdate=true;
  mesh.geometry.setDrawRange(0,count*6);
  active=true;
 }
 function clear(){active=false;if(mesh)mesh.visible=false}
 function follow(camera,enabled){
  if(!mesh)return;
  mesh.visible=active&&enabled;
  if(mesh.visible)mesh.position.copy(camera.position);
 }
 return {set,clear,follow};
}
