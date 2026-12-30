// Install keyboard, mouse and pointer-lock handlers once for this page.
import { R, builder, rt, setThirdPerson, sfx, tpv } from './world-renderer.js';
import {
  B, G, L, PS, S, findUI, keys,
  save, sprintControl, toast, trailer
} from './game-state.js';
import { zoom } from './third-person.js';
import { practicePoint, viewer } from './ghost-race.js';
import { mouseRadians } from './java-camera.js';
import { mouseInteracts } from './mechanics.js';

export function bindInput({
  captureBinding, retryFromResult, pause, practiceMenu, retryPractice, trialTransition, respawn,
  quickRetry
}){
let zoomSave;
// ---------- Input ----------
function useDevice(){
 const result=rt.interact(PS,G.yaw,G.pitch);
 if(result.ok){
  if(!G.done)G.proof?.use(G.yaw,G.pitch);
  if(!G.done)trailer?.use(G.yaw,G.pitch);
  sfx('latch',.48,result.open?1.16:.82);
  if(!G.trial&&!G.course.remix?.mixed)toast(result.open?'Trapdoor opened':'Trapdoor closed');
 }else if(result.reason==='blocked')toast("You're in the way");
 else if(result.reason==='locked')toast('Locked');
 // Only an untargeted click may fall through to wool placement or removal.
 return result.reason!=='none';
}
addEventListener('wheel',e=>{
 if(!tpv||G.paused||document.pointerLockElement!==R.domElement||e.ctrlKey)return;
 e.preventDefault();
 S.chase=zoom(S.chase,e.deltaY);
 clearTimeout(zoomSave);zoomSave=setTimeout(()=>L.set('pl_set',S),300);
},{passive:false});

// Bindings and replay controls take precedence over gameplay shortcuts.
addEventListener('keydown',e=>{
 if(viewer){
  if(e.code==='Escape')findUI('exitReplay').click();
  return;
 }
 if(captureBinding(e))return;
 if(!G.paused&&G.started&&!G.done&&e.code===B.sprint&&!e.repeat&&!S.holdSprint){
 e.preventDefault();
 if(!G.online&&G.rules?.sprintAllowed===false)toast('Sprint disabled for this run');
 else toast(sprintControl.press(!!keys[B.f])?'Sprint on':'Sprint off');
}
 if(G.online)return G.online.key(e);
 if(G.done&&retryFromResult(e))return;
 keys[e.code]=true;
 if(e.code==='Escape'&&G.started&&!G.paused&&!G.done){pause();return}
 if(G.paused)return;
 if(G.trial?.practice&&!e.repeat){
  if(e.code===B.leave)return practiceMenu();
  if(e.code===B.restart)return retryPractice();
 }
 if(G.trial&&!e.repeat&&e.code===B.leave&&['bonus','ending'].includes(G.trial.phase)){
  G.trial.leave();trialTransition(true);return
 }
 if(e.code===B.jump)e.preventDefault();
 if(e.code===B.view&&!e.repeat)setThirdPerson(!tpv);
 if(e.code===B.resp){respawn(false,true);toast(G.lesson&&G.cp?'Checkpoint restored':'Respawn')}
 if(e.code===B.mark&&!e.repeat)return practicePoint();
 if(e.code===B.restart&&!e.repeat)return quickRetry();
 if(e.code===B.use&&!e.repeat&&rt)useDevice();
});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code===B.f)sprintControl.releaseForward()});
addEventListener('keydown',e=>{if(G.online||e.repeat||e.defaultPrevented)return;if(e.code===B.dbg&&G.course&&!G.paused){S.dbg=!S.dbg;save();toast(S.dbg===false?'Practice overlay off':'Practice overlay on')}else if(e.code===B.keys){S.keys=!S.keys;save();if(G.course)toast(S.keys===false?'Keystrokes off':'Keystrokes on')}});
addEventListener('blur',()=>{sprintControl.releaseForward();for(const k in keys)keys[k]=false;builder?.cancel();G.useDown=false;G.usePressed=false});
addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==R.domElement||G.paused)return;
 G.yaw-=mouseRadians(e.movementX,S.mousePercent);
 G.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,G.pitch-mouseRadians(e.movementY,S.mousePercent)));
});
addEventListener('mousedown',e=>{
 if(G.online)return G.online.mouse(e,mouseInteracts(S.mouseUse,e.button));
 if(document.pointerLockElement!==R.domElement||G.paused||!G.started||G.done)return;
 if(rt&&mouseInteracts(S.mouseUse,e.button)&&useDevice()){e.preventDefault();return}
 if(!builder||(e.button!==0&&e.button!==2))return;
 e.preventDefault();
 builder.click(G.yaw,G.pitch,e.button===0);
 if(e.button===2)G.useDown=G.usePressed=true;
});
addEventListener('mouseup',e=>{if(e.button!==2)return;G.useDown=false;if(document.pointerLockElement===R.domElement)e.preventDefault()});
addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{if(!G.online&&!document.pointerLockElement&&!G.paused&&G.started&&!G.done)pause()});
}
