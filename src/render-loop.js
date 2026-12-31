// One animation loop owns the fixed-step accumulator and render scheduling.
import {
  R, SHADOW_INTERVAL, UI, backdrop, builder, cam, cameraMotion,
  cameraRange, circuit, drawAtmosphere, deg, followPlayer, hand, handTemp,
  impacts, invalidateScene, player, poseBuildingHand, reducedMotion, rt,
  runner, runnerMotion, scene, shouldPaint, showBuildTarget, sun, sunOffset, swingBreak,
  swingStart, tpv, trailView, woolOutline
} from './world-renderer.js';
import { ghostFrame, replayFrame, viewer } from './ghost-race.js';
import {
  B, G, PS, S, TICK, TM, interactHint,
  keys, kn, sprintControl, stopPlay, toast, trackPlay
} from './game-state.js';
import { followPitch } from './third-person.js';
import { thirdPersonDistance } from './java-camera.js';
import { hudSchedule, hudText, measureFrames, resetFPS, updateRunHud } from './run-hud.js';
import { formatClock, formatTier } from './obstacle-run.js';
import { keyRows, overlayLines } from './practice-hud.js';
import { fallTransition } from './world-effects.js';

let acc=0;
export function resetClock(){acc=0}
export function createRenderLoop({ trialResult, tick }){
const fade=fallTransition(document.getElementById('fallFade'));
let last=performance.now(),shadowClock=0;
const _dir=new THREE.Vector3(),_camA=new THREE.Vector3();
const handTan=Math.tan(35*deg);
// The seven keycaps never change shape. Resolve bindings live, including after a remap.
const actions=['f','l','b','r','sneak','sprint','jump'];
let caps,heldMask=0;
function updateKeys(){
 if(!caps){
  UI.ks.innerHTML=keyRows(()=>false,B).map(row=>'<div class="kr">'+row.map(k=>
   `<span class="kk${k.wide?' wide':''}">${k.label}</span>`).join('')+'</div>').join('');
  caps=Array.from(UI.ks.querySelectorAll('.kk'));
 }
 for(let i=0;i<actions.length;i++){
  const code=B[actions[i]],bit=1<<i;
  const down=!!(code===B.sprint?sprintControl.button(keys[code])==='sprintKey'&&G.rules.sprintAllowed:keys[code]);
  if(!!(heldMask&bit)===down)continue;
  caps[i].classList.toggle('on',down);
  heldMask^=bit;
 }
}
function show(el,on){if(el._on!==on){el._on=on;el.style.display=on?'block':'none'}}
function frame(now){requestAnimationFrame(frame);const elapsed=(now-last)/1000,d=Math.min(elapsed,.5);last=now;
 if(document.hidden)return;
 if(viewer){fade(null);return replayFrame(d)}
 if(!G.paused&&G.trial&&!G.trial.practice&&G.run){
  const before=G.trial.remaining;
  G.trial.advance(elapsed);G.t=900-G.trial.remaining;
  if(G.trial.phase==='done')trialResult();
  else if(before>60&&G.trial.remaining<=60)toast('One minute left');
 }
 const active=!G.paused&&!!G.course;
 if(!active||!S.fps||G.online)resetFPS();
 if(!shouldPaint(active,now))return;
 if(active){if(G.online)acc=G.online.frame()*TICK;else{acc+=d;let n=0;while(acc>=TICK&&n++<10){tick();acc-=TICK}if(acc>=TICK)acc=0;}
  shadowClock+=d;if(shadowClock>=SHADOW_INTERVAL){shadowClock=0;R.shadowMap.needsUpdate=true}}
 else{acc=0;R.shadowMap.needsUpdate=true;
  if(UI.prompt._op!==0){UI.prompt._op=0;UI.prompt.style.opacity=0}
  show(UI.dbg,false);show(UI.ks,false);show(UI.xh,false);show(UI.obsTier,false);show(UI.obsClock,false)}
 const al=active?acc/TICK:1,q=G.pp||PS,p={x:q.x+(PS.x-q.x)*al,y:q.y+(PS.y-q.y)*al,z:q.z+(PS.z-q.z)*al};
 player.visible=false;
 if(G.online)G.online.draw(p);else ghostFrame(active,al,p);
 const view=cameraMotion.sample(al,G.yaw,G.pitch,S,reducedMotion.matches);
 _camA.set(p.x,p.y+view.eye,p.z);
 cam.position.copy(_camA);
 let cameraPitch=G.pitch;
 if(tpv&&rt&&active){
  const boom=followPitch(G.pitch,builder||rt.trapdoors?.length||rt.devices?.length);
  _dir.set(-Math.sin(G.yaw)*Math.cos(boom),Math.sin(boom),-Math.cos(G.yaw)*Math.cos(boom));
  const limit=Math.min(S.chase,thirdPersonDistance(rt.world,_camA,_dir));
  followPlayer(limit,d);
  cam.position.addScaledVector(_dir,-cameraRange);
  // Aim the camera toward the next jump without changing the input direction.
  const delta=G.pitch-boom;
  cameraPitch-=Math.atan2(cameraRange*Math.sin(delta),4+cameraRange*Math.cos(delta));
  player.visible=S.runnerTransparency!==100&&cameraRange>(PS.pose==='swim'?1.1:.82);
  if(player.visible){
   const progress=(now-swingStart)/(swingBreak?230:185);
   const swing=progress>=0&&progress<1&&!reducedMotion.matches?Math.sin(progress*Math.PI):0;
   player.position.set(p.x,p.y,p.z);player.rotation.y=G.yaw;
   runner.pose(runnerMotion.sample(PS,G.speed||0,G.pitch,Math.min(d,.1),reducedMotion.matches),!!builder,swing);
  }
 }
 if(trailView.enabled)trailView.draw(now,p,active&&player.visible&&(G.run||G.online),PS.pose==='swim'?.6:PS.pose==='crouch'?1.5:1.8);
 const immersed=active&&circuit&&(tpv||PS.medium==='pool')&&circuit.rt.world.tiles?.some(t=>t.effects.some(b=>b.type==='pool'&&
  Math.abs(cam.position.x-b.x)<b.w/2&&Math.abs(cam.position.z-b.z)<b.d/2&&cam.position.y<b.y&&cam.position.y>=b.y-b.th));
 const waterScale=immersed?view.waterScale:1;
 const tf=view.fov*waterScale;
 if(Math.abs(cam.fov-tf)>.00001){cam.fov=tf;cam.updateProjectionMatrix()}
 const xhOn=active&&!!S.xh;if(UI.xh._on!==xhOn){UI.xh._on=xhOn;UI.xh.style.display=xhOn?'block':'none'}
 const hbOn=active&&!!(G.course&&G.course.buildBounds);show(UI.hotbar,hbOn);
 showBuildTarget(active);
 // Invert the view transform on the camera. Never alter the physics aim.
 cam.rotation.set(cameraPitch,G.yaw,0,'YXZ');
 if(!tpv)cam.rotateX(-view.tilt).rotateZ(-view.roll).translateX(-view.x).translateY(-view.y);
 hand.visible=active&&!tpv;
 if(hand.visible){
  // Match a separate 70-degree hand projection without a second render pass.
  const scale=Math.tan(cam.fov*deg*.5)/(waterScale===1?handTan:Math.tan(35*deg*waterScale));
  hand.matrix.makeScale(scale,scale,1).multiply(handTemp.makeTranslation(view.x,view.y,0))
   .multiply(handTemp.makeRotationZ(view.roll)).multiply(handTemp.makeRotationX(view.tilt));
  hand.matrixWorldNeedsUpdate=true;
  poseBuildingHand(view,now);
 }
 sun.target.position.copy(p);sun.position.copy(p).add(sunOffset);
 if(active&&!G.online){
  if(S.fps)measureFrames(now);
  // Timer and HUD are display-only; 20 Hz / 10 Hz is far cheaper than rewriting
  // innerHTML at render rate and is indistinguishable during play.
  if(now-hudSchedule.timer>=50){hudSchedule.timer=now;hudText(UI.timer,G.trial?.practice?'Practice':G.trial?formatClock(Math.ceil(G.trial.remaining)):G.t.toFixed(2));
   if(G.trial)UI.timer.classList.toggle('urgent',G.trial.remaining<=60);
   if(G.obs&&!G.done){hudText(UI.obsTier,formatTier(G.idx+1,G.course.par,G.obs.elapsed()));const rem=G.obs.remaining();hudText(UI.obsClock,formatClock(rem));UI.obsClock.classList.toggle('low',rem<60)}}
  show(UI.obsTier,!!G.obs&&!G.done);show(UI.obsClock,!!G.obs&&!G.done);
  if(now-hudSchedule.info>=100){hudSchedule.info=now;updateRunHud(G.course,p);
   const pr=rt&&rt.prompt(PS,G.yaw,G.pitch);let msg='';
   if(G.course.remix?.mixed&&rt.trapdoors[0]?.id==='mixed-hatch'&&!rt.trapdoors[0].open&&Math.abs(PS.x-rt.trapdoors[0].x)<2&&Math.abs(PS.z-rt.trapdoors[0].z)<3&&PS.y<rt.trapdoors[0].y)
    msg=`Look up · ${interactHint()} to open the hatch`;
   else if(builder&&G.useDown&&woolOutline?.userData.edgeMiss)msg='Aim slightly higher at the side of the block';
   else if(G.trial&&pr)msg=`[${interactHint()}] ${pr.action==='open'?'Open':'Close'} ${pr.td.kind==='gate'?'gate':'trapdoor'}`;
   else if(G.trial&&PS.medium==='pool')msg=PS.pose==='swim'?'Swimming · Look up to surface':`Water · Hold ${kn(B.jump)} to surface and swim out`;
   else if(G.trial&&PS.medium==='scaffold')msg=`Scaffold · Hold ${kn(B.jump)} to climb or ${kn(B.sneak)} to descend`;
   else if(G.trial&&PS.medium==='web')msg='Cobweb · Keep moving to break free';
   else if(G.trial&&PS.medium==='soul')msg='Soul sand · Build speed again on stone';
   else if(G.trial&&PS.pose==='swim')msg='Crawling · Move forward to stand at the exit';
   else if(PS.ladder)msg=`LADDER · ${kn(B.f)} or ${kn(B.jump)} climb · release to slide · ${kn(B.sneak)} hold`;
   else if(pr)msg=pr.blocked?'Something is in the way':`[${interactHint()}] ${pr.action==='open'?'Open':'Close'} trapdoor`;
   if(UI.prompt._msg!==msg){UI.prompt._msg=msg;UI.prompt.textContent=msg}
   const op=msg?1:0;if(UI.prompt._op!==op){UI.prompt._op=op;UI.prompt.style.opacity=op}
   const dbgOn=!!S.dbg;show(UI.dbg,dbgOn);
   if(dbgOn){const rows=overlayLines({x:PS.x,y:PS.y,z:PS.z,yawRad:G.yaw,timing:TM.last}),dh=rows.join('<br>');
    if(UI.dbg._html!==dh){UI.dbg._html=dh;UI.dbg.innerHTML=dh}}}
  if(now-hudSchedule.keys>=50){hudSchedule.keys=now;const onK=!!S.keys;show(UI.ks,onK);
   if(onK)updateKeys()}
 }
 impacts.update(d,active&&!reducedMotion.matches);
 drawAtmosphere(d,active,p);
 fade(backdrop,p.y,cam.position.y,d,active,reducedMotion.matches);
 circuit?.prepare();
 R.render(scene,cam)}
addEventListener('pagehide',()=>stopPlay(true));
addEventListener('pageshow',trackPlay);
document.addEventListener('visibilitychange',()=>{resetFPS();if(document.hidden){trailView.clear();stopPlay(true);acc=0}else{trackPlay();last=performance.now();invalidateScene();acc=0;R.shadowMap.needsUpdate=true}});

return { frame };
}
