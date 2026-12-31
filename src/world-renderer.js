// WebGL scene, pooled resources, course loading and character presentation.
import {
  BUILD, G, MAT, PR, PS, S, TICK, PRACTICE,
  checkpoint, compileMixed, createBuilder, createCourse, mixedScenery, obstacleScenery, obstacleThemes,
  save, trials
} from './game-state.js';
import { createRunnerMotion, followDistance, zoom } from './third-person.js';
import { cloudBank, impactPool, skyTexture, cascade, contactShadow, basinSurface, bakeLampLight } from './world-effects.js';
import { PROFILE } from './physics.js';
import { atmosphereSky } from './sky-atmosphere.js';
import { ambientParticles } from './ambient-particles.js';
import { distantVista } from './distant-vista.js';
import { javaCamera } from './java-camera.js';
import { anchors, runnerCapacity, runnerColors, runnerParts } from './runner-designs.js';
import { drawAura, equipped, makeTrail, trailLimit } from './cosmetics.js';
import { createBlockAtlas, createSkinTextures } from './block-textures.js';
import { createRoundPool, createTileWindow, groupTerrain, packTerrain } from './round-resources.js';
import { createMusic } from './music.js';
import { bindMenuSounds, createEffects, createFootsteps } from './sound-effects.js';
import { skinFor, skinNames } from './block-skins.js';
import { editorSkin } from './editor-skins.js';
import { MAIN_ROUTES as MAIN, buildCourse } from './courses.js';
import { gateColor, slalomScene } from './slalom.js';
import { introCourse, pierScene } from './intro-course.js';
import { routeDetails, routeSkins } from './final-routes.js';
import { harbourScene } from './harbour.js';
import { beaconScene } from './beacon.js';
import { ventScene } from './vent.js';
import { deltaScene } from './delta.js';
import { spillwayScene } from './spillway.js';
import { springScene } from './spring.js';
import { tunnelScene } from './tunnel.js';
import { bellScene } from './bell.js';
import { windowScene } from './window-walk.js';
import { summitScene } from './summit.js';
import { switchbackScene } from './switchback.js';
import { clockScene } from './clockwork.js';
import { breakwaterScene } from './breakwater.js';
import { relayScene } from './relay.js';
import { driftScene } from './drift.js';
import { needleScene } from './needle.js';
import { freightScene } from './freight.js';
import { craneScene } from './crane.js';
import { vaultScene } from './vault.js';
import { appendMapBlock, blockBatch, courseModels, trimTrialInterior } from './block-library.js';
import { createRuntime } from './mechanics.js';
import { routePaint } from './route-guide.js';

// ---------- Three ----------
const ov=document.getElementById('ov'),hud=document.getElementById('hud');
const UI={split:document.getElementById('split'),timer:document.getElementById('timer'),info:document.getElementById('info'),right:document.getElementById('right'),
 prompt:document.getElementById('prompt'),dbg:document.getElementById('dbg'),
 ks:document.getElementById('ks'),xh:document.getElementById('xh'),hotbar:document.getElementById('hotbar'),
 obsTier:document.getElementById('obsTier'),obsClock:document.getElementById('obsClock')};
// Fill-rate guard: 2x DPR on a 1000x700 viewport is a 3.2 MP buffer; 1.5x keeps text
// crisp while cutting fragment work by ~44% on integrated GPUs.
const PIXEL_RATIO_CAP=1.5;
S.chase=Number.isFinite(S.chase)?zoom(S.chase,0):4;
S.quality??=S.scenery===true?'high':'auto';
const lowGraphics=()=>S.quality==='low'||S.quality==='auto'&&((navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4);
const IDLE_FRAME_MS=66; // Limit deferred scenery work while paused.
let lastPaint=0;
const SHADOW_INTERVAL=.05;     // shadow map follows the 20 TPS simulation, not every render frame
let R;try{R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(e){R=null}
if(!R){ov.innerHTML='<div class="pn"><h2>WebGL unavailable</h2><p>Parkour Lab needs WebGL. Try Chrome or Edge with hardware acceleration enabled.</p></div>';throw Error('WebGL unavailable')}
R.shadowMap.enabled=S.scenery===true;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;document.body.prepend(R.domElement);
const scene=new THREE.Scene();{const k=document.createElement('canvas');k.width=2;k.height=256;const x=k.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#3f86d6');g.addColorStop(1,'#c4e3f7');x.fillStyle=g;x.fillRect(0,0,2,256);scene.background=new THREE.CanvasTexture(k)}scene.fog=new THREE.Fog(0x7fb8e8,40,160);
const cam=new THREE.PerspectiveCamera(S.fov,1,.1,300);
const hemisphere=new THREE.HemisphereLight(0xdfefff,0x586474,.76);
scene.add(hemisphere);
// A lower sun separates the two vertical faces while keeping the route tops bright.
const sunOffset=new THREE.Vector3(31,36,16);
const sun=new THREE.DirectionalLight(0xffffff,.66);sun.position.copy(sunOffset);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
sun.shadow.normalBias=.025;sun.shadow.bias=-.0001;
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,far:150});scene.add(sun,sun.target);
// Keep our own sleeve and hand. Bake the Java empty-hand resting transform once.
const hand=new THREE.Group(),handPose=new THREE.Group(),armJoint=new THREE.Group();
const handBase=new THREE.Matrix4(),handTemp=new THREE.Matrix4(),deg=Math.PI/180;
handBase.makeTranslation(.64000005,-.6,-.71999997)
 .multiply(handTemp.makeRotationY(45*deg)).multiply(handTemp.makeTranslation(-1,3.6,3.5))
 .multiply(handTemp.makeRotationZ(120*deg)).multiply(handTemp.makeRotationX(200*deg))
 .multiply(handTemp.makeRotationY(-135*deg)).multiply(handTemp.makeTranslation(5.6-5/16,2/16,0));
armJoint.matrixAutoUpdate=false;armJoint.matrix.copy(handBase).multiply(handTemp.makeRotationZ(.1));
function armPart(width,height,y,color){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(width/16,height/16,width/16),
  new THREE.MeshLambertMaterial({color,depthTest:false,depthWrite:false}));
 mesh.position.set(-1/16,y/16,0);mesh.renderOrder=999;armJoint.add(mesh);
}
armPart(4,5,7.5,0xe0a97a);armPart(4.25,7,1.5,0xe8523b);
handPose.add(armJoint);hand.add(handPose);cam.add(hand);scene.add(cam);
hand.matrixAutoUpdate=false;
const impacts=impactPool(THREE,scene);
function burst(x,y,z,count=12,kind='checkpoint'){
 if(reducedMotion.matches||lowGraphics())return;
 impacts.burst(x,y,z,count,kind);
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const effects=createEffects(S),sfx=effects.play;
const music=createMusic(S,effects.prepare);
bindMenuSounds(ov,effects.menu);
const steps=createFootsteps(sfx,music,effects);
addEventListener('pointerdown',music.unlock);
addEventListener('keydown',music.unlock);
document.addEventListener('visibilitychange',music.visibility);
addEventListener('pointerdown',effects.unlock);
addEventListener('keydown',effects.unlock);
function soundVolume(){effects.volume();effects.unlock()}
function clearSounds(){effects.clear();steps.reset()}
const cameraMotion=javaCamera();
const floors=new WeakMap();
const voices={plank:'wood',bark:'wood',metal:'metal',wool:'wool',ice:'ice',slime:'slime',
 turf:'grass',dirt:'grass',sand:'grass',snow:'grass'};
function floorSound(p){
 if(!p)return 'stone';
 p=p.sourcePlatform||p;
 if(p.t==='ice'||p.t==='blue-ice')return 'ice';
 if(p.t==='slime')return 'slime';
 if(p.t==='wood'||p.t==='trapdoor')return 'wood';
 if(p.id?.startsWith?.('wool:'))return 'wool';
 let sound=floors.get(p);
 if(!sound&&typeof p.name==='string'&&p.name){
  sound=voices[skinNames[skinFor(p.name).tile]]||'stone';
  floors.set(p,sound);
 }
 return sound||voices[p.t]||'stone';
}
function movementSound(p,ev,speed,dy){
 if(S.vol)steps.tick(p,ev,floorSound(p.on),speed,dy);
}
function movementFeedback(ev){
 movementSound(PS,ev,G.speed,PS.y-G.pp.y);
 if(ev.landed||ev.bounced){
  const force=Math.min(1,Math.max(0,(Math.abs(ev.landSpeed||0)-.2)/.72));
  if(PS.on?.t!=='cp'&&PS.on?.t!=='finish'&&force>.06)burst(PS.x,PS.y,PS.z,Math.round(3+force*5),floorSound(PS.on));
 }
}
const clouds=cloudBank(THREE,scene),cloudMat=clouds.material;
const particles=ambientParticles(THREE,scene),vista=distantVista(THREE,scene);
function drawAtmosphere(dt,active,p){
 const low=lowGraphics(),quality=S.quality==='high',moving=active&&!low&&!reducedMotion.matches;
 scene.background?.userData?.followSky?.(cam);
 clouds.follow(cam,low,moving?dt:0);
 vista.follow(cam,quality);
 particles.update(cam,dt,shownCourse,moving,quality);
 falls.update(dt,moving);
 const visible=!low&&active&&p&&player.visible;
 footprint(visible?p:null,visible&&PS.ground?PS.on:null,visible?rt?.world:null);
}
function daylight(sky=0xdfefff,haze=0xffffff,ground=0x586474){
 const contrast=!lowGraphics()&&sky!==0xdfefff;
 hemisphere.intensity=contrast?.72:.77;
 sun.intensity=contrast?.86:.76;
 const tint=new THREE.Color();
 hemisphere.color.setHex(0xd6e9ff).lerp(tint.setHex(sky),.25);
 hemisphere.groundColor.setHex(0x727f99).lerp(tint.setHex(ground),.32);
 sun.color.setHex(0xfff5e6).lerp(tint.setHex(haze),.27);
 cloudMat.color.setHex(0xffffff).lerp(tint,.4);
 cloudMat.opacity=.42;
 if(contrast){
  // Balance the existing key and fill once per palette. Keep route tops
  // bright even when the surrounding scenery is lit by moonlight.
  const dusk=(sky>>16)*3+((sky>>8)&255)*6+(sky&255)<850;
  const warm=(haze>>16)-(haze&255)>24;
  const fill=dusk?(warm?0x9aafff:0x80caff):warm?0xb0d6ff:0xc2edff;
  const key=warm?(dusk?0xffbf80:0xffdeaa):dusk?0xc1faff:0xedfaff;
  hemisphere.color.lerp(tint.setHex(fill),dusk?.32:.22);
  hemisphere.groundColor.lerp(tint,dusk?.13:.08);
  sun.color.lerp(tint.setHex(key),warm?.38:.6);
  sun.intensity=dusk?.96:.90;
  cloudMat.color.lerp(tint,.38);
  cloudMat.opacity=dusk?.32:.46;
 }
}
daylight();
const geo=new THREE.BoxGeometry(1,1,1),edge=new THREE.LineBasicMaterial({color:0x10141a});
// One shared height gradient for solid scenery. Keep lamps, gameplay blocks
// and the runner on their original geometry.
const sceneryCube=geo.clone();
{
 const position=sceneryCube.attributes.position,colors=[];
 for(let i=0;i<position.count;i++){
  if(position.getY(i)>0)colors.push(1.03,1.02,1);
  else colors.push(.70,.76,.85);
 }
 sceneryCube.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
}
const falls=cascade(THREE,scene,geo),footprint=contactShadow(THREE,scene);
const paintBasin=basinSurface(THREE,scene,document);
// The translucent runner and its optional wool share one instanced draw.
function makeRunner(){
 const parts=[],root=new THREE.Object3D();
 function joint(parent,x,y,z){
  const bone=new THREE.Object3D();bone.position.set(x,y,z);parent.add(bone);return bone;
 }
 function box(bone,x,y,z,w,h,d,tint){
  // Head pieces are measured from the neck but turn around their center.
  if(bone===head)y-=.235;
  const local=new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
  // Fold packs and the tail against the jacket in half-height tunnels.
  let tucked=local;
  if(bone===torso&&z>.14){
   const scale=.14/(model==='fox'?.53:.21);
   tucked=new THREE.Matrix4().makeScale(w,h,d*scale).setPosition(x,y,.14+(z-.14)*scale);
  }
  if(bone===head&&model==='fox')tucked=new THREE.Matrix4().makeScale(w,h*.76,d).setPosition(x,y*.76-.035,z);
  parts.push({bone,tint,local,tucked});
 }
 const torso=joint(root,...anchors[0]),head=joint(torso,...anchors[1]);
 const legs=[joint(root,...anchors[2]),joint(root,...anchors[3])];
 const arms=[joint(torso,...anchors[4]),joint(torso,...anchors[5])];
 const bones=[torso,head,...legs,...arms];
 let model;
 function select(id='courier'){
  if(id===model)return;
  model=id;
  parts.length=0;
  for(const {bone,x,y,z,w,h,d,tint} of runnerParts(id))box(bones[bone],x,y,z,w,h,d,tint);
  box(arms[1],0,-.56,-.14,.286,.286,.286,'wool');
 }
 select();
 const shell=new THREE.MeshLambertMaterial({transparent:true,opacity:.46,depthWrite:false});
 // Use the cube's own UVs for a narrow rim without a second mesh or pass.
 shell.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 runnerUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n runnerUV = uv;');
  shader.fragmentShader='varying vec2 runnerUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 inset = min(runnerUV, 1.0 - runnerUV);
   float rim = 1.0 - smoothstep(0.008, 0.042, min(inset.x, inset.y));
   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.035 + 0.32 * rim);
   diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a * (0.88 / 0.46)), rim);`);
 };
 const mesh=new THREE.InstancedMesh(geo,shell,runnerCapacity);
 mesh.castShadow=false;mesh.frustumCulled=false;mesh.visible=false;
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
 const matrix=new THREE.Matrix4(),color=new THREE.Color();
 let palette=null;
 function dress(body,wool,transparency=54){
  shell.opacity=(100-transparency)/100;
  shell.transparent=transparency!==0;
  shell.depthWrite=!shell.transparent;
  const colors=runnerColors(model,body,palette);
  parts.forEach(({tint},i)=>mesh.setColorAt(i,color.setHex(tint==='wool'?wool:colors[tint])));
  mesh.count=parts.length-1;
  mesh.instanceColor.needsUpdate=true;
 }
 function pose(p,holding,swing){
  root.position.set(0,p.hip,p.depth);
  torso.rotation.x=p.body;head.rotation.x=p.head-p.body;
  legs[0].rotation.x=p.leftLeg;legs[1].rotation.x=p.rightLeg;
  arms[0].rotation.x=p.leftArm-p.body;
  arms[1].rotation.x=(holding?.52+p.rightArm*.45+swing:p.rightArm)-p.body;
  root.updateMatrixWorld(true);
  mesh.count=parts.length-(holding?0:1);
  for(let i=0;i<mesh.count;i++){
   const part=parts[i];
   mesh.setMatrixAt(i,matrix.multiplyMatrices(part.bone.matrixWorld,p.height===.6?part.tucked:part.local));
  }
  mesh.instanceMatrix.needsUpdate=true;
 }
 return {mesh,dress,pose,select,get palette(){return palette},set palette(colors){palette=colors}};
}
const runner=makeRunner(),player=runner.mesh,runnerMotion=createRunnerMotion();
// One lazy batch shared across courses. Keep it separate from landing bursts and replays.
function createTrailView(){
 let path,item,aura,mesh,matrix,color,last=-Infinity,live=false;
 function clear(){
  if(!live)return;
  path.clear();live=false;last=-Infinity;
  if(mesh)mesh.visible=false;
 }
 function select(choice,glow){
  clear();item=lowGraphics()?null:choice;aura=lowGraphics()?null:glow;
 }
 function put(x,y,z,side,tint){
  mesh.setMatrixAt(mesh.count,matrix.makeScale(side,side,side).setPosition(x,y,z));
  mesh.setColorAt(mesh.count++,color.setHex(tint));
 }
 function draw(now,p,visible,height){
  if(!(item||aura)||!visible||reducedMotion.matches){clear();return}
  if(now-last<33)return;
  last=now;live=true;
  path??=makeTrail();
  if(item)path.sample(now,p.x,p.y,p.z,item);
  if(!path.count&&!aura){if(mesh)mesh.visible=false;return}
  if(!mesh){
   mesh=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial(),trailLimit);
   mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   matrix=new THREE.Matrix4();color=new THREE.Color();scene.add(mesh);
  }
  mesh.visible=true;mesh.count=0;
  if(aura)drawAura(aura,now,p,height,put);
  if(item){
   const [life,drift,,size]=item.motion;
   for(const point of path.points){
    if(mesh.count===trailLimit)break;
    const age=(now-point.born)/life;
    if(age>=1)continue;
    put(point.x,point.y+age*drift,point.z,size*(1-age),point.color);
   }
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
 }
 return {draw,clear,select,get mesh(){return mesh},get enabled(){return !!(item||aura)}};
}
const trailView=createTrailView();
// The 16 repeatable block textures outlive pooled tint materials. The atlas
// belongs to its material. Instance buffers and merged terrain stay local.
const skinTexture=createSkinTextures(THREE,document);
const assets=createRoundPool(96,item=>{
 if(item.map&&!skinTexture.owns(item.map))item.map.dispose();
 item.dispose();
});
const plainBox=(w,h,d)=>assets.get('box:'+w+','+h+','+d,()=>new THREE.BoxGeometry(w,h,d));
const outlineFor=g=>assets.owns(g)?assets.get('edge:'+g.uuid,()=>new THREE.EdgesGeometry(g)):new THREE.EdgesGeometry(g);
const pillar=()=>assets.get('pillar',()=>new THREE.CylinderGeometry(.5,.5,6,12,1,true));
const unitEdges=new THREE.EdgesGeometry(geo);
const unitCube={position:geo.attributes.position.array,normal:geo.attributes.normal.array,
 uv:geo.attributes.uv.array,index:geo.index.array,edges:unitEdges.attributes.position.array};
const mat=t=>MAT[t]===undefined?skinMaterial('stone'):tintedSkin(skinFor('metal').tile,MAT[t]);
const cmat=color=>tintedSkin(skinFor('stone').tile,color);
const beamMat=t=>assets.get('beam:'+t,()=>new THREE.MeshBasicMaterial({color:MAT[t],transparent:true,opacity:.25,side:2}));
let world=[],plats=[],rt=null,builder=null,woolMesh=null,woolOutline=null,heldWool=null,swingStart=-Infinity,swingBreak=false;
// Placed blocks: one InstancedMesh for every wool block. Slots below count stay packed; removal
// moves the last instance into the hole and frees the last slot (the plan's free-slot list).
const WOOL_CAP=4096,woolFree=[],woolAt=[],woolSlot=new Map(),_woolM=new THREE.Matrix4();
function woolSet(slot,s){_woolM.makeTranslation(s.x,s.y-.5,s.z);woolMesh.setMatrixAt(slot,_woolM);woolMesh.instanceMatrix.needsUpdate=true}
function woolAdd(s){if(!woolMesh)return;const slot=woolFree.pop();if(slot===undefined)return;
 woolAt[slot]=s;woolSlot.set(s,slot);if(slot>=woolMesh.count)woolMesh.count=slot+1;woolSet(slot,s);R.shadowMap.needsUpdate=true}
function woolRemove(s){if(!woolMesh)return;const slot=woolSlot.get(s);if(slot===undefined)return;
 const last=woolMesh.count-1;if(slot!==last){const moved=woolAt[last];woolAt[slot]=moved;woolSlot.set(moved,slot);woolSet(slot,moved)}
 woolAt[last]=undefined;woolSlot.delete(s);woolMesh.count=last;woolFree.push(last);R.shadowMap.needsUpdate=true}
function ensureWoolMesh(){
 if(woolMesh)return;
 woolFree.length=0;for(let i=WOOL_CAP-1;i>=0;i--)woolFree.push(i);woolAt.length=0;woolSlot.clear();
 woolMesh=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:BUILD.WOOL.color,map:skinTexture(skinFor('wool').tile)}),WOOL_CAP);
 woolMesh.count=0;woolMesh.castShadow=woolMesh.receiveShadow=true;woolMesh.frustumCulled=false;scene.add(woolMesh);
 // Outline only the struck unit cell. The held block and the placed instances
 // share a texture, but the hand uses fixed face shading and no depth writes.
 woolOutline=new THREE.LineSegments(new THREE.EdgesGeometry(woolMesh.geometry),new THREE.LineBasicMaterial({color:0x14181d}));
 woolOutline.scale.setScalar(1.005);woolOutline.visible=false;scene.add(woolOutline);
 const cube=new THREE.BoxGeometry(.39,.39,.39),shades=[];
 for(const v of [.76,.78,1,.56,.92,.68])for(let i=0;i<4;i++)shades.push(v,v,v);
 cube.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));
 heldWool=new THREE.Mesh(cube,new THREE.MeshBasicMaterial({map:woolMesh.material.map,vertexColors:true,depthTest:false,depthWrite:false,fog:false}));
 heldWool.position.set(.71,-.37,-1.12);heldWool.rotation.y=.23;
 heldWool.renderOrder=1000;handPose.add(heldWool);
}
function showBuildTarget(active){
 if(!woolOutline)return;
 if(!builder||!active){woolOutline.visible=false;return}
 const cache=woolOutline.userData;
 if(cache.x!==PS.x||cache.y!==PS.y||cache.z!==PS.z||cache.pose!==PS.pose||cache.ground!==PS.ground||
    cache.yaw!==G.yaw||cache.pitch!==G.pitch||cache.count!==builder.count()){
  cache.x=PS.x;cache.y=PS.y;cache.z=PS.z;cache.pose=PS.pose;cache.ground=PS.ground;
  cache.yaw=G.yaw;cache.pitch=G.pitch;cache.count=builder.count();
  const {selected,edgeMiss}=builder.preview(PS,G.yaw,G.pitch);
  cache.edgeMiss=edgeMiss;cache.valid=!!selected;
  if(selected)woolOutline.position.set(selected[0]+.5,selected[1]+.5,selected[2]+.5);
 }
 woolOutline.visible=cache.valid;
}
function poseBuildingHand(view,now){
 let arc=0,lift=0;
 const t=(now-swingStart)/(swingBreak?230:185);
 if(heldWool&&!reducedMotion.matches&&t>=0&&t<1){
  // Accelerate toward the contact point and ease out on the return.
  const phase=Math.PI*t*(1.55-.55*t);
  arc=Math.sin(phase)*(swingBreak?1.18:1);
  lift=Math.sin(phase*2);
 }
 handPose.position.x=heldWool?Math.min(0,.48*cam.aspect-.7):0;
 handPose.rotation.set(view.handPitch+.085*lift-.04*arc,view.handYaw+.31*arc,-.11*arc,'XYZ');
}
function disposeWool(){
 if(woolMesh){
  scene.remove(woolMesh,woolOutline);handPose.remove(heldWool);
  woolOutline.geometry.dispose();woolOutline.material.dispose();
  heldWool.geometry.dispose();heldWool.material.dispose();
  woolMesh.dispose?.();woolMesh.material.dispose();
  woolSlot.clear();woolAt.length=woolFree.length=0;
  woolMesh=woolOutline=heldWool=null;swingStart=-Infinity;
 }
 builder=null;
}
// Per-course route cache: progress() and the HUD used to filter plats every frame.
let routeA=null,routeB=null,routeDx=0,routeDz=0,routeDen=1,cpTotal=0,cpPads=[];
// Campaign scenery is visual only. It never enters the compiled solids or the runtime.
const landscapes={
 // sky, horizon, basin, walking surface, structure, accent, tile pattern
 quay:['539fd1','ffe0a1','206c8b','dca569','674738','c9503c','boards'],
 beacon:['3263a2','f5bca1','224966','efdec1','556576','c34542','brick'],
 duct:['25384c','b5c7bb','26363a','adc0b9','45535a','ed993e','grate'],
 delta:['62bcd3','fff0b7','459e95','c5ba83','72593b','89bd53','stone'],
 spillway:['56839b','d5ede6','21778d','c4cebc','476777','f6b94d','stone'],
 spring:['45487d','d3adc7','215759','c2a1c4','594568','71edbd','brick'],
 tunnel:['233155','ee9876','393543','c5b6a0','525464','f2b24b','grate'],
 skate:['79b1dd','f2faff','8fb8d5','f4f5ed','506b95','e44854','stone'],
 bell:['b26563','ffe0a4','574047','dfb68a','914c3d','3e8875','brick'],
 corner:['77a8db','fce2cf','566a83','e5cfb4','8b5548','478ca4','brick'],
 vault:['14233f','ef9c70','302527','ccb583','5a4944','f6c34c','grate'],
 wire:['353861','fc9971','39364f','eab454','614952','ffd064','grate'],
 freight:['628191','f4d9a8','554f49','c59061','524f49','c45939','boards'],
 pinch:['61474f','ffc490','984e36','f9cb8e','ac5540','ffc174','stone'],
 drift:['152d58','59b9af','1d4860','cde4e5','456389','87ffd1','stone'],
 relay:['2b315b','b17092','292c48','bfb6cc','524563','ee7393','grate'],
 thaw:['3f5865','bdcfd0','31576b','a7b7b1','45515a','ec923f','boards'],
 spire:['342233','bb7454','3e292a','eab96c','754634','f7cf73','boards'],
 switchback:['537a9a','fbe6b3','4e7559','d6c5a5','706659','79ab66','stone'],
 summit:['39476e','ffcf9e','576587','e5f4fa','465674','f24b37','stone']
};
const baseSky=scene.background,baseFog=scene.fog;
let backdrop=null,shownCourse=null;
const courseMeshes=[];
function tintedSkin(tile,color,vertexColors=false){
 return assets.get('skin:'+tile+':'+color+':'+vertexColors,
  ()=>{const m=new THREE.MeshLambertMaterial({color,map:skinTexture(tile),vertexColors});
   m.userData.floorSound=voices[skinNames[tile]]||'stone';return m});
}
function skinMaterial(name){
 const {tile,color}=skinFor(name);
 return tintedSkin(tile,color);
}
function shadedSurface(material){
 return assets.get('shade:'+material.uuid,()=>{
  const m=material.clone();m.vertexColors=true;return m;
 });
}
function surfaceFor(p){
 const m=terrainMaterial(p);
 if(m.userData?.floorSound)floors.set(p.sourcePlatform||p,m.userData.floorSound);
 return m;
}
function terrainMaterial(p){
 p=p.sourcePlatform||p;
 if(G.tab==='custom'){
  const skin=editorSkin(p.color??(p.t==='start'?MAT.start:undefined));
  if(skin)return tintedSkin(skin.tile,skin.color);
 }
 if(backdrop?.pads&&p.kind==='platform')return backdrop.pads[p.t]||backdrop.top;
 // Tint the shared riveted tile instead of flooding the view with a flat color.
 if((p.t==='cp'||p.t==='finish'||p.t==='start')&&G.course?.id?.startsWith('route-')&&MAIN.includes(G.course)){
  const tint=p.t==='cp'?0x35bfc6:p.t==='finish'?0xf5b632:0x91c75b;
  return tintedSkin(skinFor('metal').tile,tint);
 }
 if(G.course?.remix?.mixed&&backdrop&&p.kind!=='platform')return backdrop.side;
 if(G.course?.id==='route-city-skate'&&p.kind==='block')return cmat(parseInt(gateColor(p),16));
 if(G.course?.id==='route-city-vault'&&p.color===0xffbf38)
  return tintedSkin(skinFor('metal').tile,p.color);
 if(p.color!==undefined)return cmat(p.color);
 const skin=backdrop?.routeSkin;
 if(G.course?.id==='route-city-summit'){
  if(p.kind!=='platform')return cmat(0x47546d);
  if(p.t==='n')return skinMaterial(p.id==='main.p16'?'wood':'quartz');
 }
 if(G.course?.id==='route-switchback'){
  if(p.kind!=='platform')return skinMaterial('stone');
  if(p.id==='landing-19'||p.id==='landing-20'||p.d===1)return skinMaterial('wood');
 }
 if(G.course?.id==='route-city-spire'){
  if(p.kind==='block')return cmat(0x653935);
  if(p.t==='n'&&(p.y>=15||p.id==='main.p9')){
   const tint=p.id==='main.p17'?0xffdc73:p.id==='main.p9'?0x5bac9d:0xe59c41;
   return tintedSkin(skinFor('metal').tile,tint);
  }
 }
 if(G.course?.id==='route-city-thaw'){
  if(p.kind==='block')return p.w===6?cmat(0xf5ebd4):skinMaterial('stone_bricks');
  if(p.t==='n'&&p.x>=18&&p.y>=2)return skinMaterial('metal');
  if(p.id==='main.p15')return cmat(0xfa762c);
 }
 if(G.course?.id==='route-city-relay'&&p.kind==='block'){
  if(p.z===12.5)return cmat(0xe69c31);
  return cmat(p.z===-11.75?0x36385b:0x576580);
 }
 if(G.course?.id==='route-city-drift'){
  if(p.kind==='block')return cmat(0xb63b30);
  if(p.t==='n')return skinMaterial('basalt');
 }
 if(G.course?.id==='route-city-pinch'){
  if(p.kind==='block')return tintedSkin(skinFor('brick').tile,0xc56846);
  if(p.kind==='ceiling')return cmat(0x663747);
  if(p.t==='n')return skinMaterial('sandstone');
 }
 if(G.course?.id==='route-freight'){
  if(p.kind==='block')return cmat(p.w===.5?0x9b402f:0x35455a);
  if(p.t==='n'){
   if(p.id==='landing-12')return skinMaterial('wood');
   const tint=p.y<0?0x80c7d2:p.y===2?0xf2ca80:0xb5c6d1;
   return tintedSkin(skinFor('metal').tile,tint);
  }
 }
 if(G.course?.id==='route-city-wire'&&p.t==='n'){
  const tint=({'main.p9':0xff723c,'main.p10':0x62bcca,'main.p12':0xf48346,'main.p13':0x62bcca})[p.id]??0xffc34b;
  return tintedSkin(skinFor('metal').tile,tint);
 }
 if(skin&&p.t==='n')return skinMaterial(skin);
 if(skin&&p.kind==='ceiling')return cmat(G.course.id==='route-city-vault'?0x916632:0xb84a32);
 if(G.course?.id==='route-city-corner'){
  if(p.kind!=='platform')return p.th===.5||p.id==='first-sill'||p.id==='second-sill'?cmat(0xffedbf):skinMaterial('brick');
  if(p.t==='n')return skinMaterial(p.id==='main.p2'||p.id==='main.p6'?'wood':'stone_bricks');
 }
 if(G.course?.id==='route-quay-v2'&&p.t==='n')return skinMaterial('wood');
 if(G.course?.id==='route-bell'){
  if(p.kind!=='platform')return skinMaterial('brick');
  if(p.t==='n')return skinMaterial(p.id==='landing-13'?'wood':'stone_bricks');
 }
 if(G.course?.id==='route-city-tunnel'){
  if(p.kind!=='platform')return cmat(p.kind==='ceiling'?0x9c4b38:0x51556b);
  if(p.t==='n')return skinMaterial(p.x===-23?'metal':'stone_bricks');
 }
 if(G.course?.id==='route-city-spring'){
  if(p.kind!=='platform')return cmat(p.w<1?0x68527d:0x423659);
  if(p.t==='n')return skinMaterial('stone_bricks');
 }
 if(G.course?.id==='route-city-delta'&&p.t==='n'){
  if(p.id==='main.p8'||Math.min(p.w,p.d)<2)return skinMaterial('wood');
  return skinMaterial(p.y===0?'mossy_cobblestone':'cobblestone');
 }
 if(G.course?.id==='route-city-duct'){
  if(p.kind!=='platform')return cmat(p.kind==='ceiling'?0xed993e:0x45535a);
  if(p.t==='n')return skinMaterial('metal');
 }
 if(G.course?.id==='route-city-beacon'){
  if(p.kind!=='platform')return cmat(0xffedcd);
  if(p.t==='n'&&p.y<8)return skinMaterial('wood');
 }
 if(p.t==='n'||p.t==='ice'||p.t==='slime'||p.t==='wood')return skinMaterial(p.t);
 if(backdrop&&p.t==='wall')return backdrop.side;
 return mat(p.t);
}
function updateDetail(enabled){
 trailView.select(equipped(PR,'trail'),equipped(PR,'aura'));
 S.scenery=enabled;save();
 R.shadowMap.enabled=enabled;resize();
 if(backdrop)backdrop.dispose();
 if(circuit){backdrop=null;const c=shownCourse;shownCourse=null;trialSky(c);return}
 backdrop=shownCourse?campaignScene(shownCourse,plats):null;
 courseMeshes.forEach((mesh,i)=>{
  const m=surfaceFor(mesh.userData.sample||plats[i]);
  mesh.material=mesh.userData.shaded?shadedSurface(m):m;
 });
}
function landscapeFor(c){
 if(c===introCourse)return ['5db9da','ffe8b0','247b91','e2b271','674738','f27846','boards'];
 if(c.mode==='obstacles')return obstacleThemes[c.id].palette;
 if(c.remix?.theme)return c.remix.theme.palette;
 return trials.includes(c)?landscapes[c.theme]:MAIN.includes(c)?landscapes[c.id==='route-quay-v2'?'quay':c.id.replace(/^route-(city-)?/,'')]:null;
}
function tileTexture(pattern){
 return skinFor(pattern==='grate'?'metal':pattern).tile;
}
// Extra practice shares the chapter palettes, with a separate basin per drill.
// Leave user-authored courses and their colors alone.
const drillThemes={
 't-gap-basics':'quay','b1-hops':'beacon','t-sprint-launch':'delta','b2-sprint':'spring',
 't-diagonal-drift':'corner','t-upward-bound':'bell','b3-levels':'skate','b5-chains':'tunnel',
 't-three-block':'wire','i3-threes':'freight','t-momentum-line':'spillway','i4-ceilings':'duct',
 't-neo-intro':'vault',neo:'drift','i2-corners':'relay','t-double-neo':'spire',
 'a1-neo-gauntlet':'thaw','a3-fours':'pinch','t-quad-run':'switchback','a4-quads':'summit',
 't-final-mix':'skate','a5-finale':'delta',marathon:'summit'
};
function campaignScene(c,solids,detailed=S.scenery===true){
 const drill=solids.length&&PRACTICE.includes(c)?drillThemes[c.id]:null;
 const theme=drill?landscapes[drill]:landscapeFor(c);if(!theme)return null;
 const mixed=c.remix?.theme,obstacles=c.mode==='obstacles';
 const id=drill||(mixed?mixed.kind:trials.includes(c)?c.theme:c.id==='route-quay-v2'?'quay':c.id.replace(/^route-(city-)?/,'')),[sky,haze,ground,deck,frame,accent,pattern]=theme;
 const hex=s=>parseInt(s,16);
 let seed=hex(deck);
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const low=lowGraphics();
 scene.background=assets.get((low?'sky:':'atmosphere:')+sky+haze+ground,()=>
  (low?skyTexture:atmosphereSky)(THREE,document,sky,haze,ground));
 if(S.quality==='high')vista.set(id,theme);
 daylight(hex(sky),hex(haze),hex(ground));
 scene.fog=new THREE.Fog(hex(haze),24,107);
 if(['duct','vault','spring','spire','drift','relay','keep','city','ruins','spore','orbit','watcher','obs-4'].includes(id))cloudMat.opacity=0;
 else if(low)cloudMat.opacity=.48;
 // Keep the sky and palette without building scenery, pixel textures or extra draw calls.
 if(!solids.length||!drill&&!detailed&&!mixed&&!obstacles&&!routeSkins[c.id]&&!['quay','beacon','duct','delta','spillway','spring','tunnel','skate','bell','corner'].includes(id))return {top:cmat(hex(deck)),side:cmat(hex(frame)),batches:[],dispose(){
  vista.clear();scene.background=baseSky;scene.fog=baseFog;daylight();
 }};
 const block=(color,kind,vertexColors=false)=>tintedSkin(tileTexture(kind),hex(color),vertexColors);
 const top=obstacles?block('ffffff',pattern,true):null;
 const side=block(frame,obstacles&&pattern==='basalt'?'basalt':pattern==='boards'?'boards':'brick');
 const pads=obstacles?{cp:block('51e5ed','metal'),finish:block('ffcf36','metal')}:null;
 const left=Math.min(...solids.map(s=>s.x-s.w/2)),right=Math.max(...solids.map(s=>s.x+s.w/2));
 const north=Math.min(...solids.map(s=>s.z-s.d/2)),south=Math.max(...solids.map(s=>s.z+s.d/2));
 const cx=(left+right)/2,cz=(north+south)/2,lowestSolid=Math.min(...solids.map(s=>s.y)),base=lowestSolid-9;
 const boxes=[],lights=[];
 // Large scenery basins are visual only. Their surfaces can sit well above
 // the simulation's void and at a different height from the support bases.
 let basin=null;
 // All scenery boxes use bottom y. A second unlit batch carries lamps and lit windows.
 function box(x,y,z,w,h,d,color,lit=false,stream=false){
  if(!basin&&w>=80&&d>=80&&y+h<lowestSolid){
   basin={x,y:y+h,z,w,d,color};return;
  }
  if(h>0)(lit?lights:boxes).push([x,y+h/2,z,w,h,d,hex(color)]);
  if(stream&&!low)falls.add(x,y,z,w,h,d,id==='obs-4');
 }
 const lamp=(x,y,z,w,h,d,color='ffe4a0')=>box(x,y,z,w,h,d,color,true);
 if(drill){
  box(cx,base-4,cz,right-left+160,2,south-north+160,ground);
  // Keep silhouettes outside the route so no decorative tops suggest jumps.
  const cold=['drift','skate','summit','spillway'].includes(id);
  const grove=['spring','switchback','delta'].includes(id);
  for(let i=0;i<18;i++){
   const dir=i%2?1:-1,x=(dir<0?left:right)+dir*(6+rnd()*6);
   const z=north+(south-north+12)*(i>>1)/8-6,h=2+rnd()*4;
   if(grove){
    box(x,base-2,z,.8,h,.8,frame);
    box(x,base-2+h,z,3,1.7,3,'326c59');
   }else if(cold){
    box(x,base-2,z,4,h,3,frame);
    box(x,base-2+h,z,2.5,1,2,'789ea9');
   }else{
    box(x,base-2,z,2,h,4,frame);
    box(x,base-3+h,z,2.1,.13,4.1,accent);
   }
  }
  return finishScene();
 }
 if(obstacles){
  for(const p of obstacleScenery(c,detailed))box(p.x,p.y,p.z,p.w,p.h,p.d,p.color,p.lit,p.stream);
  return finishScene();
 }
 if(mixed){
  for(const p of mixedScenery(mixed,solids,c.remix.seed,detailed))box(p.x,p.y,p.z,p.w,p.h,p.d,p.color,p.lit);
  return finishScene();
 }
 if(c===introCourse){pierScene(box,lamp,solids);return finishScene()}
 if(id==='quay'){
  harbourScene(box,detailed);
  return finishScene();
 }
 if(id==='beacon'){
  beaconScene(box,detailed);
  return finishScene();
 }
 if(id==='duct'){
  ventScene(box,detailed);
  return finishScene();
 }
 if(id==='delta'){
  deltaScene(box,detailed,solids);
  return finishScene();
 }
 if(id==='spillway'){
  spillwayScene(box,detailed,solids);
  return finishScene();
 }
 if(id==='spring'){
  springScene(box,detailed,solids);
  return finishScene();
 }
 if(id==='tunnel'){
  tunnelScene(box,detailed,solids);
  return finishScene();
 }
 if(id==='skate'){
  slalomScene(box,detailed,solids);
  return finishScene();
 }
 if(id==='bell'){
  bellScene(box,detailed,solids);
  return finishScene();
 }
 if(id==='corner'){
  windowScene(box,detailed,solids);
  return finishScene();
 }
 if(routeSkins[c.id]){
  routeDetails(c.id,solids,box);
  if(c.id==='route-city-summit'){
   summitScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-switchback'){
   switchbackScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-city-spire'){
   clockScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-city-thaw'){
   breakwaterScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-city-relay'){
   relayScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-city-drift'){
   driftScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-city-pinch'){
   needleScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-freight'){
   freightScene(box,detailed,solids);
   return finishScene();
  }
  if(c.id==='route-city-wire'){
   craneScene(box,detailed);
   return finishScene();
  }
  if(c.id==='route-city-vault'){
   vaultScene(box,detailed);
   return finishScene();
  }
  if(!detailed)return finishScene();
 }
 const water=['thaw','drift'].includes(id);
 box(cx,base-2,cz,230,2,230,ground);
 for(let i=0;i<230;i++){
  const x=cx+rnd()*112-56,z=cz+rnd()*112-56;
  box(x,base,z,1+rnd()*5,.025,water?.16:1+rnd()*3,i%3?ground:haze);
 }
 // Only ground an exposed underside. Keep bridge crossings and all underpasses open.
 for(const p of solids){
  if(p.kind!=='platform'||p.id==='cut')continue;
  const y=p.y-(p.th||1);
  if(solids.some(q=>q!==p&&q.y<p.y&&Math.abs(q.x-p.x)<(q.w+p.w)/2+.65&&Math.abs(q.z-p.z)<(q.d+p.d)/2+.65))continue;
  const w=Math.min(p.w*.65,2.4),d=Math.min(p.d*.65,2.4);
  box(p.x,base,p.z,w,y-base,d,frame);
  box(p.x,y-.4,p.z,w+.18,.4,d+.18,accent);
  if(p.w>=3&&p.d>=3)box(p.x,base,p.z,w+.6,1,d+.6,frame);
 }
 const white='f8efda',dark='29343e';
 function pine(x,y,z,h,snow=false){
  box(x,y,z,1,h,1,'624b38');
  for(let k=0;k<3;k++){const w=(.59-.13*k)*h,b=y+h*(.25+k*.22);
   box(x,b,z,w,h*.24,w,k===1?'387364':'25544c');
   if(snow)box(x,b+h*.24,z,w,.45,w,white)}
 }
 function house(x,z,h,w,color,roof){
  box(x,base,z,w,h,w,color);box(x,base+h,z,w+1,.6,w+1,roof);
  for(let y=base+2;y<base+h-1;y+=3)for(let a=-w/2+1;a<w/2;a+=2){
   const tint=rnd()<.35?'ffda89':'354557';
   lamp(x+a,y,z+Math.sign(cz-z)*w/2,1,1.4,.12,tint);
   lamp(x+Math.sign(cx-x)*w/2,y,z+a,.12,1.4,1,tint);
  }
 }
 function stack(x,z,h,w,color){
  box(x,base,z,w,h,w,color);
  for(let i=1;i<4;i++)box(x,base+h*i/4,z,w+.25,.55,w+.25,accent);
  box(x,base+h,z,w+.6,.6,w+.6,dark);
 }
 function crane(x,z,h,dir){
  const y=base+h;
  for(const dx of [-1,1])box(x+dx,base,z,.55,h,2,accent);
  for(let k=0;k<h;k+=2)box(x,base+k,z,2.4,.42,1,accent);
  box(x+dir*4,y,z,19,.75,1,accent);box(x-dir*4,y-1,z,3,2,2,frame);
  box(x+dir*11,y-6,z,.14,6,.14,dark);box(x+dir*11,y-7,z,2,1,2,deck);
  lamp(x,y+1,z,.6,.7,.6,'ff6446');
 }
 function wheel(x,y,z,r,clock){
  for(let a=0;a<32;a++){
   const t=a*Math.PI/16,dx=Math.cos(t),dy=Math.sin(t);
   box(x+r*dx,y+r*dy,z,r*.25,r*.25,1,accent);
   if(a%2===0)box(x+(r+.8)*dx,y+(r+.8)*dy,z-.1,1.4,1.4,1.2,frame);
   if(!clock&&a%4===0)for(let j=1;j<r;j++)box(x+j*dx,y+j*dy,z,1,1,.6,accent);
  }
  if(clock){
   box(x,y-r,z+.25,2*r,2*r,.4,deck);
   for(let j=0;j<r*.7;j++){box(x,y+j,z+.65,.55,1,.5,dark);box(x+j,y-j*.45,z+.65,1,.65,.5,dark)}
  }
 }
 // Outside the playable rectangle, build four edges and a second, hazier skyline.
 const N=north-15,southEdge=south+15,W=left-15,E=right+15;
 for(let i=0;i<36;i++){
  const t=(Math.floor(i/4)+.5)/9;
  const x=i%4<2?W+(E-W)*t:i%4===2?W:E,z=i%4<2?(i%4?southEdge:N):N+(southEdge-N)*t;
  const dx=Math.sign(x-cx),dz=Math.sign(z-cz),h=7+Math.floor(rnd()*15);
  if(['summit','switchback','drift','pinch'].includes(id)){
   const snow=['summit','drift'].includes(id),sand=id==='pinch';
   const height=id==='summit'?h+10:h;
   for(let k=0;k<4;k++)box(x+dx*17,base+k*height*.25,z+dz*17,19-4*k,height*.25,19-4*k,snow&&k===3?white:sand&&k%2?deck:frame);
   box(x,base,z,8,h*.42,8,frame);box(x,base+h*.42,z,8,.65,8,snow?white:sand?deck:accent);
   if(!sand)pine(x,base+h*.42+.6,z,h*.55,snow);
  }else if(['vault','spire'].includes(id)){
   const high=id==='spire'?34:24;
   box(x,base,z,8,high,8,frame);
   box(x,base,z,1.3,high,9,dark);box(x,base,z,9,high,1.3,dark);
   for(let k=5;k<high;k+=7)lamp(x,base+k,z,8.2,.35,8.2,accent);
  }else if(id==='thaw'){
   if(i%3===0)box(x,base,z,8,h*.38,8,frame);
   else if(i%4===1)house(x,z,9,5,frame,accent);
  }else{
   house(x+dx*16,z+dz*16,h+9,8,frame,dark);
   if(id==='freight'){
    for(let j=0;j<1+i%4;j++)box(x,base+3*j,z,6,2.9,4,[accent,'48717b','948055'][(i+j)%3]);
   }else if(id==='wire'||id==='relay')house(x,z,h,5,frame,dark);
   else house(x,z,h*.72,6,i%2?frame:deck,accent);
  }
 }
 // Landmarks face the opening run, with silhouettes visible above the route.
 switch(id){
  case 'vault':case 'spire':{
   const y=base+(id==='spire'?34:24);
   box(cx,y,cz,E-W,1,southEdge-N,frame);
   for(let z=N;z<southEdge;z+=6){
    box(cx,y-1,z,E-W,1,1,dark);lamp(cx,y-1.2,z,7,.2,.8);
   }
   if(id==='vault'){
    wheel(0,4,N+5,7,false);
    for(let i=-2;i<=2;i++)for(let j=0;j<4-Math.abs(i);j++)box(i*2,base+j*1.2,N+7,1.95,1.15,2,'efb638');
   }else if(id==='spire'){
    wheel(0,10,N+6,7,true);wheel(-10,3,N+6,4,false);wheel(9,0,N+6,5,false);
   }
   break}
  case 'pinch':for(const z of [N+6,southEdge-6]){
   for(const x of [-9,9])stack(x,z,23,6,frame);
   box(0,11,z,19,3,5,deck);box(0,14,z,14,2,5,frame);
  }break;
  case 'drift':for(let i=0;i<42;i++)lamp(cx+i-21,12+Math.sin(i*.23)*3,N-3,1,3+Math.sin(i*.6),.3,i%6?accent:'91dae6');break;
  case 'relay':for(const x of [-5,16]){
   stack(x,N+6,22,5,frame);box(x,13,N+6,.6,10,.6,dark);lamp(x,23,N+6,1,1,1,accent);
   for(let j=0;j<3;j++)box(x,15+j*2,N+6,6-j, .25,.25,accent);
  }break;
  case 'thaw':for(let j=-2;j<=2;j++){
   const x=j*11;box(x,base,N+4,5,19,5,frame);box(x,7,N+4,11,1,5,deck);lamp(x,8,N+4,.8,1,.8,accent);
  }break;
  case 'switchback':for(let k=0;k<6;k++){
   box(-9+k*7,base,N+6,2,18,3,frame);box(-9+k*7,9,N+6,7,1,3,deck);
  }break;
  case 'summit':{
   box(0,base,N+6,10,24,10,frame);box(0,15,N+6,9,2,9,white);
   box(0,17,N+6,.4,8,.4,dark);box(2,22,N+6,4,3,.3,accent);break}
 }
 return finishScene();
 // Share the same two draw calls and resource cleanup across Course and Mixed scenery.
 function finishScene(){
 const batches=[boxes,lights].map((items,k)=>{
  if(!items.length)return null;
  const mesh=new THREE.InstancedMesh(k?geo:sceneryCube,assets.get("scenery:"+k,()=>k?new THREE.MeshBasicMaterial():new THREE.MeshLambertMaterial({vertexColors:true})),items.length);
  const matrix=new THREE.Matrix4(),tint=new THREE.Color();
  items.forEach(([x,y,z,w,h,d,color],i)=>{
   mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
   mesh.setColorAt(i,tint.setHex(color));
  });
  if(!k&&!low)bakeLampLight(THREE,mesh,boxes,lights);
  mesh.receiveShadow=!k;mesh.frustumCulled=false;scene.add(mesh);return mesh;
 }).filter(Boolean);
 const lowest=Math.min(lowestSolid,c.buildBounds?.y0??Infinity);
 const fadeY=Math.min(lowest-1,Math.max(basin?.y??base,PROFILE.voidY+2));
 const surface=basin&&paintBasin(basin,solids,c===introCourse?'intro':id,accent,drill?c.id:c.remix?.seed);
 return {top,side,pads,base,batches,fadeY,basinTint:basin?.color??ground,routeSkin:routeSkins[c.id],dispose(){
  if(surface)scene.remove(surface);
  falls.clear();
  for(const m of batches){scene.remove(m);m.dispose?.()}
  vista.clear();scene.background=baseSky;scene.fog=baseFog;daylight();
 }};
 }
}
// Group static blocks by location. Moving across a fork changes visibility,
// never the collision world or the geometry buffers.
let circuit=null;
function detailMaterial(){
 return assets.get('blocks:atlas',()=>createBlockAtlas(THREE,document));
}
function loadCircuit(shared){
 const map=circuit=shared||(G.trial.createCourse||createCourse)();
 rt=map.rt;plats=[(G.trial.checkpoint||checkpoint)(G.trial.cp)];
 trialSky(trials[0]);
 // Tile geometry has individual bounds, but all tiles use these same materials.
 const solid=detailMaterial();
 const glass=assets.get('trial:glass',()=>new THREE.MeshLambertMaterial({transparent:true,opacity:.55,depthWrite:false}));
 const glow=assets.get('trial:glow',()=>new THREE.MeshBasicMaterial());
 const materials=[solid,glass,glow];
 const matrix=new THREE.Matrix4(),color=new THREE.Color(),tints=new Map();
 function build(tile){
  const groups=[[],[],[]];
  for(const p of tile.blocks){
   if(!tints.has(p.name))tints.set(p.name,skinFor(p.name));
   appendMapBlock(groups,p,tints.get(p.name));
  }
  const meshes=[];
  groups.forEach((boxes,k)=>{
   // Never compact transparent tiles, glow, animation frames or the wave buffer.
   if(k===0&&boxes.length>=128&&!map.millrace&&tile.key?.includes(','))trimTrialInterior(boxes);
   if(boxes.length)meshes.push(blockBatch(THREE,boxes,materials[k],k===0));
  });
  return meshes;
 }
 // One unlit batch for the next obstacle. Upload only on a swap or warning.
 let marks,lastLines,lastWarning;
 map.showRhythm=(id,p)=>{
  const signal=map.signal=map.rhythm(id,p);
  if(!signal){if(marks)marks.visible=false;return}
  if(!marks){
   marks=new THREE.InstancedMesh(geo,glow,160);
   marks.frustumCulled=false;marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   scene.add(marks);world.push(marks);
  }
  marks.visible=true;
  const warning=id==='91'||signal.ticks<=10;
  if(lastLines===signal.lines&&lastWarning===warning)return;
  lastLines=signal.lines;lastWarning=warning;marks.count=0;
  for(const line of signal.lines){
   const {x,y,z,w,h,d,type}=line;
   const tint=id==='e2h'?(type==='next'?0xff5349:0xffba54):
    type==='next'?0x53faff:warning?0xff703d:0xffce60;
   // In an open gate, leave only short red ticks so the gap still looks passable.
   const closing=signal.action==='Closes';
   marks.setMatrixAt(marks.count,matrix.makeScale(w,closing?.18:h,d).setPosition(x,y,z));
   marks.setColorAt(marks.count++,color.setHex(tint));
  }
  marks.instanceMatrix.needsUpdate=true;marks.instanceColor.needsUpdate=true;
 };
 const tiles=createTileWindow(40,{
  build,
  attach(meshes){for(const m of meshes)scene.add(m)},
  detach(meshes){for(const m of meshes)scene.remove(m)},
  release(meshes){for(const m of meshes){m.dispose?.();m.geometry.dispose()}}
 });
 let bridge;
 function showRow(t){
  // Every row repeats the same three colors. Only the positions change.
  if(!bridge){
   [bridge]=build({blocks:map.bridge.flatMap(row=>row.blocks)});
   scene.add(bridge);world.push(bridge);
   bridge.count=0;
   bridge.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  bridge.visible=true;
  for(const p of t.blocks)bridge.setMatrixAt(bridge.count++,matrix.makeTranslation(p.x,p.y-.5,p.z));
 }
 map.prepare=tiles.prepare;
 Object.defineProperty(map,'pending',{get:()=>tiles.pending});
 // Bridge and obstacle clocks advance independently. Compare frame objects, not tile keys.
 let lastTiles=[],lastRows=[];
 const same=(a,b)=>a.length===b.length&&a.every((t,i)=>t===b[i]);
 map.onDraw=draw=>{
  const visible=[],rows=[];
  for(const t of draw)(t.key.startsWith('wave')?rows:visible).push(t);
  if(!same(visible,lastTiles)){tiles.update(visible);lastTiles=visible}
  if(same(rows,lastRows))return;
  lastRows=rows;
  if(bridge){bridge.count=0;bridge.visible=false}
  for(const row of rows)showRow(row);
  if(bridge?.count)bridge.instanceMatrix.needsUpdate=true;
 };
 map.dispose=tiles.clear;
 map.near(plats[0]);if(shared&&map.draw)map.onDraw(map.draw);
}
function trialSky(c){
 if(shownCourse?.theme===c.theme)return;
 if(backdrop)backdrop.dispose();
 shownCourse=c;backdrop=campaignScene(c,[],false);
 // Trials streams tiles across one long map. Reuse one surface below the
 // lowest checkpoint rather than rebuilding it at each challenge.
 const sea=paintBasin({x:-44,y:-12,z:520,w:480,d:1440,color:'164863',repeatX:2,repeatZ:6},[],'port','73dbd8');
 const releaseSky=backdrop.dispose;
 backdrop.dispose=()=>{scene.remove(sea);releaseSky()};
 backdrop.basinTint='164863';
 Object.defineProperty(backdrop,'fadeY',{get:()=>G.online?-12:Math.max(-12,(G.rp?.y??0)-14)});
 circuit.detail=S.scenery===true;
 scene.fog.near=circuit.detail?24:14;
 scene.fog.far=circuit.detail?64:32;
}

function disposeWorld(){
 circuit?.dispose();circuit=null;
 courseMeshes.length=0;shownCourse=null;
 if(backdrop){backdrop.dispose();backdrop=null}
 for(const o of world){scene.remove(o);if(o.isInstancedMesh)o.dispose?.();o.traverse(c=>{if(!c.isSprite&&c.geometry&&c.geometry!==geo&&!assets.owns(c.geometry))c.geometry.dispose();
  const m=c.material;if(m&&m.userData&&m.userData.owned){if(m.map)m.map.dispose();m.dispose()}})}
 world=[];
 disposeWool();assets.endRound();
}
function load(c,shared,raceCourse){
 // Challenges on the same continuous map share tile data. beginCourse resets
 // the runner and race separately, and near() selects the new collision tiles.
 if(!shared&&circuit&&trials.includes(c)&&!!circuit.millrace===!!G.trial.millrace){
  circuit.beat=0;plats=[(G.trial.checkpoint||checkpoint)(G.trial.cp)];
  circuit.near(plats[0]);circuit.showRhythm(G.trial.cp,plats[0]);
  return;
 }
 disposeWorld();
 if(trials.includes(c)){cpPads=[];cpTotal=0;routeA=routeB=null;return loadCircuit(shared)}
 const comp=c.remix?.fullRun?compileMixed(c):buildCourse(c);plats=comp.solids;rt=createRuntime(comp);
 shownCourse=c;backdrop=campaignScene(c,plats);
 const route=plats.filter(q=>q.kind==='platform');
 routeA=route[0]||plats[0]||null;routeB=route.find(p=>p.t==="finish")||route[route.length-1]||routeA;
 const rdx=routeB&&routeA?routeB.x-routeA.x:0,rdz=routeB&&routeA?routeB.z-routeA.z:0;
 routeDx=rdx;routeDz=rdz;routeDen=Math.max(1,rdx*rdx+rdz*rdz);
 cpPads=plats.filter(q=>q.t==='cp');cpTotal=cpPads.length;
 const {terrain,mesh}=courseModels(THREE,rt.terrainSolids,rt,detailMaterial);
 if(mesh){scene.add(mesh);world.push(mesh)}
 addTerrain(c,terrain);addMechanics(comp);
 // Online prediction owns separate collision objects for the same route.
 if(raceCourse)raceCourse.solids.forEach((p,i)=>floors.set(p,floors.get(plats[i])||'stone'));
 R.shadowMap.needsUpdate=true;
}
// Only static terrain is batched. Mechanisms, beams and the collision world
// retain their separate identities.
function addTerrain(c,terrain){
 const pads=backdrop?.pads;
 for(const p of plats)if(p.t==='cp'||p.t==='finish'){
  const beam=new THREE.Mesh(pads?plainBox(.55,6,.55):pillar(),beamMat(p.t));
  beam.position.set(p.x,p.y+3,p.z);scene.add(beam);world.push(beam);
 }
 const attr=(array,size)=>new THREE.BufferAttribute(array,size);
 for(const {material,blocks,contacts} of groupTerrain(terrain,surfaceFor,!pads&&!lowGraphics())){
  const data=packTerrain(unitCube,blocks,!pads,true,contacts);
  const batch=new THREE.BufferGeometry();
  batch.setAttribute('position',attr(data.position,3));
  batch.setAttribute('normal',attr(data.normal,3));
  batch.setAttribute('uv',attr(data.uv,2));
  if(data.shade)batch.setAttribute('color',new THREE.BufferAttribute(data.shade,3,true));
  batch.setIndex(attr(data.index,1));
  if(pads&&material===backdrop.top){
   const [,,,deck,rock]=obstacleThemes[c.id].palette;
   const soil=new THREE.Color('#'+rock),grass=new THREE.Color('#'+deck);
   const colors=new Float32Array(data.position.length);
   for(let i=0;i<colors.length/3;i++){
    (data.normal[i*3+1]>.5?grass:soil).toArray(colors,3*i);
   }
   batch.setAttribute('color',attr(colors,3));
  }
  const mesh=new THREE.Mesh(batch,data.shade?shadedSurface(material):material);
  mesh.userData.sample=blocks[0];mesh.userData.shaded=!!data.shade;
  mesh.receiveShadow=mesh.castShadow=true;
  if(data.edges){
   const lines=new THREE.BufferGeometry();
   lines.setAttribute('position',attr(data.edges,3));
   mesh.add(new THREE.LineSegments(lines,edge));
  }
  courseMeshes.push(mesh);scene.add(mesh);world.push(mesh);
 }
}
// Mechanisms are batched by courseModels. Remaining decorations have no collision.
function addMechanics(comp){
 const add=(geo,m,x,y,z,edges)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);if(edges)o.add(new THREE.LineSegments(outlineFor(geo),edge));scene.add(o);world.push(o);return o};
 const campaign=MAIN.includes(shownCourse);
 if(campaign&&comp.decor.length){
  const paint=routePaint(comp.decor,shownCourse.id==='route-city-spring');
  const geometry=new THREE.BufferGeometry(),rgb=[],color=new THREE.Color();
  for(const tint of paint.colors){color.setHex(tint);rgb.push(color.r,color.g,color.b)}
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(paint.positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setIndex(paint.indices);
  const material=assets.get('route-paint',()=>new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  add(geometry,material,0,0,0,false);
 }
 for(const dc of comp.decor){
  if(dc.kind==='sign')addSign(dc,add);
  else if(!campaign)addArrow(dc,add);
 }
}
// Decor: instruction signs (canvas text on a plane) and direction arrows (shaft + cone). Visual only, never collide.
function addSign(s,add){
 const W=1024,H=Math.round(W*s.height/s.width),cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
 g.fillStyle='rgba(18,22,30,.9)';g.fillRect(0,0,W,H);g.strokeStyle='#b07be8';g.lineWidth=14;g.strokeRect(7,7,W-14,H-14);g.textAlign='center';
 let y=H*.1;if(s.title){g.fillStyle='#d7b8ff';g.font=`bold ${H*.2}px system-ui,sans-serif`;g.fillText(s.title,W/2,y+H*.17);y+=H*.27}
 let fs=Math.min(H*.13,(H-y-H*.08)/s.lines.length*.78);g.font=`600 ${fs}px system-ui,sans-serif`;
 while(fs>10&&Math.max(...s.lines.map(l=>g.measureText(l).width))>W*.9){fs-=2;g.font=`600 ${fs}px system-ui,sans-serif`}
 g.fillStyle='#fff';s.lines.forEach((l,i)=>g.fillText(l,W/2,y+fs*(i+1)*1.18));
 const sm=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true});sm.userData.owned=true;
 const m=add(new THREE.PlaneGeometry(s.width,s.height),sm,s.x,s.y,s.z,false);
 m.rotation.y={S:0,E:Math.PI/2,N:Math.PI,W:-Math.PI/2}[s.facing]}
function addArrow(a,add){
 const dx=a.to.x-a.from.x,dy=a.to.y-a.from.y,dz=a.to.z-a.from.z,L=Math.hypot(dx,dy,dz),u=[dx/L,dy/L,dz/L],hl=Math.min(.9,L*.35),m=new THREE.MeshBasicMaterial({color:a.color?parseInt(a.color.slice(1),16):0xffffff});m.userData.owned=true;
 const place=(geo,t)=>{const o=add(geo,m,a.from.x+u[0]*t,a.from.y+u[1]*t,a.from.z+u[2]*t,false);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(u[0],u[1],u[2]))};
 place(new THREE.CylinderGeometry(.09,.09,L-hl,8),(L-hl)/2);place(new THREE.ConeGeometry(.3,hl,12),L-hl/2)}
const landingMarker=new THREE.Mesh(new THREE.RingGeometry(.12,.16,12),new THREE.MeshBasicMaterial({color:0xffffff}));
landingMarker.rotation.x=-Math.PI/2;landingMarker.visible=false;scene.add(landingMarker);
let tpv=S.tp,cameraRange=4;
function setThirdPerson(enabled){
 trailView.clear();
 tpv=enabled;runnerMotion.reset();cameraRange=4;
}
function resize(){lastPaint=0;R.setPixelRatio(Math.min(devicePixelRatio||1,lowGraphics()?.75:S.scenery===true?PIXEL_RATIO_CAP:1));R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.shadowMap.needsUpdate=true}
addEventListener('resize',resize);resize();
R.domElement.addEventListener('webglcontextrestored',()=>{lastPaint=0});
ov.addEventListener('input',()=>{lastPaint=0});
// The UI is HTML. Once the paused scene has settled it needs no WebGL draws.
function shouldPaint(active,now){
 if(active){lastPaint=0;return true}
 if(lastPaint&&(!circuit?.pending||now-lastPaint<IDLE_FRAME_MS))return false;
 lastPaint=now;return true;
}

function resetCameraRange(){cameraRange=4}
function followPlayer(limit,d){cameraRange=followDistance(cameraRange,limit,d,reducedMotion.matches)}
function invalidateScene(){lastPaint=0}
function resetStride(){steps.reset()}
function swing(removed){swingStart=performance.now();swingBreak=!!removed}
function resetSwing(){swingStart=-Infinity}
function enableBuilding(bounds){
 ensureWoolMesh();
 builder=createBuilder({world:rt.world,bounds,bridgeAssist:true,onAdd:block=>{G.placed++;woolAdd(block)},onRemove:woolRemove});
}

export {
  R, SHADOW_INTERVAL, UI, armJoint, backdrop, builder, burst,
  cam, cameraMotion, cameraRange, circuit, clouds, cpPads, cpTotal, drawAtmosphere,
  deg, enableBuilding, followPlayer, geo, hand, handTemp, heldWool,
  hud, impacts, invalidateScene, landingMarker, landscapeFor, load, lowGraphics,
  movementFeedback, movementSound, music, soundVolume, clearSounds, ov, plats, player, poseBuildingHand, reducedMotion, resetCameraRange,
  resetStride, resetSwing, routeA, routeDen, routeDx, routeDz, rt,
  runner, runnerMotion, scene, setThirdPerson, sfx, shouldPaint, showBuildTarget,
  sun, sunOffset, swing, swingBreak, swingStart, tpv, trailView, updateDetail,
  woolMesh, woolOutline
};
