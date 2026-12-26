// Render-only effects. No moving camera, additional lights or collision boxes.
export function skyTexture(THREE,document,sky,haze,ground){
 const canvas=document.createElement('canvas');
 canvas.width=2;canvas.height=256;
 const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,0,0,256);
 g.addColorStop(0,'#'+sky);
 g.addColorStop(.49,'#'+haze);
 g.addColorStop(.55,'#'+haze);
 g.addColorStop(1,'#'+ground);
 ctx.fillStyle=g;ctx.fillRect(0,0,2,256);
 const texture=new THREE.CanvasTexture(canvas);
 texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
 return texture;
}

// Stepped cloud banks on a distant ring. Hide the entire batch at night or
// on Performance graphics instead of submitting invisible transparent boxes.
export function cloudBank(THREE,scene){
 const material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,fog:false});
 const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,24);
 const matrix=new THREE.Matrix4();
 for(let i=0;i<12;i++){
  const angle=i*2*Math.PI/12+.15,x=Math.sin(angle)*175,z=Math.cos(angle)*175;
  const y=24+(i*13)%27;
  mesh.setMatrixAt(i*2,matrix.makeScale(25+i%3*7,3,22).setPosition(x,y,z));
  mesh.setMatrixAt(i*2+1,matrix.makeScale(14,4,11).setPosition(x+4,y+3.5,z));
 }
 mesh.visible=false;mesh.frustumCulled=false;
 scene.add(mesh);
 return {material,follow(camera,low){
  mesh.visible=!low&&material.opacity>0;
  if(mesh.visible)mesh.position.copy(camera.position);
 }};
}

const chips={
 stone:[0xaab4bf,0xe0e7ed],wood:[0xad7341,0xffd48e],ice:[0x91eaff,0xeaffff],
 slime:[0x66df72,0xc2ff85],checkpoint:[0x5ce9f3,0xffdf77]
};

// One lazy instanced draw for all live chips. Shrink them instead of sorting
// translucent faces. Positions and velocities are reused across landings.
export function impactPool(THREE,scene){
 const capacity=24,items=[],matrix=new THREE.Matrix4(),color=new THREE.Color();
 let mesh,count=0;
 function burst(x,y,z,n,kind){
  if(!mesh){
   mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),capacity);
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   mesh.frustumCulled=false;mesh.visible=false;
   scene.add(mesh);
  }
  const checkpoint=kind==='checkpoint',palette=chips[kind]||chips.stone;
  if(checkpoint)count=0;
  for(let i=0;i<n&&count<capacity;i++){
   const p=items[count]??={};
   count++;
   const angle=i*2*Math.PI/n+.15,dx=Math.cos(angle),dz=Math.sin(angle);
   const spread=checkpoint?.56:.16;
   p.x=x+dx*spread;p.y=y+.06;p.z=z+dz*spread;
   p.vx=dx*.86;p.vz=dz*.86;p.vy=checkpoint?2.3+(i%3)*.48:.8+(i%3)*.17;
   p.color=palette[i%2];p.life=p.total=checkpoint?.54:.23;
   p.size=checkpoint?.09:.055;
  }
 }
 function clear(){
  count=0;
  if(mesh){mesh.count=0;mesh.visible=false}
 }
 function update(dt,enabled){
  if(!count)return;
  if(!enabled)return clear();
  for(let i=0;i<count;){
   const p=items[i];
   p.life-=dt;
   if(p.life<=0){items[i]=items[--count];items[count]=p;continue}
   p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=8*dt;
   const size=p.size*p.life/p.total;
   mesh.setMatrixAt(i,matrix.makeScale(size,size,size).setPosition(p.x,p.y,p.z));
   mesh.setColorAt(i,color.setHex(p.color));
   i++;
  }
  mesh.count=count;mesh.visible=count>0;
  if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 }
 return {burst,update,clear};
}
