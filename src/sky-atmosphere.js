// Cache one small panorama per palette in the existing round pool. Moving the
// background UVs does not redraw the canvas or submit another WebGL draw.
export function atmosphereSky(THREE,document,sky,haze,ground){
 const width=512,height=256;
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 const top=parseInt(sky,16),rim=parseInt(haze,16);
 const light=((top>>16)*3+((top>>8)&255)*6+(top&255))/10;
 const night=light<85,warm=(rim>>16)-(rim&255)>24;
 let seed=top^rim;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const gradient=ctx.createLinearGradient(0,0,0,height);
 gradient.addColorStop(0,night?'#090e22':'#294d8a');
 gradient.addColorStop(.22,'#'+sky);
 gradient.addColorStop(night?.355:.33,'#'+sky);
 // A blue-violet transition keeps the twilight sky from turning grey
 // halfway between a deep blue zenith and an orange horizon.
 if(warm){
  const bridge=night?0x795072:0xfba793;
  const channel=shift=>Math.round(((top>>shift)&255)*.32+((rim>>shift)&255)*.28+((bridge>>shift)&255)*.40);
  gradient.addColorStop(.41,`rgb(${channel(16)},${channel(8)},${channel(0)})`);
 }
 gradient.addColorStop(.485,'#'+haze);
 gradient.addColorStop(.52,'#'+haze);
 gradient.addColorStop(.74,'#'+ground);
 gradient.addColorStop(1,'#'+ground);
 ctx.fillStyle=gradient;
 ctx.fillRect(0,0,width,height);

 // Keep the glow away from the seam and the horizon itself fog-coloured.
 const x=Math.round(width/2+(rand()>.5?1:-1)*(32+rand()*28));
 // Bake both the broad sky light and its brighter centre into the cached
 // panorama. Both lobes end before the repeating texture boundary.
 function halo(y,rx,ry,color,alpha){
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(rx,ry);
  const glow=ctx.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,color+alpha);
  glow.addColorStop(1,color+'00');
  ctx.fillStyle=glow;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
 }
 halo(99,158,26,warm?'#ffab63':night?'#74b6ff':'#b0efff',warm?'84':'54');
 halo(110,68,15,warm?'#ffe296':night?'#8fffea':'#fffde2',night?'81':'bc');
 halo(110,17,8,warm?'#fffbd9':'#efffff',night?'80':'dc');
 if(warm){
  // Thin steps of light in the sunset, above the fog and distant terrain.
  for(let i=0;i<11;i++){
   const span=5+Math.floor(rand()*18);
   ctx.fillStyle=i%2?'#fff7bb4d':'#ffbb833d';
   ctx.fillRect(x+Math.floor(rand()*68)-34,99+2*i,span,1);
  }
 }
 if(night){
  for(let i=0;i<220;i++){
   const u=2+Math.floor(rand()*(width-4)),v=6+Math.floor(rand()*91);
   ctx.globalAlpha=(.3+rand()*.55)*Math.min(1,(99-v)/25,v/20);
   ctx.fillStyle=i%4?'#fff6ce':'#b4ecff';
   ctx.fillRect(u,v,1,1);
   if(i%23===0){
    ctx.globalAlpha*=.35;
    ctx.fillRect(u-1,v,3,1);
    ctx.fillRect(u,v-1,1,3);
   }
  }
  ctx.globalAlpha=1;
 }
 const texture=new THREE.CanvasTexture(canvas);
 texture.wrapS=THREE.RepeatWrapping;
 texture.generateMipmaps=false;
 texture.minFilter=THREE.LinearFilter;
 const {offset,repeat}=texture;
 let lastFov,lastAspect;
 texture.userData??={};
 texture.userData.followSky=cam=>{
  if(cam.fov!==lastFov||cam.aspect!==lastAspect){
   lastFov=cam.fov;lastAspect=cam.aspect;
   repeat.y=lastFov/180;
   repeat.x=Math.atan(Math.tan(lastFov*Math.PI/360)*lastAspect)/Math.PI;
  }
  offset.x=(1-repeat.x)*.5-cam.rotation.y/(2*Math.PI);
  offset.y=(1-repeat.y)*.5+cam.rotation.x/Math.PI;
 };
 return texture;
}
