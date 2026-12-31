// Cached HUD elements and progress calculations for the active run.
import {
  B, G, PR, PS, S, TICK, courseData,
  courseGoal, findUI, fmt, keys, kn, medalLine, medalNames, practiceRows
} from './game-state.js';
import {
  UI, circuit, cpTotal, hud, landingMarker, routeA, routeDen,
  routeDx, routeDz, rt
} from './world-renderer.js';
import { MODIFIERS, MODIFIER_IDS } from './remix-rules.js';
import { LIBRARY_COURSES } from './courses.js';
import { replay } from './ghost-race.js';

const hudSchedule={timer:0,info:0,keys:0};
function progress(p){
 // Distance to the goal reverses on switchbacks. Count landings instead.
 const finish=G.course?.finishStep||G.course?.shortcut?.finish;
 if(finish)return Math.round(100*G.routeStep/finish);
 if(!routeA)return 0;return Math.max(0,Math.min(100,Math.round(((p.x-routeA.x)*routeDx+(p.z-routeA.z)*routeDz)/routeDen*100)))}
const rhythmHints={
 '2':'Switch lanes as the beams trade places.',
 '41':'Aim for the next strip of tiles.',
 '52':'Track the pink pad across the gap.',
 '62':'Leave the outlined pane before it turns.',
 '81':'Jump on the swap between grass and wood.',
 '91':'Jump over the orange rows as they approach.',
 e2h:'Wait for the outer panes to open.'
};
function rhythmHud(id){
 const signal=circuit.signal;
 if(!signal||!rhythmHints[id])return '';
 const {action,ticks,period}=signal,wall=id==='e2h',wave=id==='91';
 const tone=action==='Closes'?'#ff8067':action==='Opens'||action==='Returns'?'#64f5ff':ticks<=10?'#ff9060':'#ffcf70';
 const legend=wall?(action==='Closes'?'Red ticks mark closing lanes':'Wait for the gold bars to clear'):
  wave?'Orange rows drop first':'Gold leaves · Cyan dashes show the next landing';
 const label=G.run?action+' in '+(ticks*TICK).toFixed(2)+'s':'Move to start';
 return `<div class="rhythm" style="--beat:${tone}"><b>${label}</b><span><i style="width:${Math.round(ticks/period*100)}%"></i></span>
 <small>${G.run?legend:G.trial?.millrace&&id==='81'?'Jump from the fixed caps when the teeth swap.':rhythmHints[id]}</small></div>`;
}
// Cache HUD nodes once. Only update a value when its displayed precision changes.
const runUI={};
for(const id of ['trialMotion','runName','bestTime','pace','paceTrack','paceFill','limit','runRules','checkCount','routePct','routeFill','velocity','fallCount','ghostPace'])
 runUI[id]=document.getElementById(id);
function hudText(el,value){
 if(el.textContent!==value)el.textContent=value;
}
function hudMarkup(el,value){
 if(el._html!==value){el._html=value;el.innerHTML=value}
}
let lastBudget=-1,medalTarget=null,lastHint='',hintUntil=0,lastProgress=-1,lastFalls=0;
function setupHud(c,key){
 hud.classList.toggle('minimal',!!S.minimalHud);
 hud.classList.toggle('obstacle',!!G.obs);
 hud.classList.toggle('limited',G.rules.lives<Infinity);
 hud.classList.toggle('trial',!!G.trial);
 hudText(runUI.runName,G.trial?'':c.remix?.day?'Daily challenge · '+c.remix.day:c.name);
 const best=PR.best[key];
 hudText(runUI.bestTime,G.trial||best===undefined?'':'PB '+fmt(best));
 const mods=c.remix?MODIFIER_IDS.filter(k=>c.remix.mods[k]).map(k=>MODIFIERS[k].label).join(' · '):'';
 hudText(runUI.runRules,mods);
 medalTarget=null;
 if(!G.lesson&&!G.trial&&G.tab==='campaign'&&c.medals&&!LIBRARY_COURSES.includes(c)){
  const i=c.medals.findIndex(t=>(best??Infinity)>t);
  if(i>=0)medalTarget={name:['Bronze','Silver','Gold'][i],time:c.medals[i]};
 }
 // After gold, race the PB. Generated courses use the same clock for repeat runs.
 if(!medalTarget&&!G.lesson&&!G.trial&&!G.obs&&!G.manual&&best>0&&(c.remix||G.tab==='campaign'&&c.medals&&!LIBRARY_COURSES.includes(c))){
  medalTarget={name:'Beat PB',time:best};
  hudText(runUI.bestTime,'');
 }
 lastBudget=-1;
 runUI.paceTrack.hidden=true;
 runUI.pace.style.color='';
 lastHint='';hintUntil=0;lastProgress=-1;lastFalls=G.falls;
 hudSchedule.info=hudSchedule.timer=hudSchedule.keys=-Infinity;
}
function updateRunHud(c,p){
 if(G.trial){
  const [title,score]=trialHud(G.trial);
  hudMarkup(UI.info,title+rhythmHud(G.trial.cp));
  hudMarkup(UI.right,score);
  hudText(runUI.trialMotion,G.trial.practice||S.minimalHud?'':G.falls+' falls · '+(G.speed||0).toFixed(1)+' b/s');
  return;
 }
 const rules=G.rules;
 const reached=G.lesson?(G.rp.checkpoint||0):G.splits.rows.length;
 hudText(runUI.checkCount,rules.checkpointsActive?'CP '+reached+'/'+cpTotal:'CP off');
 hudText(runUI.limit,rules.timeLimit<Infinity?'Time left '+Math.max(0,rules.timeLimit-G.t).toFixed(1)+'s':'');
 const pct=Math.min(100,Math.max(0,progress(p)));
 if(pct!==lastProgress){
  lastProgress=pct;
  hudText(runUI.routePct,pct+'%');
  runUI.routeFill.style.transform='scaleX('+pct/100+')';
 }
 if(!S.minimalHud||rules.lives<Infinity)hudText(runUI.fallCount,rules.lives<Infinity?'Falls '+G.falls+'/'+rules.lives:G.falls+(G.falls===1?' fall':' falls'));
 if(S.minimalHud)return;
 const falls=G.falls;
 const coaching=G.coach&&S.coaching!==false&&!G.manual&&!G.online;
 hudText(runUI.velocity,(PS.sprint?'Sprint ':keys[B.sneak]?'Sneak ':'')+(G.speed||0).toFixed(1)+' b/s');
 hudText(runUI.ghostPace,G.friend&&!G.manual?'Friend '+fmt(G.friend.time):replay&&S.ghost!==false?'Ghost '+fmt(replay.time):'');
 let pace='';
 if(medalTarget){
  const left=medalTarget.time-G.t;
  const reassure=coaching&&medalTarget.name==='Bronze'&&left<0;
  const budget=S.medalPace===false||reassure?-1:Math.max(0,Math.min(100,Math.ceil(100*left/medalTarget.time)));
  if(budget!==lastBudget){
   lastBudget=budget;
   runUI.paceTrack.hidden=budget<0;
   if(budget>=0)runUI.paceFill.style.transform='scaleX('+budget/100+')';
   runUI.pace.style.color=budget<0?'':budget===0?'#ffac94':budget<=20?'#ffce68':'#abead3';
  }
  pace=medalTarget.name+' · '+fmt(medalTarget.time);
  if(reassure)pace='Keep going · Your finish still counts';
  else if(S.medalPace!==false&&G.t>0)pace+='  /  '+Math.abs(left).toFixed(1)+(left>=0?'s left':'s over');
 }else if(G.lesson)pace=G.t<60?'Goal  /  60s':'Keep going · No time limit';
 else if(!G.obs)pace=courseGoal(c,G.tab,falls);
 hudText(runUI.pace,pace);
 const safePier=coaching&&c.id==='route-quay-v2'&&!G.onCut&&(G.routeStep===2||G.routeStep===3);
 const hint=G.obs?courseGoal(c,G.tab,falls):(coaching&&G.coach.tip)||
  (safePier?'Turn right and follow the wide pier.':G.onCut?G.guide?.cut:G.guide?.[G.routeStep])||c.objective||c.drill?.objective||'';
 if(lastHint!==hint||coaching&&falls!==lastFalls){lastHint=hint;hintUntil=G.t+7;lastFalls=falls}
 if(G.obs)hudMarkup(UI.info,hint);
 else{
  const text=G.t<hintUntil?hint:'';
  if(UI.info._html!==null){UI.info._html=null;UI.info.textContent=''}
  hudText(UI.info,text);
 }
}

function trialHud(r){
 if(r.practice)return [`<b>Practice · ${r.label||practiceRows[r.leg].label}</b><br>${r.title||courseData.names[r.cp]}`,
  `Falls · ${G.falls}<br><kbd>${kn(B.resp)}</kbd> Retry · <kbd>${kn(B.leave)}</kbd> Choose challenge`];
 if(r.millrace){
  const action=r.phase==='bonus'?'Bank medals and return':r.phase==='ending'?'Switch ending':'';
  const exit=action?'<br><kbd>'+kn(B.leave)+'</kbd> '+action:'';
  const score=r.ending?r.points+' × '+r.ending.factor+' = '+r.points*r.ending.factor+' pts':r.points+' / '+r.maxPoints+' pts';
  return ['<b>'+r.zone+' · '+(r.phase==='bonus'?medalNames[r.cp%20]:'Cloudcatcher')+'</b><br>'+r.title+exit,
   '<b>'+score+'</b> · '+r.medals[0]+' / '+r.mainCount+' main<br>'+medalLine(r)];
 }
 const bonus=r.phase==='bonus',ending=r.phase==='ending';
 const title=courseData.names[r.cp]||({start:'Reach the first junction',fork:'Main ahead · Bonus right',approach:'Approach the final junction',pick:'Easy left · Medium ahead · Hard right'})[r.phase];
 const exit=bonus||ending?`<br><kbd>${kn(B.leave)}</kbd> ${bonus?'Return to junction':'Switch ending'}`:'';
 return [`<b>Parkour Trials · ${G.course.name}${bonus?' / Bonus':''}</b><br>${title||'Finish'}${exit}`,
  `<b style="color:var(--ac)">${r.points} pts</b> · ${r.medals[0]} / 15 main<br>${medalLine(r)}`];
}

function markGround(){
 const hit=PS.ground?null:rt.world.raycast([PS.x,PS.y+.01,PS.z],[0,-1,0],5);
 landingMarker.visible=!!hit;
 if(hit)landingMarker.position.set(PS.x,hit.point[1]+.012,PS.z);
}
let fpsStart=null,framesSeen=0;
function measureFrames(now){
 if(fpsStart===null){fpsStart=now;return}
 framesSeen++;
 if(now-fpsStart<1000)return;
 findUI('fps').textContent=Math.round(framesSeen*1000/(now-fpsStart))+' FPS';
 fpsStart=now;framesSeen=0;
}

function resetFPS(){
 if(fpsStart===null)return;
 fpsStart=null;framesSeen=0;
 findUI('fps').textContent='';
}

export {
  hudSchedule, hudText, markGround, measureFrames, resetFPS, setupHud, updateRunHud
};
