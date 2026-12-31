// Finish, split, reward and retry screens for solo play and Trials.
import {
  COURSES, G, L, PLAYTEST, PR, PRACTICE, PS,
  TICK, bestKey, courseData, findUI, fmt, medalLine, medalOf,
  practiceRows, save, stopPlay, toast, utcDay
} from './game-state.js';
import { UI, cpPads, hud, ov, sfx } from './world-renderer.js';
import { MAIN_ROUTES as MAIN } from './courses.js';
import { credit, levelInfo } from './progression.js';
import {
  ghostCount, ghostKey, ghostLimit, ghostStride, recording, replay, saveGhost,
  watchReplay
} from './ghost-race.js';
import { dailyProgress, recordRun } from './launch.js';
import { notebook, recordCup } from './run-records.js';
import { awardFinish } from './rewards.js';
import { multiplierFor } from './obstacle-run.js';

export function createResults({
  quickRetry, remixPlay, menu, lessonComplete, practiceDone, xpPanel, favorite,
  shareRun, showBoard, copyRoute, start, retryPractice, startPractice, practiceMenu
}){
// A modifier or the Obstacles countdown ended the run. Remix offers the same seed again or a new one;
// every other mode retries the same course. A menu exit is always available.
function failRun(msg){stopPlay(true);G.done=true;G.run=false;sfx('fall');if(document.pointerLockElement)document.exitPointerLock();G.paused=true;
 const remix=G.tab==='remix';
 ov.style.display='flex';ov.innerHTML=`<div class="pn"><h2>${msg}</h2><div class="sub">${G.course.name}</div>
 <p>Time: ${G.t.toFixed(2)}s · Falls: ${G.falls}</p>
 <button class="pri" data-retry id="f1">${remix?'Retry same seed':'Retry'}</button>${remix?'<button id="f2">New seed</button>':''}<button id="f3">Course select</button></div>`;
 f1.onclick=quickRetry;if(remix)f2.onclick=()=>remixPlay(true);f3.onclick=()=>menu(remix?'remix':G.tab||'campaign')}
// Layout changes keep unlocks, but the original straight spans have different times.
function splitLabel(delta){
 return delta===null?'—':delta===0?'Even':(delta>0?'+':'')+fmt(delta);
}
function splitColor(delta){return delta<0?'ahead':delta>0?'behind':''}
function checkpointSplit(){
 const row=G.splits.mark(cpPads.indexOf(PS.on)+1,G.t);
 UI.split.className=splitColor(row.delta);
 UI.split.textContent='CP '+row.number+' · '+(row.delta===null?fmt(row.time):splitLabel(row.delta)+' vs PB');
}
function finishSplits(){
 const key=bestKey(G.course),{pb,record,delta}=G.splits.finish(G.t);
 if(pb)PR.best[key]=G.t;
 if(record){
  if(G.splits.rows.length)(PR.splits??={})[key]=record;
  else if(PR.splits)delete PR.splits[key];
 }
 const rows=G.splits.rows;
 const finishRow={time:G.t,delta};
 const checkpoints=[...rows,finishRow];
 const compare=delta!=null||rows.some(r=>r.delta!=null);
 const label=r=>r===finishRow?'Finish':'CP '+r.number;
 // Split deltas are cumulative. Subtract the previous one to isolate each leg.
 let loss=0,segment='';
 const body=checkpoints.map((r,i)=>{
  const prev=checkpoints[i-1];
  if(rows.length&&r.delta!==null&&(!prev||prev.delta!==null)){
   const lost=Math.round((r.delta-(prev?.delta??0))*100);
   if(lost>loss){loss=lost;segment=(prev?label(prev):'Start')+' → '+label(r)}
  }
  const difference=compare?`<td class="${splitColor(r.delta)}">${splitLabel(r.delta)}</td>`:'';
  return `<tr><th scope="row">${label(r)}</th><td>${fmt(r.time)}</td>${difference}</tr>`;
 }).join('');
 const note=loss?`<p class="legLoss">Most time lost <b>${segment}</b> <span class="behind">+${fmt(loss/100)}</span></p>`:'';
 const html=rows.length?`<section class="runSplits">${note}<table class="splitTable"><thead><tr><th>Split</th><th>Time</th>${compare?'<th>vs PB</th>':''}</tr></thead><tbody>${body}</tbody></table></section>`:'';
 return {pb,html};
}
function runXP(previous,pb){
 const c=G.course,mode=G.tab;
 if(PLAYTEST||G.manual||mode==='campaign'&&!MAIN.includes(c)&&!PRACTICE.includes(c))return {amount:0};
 const medal=G.t<=c.medals[2]?3:G.t<=c.medals[1]?2:G.t<=c.medals[0]?1:0;
 // Modifier changes keep their own PB, but share one seed's repeat history.
 const key=mode==='remix'&&c.remix?.seed?(c.remix.mixed?'mixed:':'classic:')+c.remix.difficulty+':'+c.remix.seed:mode+':'+bestKey(c);
 const run={mode,key,id:c.id,seed:c.remix?.seed,placed:G.placed,difficulty:c.remix?.difficulty||c.difficulty,
  first:previous===undefined,pb,clean:!G.falls,medal,mixed:c.remix?.mixed,
  day:c.remix?.day===utcDay()?c.remix.day:null};
 return {...credit(PR.progress,run),run};
}
function finishHeader(c,time,previous,falls,count=0,milestone='',amount=0){
 const tier=time<=c.medals[2]?3:time<=c.medals[1]?2:time<=c.medals[0]?1:0;
 const color=['#91e5c5','#f4a673','#d3e5f1','#ffcf57'][tier];
 const delta=previous===undefined?null:Math.round((time-previous)*100);
 const status=delta===null?'First clear':delta===0?'Matched personal best':delta<0?'New personal best':'Behind personal best';
 const difference=delta?`<b class="${delta<0?'ahead':'behind'}">${delta<0?'−':'+'}${(Math.abs(delta)/100).toFixed(2)}s</b>`:'';
 const title=String(c.name).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const icon=milestone&&!tier?`<svg viewBox="0 0 16 16" width="52" height="52" fill="var(--metal)" aria-hidden="true"><path d="M2 1h2v1h6v2h5v7H9V9H4v6H2z"/></svg>`:
 `<svg viewBox="0 0 32 36" width="64" height="72" aria-hidden="true" shape-rendering="crispEdges">
 <path fill="#41b798" d="M1 0h10l10 15H11z"/><path fill="#9df2d2" d="M21 0h10L21 15H11z"/>
 <path fill="var(--metal)" d="M10 10h12v2h4v4h2v14h-3v3h-4v2H11v-2H7v-3H4V16h2v-4h4z"/>
 <path fill="#100e1844" d="M4 26h3v3h4v2h10v-2h4v-3h3v4h-3v3h-4v2H11v-2H7v-3H4z"/>
 <path fill="#fff9" d="M10 12h9v2h-9v3H8v4H6v-5h2v-2h2z"/>
 <path fill="#362510" d="M15 15h2v4h5v3h-2v2h-2v4l-2-2-2 2v-4h-2v-2h-2v-3h5z"/>
 </svg>`;
 const head=`<h2>${title}</h2>
 <div class="award" style="--metal:${color}">${icon}<div><strong>${time.toFixed(2)}s</strong><span>${['Course complete','Bronze','Silver','Gold'][tier]}</span></div></div>`;
 const summary=`<div class="runSummary">${falls?falls+(falls===1?' fall':' falls'):'Clean run · Zero falls'}${count?' · '+count+(count===1?' checkpoint':' checkpoints'):''}</div>`;

 const comparison=`<div class="runComparison">${status} ${difference}${delta!==null?` <span>· Previous best ${previous.toFixed(2)}s</span>`:''}</div>`;
 if(!milestone)return head+medalGoals(c,time,tier)+comparison+summary;
 return `<div class="firstBanner">${milestone}</div>${head}
 <div class="firstRecord">Personal best recorded ${difference}${amount?`<b class="firstXP">+${amount} XP</b>`:''}</div>
 ${summary}`;
}
function medalGoals(c,time,tier=c.medals.filter(goal=>time<=goal).length){
 const medals=['Bronze','Silver','Gold'];
 const gap=tier<3?Math.max(.01,Math.ceil((time-c.medals[tier])*100-1e-7)/100):0;
 const target=tier<3?`Cut ${gap.toFixed(2)}s for ${medals[tier]}`:'All medals earned';
 const ladder=c.medals.map((goal,i)=>`<li class="${i<tier?'earnedTier':i===tier?'nextTier':''}"><b>${i<tier?'✓ ':''}${medals[i]}</b> ${goal.toFixed(2)}s</li>`).join('');
 return `<ol class="medalLadder" aria-label="Medal targets">${ladder}</ol><div class="nextGoal">${target}</div>`;
}
function campaignMilestone(c,time,main,profile){
 if(!main.includes(c))return '';
 if(time<=c.medals[0]&&!main.some(p=>profile.best[p.id]<=p.medals[0]))return 'First Campaign medal';
 return !profile.done[c.id]&&profile.best[c.id]===undefined?'First clear':'';
}
function finish(){
 if(G.done)return;
 if(G.lesson)return lessonComplete();
 if(G.manual)return practiceDone();
 G.stopPlay?.();
 const ghostResult=saveGhost();
 G.done=true;G.run=false;const c=G.course,t=G.t,b=PR.best[bestKey(c)];
 const milestone=!PLAYTEST&&!G.friend&&G.tab==='campaign'?campaignMilestone(c,t,MAIN,PR):'';
 const {pb,html}=finishSplits();
 const day=c.remix?.day,boardKey=document.documentElement?.hasAttribute('data-static-pages')?null:
  MAIN.includes(c)?c.boardId||c.id:day===utcDay()?'daily-'+day:null;
 const xp=runXP(b,pb);
 recordRun(PR,{mode:G.tab,day,time:t,clean:!G.falls,gold:t<=c.medals[2],nightmare:c.remix?.difficulty==='Nightmare'});
 PR.done[c.id]=true;
 if(!PLAYTEST && MAIN.includes(c)){
  recordCup(notebook(PR),MAIN,c,t);
  if(!G.falls&&t<=c.medals[2])PR.book.perfect=(PR.book.perfect||0)+1;
 }
 if(G.tab==='campaign'&&!G.falls){PR.clean??={};PR.clean[c.id]=true}
 if(xp.before)awardFinish(PR,xp.run,xp,MAIN,PRACTICE,utcDay());
 const gold=t<=c.medals[2],improved=pb&&b!==undefined,firstGold=improved&&gold&&b>c.medals[2];
 sfx(improved?'record':gold?'gold':'win');
 if(firstGold)sfx('gold',.68,1,.42);
 if(xp.before&&levelInfo(PR.progress).level>xp.before)sfx('level',.86,1,firstGold ? .96 : .53);
 save();
 const mult=c.mode==='obstacles'?`<div class="runBonus">Multiplier ${multiplierFor(t,c.par).toFixed(1)}×</div>`:'';
 if(document.pointerLockElement)document.exitPointerLock();G.paused=true;
 const list=G.list||COURSES,nxt=G.idx+1<(list===COURSES?MAIN.length:list.length);
 const retry=`<button${milestone&&nxt?'':' class="pri"'} id="b1" data-retry>${c.remix?'Retry same seed':'Retry'}</button>`;
 const advance=milestone&&nxt?`<button class="pri" id="b2">Play ${list[G.idx+1].name}</button>`:'';
 ov.style.display='flex';ov.innerHTML=`<div class="pn result recap${milestone?' firstRecap':''}" data-celebrate="${pb}">
 ${day?`<div class="dailyClear">Daily challenge · ${dailyProgress(PR.daily,day).streak}-day streak</div>`:''}
 ${finishHeader(c,t,b,G.falls,G.splits?.rows.length,milestone,xp.amount)}${mult}
 <nav class="resultActions" aria-label="Course actions">${advance}${retry}${advance?'':nxt?'<button id="b2">Next course</button>':G.tab==='remix'?'<button id="b2">New seed</button>':''}<button id="b3">Course select</button></nav>
 ${milestone?`<details class="clearDetails"><summary>Run details &amp; sharing</summary>
 ${medalGoals(c,t)}`:''}
 ${html}${xpPanel(xp)}
 ${ghostResult?`<div class="ghostNote">${ghostResult}</div>`:''}
 <div class="resultLinks"><button id="copyScore">Copy result</button>${replay?'<button id="viewReplay">Watch best ghost</button>':''}${boardKey?'<button id="postTime">Verified times</button>':''}${c.remix?'<button id="shareFinish">Copy course link</button>':''}</div>${milestone?'</details>':''}</div>`;
 const links=ov.querySelector('.resultLinks');
 findUI('copyScore').onclick=async()=>{
  const link=c.remix?'\n'+location.origin+location.pathname+'?'+G.runRef:'';
  const text=[ 'Parkour Lab',c.name,fmt(t),medalOf(c,t),G.falls+' falls'].join(' / ')+link;
  (await import('./run-book.js')).copyText(text,toast);
 };
 if(G.runRef){
  const star=document.createElement('button');links.append(star);
  star.textContent=PR.book.stars.includes(G.runRef)?'★ Saved':'☆ Favorite';
  star.onclick=()=>favorite(G.runRef,star);
 }
 if(G.runRef&&ghostKey&&ghostCount>=2&&ghostCount<=ghostLimit&&Math.round(t/TICK)===ghostCount-1){
  const button=document.createElement('button');links.prepend(button);
  button.textContent='Share ghost';
  button.onclick=()=>shareRun(button,G.runRef,{key:ghostKey,time:t,frames:recording.slice(0,ghostCount*ghostStride)});
 }
 if(replay&&!G.friend&&COURSES.includes(c)){
  const run=replay,button=document.createElement('button');links.append(button);
  button.textContent='Export best ghost';
  button.onclick=async()=>{(await import('./run-book.js')).downloadGhost(c,run)};
 }
 if(replay){const view=findUI('viewReplay');if(G.friend)view.textContent='Watch friend ghost';view.onclick=watchReplay}
 if(boardKey)findUI('postTime').onclick=()=>showBoard(boardKey,Math.round(t/TICK));
 if(c.remix)findUI('shareFinish').onclick=copyRoute;
 b1.onclick=quickRetry;if(nxt)b2.onclick=()=>start(G.idx+1);else if(G.tab==='remix')b2.onclick=()=>remixPlay(true);b3.onclick=()=>menu(G.tab||'campaign')}
// ---------- UI ----------
function practiceResult(r){
 stopPlay(true);
 G.done=G.paused=true;G.run=false;hud.style.display='none';
 if(document.pointerLockElement)document.exitPointerLock();
 sfx('win');ov.style.display='flex';
 ov.innerHTML=`<div class="pn result"><small>PRACTICE COMPLETE · ${r.label||practiceRows[r.leg].label}</small>
 <h2>${r.name||courseData.names[r.cp]}</h2><p>${G.falls===0?'Clean run':G.falls+' fall'+(G.falls===1?'':'s')}</p>
 <button class="pri" data-retry id="retryDrill">Try again</button>${r.next?'<button id="nextDrill">Next challenge</button>':''}<button id="pickDrill">Choose challenge</button></div>`;
 ov.querySelector('#retryDrill').onclick=retryPractice;
 if(r.next)ov.querySelector('#nextDrill').onclick=()=>startPractice(r.next);
 ov.querySelector('#pickDrill').onclick=practiceMenu;
}
function trialResult(){
 if(G.done)return;
 if(G.trial.millrace){
  const r=G.trial;
  stopPlay(true);G.done=G.paused=true;G.run=false;hud.style.display='none';
  if(document.pointerLockElement)document.exitPointerLock();
  if(r.remaining)sfx('win');
  ov.style.display='flex';
  ov.innerHTML=`<div class="pn result"><small>CLOUDCATCHER · PROTOTYPE</small>
   <h2>${r.remaining?r.ending.name+' ending complete':'Time up'}</h2>
   <p>${r.points} × ${r.multiplier} = <strong>${r.score} points</strong></p>
   <p>${G.t.toFixed(2)}s · ${G.falls} ${G.falls===1?'fall':'falls'}</p>
   <p>${medalLine(r)}</p>
   <p>${r.medals[3]===r.mainCount/3?'':"Look for the gold route at each junction before taking the main path. "}Prototype runs grant no XP or Trials records.</p>
   <button class="pri" data-retry>Retry Cloudcatcher</button><button id="backTrials">Trials menu</button></div>`;
  ov.querySelector('[data-retry]').onclick=quickRetry;
  ov.querySelector('#backTrials').onclick=()=>menu('trials');
  return;
 }
 if(G.trial.practice)return practiceResult(G.trial);
 G.stopPlay?.();
 const r=G.trial,best=L.get('pl_mcc28',{}).score,record=best===undefined||r.score>best;
 const run={mode:'trials',score:r.score,medals:r.medals,multiplier:r.multiplier,
  first:!best&&r.multiplier>1,pb:!!best&&record,clean:r.multiplier>1&&!G.falls};
 const xp=credit(PR.progress,run);
 if(PR.rewards)awardFinish(PR,run,xp,MAIN,PRACTICE,utcDay());
 if(record)L.set('pl_mcc28',{score:r.score});
 PR.modes??={};PR.modes.trials=(PR.modes.trials||0)+1;save();
 G.done=true;G.paused=true;G.run=false;hud.style.display='none';
 if(document.pointerLockElement)document.exitPointerLock();
 sfx(r.multiplier===1?'fall':record?'record':'win');
 if(xp.before&&levelInfo(PR.progress).level>xp.before)sfx('level',.86,1,.53);
 ov.style.display='flex';
 ov.innerHTML=`<div class="pn result" data-celebrate="${record}"><small>PARKOUR TRIALS &nbsp; / &nbsp; ${r.multiplier===1?'TIME UP':G.course.name.toUpperCase()+' FINISH'}</small>
 <h2>${r.score} / 90</h2><strong class="award">${best===undefined?'First score':r.score===best?'Matched personal best':record?'New personal best · +'+(r.score-best)+' pts':(best-r.score)+' pts behind best'}</strong>
 <nav class="resultActions" aria-label="Trials actions"><button class="pri" data-retry>Run again</button><button>Trials menu</button></nav>
 ${xpPanel(xp)}
 <p>${medalLine(r)}</p><p>${r.points} points × ${r.multiplier} &nbsp; · &nbsp; ${G.falls} falls</p></div>`;
 const [again,back]=ov.querySelectorAll('button');again.onclick=()=>start(0);back.onclick=()=>menu('trials');
}

return { trialResult, checkpointSplit, finish, failRun };
}
