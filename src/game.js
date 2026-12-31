// Solo run lifecycle, physics ticks and application wiring.
import { createMenus } from './menus.js';
import { createResults } from './results.js';
import { bindInput } from './input.js';
import { createRenderLoop } from './render-loop.js';
import {
  B, COURSES, G, PLAYTEST, PR, PS, REMIX,
  S, TICK, TM, bestKey, checkpoint, findUI, keys,
  kn, medalNames, resetTiming, runRecorder, save, sprintControl, stopPlay,
  tabOf, toast, trackPlay, trialRun, trials, utcDay, trailer
} from './game-state.js';
import {
  R, UI, builder, burst, cameraMotion, circuit, cpPads, clearSounds, music,
  cpTotal, enableBuilding, hud, impacts, landingMarker, load, movementFeedback,
  ov, plats, reducedMotion, resetCameraRange, resetStride, resetSwing, rt,
  runnerMotion, sfx, swing, trailView, woolOutline
} from './world-renderer.js';
import { beginGhost, captureGhost, ghostKey, markGhostJump } from './ghost-race.js';
import { MAIN_ROUTES as MAIN, ROOFTOP } from './courses.js';
import { courseKey, notebook } from './run-records.js';
import { runRules } from './remix-rules.js';
import { routeGuide } from './route-guide.js';
import { createCoach, coachTip } from './campaign-coach.js';
import { introCourse } from './intro-course.js';
import { markGround, resetFPS, setupHud } from './run-hud.js';
import { createRun } from './obstacle-run.js';
import { createSplits } from './practice-hud.js';
import { PROFILE, tick as phTick } from './physics.js';
import { hasStarted } from './verified-run.js';

function coachLanding(step){
 const coach=G.coach;
 coach.step=step;
 coach.jumped=coach.sprinting=false;
 const attempt=coach.attempts[step];
 coach.tip=attempt?.misses>=2&&S.coaching!==false?coachTip(G.course,plats,step,attempt,{
  jump:kn(B.jump),sprint:kn(B.sprint),hold:S.holdSprint,
  enabled:sprintControl.button(keys[B.sprint])==='sprintKey'
 }):'';
}
function respawn(count,manualReset=false){if(manualReset&&!G.done)G.proof?.respawn();trailView.clear();if(G.run)markGhostJump();resetStride();if(count||manualReset)sfx('respawn',1,1,count?.19:0);G.speed=0;if(builder){builder.clear();G.useDown=G.usePressed=false;resetSwing()}const p=G.manual||G.rp;
 if(G.coach&&!G.manual){
  const coach=G.coach;
  if(count&&S.coaching!==false&&coach.step>=0){
   const attempt=coach.attempts[coach.step]??={misses:0};
   attempt.misses++;
   attempt.jumped=coach.jumped;attempt.sprinting=coach.sprinting;
  }
  coachLanding(G.cp);
 }
 if(G.trial){
  const turn=count?(G.trial.checkpoint||checkpoint)(G.trial.cp,PS).turn:p.turn;
  G.yaw=-turn*Math.PI/2;G.pitch=0;PS.on=null;circuit.near(p);
 }
 if(G.obs){
  const next=plats.find((q,i)=>i>G.cp&&q.kind==='platform');
  if(next)G.yaw=Math.atan2(p.x-next.x,p.z-next.z);
  G.pitch=0;
 }
 if(G.course.remix?.mixed){
  rt.reset();
  const next=plats.find((q,i)=>i>G.cp&&q.kind==='platform');
  if(next)G.yaw=Math.atan2(p.x-next.x,p.z-next.z);
  G.pitch=0;
 }
 if(G.course.shortcut||G.course.finishStep){
  G.routeStep=G.manual?.step??G.cp;
  G.onCut=G.manual?.onCut??false;
  const next=plats[G.cp+1];
  G.yaw=G.course===ROOFTOP&&G.cp?-Math.PI/3:Math.atan2(p.x-next.x,p.z-next.z);
  // Look over the rim at drop starts. Leave the view alone during play.
  G.pitch=G.guide&&next.t==='slime'&&p.y-next.y>=6?-.51:0;
 }
 if(G.lesson){
  if(count)G.lessonMisses[G.lesson-1]++;
  G.yaw=0;G.pitch=-.22;G.lesson=G.cp+1;
 }
 if(G.manual){G.yaw=p.yaw;G.pitch=p.pitch;rt.reset()}
 trailer?.resetPoint(G,p,count,manualReset);
 cameraMotion.reset(G.yaw,G.pitch);runnerMotion.reset();resetCameraRange();
 Object.assign(PS,{medium:'',priorForward:false,priorSneak:false,sprintWindow:0,lastHit:false,lastMinor:false,x:p.x,y:p.y+.01,z:p.z,vx:0,vy:0,vz:0,ground:false,jcd:0,sprint:false,pose:'stand',fallDistance:0,ladder:null});G.pp={x:PS.x,y:PS.y,z:PS.z};if(count){G.falls++;if(!G.lesson&&!G.trial?.practice&&!G.trial?.millrace&&!G.manual){PR.falls++;save()}}}
function beginCourse(c,{list,idx=0,practice=null,prototypeRun=null,reuse=false,lessonResume=null}={}){
 clearSounds();
 stopPlay();
 cancelGeneration();
 G.runRef=PLAYTEST?null:list===COURSES?c.id:list===REMIX?currentSeed():null;
 if(G.runRef&&!reuse){
  const book=notebook(PR);
  book.recent=[G.runRef,...book.recent.filter(x=>x!==G.runRef)].slice(0,12);
 }
 if(G.friend && ((list!==COURSES&&list!==REMIX)||G.friend.key!==courseKey(c)))G.friend=null;
 G.trial=list===trials?(prototypeRun??practice??trialRun()):null;UI.timer.classList.remove('urgent');
 G.idx=idx;G.course=c;G.list=list;G.tab=tabOf(list);music.select(G.tab);G.rules=runRules(c.remix?c.remix.mods:{},c);
 G.guide=MAIN.includes(c)?routeGuide(c):null;
 G.coach=G.guide&&!G.friend&&!G.online&&!PLAYTEST?createCoach(MAIN,c,PR.done):null;
 G.manual=null;G.placed=0;G.lesson=c===introCourse?1:0;if(!G.lesson)lessonHint();landingMarker.visible=false;resetFPS();
 impacts.clear();
 if(reuse){rt.reset();builder?.clear()}
 else load(c);
 G.useDown=false;G.usePressed=false;
 G.obs=c.mode==='obstacles'?createRun({par:c.par,timeLimit:c.timeLimit}):null;G.obsStart=false;
 if(c.buildBounds&&!reuse)enableBuilding(c.buildBounds);
 builder?.setBridgeAssist(S.assist!==false);applyOutfit();
 resetTiming();
 G.rp=plats[0];G.cp=0;G.t=0;G.falls=0;G.run=false;G.done=false;
 UI.split.textContent='';UI.split.className='';
 const key=bestKey(c);
 G.splits=G.trial?null:createSplits(PR.best[key],PR.splits?.[key]);
 if(G.lesson){
  sprintControl.reset();
  G.lessonMisses=new Uint32Array(plats.length);
  G.lessonButtons=-1;
  const pad=cpPads[lessonResume?.checkpoint-1];
  if(pad){
   G.rp=pad;G.cp=plats.indexOf(pad);
   G.t=lessonResume.elapsed;G.falls=lessonResume.falls;
  }else saveLesson();
 }
 G.proof=!trailer&&!practice&&!PLAYTEST&&!G.online&&(MAIN.includes(c)||c.remix?.day&&c.remix.day===utcDay())?runRecorder.reset():null;
 trailer?.begin(c,G);
 G.yaw=0;G.pitch=0;respawn(false);G.s0={x:PS.x,y:PS.y,z:PS.z};beginGhost(c);setupHud(c,key);
 trailer?.spawn(PS,G);
 if(G.lesson)lessonHint();
 syncRetryKey();
 if(!practice&&!prototypeRun&&!G.lesson){PR.attempts++;save()}
 ov.style.display='none';hud.style.display='flex';G.paused=false;G.started=true;trackPlay();lockMouse();
}
// ---------- Game tick (physics: src/physics.js) ----------
function tick(){
 if(G.paused)return;
 if(G.trial){circuit.near(PS);circuit.showRhythm(G.trial.cp,PS)}
 if(builder){
  const action=builder.tryPlace(PS,G.yaw,G.pitch);
  if(action.placed||action.removed){
   woolOutline.userData.count=-1;
   swing(action.removed);
   sfx(action.placed?'place':'break');
  }else if(G.usePressed&&action.reason==='out_of_bounds')toast('Outside the build area');
  else if(G.usePressed&&action.reason==='in_player')toast('Step clear of the block');
 }
 G.usePressed=false;
 G.pp={x:PS.x,y:PS.y,z:PS.z};
 const RU=G.rules||(G.rules=runRules({})),sprintButton=sprintControl.button(keys[B.sprint]),spK=sprintButton==='sprintKey'&&RU.sprintAllowed,snK=!!keys[B.sneak]&&RU.sneakAllowed;
 TM.step({forward:!!keys[B.f],back:!!keys[B.b],sprint:spK,jump:!!keys[B.jump],ground:PS.ground});
 const input={f:!!keys[B.f],b:!!keys[B.b],l:!!keys[B.l],r:!!keys[B.r],jump:!!keys[B.jump],sneak:snK,classicSneak:true,sprintKey:spK,sprintAllowed:RU.sprintAllowed&&sprintButton!=='walk',yaw:G.yaw,pitch:G.pitch};
 if(!G.done)G.proof?.tick(input);
 if(G.trial&&G.run)circuit.beat++;
 const ev=G.trial?circuit.motion.step(PS,input,circuit.beat):phTick(PS,input,rt.world,PROFILE,rt.env);rt.tick();
 if(trailer&&!G.done)trailer.sample(input,PS,ev,G,circuit?.beat);
 // actual horizontal speed: the engine stores post-drag velocity, so measure the tick's displacement
 G.speed=Math.hypot(PS.x-G.pp.x,PS.z-G.pp.z)*20;
 cameraMotion.tick(PS,G.speed*TICK,G.yaw,G.pitch);
 // Obstacles: the tier clock/countdown start on the first tick with movement input or velocity,
 // then keep counting even while the player stands still (the run is timed, not distance-timed).
 if(G.obs){const moving=!!(keys[B.f]||keys[B.b]||keys[B.l]||keys[B.r])||Math.abs(PS.vx)+Math.abs(PS.vz)>1e-6;
  G.obs.tick(moving);
  if(G.obs.started()&&!G.obsStart){G.obsStart=true;toast('Obstacles Start!')}
  for(const w of G.obs.takeWarnings())toast(w===60?'Times Up in One Minute!':'Times Up in Thirty Seconds!')}
 movementFeedback(ev);
 // timer starts on real displacement (leaving the spawn point), not on a key press
 if(!G.run&&!G.done&&hasStarted(PS,G.s0))G.run=true;

 if(S.landing&&!G.trial)markGround();
 if(G.run&&ghostKey)captureGhost();
 if(G.trial){
  trialLanding();
  if(!G.done&&(ev.fell||PS.y<G.rp.y-16)){respawn(true);sfx('fall')}
  return;
 }
 if(G.coach&&ev.jumped){
  G.coach.jumped=true;G.coach.sprinting=PS.sprint;
 }
 if(PS.ground&&PS.on){const i=plats.indexOf(PS.on);
  if(G.coach&&(G.coach.step!==i||G.coach.jumped))coachLanding(i);
  if(G.lesson&&i>=0){
   G.lesson=i+1;
   if(PS.on.t==='cp'&&G.cp<i)saveLesson(PS.on.checkpoint,G.t,G.falls);
  }
  const cut=G.course.shortcut;
  if(G.course.finishStep&&i>=0&&i<=G.course.finishStep)G.routeStep=Math.max(G.routeStep,i);
  if(cut&&i>=0){
   G.onCut=PS.on.id==='cut';
   if(PS.on.id==='recovery')G.routeStep=G.cp;
   else if(PS.on.id==='cut'){
    if(G.routeStep<=cut.from)toast('Shortcut');
    G.routeStep=Math.max(G.routeStep,(cut.from+cut.to)/2);
   }else if(i<=cut.finish)G.routeStep=Math.max(G.routeStep,i);
  }
  if(PS.on.t==='cp'&&G.cp<i&&G.rules.checkpointsActive){G.cp=i;if(!G.manual)G.rp=PS.on;if(!G.manual)checkpointSplit();else G.splits.mark(cpPads.indexOf(PS.on)+1,G.t);if(!G.manual)toast(G.course.mode==='obstacles'?'Checkpoint saved':`Checkpoint ${G.lesson?PS.on.checkpoint:G.splits.rows.length}/${cpTotal} · ${G.t.toFixed(2)}s`);sfx('cp');if(!reducedMotion.matches)burst(PS.x,PS.y,PS.z)}
  if(PS.on.t==='finish'&&!G.done){if(G.obs)G.obs.finishTier();finish()}}
 const bd=G.course.boundary,out=bd&&(PS.x<bd.min[0]||PS.x>bd.max[0]||PS.y<bd.min[1]||PS.y>bd.max[1]||PS.z<bd.min[2]||PS.z>bd.max[2]);
 if((ev.fell||out||G.lesson&&PS.y< -5)&&!G.done){
  respawn(true);
  if(G.coach&&!G.manual&&S.coaching!==false)toast(G.cp?'Back at checkpoint '+G.rp.checkpoint:'Back at the start');
  else toast(G.lesson?(G.cp?'Back at your checkpoint':'Back at the start'):'Fell!');
  if(G.falls>=G.rules.lives)return failRun('Out of lives');
  sfx('fall');
 }
 if(G.lesson&&!G.done){
  // Compare primitive input flags only. No DOM or label work on steady ticks.
  const buttons=input.f|input.jump<<1|input.l<<2|input.r<<3|spK<<4|PS.sprint<<5|!!keys[B.resp]<<6;
  if(buttons!==G.lessonButtons||G.lesson!==G.shownLesson||G.falls!==G.shownFalls){
   G.lessonButtons=buttons;lessonHint();
  }
 }
 if(G.run&&!G.done){G.t+=TICK;if(G.t>G.rules.timeLimit)return failRun("Time's up")}
 if(G.obs&&!G.done&&G.obs.expired())return failRun("Time's up")}

function trialTransition(warp){
 const r=G.trial;
 if(r.phase==='done')return trialResult();
 G.course=trials[r.leg];G.rp=(r.checkpoint||checkpoint)(r.cp);
 if(warp){G.speed=0;resetTiming();respawn(false)}
}
function trialLanding(){
 const r=G.trial,prev=r.cp,points=r.points,warp=r.move(PS);
 if(prev===r.cp&&r.phase!=='done')return;
 if(r.phase!=='done'){
  const gain=r.points-points;
  if(!warp)burst(PS.x,PS.y,PS.z,gain?12:6);
  toast(gain?medalNames[warp?3:r.phase==='bonus'?gain:0]+' +'+gain:'Checkpoint');
  sfx(gain&&(warp||r.phase==='bonus'&&gain===3)?'gold':'cp');
 }
 trialTransition(warp);
}
function practiceDone(){
 stopPlay(true);
 G.done=true;G.paused=true;G.run=false;
 if(document.pointerLockElement)document.exitPointerLock();
 ov.style.display='flex';
 ov.innerHTML=`<div class="pn result"><h2>Practice complete</h2><p>This run did not change your best time.</p><button class="pri" data-retry id="rankedRetry">Restart ranked</button><button id="leavePractice">Course select</button></div>`;
 findUI('rankedRetry').onclick=quickRetry;findUI('leavePractice').onclick=()=>menu(G.tab);
}
function syncRetryKey(){ov.style.setProperty('--retry-key',JSON.stringify(kn(B.restart)));}
function retryFromResult(e){
 if(!G.done||!G.paused||e.code!==B.restart||e.repeat||e.isComposing||e.defaultPrevented)return false;
 if(e.metaKey||e.ctrlKey&&!e.code.startsWith('Control')||e.altKey&&!e.code.startsWith('Alt'))return false;
 const retry=ov.querySelector(':scope > .pn:not([hidden]) [data-retry]');
 if(!retry||e.target?.matches?.('input,select,textarea,[contenteditable]'))return false;
 e.preventDefault();
 retry.click();
 return true;
}
function quickRetry(){
 if(G.trial?.drill)return retryPractice();
 if(G.trial?.millrace)return beginCourse(trials[0],{list:trials,prototypeRun:G.trial.restart()});
 if(G.trial)return start(G.idx);
 beginCourse(G.course,{list:G.list,idx:G.idx,reuse:true});
}
function lockMouse(){
 const el=R.domElement;
 if(!el.requestPointerLock)return;
 const fallback=()=>{if(!G.paused&&!document.pointerLockElement)el.requestPointerLock()?.catch(()=>pause())};
 try{el.requestPointerLock({unadjustedMovement:true})?.catch(e=>e.name==='NotSupportedError'?fallback():pause())}
 catch{fallback()}
}
function resume(){if(G.lesson)lessonHint();ov.style.display='none';G.paused=false;trackPlay();lockMouse()}

// The controllers close over stable actions, never a snapshot of the current run.
const {
  openInitialScreen, remixPlay, menu, lessonComplete, xpPanel, favorite, shareRun,
  showBoard, copyRoute, start, retryPractice, startPractice, practiceMenu, captureBinding,
  pause, lessonHint, saveLesson, cancelGeneration, currentSeed, applyOutfit
} = createMenus({ beginCourse, respawn, resume, syncRetryKey, quickRetry });
const { trialResult, checkpointSplit, finish, failRun } = createResults({
  quickRetry, remixPlay, menu, lessonComplete, practiceDone, xpPanel, favorite,
  shareRun, showBoard, copyRoute, start, retryPractice, startPractice, practiceMenu
});
bindInput({
  captureBinding, retryFromResult, pause, practiceMenu, retryPractice, trialTransition, respawn,
  quickRetry
});
const { frame } = createRenderLoop({ trialResult, tick });

applyOutfit();
hud.dataset.timer=S.timerSide||'left';
if(trailer)await trailer.open(ov,beginCourse);
else openInitialScreen();
requestAnimationFrame(frame);
