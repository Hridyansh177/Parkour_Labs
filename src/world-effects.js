// Render-only effects. No moving camera, additional lights or collision boxes.
// Bake reflected lamp colour into existing scenery instances at load time.
// The unlit batch also includes paint, water glints and large neon facades.
export function bakeLampLight(THREE,mesh,boxes,lights){
 if(!boxes.length||!lights.length)return;
 const emitters=lights.filter(([, , ,w,h,d])=>Math.min(w,h,d)>=.055&&Math.max(w,h,d)<=7);
 if(!emitters.length)return;
 const tint=new THREE.Color(),light=new THREE.Color();
 // Sample evenly on dense skylines. Bound the work independently of map size.
 const stride=Math.max(1,Math.ceil(boxes.length*emitters.length/32768));
 for(let i=0;i<boxes.length;i++){
  const [x,y,z,w,h,d,color]=boxes[i];
  const span=Math.max(w,h,d);
  if(span>10)continue;
  let best=0,source=0;
  for(let j=0;j<emitters.length;j+=stride){
   const [lx,ly,lz,lw,lh,ld,rgb]=emitters[j];
   const dx=Math.max(0,Math.abs(x-lx)-(w+lw)*.5);
   if(dx>=2.5)continue;
   const dz=Math.max(0,Math.abs(z-lz)-(d+ld)*.5);
   if(dz>=2.5)continue;
   const dy=Math.max(0,Math.abs(y-ly)-(h+lh)*.5);
   const falloff=1-(dx*dx+dy*dy+dz*dz)/6.25;
   if(falloff<=0)continue;
   // Use the strongest source so rows of windows never stack to white.
   const strength=falloff*falloff*Math.min(1,.45+lw*lh+lh*ld+ld*lw);
   if(strength>best){best=strength;source=rgb}
  }
  if(!best)continue;
  tint.setHex(color);
  light.setHex(source);
  // A large wall shares one colour. Limit its response to a small lamp.
  const gain=.19*best/(1+.065*span*span);
  tint.r+=gain*light.r*(1-tint.r);
  tint.g+=gain*light.g*(1-tint.g);
  tint.b+=gain*light.b*(1-tint.b);
  mesh.setColorAt(i,tint);
 }
}

// Fade by depth on the way down and by time on return. Never delay input.
export function fallTransition(layer){
 let opacity=0,tint;
 return (backdrop,y,eyeY,dt,active,reduced)=>{
  let next=0;
  if(active&&backdrop?.fadeY!==undefined){
   const depth=backdrop.fadeY-y;
   if(depth>-.9){
    const t=Math.min(1,Math.max((depth+.9)/1.5,1-(eyeY-backdrop.fadeY-.2)/1.2));
    next=t*t*(3-2*t);
    if(tint!==backdrop.basinTint){
     tint=backdrop.basinTint;
     layer.style.setProperty('--basin','#'+tint);
    }
   }else if(!reduced&&opacity>0)next=Math.max(0,opacity-dt/.12);
  }
  if(next!==opacity){
   opacity=next;
   layer.style.opacity=String(opacity);
  }
 };
}

// Repaint a single reusable surface at load time. Its markings are pixels,
// never separate pieces of terrain that could look like jump targets.
export function basinSurface(THREE,scene,document){
 let mesh,ctx;
 const size=512;
 return (basin,solids,kind,accent,courseSeed)=>{
  if(!mesh){
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=size;ctx=canvas.getContext('2d');
   const map=new THREE.CanvasTexture(canvas);
   map.wrapS=map.wrapT=THREE.RepeatWrapping;
   map.magFilter=THREE.NearestFilter;
   const material=new THREE.MeshBasicMaterial({map});
   mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
   mesh.rotation.x=-Math.PI/2;
  }
  const {x,y,z,w,d,color}=basin;
  const sx=size/w,sz=size/d;
  const water=['quay','beacon','delta','spillway','thaw','drift','port','blossom','obs-1','obs-5','intro'].includes(kind);
  let seed=parseInt(color,16);
  if(courseSeed)for(const ch of String(courseSeed))seed=Math.imul(seed^ch.charCodeAt(0),16777619);
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  ctx.fillStyle='#'+color;ctx.fillRect(0,0,size,size);
  // Broad stepped bands reveal the scale of narrower wakes and broken rock.
  for(let i=0;i<85;i++){
   let u=Math.floor(rand()*size),v=Math.floor(rand()*size);
   ctx.fillStyle=i%3?'#02193322':'#85ddd51a';
   for(let j=0;j<6;j++){
    ctx.fillRect(u,v,24+Math.floor(rand()*24),6);
    u+=Math.floor(rand()*13)-6;v+=6;
   }
  }
  for(let i=0;i<1600;i++){
   ctx.fillStyle=i%4?'#00163042':'#c2faff41';
   const u=Math.floor(rand()*size),v=Math.floor(rand()*size);
   ctx.fillRect(u,v,2+Math.floor(rand()*8),water?1:2+Math.floor(rand()*4));
   if(water&&i%5===0)ctx.fillRect(u+3,v+2,4,1);
  }
  paintDepth(ctx,kind,accent,rand,size);
  // Bake offset, stepped silhouettes into the surface. Higher platforms
  // cast longer shadows, including when real-time shadows are disabled.
  ctx.fillStyle='#04162d52';
  for(const p of solids){
   if(p.kind!=='platform'||p.y<=y)continue;
   const drop=p.y-y;
   ctx.fillRect(Math.round(size/2+(p.x-x-p.w/2-drop*.32)*sx),
    Math.round(size/2+(p.z-z-p.d/2-drop*.19)*sz),
    Math.ceil(p.w*sx),Math.ceil(p.d*sz));
  }
  // Keep the texel scale of the long Trials course close to Campaign.
  mesh.material.map.repeat.set(basin.repeatX??1,basin.repeatZ??1);
  mesh.material.map.needsUpdate=true;
  mesh.position.set(x,y,z);mesh.scale.set(w,d,1);
  scene.add(mesh);
  return mesh;
 };
}

// Marks belong to the distant surface, so they have parallax without
// producing more objects or changing the geometry used for landing.
function paintDepth(ctx,kind,accent,rand,size){
 const ink='#06182c66',glow='#'+accent+'88',pale='#caf8fa57';
 const mark=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)};
 const roll=n=>Math.floor(rand()*n);
 switch(kind){
  case 'city':case 'orbit':case 'wire':case 'relay':case 'duct':{
   const space=kind==='orbit';
   if(space){
    mark(0,0,size,size,'#030925b0');
    for(let i=0;i<650;i++)mark(roll(size),roll(size),1,1,i%7?pale:glow);
   }
   const step=space?64:kind==='city'?34:48;
   for(let i=7;i<size;i+=step){
    mark(i,0,6,size,ink);mark(0,i,size,5,ink);
    for(let j=2;j<size;j+=step){
     mark(i+1,j,1,3+roll(10),glow);
     mark(j,i+3,2+roll(9),1,pale);
     if(!space)mark(i+8,j+11,7+roll(12),6+roll(10),ink);
    }
   }
   break;
  }
  case 'mesa':case 'keep':case 'watcher':case 'obs-2':case 'obs-4':case 'obs-7':
  case 'skate':case 'frost':case 'obs-3':case 'obs-6':case 'drift':{
   const ice=['skate','frost','obs-3','obs-6','drift'].includes(kind);
   const hot=kind==='keep'||kind==='obs-4';
   for(let i=0;i<46;i++){
    let x=roll(size),y=roll(size);
    const sign=roll(2)?1:-1;
    for(let j=0;j<13;j++){
     const w=4+roll(6);
     mark(x-1,y-1,w+2,hot?7:5,ink);
     mark(x,y,w,hot?4:2,ice?pale:glow);
     if(hot&&j%3)mark(x+1,y+1,w-1,1,'#ffe089ad');
     x+=w-2;y+=sign*(roll(5)-1);
    }
   }
   break;
  }
  case 'mill':case 'pine':case 'spore':case 'obs-1':case 'obs-5':case 'blossom':
  case 'ruins':case 'pagoda':case 'balloon':case 'spring':case 'switchback':{
   const field=kind==='mill',cloud=kind==='balloon',stone=kind==='ruins'||kind==='pagoda';
   for(let i=0;i<105;i++){
    let x=roll(size),y=roll(size);
    if(field||stone){
     mark(x,y,30,20,ink);
     for(let j=0;j<4;j++)mark(x+2+j*7,y+2,5,16,field?'#ffc95566':glow);
    }else{
     for(let j=0;j<6;j++){
      const w=cloud?19:5+roll(8);
      mark(x-2,y+3,w+3,6,ink);
      mark(x,y,w,6,cloud?pale:kind==='pine'?'#185a45aa':glow);
      x+=roll(11)-5;y+=4;
     }
    }
   }
   break;
  }
 }
}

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
 return {material,follow(camera,low,dt=0){
  mesh.visible=!low&&material.opacity>0;
  if(mesh.visible){
   mesh.position.copy(camera.position);
   if(dt)mesh.rotation.y+=Math.min(dt,.1)*.004;
  }
 }};
}

// One reusable soft footprint. Probe only the short column below airborne feet.
export function contactShadow(THREE,scene){
 let mesh,map,lastWorld,below,nextProbe=0;
 const bounds={},pieces=[],reach=2.1;
 return (p,support,world)=>{
  if(mesh)mesh.visible=false;
  if(!p||support||!world?.query){
   below=lastWorld=null;nextProbe=0;
   if(!p||!support)return;
  }else{
   const now=performance.now();
   if(world!==lastWorld||now>=nextProbe){
    lastWorld=world;nextProbe=now+50;below=null;
    bounds.minX=p.x-.001;bounds.maxX=p.x+.001;
    bounds.minZ=p.z-.001;bounds.maxZ=p.z+.001;
    bounds.minY=p.y-reach;bounds.maxY=p.y+.05;
    pieces.length=0;
    for(const piece of world.query(bounds,pieces)){
     const s=piece.src;
     if(s&&s.y<=bounds.maxY&&s.y>bounds.minY&&(!below||s.y>below.y)
        &&Math.abs(s.x-p.x)<=s.w/2&&Math.abs(s.z-p.z)<=s.d/2)below=s;
    }
    pieces.length=0;
   }
   support=below;
  }
  if(!support)return;
  support=support.landing||support.sourcePlatform||support;
  const height=p.y-support.y;
  if(height<-.07||height>=reach)return;
  const fade=Math.max(0,height)/reach,rx=.48+.16*fade,rz=.39+.16*fade;
  const left=Math.max(p.x-rx,support.x-support.w/2),right=Math.min(p.x+rx,support.x+support.w/2);
  const back=Math.max(p.z-rz,support.z-support.d/2),front=Math.min(p.z+rz,support.z+support.d/2);
  if(!(right>left&&front>back))return;
  if(!mesh){
   const pixels=new Uint8Array(32*32*4).fill(255);
   for(let i=0;i<1024;i++){
    const x=(i%32-15.5)/16,z=((i>>5)-15.5)/16;
    pixels[i*4+3]=Math.round(255*Math.max(0,1-x*x-z*z)**2);
   }
   map=new THREE.DataTexture(pixels,32,32);
   map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
   mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map,color:0x10192a,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
   }));
   mesh.rotation.x=-Math.PI/2;scene.add(mesh);
  }
  // Crop the texture with the plane so the shadow stays centered on the feet.
  map.repeat.set((right-left)/(2*rx),(front-back)/(2*rz));
  map.offset.set((left-p.x+rx)/(2*rx),(p.z+rz-front)/(2*rz));
  mesh.material.opacity=.5*(1-fade);
  mesh.scale.set(right-left,front-back,1);
  mesh.position.set((left+right)/2,support.y+.003,(back+front)/2);
  mesh.visible=true;
 };
}

// Short falling highlights share one instanced draw. Only update at 15 Hz.
export function cascade(THREE,scene,geo){
 let mesh,matrix,time=0,elapsed=0;
 const drops=[];
 function add(x,bottom,z,w,h,d,hot){
  for(let i=0;i<3&&drops.length<36;i++){
   const phase=(drops.length*.381966)%1;
   drops.push({x:x+w*(i-1)*.28,y:bottom+1,z:z+d/2+.045,
    size:w*.13,span:h-2,phase,speed:hot?1.7:6+i,color:hot?0xffcb55:0xb8f6ff});
  }
 }
 function clear(){
  drops.length=0;
  if(mesh)mesh.visible=false;
 }
 function update(dt,enabled){
  if(!enabled||!drops.length){if(mesh)mesh.visible=false;return}
  if(!mesh){
   matrix=new THREE.Matrix4();
   mesh=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial(),36);
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  }
  elapsed+=Math.min(dt,.1);
  if(mesh.visible&&elapsed<1/15)return;
  time+=elapsed;elapsed=0;
  if(!mesh.visible){
   const color=new THREE.Color();
   mesh.count=drops.length;
   drops.forEach((drop,i)=>mesh.setColorAt(i,color.setHex(drop.color)));
   mesh.instanceColor.needsUpdate=true;mesh.visible=true;
  }
  for(let i=0;i<drops.length;i++){
   const a=drops[i],y=a.y+a.span-(a.phase*a.span+time*a.speed)%a.span;
   mesh.setMatrixAt(i,matrix.makeScale(a.size,.6+a.phase,.04).setPosition(a.x,y,a.z));
  }
  mesh.instanceMatrix.needsUpdate=true;
 }
 return {add,clear,update};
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
