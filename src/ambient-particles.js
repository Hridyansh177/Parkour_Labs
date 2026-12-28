// Tint, vertical speed (blocks/s), horizontal drift, shimmer and pixel size.
const snow=[0xe4f7ff,-.78,.24,.13,3.6];
const sparks=[0xffae51,.87,.15,.48,3.2];
const flies=[0xffee80,.03,.05,.82,3.5];
const petals=[0xffb1c6,-.51,.46,.2,4.4];
const spray=[0xacf3ff,.32,.2,.34,2.6];
const spores=[0x8bffda,.23,.11,.65,3.6];
const dust=[0xffde99,-.17,.37,.38,2.8];
const neon=[0xff88db,.41,.06,.64,2.8];

function biome(course){
 const kind=course.remix?.theme?.kind||course.theme||course.id?.replace(/^route-(city-)?/,'');
 switch(kind){
  case 'skate':case 'drift':case 'thaw':case 'summit':case 'frost':
  case 'obs-3':case 'obs-6':return snow;
  case 'keep':case 'vault':case 'spire':case 'watcher':case 'obs-4':return sparks;
  case 'blossom':case 'pagoda':case 'corner':case 'bell':return petals;
  case 'spring':case 'spore':case 'ruins':case 'obs-7':return spores;
  case 'switchback':case 'delta':case 'pine':case 'obs-1':return flies;
  case 'quay':case 'quay-v2':case 'beacon':case 'port':case 'spillway':case 'obs-5':return spray;
  case 'pinch':case 'mill':case 'mesa':case 'freight':case 'obs-2':
  case 'tunnel':case 'duct':case 'wire':case 'balloon':return dust;
  case 'relay':case 'orbit':case 'city':return neon;
  default:return null;
 }
}

// One static buffer. Wrap in world space, fading at the volume edges and close
// to the player so turning, sprinting or stepping onto a narrow pad stays clear.
const vertexShader=`
 uniform float seconds;
 uniform vec4 motion;
 varying float opacity;
 void main(){
  float phase=position.x*6.0+position.z;
  float wave=seconds*.89+phase;
  vec3 drift=vec3(seconds*motion.y+.46*sin(wave),
                  seconds*motion.x+.23*sin(wave*.8),
                  .32*cos(wave*.73));
  vec3 span=vec3(24.,14.,24.);
  vec3 local=mod(position+drift-cameraPosition,span)-span*.5;
  float dist=length(local);
  float fade=smoothstep(2.5,5.,dist)*(1.-smoothstep(9.,12.,dist));
  fade*=1.-smoothstep(5.,7.,abs(local.y));
  opacity=.84*fade*mix(1.,.5+.5*sin(wave*1.7),motion.z);
  gl_PointSize=clamp(motion.w*7./max(1.,dist),1.,5.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
 }`;
const fragmentShader=`
 uniform vec3 tint;
 varying float opacity;
 void main(){gl_FragColor=vec4(tint,opacity);}`;

export function ambientParticles(THREE,scene){
 let points,uniforms,lastCourse,style;
 function init(){
  const coords=new Float32Array(96*3);
  let seed=583;
  for(let i=0;i<coords.length;i++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   coords[i]=(seed/4294967296)*(i%3===1?14:24);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(coords,3));
  uniforms={seconds:{value:0},motion:{value:new THREE.Vector4()},tint:{value:new THREE.Color()}};
  points=new THREE.Points(geometry,new THREE.ShaderMaterial({
   vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false
  }));
  points.frustumCulled=false;
  scene.add(points);
 }
 return {update(camera,dt,course,enabled,high){
  if(!enabled||!course){
   lastCourse=null;
   if(points)points.visible=false;
   return;
  }
  if(lastCourse!==course){
   lastCourse=course;
   style=biome(course);
   if(style){
    if(!points)init();
    uniforms.tint.value.setHex(style[0]);
    uniforms.motion.value.set(style[1],style[2],style[3],style[4]);
   }
  }
  if(!points)return;
  points.visible=!!style;
  if(!style)return;
  const count=high?96:48;
  if(points.geometry.drawRange.count!==count)points.geometry.setDrawRange(0,count);
  points.position.copy(camera.position);
  uniforms.seconds.value+=Math.min(dt,.1);
 }};
}
