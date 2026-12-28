// Ghost storage and playback share a single recording buffer across retries.
import {
  R, UI, builder, cam, geo, hand, hud, drawAtmosphere,
  invalidateScene, landingMarker, ov, player, scene, showBuildTarget, trailView
} from './world-renderer.js';
import {
  B, G, PLAYTEST, PS, S, TICK, findUI,
  fmt, kn, toast
} from './game-state.js';
import { courseKey } from './run-records.js';

// One reusable buffer at 20 Hz. Six boxes share a single draw call, outside the physics world.
const ghostBody=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({
 color:0x65f6ff,transparent:true,opacity:.34,depthWrite:false
}),6);
ghostBody.visible=false;ghostBody.frustumCulled=false;
ghostBody.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(ghostBody);
const limb=new THREE.Object3D();
function ghostPart(i,x,y,w,h,angle){
 limb.position.set(x,y,0);limb.scale.set(w,h,w);limb.rotation.x=angle;
 limb.updateMatrix();ghostBody.setMatrixAt(i,limb.matrix);
}
const ghostLimit=12000,ghostStride=5;
let recording=null,replay=null,ghostKey='',ghostCount=0,ghostJump=false,ghostDB=null,lastGhost=null;
function openGhostDB(){
 if(!ghostDB)ghostDB=new Promise((resolve,reject)=>{
  const req=indexedDB.open('pl_ghosts',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('runs');
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return ghostDB;
}
function clearGhosts(){
 lastGhost=replay=null;ghostKey='';
 openGhostDB().then(db=>db.transaction('runs','readwrite').objectStore('runs').clear()).catch(()=>{});
}
function beginGhost(c){
 ghostBody.visible=false;replay=null;ghostCount=0;ghostJump=false;ghostKey='';
 if(G.lesson||G.trial||S.ghost===false&&!G.friend||PLAYTEST)return;
 // Ignore saved replays when a layout changes, including edited custom maps.
 const key=ghostKey=courseKey(c);
 recording??=new Float32Array(ghostLimit*ghostStride);
 if(G.friend){replay=G.friend;return}
 if(lastGhost?.key===key)replay=lastGhost;
 openGhostDB().then(db=>{
  const req=db.transaction('runs').objectStore('runs').get(key);
  req.onsuccess=()=>{
   const r=req.result;
   if(!G.friend&&ghostKey===key&&r?.frames instanceof Float32Array&&r.frames.length>=10&&
      r.frames.length<=recording.length&&r.frames.length%ghostStride===0&&(!replay||r.time<replay.time))replay=r;
  };
 }).catch(()=>{}); // Private browsing can still race the most recent run in memory.
}
function captureGhost(){
 if(!ghostKey||ghostCount>=ghostLimit)return;
 const i=ghostCount++*ghostStride;
 recording[i]=PS.x;recording[i+1]=PS.y;recording[i+2]=PS.z;recording[i+3]=G.yaw;
 const height=PS.pose==='swim'?.6:PS.pose==='crouch'?1.5:1.8;
 recording[i+4]=ghostJump?-height:height;ghostJump=false;
}
function saveGhost(){
 if(!ghostKey||ghostCount<2||G.t>=ghostLimit*TICK||replay&&!G.friend&&G.t>=replay.time)return '';
 const run={key:ghostKey,time:G.t,frames:recording.slice(0,ghostCount*ghostStride)};
 const first=!replay;
 if(!G.friend)lastGhost=replay=run;
 else if(lastGhost?.key!==run.key||run.time<lastGhost.time)lastGhost=run;
 // Compare inside the transaction too, in case another tab finished first.
 openGhostDB().then(db=>{
  const store=db.transaction('runs','readwrite').objectStore('runs'),req=store.get(run.key);
  req.onsuccess=()=>{if(!req.result||run.time<req.result.time)store.put(run,run.key)};
 }).catch(()=>{});
 if(G.friend)return Math.round(G.t/TICK)===Math.round(G.friend.time/TICK)?'Tie with the ghost':G.t<G.friend.time?'You beat the ghost!':'Ghost ahead by '+fmt(G.t-G.friend.time);
 return first?'Ghost ready · Retry to race':'Faster ghost recorded';
}
// The viewer borrows the saved runner. The live clock and physics remain paused.
let viewer=null;
function watchReplay(){
 if(!replay)return;
 trailView.clear();
 const result=ov.firstElementChild;
 result.hidden=true;hud.style.display='none';ov.classList.add('watching');
 const bar=document.createElement('div');bar.className='replayBar';
 bar.innerHTML=`<button id="playPause">Pause</button><input type="range" aria-label="Replay time" min="0" max="${replay.time}" step=".01" value="0"><output></output>
 <select aria-label="View"><option>Chase</option><option>Side</option><option>Above</option></select>
 <select aria-label="Speed"><option value=".5">½×</option><option value="1" selected>1×</option><option value="2">2×</option></select><button id="exitReplay">Back</button>`;
 ov.append(bar);
 const [angle,speed]=bar.querySelectorAll('select');
 const v=viewer={time:0,playing:true,angle,speed,seek:bar.querySelector('input'),clock:bar.querySelector('output'),toggle:findUI('playPause')};
 v.toggle.onclick=()=>{if(v.time>=replay.time)v.time=0;v.playing=!v.playing;v.toggle.textContent=v.playing?'Pause':'Play'};
 v.seek.oninput=()=>{v.time=+v.seek.value};
 findUI('exitReplay').onclick=()=>{
  viewer=null;bar.remove();ov.classList.remove('watching');result.hidden=false;
  ghostBody.visible=false;invalidateScene();
 };
}
function replayFrame(dt){
 const v=viewer;
 if(v.playing){
  v.time=Math.min(replay.time,v.time+dt*Number(v.speed.value));
  if(v.time>=replay.time){v.playing=false;v.toggle.textContent='Replay'}
 }
 v.seek.value=v.time;v.clock.textContent=fmt(v.time);
 player.visible=hand.visible=landingMarker.visible=false;showBuildTarget(false);
 ghostFrame(false,0,null);
 const {x,y,z}=ghostBody.position,a=ghostBody.rotation.y+(v.angle.selectedIndex===1?Math.PI/2:0);
 const top=v.angle.selectedIndex===2,radius=top?.05:4;
 cam.position.set(x+radius*Math.sin(a),y+(top?9:2.8),z+radius*Math.cos(a));
 cam.lookAt(x,y+.9,z);drawAtmosphere(dt,v.playing);R.render(scene,cam);
}
function ghostFrame(active,alpha,p){
 ghostBody.visible=false;
 if(!viewer&&(!active||!G.run||!replay||S.ghost===false&&!G.friend))return;
 const f=replay.frames,t=viewer?Math.min(viewer.time/TICK,f.length/ghostStride-1):Math.max(0,G.t/TICK-2+alpha),i=Math.floor(t)*ghostStride,j=viewer?Math.min(i+ghostStride,f.length-ghostStride):i+ghostStride;
 if(j>=f.length)return;
 // Never sweep across the map during a checkpoint teleport.
 const a=f[j+4]<0?0:t-Math.floor(t);
 const x=f[i]+(f[j]-f[i])*a,y=f[i+1]+(f[j+1]-f[i+1])*a,z=f[i+2]+(f[j+2]-f[i+2])*a;
 const distance=viewer?4:Math.hypot(x-p.x,y-p.y,z-p.z);
 if(distance<.85)return;
 ghostBody.visible=true;ghostBody.material.opacity=viewer?.92:.34*Math.min(1,(distance-.85)/1.6);
 ghostBody.position.set(x,y,z);
 const turn=f[j+3]-f[i+3];
 ghostBody.rotation.y=f[i+3]+Math.atan2(Math.sin(turn),Math.cos(turn))*a;
 ghostBody.scale.y=Math.abs(f[i+4])/1.8;
 const swing=Math.min(.54,Math.hypot(f[j]-f[i],f[j+2]-f[i+2])*2)*Math.sin(t*.46);
 ghostPart(0,0,1.55,.49,.49,0);ghostPart(1,0,.96,.46,.68,0);
 ghostPart(2,-.34,.95,.19,.64,swing);ghostPart(3,.34,.95,.19,.64,-swing);
 ghostPart(4,-.13,.32,.23,.64,-swing);ghostPart(5,.13,.32,.23,.64,swing);
 ghostBody.instanceMatrix.needsUpdate=true;
}
function practicePoint(){
 if(G.lesson)return toast('Land on a cyan pad to save your checkpoint');
 if(G.trial||builder)return toast('Manual practice is for courses without building or Trials');
 if(!PS.ground||!PS.on||PS.on.kind==='trapdoor')return toast('Stand on a solid landing first');
 G.proof=null;G.manual={step:G.routeStep,onCut:G.onCut,x:PS.x,y:PS.y,z:PS.z,yaw:G.yaw,pitch:G.pitch};
 ghostKey='';replay=null;UI.split.textContent='Practice · Unranked';UI.split.className='';
 toast('Practice saved · '+kn(B.resp)+' to return · '+kn(B.restart)+' to restart ranked');
}

function stopGhost(){ghostBody.visible=false;replay=null;ghostKey=''}
function markGhostJump(){ghostJump=true}

export {
  beginGhost, captureGhost, clearGhosts, ghostCount, ghostFrame, ghostKey, ghostLimit,
  ghostStride, markGhostJump, practicePoint, recording, replay, replayFrame, saveGhost,
  stopGhost, viewer, watchReplay
};
