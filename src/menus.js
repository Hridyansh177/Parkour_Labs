// Menu navigation and settings. Gameplay actions are wired once at startup.
import { resetClock } from './render-loop.js';
import {
  B, CHAPTERS, COURSES, CUSTOM, DEV, DEV_COURSES, G,
  L, OBSTACLE_COURSES, PLAYTEST, PR, PRACTICE, PS, QS,
  REMIX, S, TICK, bestKey, byId, classicThemes, consumeRecovery,
  courseData, courseGoal, createPractice, findUI, fmt, generateRemix, kn,
  listFor, medalNames, medalOf, mixedId, mixedScenery, modeImports, mouseChoices,
  obstacleLayout, obstacleThemes, openLobby, practiceRows, remixId, resetBindings, resetProgress,
  resetTiming, save, sprintControl, stopPlay, themeForSeed, toast, trials,
  utcDay
} from './game-state.js';
import { MODIFIERS, MODIFIER_IDS, RANKS, randomSeed } from './remix-rules.js';
import {
  R, UI, armJoint, builder, cameraMotion, circuit, geo,
  heldWool, hud, landingMarker, landscapeFor, load, lowGraphics, ov,
  reducedMotion, rt, runner, runnerMotion, scene, setThirdPerson, sfx,
  tpv, trailView, updateDetail, woolMesh, woolOutline
} from './world-renderer.js';
import { courseKey, notebook } from './run-records.js';
import { FIRE_ESCAPE, MAIN_ROUTES as MAIN, ROOFTOP, buildCourse } from './courses.js';
import { clearGhosts, stopGhost } from './ghost-race.js';
import { catalog as rewardCatalog, collection, equip, initRewards, titleOf } from './rewards.js';
import { backup, daily, readRoute, restore, routeQuery, saveKeys } from './launch.js';
import { VERSION as boardVersion } from './verified-run.js';
import { createProgress, levelInfo, prestige } from './progression.js';
import { missionBoard } from './missions.js';
import { playTime, recordRows, summary, validName } from './profile.js';
import { available, choose, equipped, items, slots } from './cosmetics.js';
import { portrait } from './runner-designs.js';
import { introCourse, offerIntro, pierHint } from './intro-course.js';

export function createMenus({ beginCourse, respawn, resume, syncRetryKey, quickRetry }){
let closeLobby,bindCap=null;
let ACTIVE=PLAYTEST?CUSTOM:COURSES;
let RX=L.get('pl_remix',{seed:randomSeed(),difficulty:'Intermediate',mods:{},mirror:true,slabs:true,jitter:true});RX.mods=RX.mods||{};
const saveRX=()=>L.set('pl_remix',RX);
function myRuns(tab){
 const panel=ov.firstElementChild;
 import('./run-book.js').then(({openBook})=>{
  if(!panel?.isConnected||!G.paused)return;
  notebook(PR);
  openBook({ov,challengeGhost,main:MAIN,courses:COURSES,profile:PR,tab,save,toast,tutorial,backup:downloadSave,restore:importSave,
   back:()=>menu(MENU_TAB),play(c,r,friend){
    if(r){
     const launch=()=>{RX=r;saveRX();MENU_TAB='remix';remixPlay(false)};
     if(!requestMode('remix',launch))launch();
    }else{
     ACTIVE=COURSES;MENU_TAB='campaign';G.friend=friend;
     start(COURSES.indexOf(c));
    }
   }});
 }).catch(()=>toast('Could not open My runs. Refresh and try again.'));
}
function favorite(ref,button){
 const book=notebook(PR),on=book.stars.includes(ref);
 if(!on&&book.stars.length>=60)return toast('Remove a favorite first');
 book.stars=on?book.stars.filter(x=>x!==ref):[ref,...book.stars];
 button.textContent=on?'☆ Favorite':'★ Saved';save();
}
function start(i){
 if(ACTIVE===COURSES)chapterIndex=null;
 beginCourse(ACTIVE[i],{list:ACTIVE,idx:i})}
let MENU_TAB='campaign';
const TABS=[['campaign','Campaign'],['trials','Parkour Trials'],['remix','Remix'],['obstacles','Obstacles'],['custom','My courses']];
const tabBar=()=>`<div class="tabs">${TABS.map(([k,n])=>`<button class="${MENU_TAB===k?'on':''}" data-tab="${k}">${n}</button>`).join('')}<button data-tab="multiplayer">Multiplayer</button><a href="editor.html">Course Builder ↗</a></div>`;
const TAB_SUB={trials:'15 mandatory challenges · 15 optional medals · 3 endings',campaign:'Five chapters · Take the main route or pick any course to practise.',remix:'Endless seeded courses remixed from the hand-made ones · same seed, same course · optional rule modifiers',obstacles:'Build your own path with unlimited wool · reach the gold pad before the countdown ends',custom:'Courses you built and published in the Course Builder'};
const menuCredit=`<footer class="credit">Made with
 <svg role="img" aria-label="love" width="22" height="20" viewBox="0 0 11 10" shape-rendering="crispEdges">
  <path fill="#270f19" d="M1 0h4v1h1V0h4v1h1v4h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V1h1Z"/>
  <path fill="#c32543" d="M1 1h3v1h3V1h3v4H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1Z"/>
  <path fill="#ff5160" d="M1 1h3v1h3V1h2v3H8v1H7v1H6v1H4V6H3V5H2V4H1Z"/>
  <path fill="#ffe3dc" d="M2 2h2v1H3v1H2Z"/>
 </svg> by <a href="https://github.com/Hridyansh177" target="_blank" rel="noopener noreferrer">Hridyansh Sethi</a></footer>`;
function mast(tab){
 return `<header class="mast"><h1><img class="mark" src="icon.svg" alt="">PARKOUR <span>LAB</span></h1>${tabBar()}</header>${tab==='campaign'?'':'<div class="sub">'+TAB_SUB[tab]+'</div>'}`
}
// Opening stretch, projected from the same solids used in play.
function routePreview(c){
 const theme=landscapeFor(c);
 const solids=buildCourse(c).solids,plats=solids.filter(s=>s.kind==='platform').slice(0,6);
 const blocks=solids.filter(s=>s.id==='cut'||plats.includes(s)||s.kind!=='platform'&&plats.some(p=>Math.hypot(s.x-p.x,s.z-p.z)<4));
 const colors={ice:'#c3f3ff',slime:'#b4eb60',cp:'#35e0e8',finish:'#ffdb57',start:'#a2e457'};
 if(theme){colors.n='#'+theme[3];colors.wall='#'+theme[4]}
 const project=(x,y,z)=>[(x-z)*10,(x+z)*4-y*11];
 const faces=blocks.sort((a,b)=>a.x+a.z-b.x-b.z||a.y-b.y).map(s=>{
  const l=s.x-s.w/2,r=s.x+s.w/2,f=s.z+s.d/2,b=s.z-s.d/2,y=s.y,t=y-(s.th||1);
  return [project(l,y,b),project(r,y,b),project(r,y,f),project(l,y,f),project(l,t,f),project(r,t,f),project(r,t,b),s.id==='cut'?'#ff852e':colors[s.surface]||colors[s.t]||(s===plats[0]?'#fbce55':s.kind==='platform'?'#e8efcd':'#e39365')];
 });
 const pts=faces.flatMap(f=>f.slice(0,7)),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
 const scale=Math.min(510/(Math.max(...xs)-x),205/(Math.max(...ys)-y));
 return `<svg aria-hidden="true" viewBox="0 0 560 250">
 <path fill="#ffda84" d="M400 15h48v8h12v12h8v48h-8v12h-12v8h-48v-8h-12V83h-8V35h8V23h12z"/>
 <path fill="#edf4d9" opacity=".7" d="M32 52h32V40h24V28h36v12h23v12h32v8H32zM416 74h56V61h47v13h32v8H416z"/>
 <path fill="#7eb9a5" d="M0 210h54v-30h32v-20h36v20h47v25h90v-35h63v-16h32v-20h40v22h30v30h45v-50h42v-25h49v139H0z"/>
 <path fill="#4f9080" d="M0 236h48v-24h32v-13h32v22h86v17h100v-11h55v-21h47v-28h35v22h48v17h42v-50h35v83H0z"/>
 <g transform="translate(25 22) scale(${scale}) translate(${-x} ${-y})" stroke="#243e36" stroke-width=".85" stroke-linejoin="round">
 ${faces.map(([a,b,c,d,e,f,g,color])=>`<polygon fill="#425c50" points="${d} ${c} ${f} ${e}"/><polygon fill="#263e39" points="${b} ${c} ${f} ${g}"/><polygon fill="${color}" points="${a} ${b} ${c} ${d}"/>`).join('')}</g></svg>`
}
let chapterIndex=null;
function featured(c){
 const i=COURSES.indexOf(c);
 return `<div class="brief"><small>${c.difficulty} &nbsp; / &nbsp; ~${c.est}</small><h2 class="${c.name.length>14?'long':''}">${c.name}</h2>
 <p>${c.objective||c.drill?.objective||courseGoal(c,'campaign')}</p>
 <button class="pri" data-i="${i}" aria-label="Play ${c.name}">${PR.done[c.id]?'Replay':'Play'} &nbsp; ▶</button></div><div class="vista">${routePreview(c)}</div>`
}
function campaignGrid(){
 const done=id=>PR.done[id],next=MAIN.findIndex(c=>!done(c.id));
 const current=chapterIndex??(next<0?0:Math.floor(next/4));
 const [,ids,extra]=CHAPTERS[current],first=ids.find(id=>!done(id))||ids[0];
 const rows=list=>list.map(id=>{
  const c=byId.get(id),i=COURSES.indexOf(c),best=PR.best[id];
  return `<button class="line" data-i="${i}"><span>${done(id)?'✓':i<MAIN.length?String(i+1).padStart(2,'0'):'+'}</span><b>${c.name}</b><small>${best===undefined?c.difficulty:fmt(best)+' '+medalOf(c,best)}</small><span>▶</span></button>`
 }).join('');
 return `${DEV?`<div class="filters"><b>Compare routes</b>
 <button class="pri" data-i="${COURSES.indexOf(ROOFTOP)}">Play Rooftop Escape</button>
 <button data-i="${COURSES.indexOf(FIRE_ESCAPE)}">Play Fire Escape</button>
 <small>Rooftop best · ${fmt(PR.best[ROOFTOP.id])}</small></div>`:''}
 <section id="feature">${featured(byId.get(first))}</section>
 <div class="chooser"><nav aria-label="Chapters">${CHAPTERS.map(([name,main],i)=>`<button data-ch="${i}" aria-pressed="${i===current}">${name}<small>${main.filter(done).length}/${main.length}</small></button>`).join('')}</nav>
 <div>${rows(ids)}<details><summary>Extra practice · ${extra.filter(done).length}/${extra.length}</summary>${rows(extra)}</details></div></div>`+
 (DEV?courseGrid(DEV_COURSES,MAIN.length+PRACTICE.length):'')
}
function biomeIcon(c){
 const [,,base,top,side,trim]=obstacleThemes[c.id].palette;
 return `<svg aria-hidden="true" width="54" height="54" viewBox="0 0 48 48" style="display:block;margin:5px 0">
 <path fill="#${side}" d="M2 13 24 2 46 13V34L24 45 2 34Z"/>
 <path fill="#${top}" d="M2 13 24 2 46 13 24 24Z"/>
 <path fill="#${top}" d="M2 13 24 24 46 13V18L24 29 2 18Z"/>
 <path fill="#${trim}" d="M6 22l5 2.5v4L6 26zm8 9 4 2v4l-4-2zM29 30l8-4v4l-8 4z"/>
 <path fill="#${base}" opacity=".3" d="M2 30l22 11 22-11v4L24 45 2 34Z"/>
 <path fill="#100f1e" opacity=".29" d="M24 24 46 13V34L24 45Z"/></svg>`;
}
function courseGrid(courses,offset=0){
 if(!courses.length)return '<div class="sub">No courses yet. Open the Course Builder, build one, and press Publish.</div>';
 const cleared=c=>c.mode==='obstacles'?PR.best[bestKey(c)]!==undefined:PR.done[c.id];
 const count=courses.filter(cleared).length;
 let next=true;
 return `<div class="track">${count} / ${courses.length} CLEARED <progress aria-label="Courses cleared" value="${count}" max="${courses.length}"></progress></div><div class="cards">`+courses.map((c,i)=>{
  const done=cleared(c),locked=!done&&!c.requires.every(r=>PR.done[r]),pick=next&&!done&&!locked,best=PR.best[bestKey(c)];
  if(pick)next=false;
  const name=String(c.name).replaceAll('&','&amp;').replaceAll('<','&lt;');
  return `<button class="card route ${locked?'lock':pick?'next':''}" data-i="${i+offset}"${locked?' disabled':''}>
   <span class="cardtop">${String(i+1).padStart(2,'0')}<span>${locked?'Locked':done?'✓ Cleared':pick?'Play ▶':'Ready'}</span></span>
   ${c.mode==='obstacles'?biomeIcon(c):''}<b>${name}</b><small>${c.diff} · ~${c.est}</small>${!locked&&courseGoal(c,MENU_TAB)?`<small style="color:var(--cy)">${courseGoal(c,MENU_TAB)}</small>`:''}
   <small class="record">${locked?'Finish previous course':best===undefined?'No time yet':'Best '+fmt(best)+' '+medalOf(c,best)}</small></button>`
 }).join('')+'</div>'
}
// Keep Play synchronous for pointer lock. A dismissed panel must never reopen a mode.
const pendingModes=new Map();
function requestMode(tab,resume){
 if(!Object.hasOwn(modeImports,tab))return false;
 ov.innerHTML='<div class="pn loading"><h2>Loading '+(tab==='multiplayer'?'Multiplayer':TABS.find(([id])=>id===tab)[1])+'…</h2><button>Back to Campaign</button></div>';
 const panel=ov.firstElementChild;
 panel.querySelector('button').onclick=()=>menu('campaign');
 if(!pendingModes.has(tab))pendingModes.set(tab,modeImports[tab]().then(()=>{delete modeImports[tab]},err=>{pendingModes.delete(tab);throw err}));
 pendingModes.get(tab).then(()=>{
  if(panel.isConnected)resume();
 },err=>{
  if(!panel.isConnected)return;
  console.error(err);
  panel.querySelector('h2').textContent='Could not load this mode';
  const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=resume;panel.append(retry);
 });
 return true;
}
function menu(tab=MENU_TAB){G.proof=null;G.lesson=0;sprintControl.reset();G.friend=null;stopPlay(true);cancelGeneration();if(typeof tab!=='string')tab=MENU_TAB;G.paused=true;hud.style.display='none';if(document.pointerLockElement)document.exitPointerLock();ov.style.display='flex';
 if(closeLobby){closeLobby();closeLobby=null}
 if(requestMode(tab,()=>menu(tab)))return;
 if(tab==='multiplayer'){
  const code=inviteCode;
  inviteCode='';
  closeLobby=openLobby(ov,MAIN,RANKS,code,()=>menu(MENU_TAB),{
   G,PS,B,kn,THREE,scene,geo,lowGraphics,sprintControl,playerName:PR.profile.name,
   async prepare(mode){
    const key=mode==='trials'?'trials':mode==='campaign'?null:'remix';
    if(key&&modeImports[key]){await modeImports[key]();delete modeImports[key]}
   },
   canvas:R.domElement,cameraMotion,runnerMotion,
   toggleView:()=>setThirdPerson(!tpv),
   enter(course,preview,sim){
    G.trial=G.obs=G.manual=G.guide=G.splits=null;
    G.course=course;G.run=G.done=G.paused=false;G.started=true;
    G.t=G.falls=G.cp=G.speed=0;resetClock();
    stopGhost();landingMarker.visible=false;
    G.trial=sim.trial||null;
    load(course,sim.map);G.online=preview;
    ov.style.display='none';return rt;
   },
   exit(){
    sprintControl.reset();G.online=null;G.trial=null;G.paused=true;G.started=false;resetClock();
    if(document.pointerLockElement)document.exitPointerLock();
    ov.style.display='flex';
   }
  });
  return;
 }
 MENU_TAB=tab;ACTIVE=listFor(tab);

 if(tab==='trials')return trialMenu();
 if(tab==='remix')return remixMenu();
 ov.innerHTML=`<div class="pn wide">${mast(MENU_TAB)}${tab==='campaign'?campaignGrid():courseGrid(ACTIVE)}${tab==='campaign'?`<div class="dailyBar"><div><b>Daily challenge</b><br>Mixed · Advanced · ${utcDay()} UTC · Best ${fmt(PR.daily?.[utcDay()])}</div><button class="pri" id="dailyRun">Play daily</button><button id="cup">Weekly cup</button><button id="board">Leaderboard</button></div>`:''}<button id="myRuns">My runs</button><button id="learn">How to play</button><button id="getHelp">Help &amp; backups</button><button id="st">Profile · ${PR.profile.name?PR.profile.name+' · ':''}${xpLabel()}${titleOf(PR)?' · ✦ '+titleOf(PR):''}</button><button id="se">Settings</button><button id="co">Controls</button>${menuCredit}</div>`;
 ov.querySelectorAll('[data-tab]').forEach(e=>e.onclick=()=>menu(e.dataset.tab));
 ov.querySelectorAll('button[data-i]:enabled').forEach(e=>e.onclick=()=>start(+e.dataset.i));
 const feature=ov.querySelector('#feature');
 if(feature){
  ov.querySelectorAll('[data-ch]').forEach(e=>e.onclick=()=>{
   chapterIndex=+e.dataset.ch;menu('campaign');
   ov.querySelector('[aria-pressed=true]').focus({preventScroll:true});
   ov.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
  });
  ov.querySelectorAll('.line').forEach(e=>e.onmouseenter=e.onfocus=()=>{
   if(feature.querySelector('button').dataset.i===e.dataset.i)return;
   feature.innerHTML=featured(COURSES[+e.dataset.i]);
   feature.querySelector('button').onclick=()=>start(+e.dataset.i);
  });
 }
 if(consumeRecovery()){toast('Recovered your previous profile');}
 if(!window.matchMedia('(any-pointer: fine)').matches||!R.domElement.requestPointerLock){
  const hint=document.createElement('p');hint.className='deviceHint';
  hint.textContent='Parkour Lab needs a desktop browser with a keyboard and mouse for full camera control.';
  ov.querySelector('.pn').prepend(hint);
 }
 if(findUI('dailyRun')){findUI('dailyRun').onclick=dailyRun;findUI('board').onclick=()=>showBoard()}
 findUI('myRuns').onclick=()=>myRuns();
 findUI('getHelp').onclick=()=>myRuns('Help');
 if(findUI('cup'))findUI('cup').onclick=()=>myRuns('Weekly cup');
 if(!S.tutorialSeen&&!PR.attempts){findUI('learn').textContent='Start tutorial';findUI('learn').classList.add('pri')}
 findUI('learn').onclick=tutorial;st.onclick=stats;se.onclick=()=>settings(menu);co.onclick=()=>controlsPanel(menu)}
// Trials uses one clock and one score across the entire map.
function circuitPreview(){
 const xy=([x,,z])=>[22+(z-28)*.51,176+x*.87];
 const line=(ids,color)=>`<polyline fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round" points="${ids.map(id=>xy(courseData.markers[id]).join(',')).join(' ')}"/>`;
 const main=['null'],branches=[];
 for(let i=0;i<100;i+=20){
  main.push(i,i+11,i+12,i+13);
  branches.push(line([i,i+1,i+2,i+3],'#d97633'));
 }
 main.push(100,101);
 return `<svg viewBox="0 0 560 250" aria-label="MCC 28 route and five bonus branches">${branches.join('')}${line(main,'#235447')}${['e','m','h'].map(k=>line([101,'e1'+k,'e'+k+'f'],'#235447')).join('')}${Object.values(courseData.markers).map(p=>{const [x,y]=xy(p);return `<circle cx="${x}" cy="${y}" r="4" stroke="#204239" stroke-width="2" fill="#fff2b7"/>`}).join('')}</svg>`;
}
function trialMenu(){
 const best=L.get('pl_mcc28',{}).score;
 ov.innerHTML=`<div class="pn wide">${mast('trials')}
 <div id="feature"><div class="brief"><small>15:00 &nbsp; / &nbsp; BEST ${best??'—'} OF 90</small>
 <h2>MCC 28</h2><p>Parkour Warrior · Lighted Technology’s v2.0.0 course. Race through all five junctions and choose your ending.</p>
 <button class="pri" id="runTrials">Start trials &nbsp; ▶</button><button id="practiceTrials">Practice</button></div><div class="vista">${circuitPreview()}</div></div>
 <div class="trialStrip">${[0,2,4,6,8].map((i,n)=>`<div><small>0${n+1}</small> ${courseData.names[i*10+11]}</div>`).join('')}</div>
 <p>Follow the main path for Stone medals or turn right at a junction for Bronze, Silver and Gold. Enter the purple portal to bank Gold and return. Press <kbd>${kn(B.leave)}</kbd> to leave early or change endings.</p>
 <p>The route preview follows the world’s checkpoint markers. Orange lines show the five bonus routes.</p>
 <p>Easy ×1.25 &nbsp; · &nbsp; Medium ×1.5 &nbsp; · &nbsp; Hard ×2<br>At zero, keep your points and lose the multiplier.</p>
 <button id="trialControls">Controls</button><button id="trialSettings">Settings</button>${menuCredit}</div>`;
 ov.querySelectorAll('[data-tab]').forEach(e=>e.onclick=()=>menu(e.dataset.tab));
 ov.querySelector('#runTrials').onclick=()=>start(0);
 ov.querySelector('#practiceTrials').onclick=practiceMenu;
 ov.querySelector('#trialControls').onclick=()=>controlsPanel(menu);
 ov.querySelector('#trialSettings').onclick=()=>settings(menu);
}
function practiceMenu(){
 stopPlay(true);
 G.paused=true;hud.style.display='none';
 if(document.pointerLockElement)document.exitPointerLock();
 ov.style.display='flex';
 ov.innerHTML=`<div class="pn wide"><header class="mast"><h2>Trials practice</h2><button id="backTrials">Back to Trials</button></header>
 <p>Choose a challenge. Unlimited retries, no timer or medals. Your records stay unchanged.</p>
 <div>${practiceRows.map((row,leg)=>`<div class="drills"><b>${row.label}</b>${row.ids.map((id,i)=>
  `<button data-drill="${id}"><small>${leg<10&&leg%2?medalNames[i+1]:'0'+(i+1)}</small>${courseData.names[id]}</button>`).join('')}</div>`).join('')}</div></div>`;
 ov.querySelector('#backTrials').onclick=()=>menu('trials');
 ov.querySelectorAll('[data-drill]').forEach(b=>b.onclick=()=>startPractice(b.dataset.drill));
 const current=G.trial?.practice&&ov.querySelector('[data-drill="'+G.trial.cp+'"]');
 if(current)current.scrollIntoView({block:'center'});else ov.scrollTop=0;
}
function startPractice(id){
 const practice=createPractice(id),idx=practice.leg;
 beginCourse(trials[idx],{list:trials,idx,practice});
}
function retryPractice(){
 G.trial=createPractice(G.trial.cp);G.falls=0;G.done=G.run=false;
 circuit.beat=0;resetTiming();respawn(false);
 hud.style.display='flex';resume();
}
// ---------- Remix tab ----------
// Generating validates the whole course against the physics engine (about a fifth of a second), so it runs on demand.
let mixedWorker=null;
function cancelGeneration(){
 mixedWorker?.terminate();mixedWorker=null;
}
function remixPlay(fresh,config=RX,preview=null){
 if(fresh){RX.seed=randomSeed();saveRX()}
 const mixed=config.style==='mixed';
 const options={seed:config.seed,difficulty:config.difficulty,mods:{...config.mods},mirror:config.mirror,slabs:config.slabs,jitter:config.jitter};
 if(mixed)Object.assign(options,{randomObstacles:true,fullRun:true});
 const day=mixed&&routeQuery(config)===routeQuery(daily(utcDay()))?utcDay():null;
 function play({course,error}){
  if(error&&preview)return preview(null);
  if(error){toast(error);return remixMenu()}
  const {seed,difficulty,mods}=options;
  course.remix=mixed?{...options,day,mixed:true,theme:themeForSeed(seed,difficulty)}:{seed,difficulty,mods,theme:classicThemes[difficulty]};
  if(preview)return preview(course);
  REMIX.length=0;REMIX.push(course);ACTIVE=REMIX;MENU_TAB='remix';start(0);
 }
 // Keep Classic available on browsers without workers.
 if(!mixed&&typeof Worker==='undefined'){
  let result;try{result=generateRemix(options)}catch(e){result={error:e.message}}
  return play(result);
 }
 cancelGeneration();
 const panel=ov.firstElementChild;
 let worker;
 function complete(result){
  if(worker!==mixedWorker)return;
  cancelGeneration();
  if(panel?.isConnected&&ov.style.display!=='none')play(result);
 }
 try{
  worker=mixedWorker=new Worker('./scripts/mixed-worker.js',{type:'module'});
  worker.onmessage=e=>complete(e.data);
  worker.onerror=worker.onmessageerror=()=>complete({error:'Remix could not load. Refresh and try again.'});
  worker.postMessage({...options,style:mixed?'mixed':'classic'});
 }catch(e){if(worker)complete({error:e.message});else play({error:e.message})}
}
// Project the theme's landmarks for the menu without building or validating a course.
function mixedPostcard(seed,theme){
 const [sky,haze,floor,deck,frame,accent]=theme.palette;
 const sample=[{x:0,y:0,z:0,w:62,d:2}];
 const shapes=mixedScenery(theme,sample,seed,false).filter(p=>p.z<-12);
 const blocks=shapes.map(p=>{
  const x=180+p.x*5,y=138-(p.y+9+p.h)*5,w=p.w*5,h=p.h*5;
  return `<rect x="${x-w/2}" y="${y}" width="${w}" height="${h}" fill="#${p.color}"/>`;
 }).join('');
 const tiles=[[-10,133,85],[95,116,54],[161,95,38],[219,109,58],[307,82,63]].map(([x,y,w])=>
  `<g transform="translate(${x} ${y})"><path fill="#${frame}" d="M0 0h${w}v90H0z"/><path fill="#${deck}" d="M0 0l17 -9h${w}l-17 9z"/><path fill="#${accent}" d="M0 0h${w}v5H0z"/><path fill="#172034" opacity=".5" d="M${w} 0l17 -9v90l-17 9z"/></g>`).join('');
 return `<svg aria-hidden="true" viewBox="0 0 360 154" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block">
 <defs><linearGradient id="mixSky" x2="0" y2="1"><stop stop-color="#${sky}"/><stop offset="1" stop-color="#${haze}"/></linearGradient></defs>
 <path fill="url(#mixSky)" d="M0 0h360v154H0z"/><path fill="#fff2be" d="M258 15h28v5h5v5h5v28h-5v5h-5v5h-28v-5h-5v-5h-5V25h5v-5h5z"/>
 <g opacity=".8">${blocks}</g><path fill="#${floor}" d="M0 138h360v16H0z"/>${tiles}</svg>`;
}
function remixPreview(seed,difficulty,mixed){
 const theme=mixed?themeForSeed(seed,difficulty):classicThemes[difficulty];
 const plan=mixed?obstacleLayout(seed,difficulty,true):null;
 const focus={
  Beginner:'25–35 jumps · Find your rhythm across short gaps and gentle turns.',
  Intermediate:'35–45 jumps · Strafe into rising jumps and narrow landings.',
  Advanced:'45–55 jumps · Time your takeoff for one-block targets.',
  Expert:'50–65 jumps · Redirect around walls and duck under low ceilings.',
  Master:'60–75 jumps · Link tight turns, wall dodges and slime transfers.',
  Insane:'70–90 jumps · Catch upright trapdoors between precision jumps.',
  Nightmare:'85–110 jumps · Sustain tight takeoff timing through long technical chains.'
 };
 const names={stride:'Strafes',climb:'Steps',drop:'Drops',bend:'Turns',ice:'Ice',weave:'Wall dodges',
  tunnel:'Low ceilings',perch:'Fence post',pins:'Flower pot',beams:'Balance beams',banks:'Wide & narrow',
  spring:'Slime drop',shutters:'Fold-down landing',dogleg:'Side turns',brakes:'Ice & steps'};
 const classic={
  Beginner:'Build a steady rhythm. Use the wide pads to line up your next jump.',
  Intermediate:'Start turning in the air so you land facing the next pad.',
  Advanced:'Carry your speed to the edge before jumping across longer gaps.',
  Expert:'Pick your takeoff point early. You have less room to adjust.',
  Master:'Aim for the near edge and plan your next turn before landing.',
  Insane:'Use the last step of your sprint to reach the tightest landings.',
  Nightmare:'Chain precise takeoffs. Save your corrections for the rest pads.'
 };
 const route=plan?plan.order.map(k=>names[k]):[];
 if(plan&&plan.deck>=0)route.splice(plan.deck+1,0,plan.hatch?'Ladder + hatch':'Ladder');
 return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));background:#192f29;text-align:left;align-items:stretch">
 <div style="padding:16px 20px;align-self:center"><small style="color:var(--ac);font-weight:800;letter-spacing:1px">${mixed?'MIXED':'CLASSIC'} &nbsp; / &nbsp; ${difficulty.toUpperCase()}</small>
 <h2 style="margin:4px 0;color:var(--tx)">${theme.name}</h2>${mixed?focus[difficulty]:classic[difficulty]}${mixed?`<div style="margin-top:9px;color:#b6d3c4">${route.join(' · ')}</div>`:''}</div>
 <div style="min-height:140px;position:relative"><div style="position:absolute;inset:0">${mixedPostcard(seed,theme)}</div></div></div>`;
}
function remixMenu(){
 cancelGeneration();
 ACTIVE=REMIX;MENU_TAB='remix';
 const mixed=RX.style==='mixed';
 const id=(mixed?mixedId:remixId)(RX.seed||'0',RX.difficulty,RX.mods,{mirror:RX.mirror,slabs:RX.slabs,jitter:RX.jitter,randomObstacles:mixed,fullRun:mixed}),pb=PR.best[id];
 const chk=(k,label,desc,on)=>`<label title="${desc}" style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><input type="checkbox" data-k="${k}" ${on?'checked':''} style="margin-top:3px"><span><b>${label}</b><br><small style="color:#c1d3cb">${desc}</small></span></label>`;
 ov.innerHTML=`<div class="pn wide">${mast(MENU_TAB)}
 <div class="filters"><label>Style <select id="rxstyle"><option value="classic">Classic</option><option value="mixed" ${mixed?'selected':''}>Mixed</option></select></label>
 <label>Difficulty <select id="rxd">${RANKS.map(d=>`<option ${RX.difficulty===d?'selected':''}>${d}</option>`).join('')}</select></label>
 <label>Seed <input id="rxs" value="${String(RX.seed).replace(/"/g,'')}" maxlength="24" style="width:120px;background:#233831;color:var(--tx);border:1px solid #57736a;border-radius:3px;padding:6px 8px"></label>
 <button id="copyRoute">Copy link</button><button id="rxn" style="margin:0">New seed</button></div>
 <div class="sub" id="rxPreview">${remixPreview(RX.seed,RX.difficulty,mixed)}</div>
 ${!mixed&&['Insane','Nightmare'].includes(RX.difficulty)?'<div class="sub" style="margin:0 0 10px;color:#ffb454">Warning: very tight jumps, few checkpoints.</div>':''}
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:4px 24px;margin-bottom:10px">
 <div><b>Rule modifiers</b>${MODIFIER_IDS.map(k=>chk('m:'+k,MODIFIERS[k].label,MODIFIERS[k].desc,RX.mods[k])).join('')}</div>
 <div><b>Generation</b>${chk('o:mirror','Mirror sections','Flip sections left or right.',RX.mirror)}${chk('o:slabs','Slabs','Include half-block landings.',RX.slabs)}${chk('o:jitter','Per-step variation','Vary gaps, widths and sideways offsets.',RX.jitter)}</div></div>
 <div id="rxRecord" class="sub" style="margin:0 0 10px">Course id <code>${id}</code> · Best: ${fmt(pb)}${pb!==undefined?'':' (not played)'} · same seed + settings = same course</div>
 <button class="pri" id="rxp">Generate &amp; play</button><button id="rxFav">Favorite seed</button><button id="rxRuns">My runs</button><button id="rxChallenge">Weekly modifier</button><button id="se">Settings</button><button id="co">Controls</button>${menuCredit}</div>`;
 ov.querySelectorAll('[data-tab]').forEach(e=>e.onclick=()=>menu(e.dataset.tab));
 const sync=()=>{
  const seed=rxs.value.trim()||randomSeed();
  if(!readRoute(routeQuery({...RX,seed}))){
   rxs.value=RX.seed;
   toast('Seed unchanged. Use up to 24 characters without quotes, &, < or >.');
   return false;
  }
  RX.difficulty=rxd.value;RX.seed=rxs.value=seed;saveRX();return true;
 };
 rxstyle.onchange=()=>{RX.style=rxstyle.value;sync();remixMenu()};
 rxd.onchange=()=>{sync();remixMenu()};rxs.onchange=()=>{
  if(mixedWorker){cancelGeneration();rxp.disabled=false;rxp.textContent='Generate & play'}
  sync();rxs.value=RX.seed;
  findUI('rxPreview').innerHTML=remixPreview(RX.seed,RX.difficulty,mixed);
  const key=(mixed?mixedId:remixId)(RX.seed,RX.difficulty,RX.mods,{...RX,randomObstacles:mixed,fullRun:mixed});
  findUI('rxRecord').textContent='Course id '+key+' · Best '+fmt(PR.best[key]);
 };
 findUI('copyRoute').onclick=()=>{if(sync())copyRoute()};
 rxn.onclick=()=>{RX.seed=randomSeed();saveRX();remixMenu()};
 ov.querySelectorAll('input[data-k]').forEach(e=>e.onchange=()=>{const [t,k]=e.dataset.k.split(':');if(t==='m'){if(e.checked)RX.mods[k]=true;else delete RX.mods[k]}else RX[k]=e.checked;sync();remixMenu()});
 findUI('rxRuns').onclick=()=>myRuns();
 findUI('rxChallenge').onclick=()=>{
  const n=Math.floor((Date.now()/86400000-4)/7);
  const mod=['oneLife','noCheckpoints','threeLives','timeAttack','goldOrBust'][n%5];
  RX={...daily(utcDay()),seed:'weekly-'+n,mods:{[mod]:true}};
  saveRX();remixMenu();toast('Weekly modifier / '+MODIFIERS[mod].label);
 };
 const fav=findUI('rxFav');
 const showStar=()=>{fav.textContent=notebook(PR).stars.includes(routeQuery(RX))?'★ Saved':'☆ Favorite seed'};
 showStar();rxs.addEventListener('change',showStar);
 fav.onclick=()=>{if(sync())favorite(routeQuery(RX),fav)};
 rxp.onclick=()=>{if(!sync())return;rxp.textContent='Generating…';rxp.disabled=true;remixPlay(false)};
 se.onclick=()=>settings(menu);co.onclick=()=>controlsPanel(menu)}
function dailyRun(){
 if(requestMode('remix',dailyRun))return;
 RX=daily(utcDay());MENU_TAB='remix';
 ov.innerHTML=`<div class="pn loading"><img src="icon.svg" width="48" alt=""><h2>Building today's route</h2>Advanced · Mixed · ${utcDay()}<p><button id="cancelDaily">Cancel</button></p></div>`;
 findUI('cancelDaily').onclick=()=>{cancelGeneration();menu('campaign')};
 remixPlay(false);
}
async function shareRun(button,ref,run){
 const label=button.textContent;
 button.disabled=true;button.textContent='Packing ghost...';
 try{
  const {ghostLink}=await import('./ghost-link.js');
  const url=await ghostLink(location.href,ref,run);
  if(!button.isConnected)return;
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  try{
   await navigator.clipboard.writeText(url);
   if(!button.isConnected)return;
   button.textContent='Link copied';
  }catch{
   if(!button.isConnected)return;
   prompt('Copy your ghost race link',url);
   button.textContent=label;
  }
  if(local||url.length>2000){
   let note=findUI('linkAdvice');
   if(!note){
    note=document.createElement('p');note.id='linkAdvice';note.className='ghostNote';
    button.parentNode.after(note);
   }
   note.textContent=(local?'Local link. Friends can paste it into My Runs on their own copy. ':'')+
    (url.length>2000?'Send the full link in a message that supports long URLs.':'');
  }
 }catch{button.textContent=label;toast('Could not create a ghost link. Try a current browser.')}
 finally{button.disabled=false}
}
async function challengeGhost(hash){
 if(location.hash===hash)history.replaceState(null,'',location.pathname);
 cancelGeneration();
 ov.style.display='flex';
 ov.innerHTML='<section class="pn loading"><h2>Opening ghost race</h2><button>Back to Campaign</button></section>';
 const panel=ov.firstElementChild;
 panel.querySelector('button').onclick=()=>menu('campaign');
 const fail=()=>{
  if(panel.isConnected)panel.querySelector('h2').textContent='Incomplete link or changed course. Ask for a new ghost.';
 };
 try{
  const {openGhostLink}=await import('./ghost-link.js');
  const {course,route,run}=await openGhostLink(hash,COURSES);
  if(!panel.isConnected)return;
  function preview(c){
   if(!panel.isConnected)return;
   if(!c||courseKey(c)!==run.key)return fail();
   panel.className='pn pierWelcome';
   panel.innerHTML=(route?'':'<div class="vista">'+routePreview(c)+'</div>')+
    '<div class="pierCopy"><small>FRIEND CHALLENGE</small><h1></h1>'+
    '<p class="pierGoal">Time to beat &nbsp; '+fmt(run.time)+'</p>'+
    '<p>Race alongside the ghost. Retry to chase the same time.</p>'+
    '<button class="pri">Race ghost</button><button>Back to Campaign</button>'+
    '<small>Shared replay · Unverified time</small></div>';
   panel.querySelector('h1').textContent=c.name;
   const [race,back]=panel.querySelectorAll('button');
   back.onclick=()=>menu('campaign');
   race.onclick=()=>{
    G.friend=run;
    if(route){
     RX=route;REMIX.length=0;REMIX.push(c);ACTIVE=REMIX;MENU_TAB='remix';start(0);
    }else{ACTIVE=COURSES;MENU_TAB='campaign';start(COURSES.indexOf(c))}
   };
  }
  if(!route)return preview(course);
  function build(){
   ov.replaceChildren(panel);
   panel.querySelector('h2').textContent='Building shared seed';
   remixPlay(false,route,preview);
  }
  if(!requestMode('remix',build))build();
 }catch{fail()}
}
async function copyRoute(){
 const query=routeQuery(RX);
 if(!readRoute(query))return toast('Use a shorter seed without markup characters');
 const url=new URL('?'+query,location.href).href;
 try{await navigator.clipboard.writeText(url);toast('Course link copied')}
 catch{prompt('Copy course link',url)}
}
function showBoard(key,ticks){
 const proof=ticks&&G.proof?.valid?G.proof:null;
 const panel=ov.firstElementChild,wrap=document.createElement('div');wrap.className='pn ledger';
 const choices=[['daily-'+utcDay(),'Daily challenge'],...MAIN.map(c=>[c.boardId||c.id,c.name])];
 wrap.innerHTML=`<h2>Verified leaderboard</h2><select aria-label="Course">${choices.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select>
 <p>Top 25 on this server · Runs are replayed by the server. Nicknames are public and unverified.</p>
 ${ticks&&!proof?'<p>This run has no complete input recording. Your local time is safe.</p>':''}
 ${proof?`<p>Submitting sends your nickname, time and gameplay inputs. Only your name and time are saved.</p><form><input aria-label="Nickname" placeholder="Nickname" required pattern="[A-Za-z0-9_\\-]{2,16}" maxlength="16"><button class="pri">Submit ${fmt(ticks*TICK)}</button></form>`:''}
 <p role="status"></p><ol></ol><button type="button" id="leaveBoard">Back</button>`;
 panel.hidden=true;ov.append(wrap);
 const picker=wrap.querySelector('select'),list=wrap.querySelector('ol'),status=wrap.querySelector('[role=status]');
 picker.value=key||choices[0][0];picker.disabled=!!ticks;
 findUI('leaveBoard').onclick=()=>{wrap.remove();panel.hidden=false};
 let request=0;
 const submit=wrap.querySelector('form button');
 async function loadTimes(name){
  const n=++request;
  if(submit)submit.disabled=true;
  status.textContent=name?'Verifying run...':'Loading times...';list.replaceChildren();
  try{
   const response=await fetch('/api/board?course='+encodeURIComponent(picker.value),name?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,ticks,version:boardVersion,replay:proof.encode()})}:{});
   if(n!==request)return;
   if(response.headers.get('X-Board-Version')!==String(boardVersion))throw Error();
   if(!response.ok){
    status.textContent=({400:'Invalid recording or expired course.',409:'Course or game version changed. Refresh and retry.',422:'Replay could not confirm this time. Your local record is safe.',429:'Verifier busy. Try again shortly.'})[response.status]||'Verification unavailable. Try again later.';
    return;
   }
   const rows=await response.json();
   if(n!==request)return;
   status.textContent=rows.length?'':'No finishes posted yet.';
   for(const row of rows){
    const item=document.createElement('li');
    item.textContent=row.name+' · '+fmt(row.ticks*TICK);list.append(item);
   }
   if(name){
    const rank=rows.findIndex(row=>row.name.toLowerCase()===name.toLowerCase());
    status.textContent=rank<0?'Verified. Outside the top 25.':rows[rank].ticks<ticks?'Verified. Your faster time stays on the board.':'Verified. Rank #'+(rank+1);
   }
  }catch{if(n===request)status.textContent='Board unavailable. Your local record is safe.'}
  finally{if(n===request&&submit)submit.disabled=false}
 }
 picker.onchange=()=>loadTimes();
 if(proof){
  const nickname=wrap.querySelector('input');
  nickname.value=PR.profile.name;
  wrap.querySelector('form').onsubmit=e=>{e.preventDefault();loadTimes(nickname.value)};
 }
 loadTimes();
}
function downloadSave(){
 const data={pl_prog:PR,pl_keys:B,pl_set:S,...(readRoute(routeQuery(RX))?{pl_remix:RX}:{}),pl_mcc28:L.get('pl_mcc28',{})};
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([backup(data)],{type:'application/json'}));
 link.download='parkour-lab-'+utcDay()+'.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
async function importSave(file){
 if(!file)return;
 try{
  if(file.size>5000000)throw Error();
  const data=restore(await file.text());
  if(!confirm('Replace progress and preferences from this file? Ghosts and editor levels stay on this device.'))return;
  const old=saveKeys.map(k=>localStorage.getItem(k));
  try{for(const key of saveKeys)if(data[key])localStorage.setItem(key,JSON.stringify(data[key]))}
  catch(e){saveKeys.forEach((k,i)=>old[i]===null?localStorage.removeItem(k):localStorage.setItem(k,old[i]));throw e}
  location.replace(location.pathname);
 }catch{toast('Could not restore this backup. Check the file and available space.')}
}
function xpLabel(info=levelInfo(PR.progress)){
 const numeral=['','I','II','III','IV','V','VI','VII','VIII','IX','X'][info.prestige];
 return (numeral?'✦ '+numeral+' · ':'')+'Lv. '+info.level+' '+info.rank;
}
function xpPanel(result){
 if(result&&!result.before)return '';
 const info=levelInfo(PR.progress);
 const gained=result&&result.amount?'+'+result.amount+' XP':'';
 const note=result?[info.level>result.before?'Level up':'',result.daily&&result.amount?'Daily bonus':'',
  result.rate<100&&result.amount?'Repeat · '+result.rate+'%':''].filter(Boolean).join(' · '):'';
 const total=info.atCap?(info.canPrestige?'Prestige available':'Max level'):info.current+' / '+info.needed+' XP';
 const action=info.canPrestige?(result?'Open Profile to prestige':'<button id="prestige" class="pri">Prestige to tier '+(info.prestige+1)+'</button>'):'';
 return `<section class="xpPanel" style="--rank:${info.color}">
 <div><b>${xpLabel(info)}</b><strong>${gained||total}</strong></div>
 <progress aria-label="Level progress" max="${info.needed||1}" value="${info.atCap?1:info.current}"></progress>
 ${result?`<div><small>${note}</small><small>${gained?total:''}</small></div>`:
 `<details><summary>How XP works</summary>Finish official courses to earn XP. First clears, medals, clean runs and improved times earn more. Each new achievement gives 50–500 XP once. The daily adds 150 XP once per UTC day. Trials give 5 XP per point before bonuses. Repeating a route within eight finishes pays 50%, then 25%, then 10%. Practice points, Trials practice and custom courses give no XP. At level 100, you can prestige up to ten times and keep your records and unlocks.</details>`}
 ${action}${result?.unlocks?rewardLines(result):''}</section>`;
}
function confirmPrestige(){
 const next={...PR.progress};
 if(!prestige(next)||!confirm('Enter Prestige '+next.prestige+'? Your level returns to 1 with 0 XP. Records, achievements and cosmetics stay unlocked. This cannot be undone.'))return;
 // Commit only after durable storage succeeds, even if browser storage is full.
 try{localStorage.setItem('pl_prog',JSON.stringify({...PR,progress:next}))}
 catch{toast('Could not save prestige. Your level is unchanged.');return}
 PR.progress=next;stats();
}
function rewardLines(result){
 const {unlocks,awardXP,amount,parts}=result;
 const titles=unlocks.filter(a=>a.title).map(a=>a.title);
 const head=unlocks.slice(0,2).map(a=>a.name).join(' · ')+(unlocks.length>2?' +'+(unlocks.length-2):'');
 const items=unlocks.map(a=>`<li><span>◆ ${a.name}</span><b>${a.xp} XP</b></li>`).join('');
 return `${titleOf(PR)?'<small class="wornTitle">✦ '+titleOf(PR)+'</small>':''}
 ${head?`<aside class="earned" role="status">◆ ${head}
 ${titles.length?`<small>Title unlocked · ${titles.join(' · ')}<br>Equip in Profile</small>`:''}</aside>`:''}
 ${result.newLooks?.length?`<small class="wornTitle">New in Cosmetics · ${result.newLooks.join(' · ')}</small>`:''}
 ${result.completed?.length?`<small class="ahead" role="status">✓ ${result.completed.join(' · ')}</small>`:''}
 <details class="payout"><summary>Run +${amount-awardXP-(result.missionXP||0)} XP${result.missionXP?' · Missions +'+result.missionXP+' XP':''}${unlocks.length?' · Achievements +'+awardXP+' XP':''}</summary>
 <ul>${parts.map(([label,value])=>`<li><span>${label}</span><b>${value}</b></li>`).join('')}${items}</ul>
 ${levelInfo(PR.progress).atCap?'<small>XP stops at level 100. Unlocks are yours to keep.</small>':''}</details>`;
}
function badgeBook(){
 const badges=collection(PR),titles=badges.filter(a=>a.title&&a.earned);
 const sections=[...new Set(badges.map(a=>a.section))];
 return `<label class="titlePicker">Equipped title <select id="playerTitle">
 <option value="">No title</option>${titles.map(a=>`<option value="${a.id}" ${a.id===PR.rewards.title?'selected':''}>${a.title}</option>`).join('')}</select></label>
 <h3>Achievement showcase</h3>
 <div id="badgeShelf" aria-live="polite">${showcase()}</div>
 <small>Pin up to three earned achievements. Friends see these in your multiplayer lobby.</small>
 <h3>Achievements · ${PR.rewards.earned.length} / ${badges.length}</h3>
 ${sections.map(section=>{
  const all=badges.filter(a=>a.section===section);
  return `<details class="badges"><summary>${section} <small>${all.filter(a=>a.earned).length} / ${all.length}</small></summary>
  <div class="badgeList">${all.map(a=>a.hidden&&!a.earned?
   '<div><b>◇ Secret achievement</b><br><small>Hidden until earned</small></div>':
   `<div><b class="${a.earned?'ahead':''}">${a.earned?'◆':'◇'} ${a.name}</b>
   <small>${a.goal}</small>
   <small>${a.earned?'Earned':a.target>1?a.value+' / '+a.target:'Locked'} · ${a.xp} XP</small>
   ${a.title?'<small class="wornTitle">✦ '+a.title+'</small>':''}
   ${a.earned?'<button data-pin="'+a.id+'" aria-pressed="'+!!PR.rewards.showcase?.includes(a.id)+'">'+(PR.rewards.showcase?.includes(a.id)?'Unpin':'Pin')+'</button>':''}</div>`).join('')}</div></details>`
 }).join('')}`;
}
function showcase(){
 const pins=PR.rewards.showcase||[];
 if(!pins.length)return '<p>No pins yet</p>';
 const badges=collection(PR);
 return pins.map(id=>badges.find(a=>a.id===id&&a.earned)).filter(Boolean)
  .map(a=>'<p class="recentAward"><b class="wornTitle">◆ '+a.name+'</b><small>'+a.goal+'</small></p>').join('');
}
function missionBook(){
 const board=missionBoard(PR,utcDay());
 const group=(name,rows,reset)=>`<section class="missionGroup">
 <h3>${name} · ${rows.filter(m=>m.value===m.target).length} / 3</h3>
 <small>Resets ${reset} at 00:00 UTC</small>
 ${rows.map(m=>`<div><span>${m.name}</span><b class="${m.value===m.target?'ahead':'wornTitle'}">${m.value===m.target?'✓ Complete':'+'+m.xp+' XP'}</b>
 <progress aria-label="${m.name}" max="${m.target}" value="${m.value}"></progress><small>${m.value} / ${m.target}</small></div>`).join('')}
 </section>`;
 return group('Daily',board.daily,board.tomorrow)+group('Weekly',board.weekly,board.monday)+
 '<small>XP is automatic on official finishes. Practice and custom runs don’t count. At level 100, missions still complete but award no XP.</small>';
}
function profileBook(){
 const [section='overview']=arguments;
 const tally=PR.rewards.stats;
 const line=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
 if(section==='missions')return missionBook();
 if(section==='achievements')return badgeBook();
 if(section==='cosmetics')return wardrobe();
 if(section==='records')return `<label class="recordPicker">Personal bests <select id="recordGroup">
 <option value="campaign">Campaign</option><option value="extra">Extra practice</option><option value="obstacles">Obstacles</option>
 <option value="remix">Remix</option><option value="daily">Daily challenges</option></select></label>
 <div id="recordList" aria-live="polite"></div>`;
 if(section==='save')return `<h3>Save and restore</h3><p>Your nickname, progress, Trials best, controls and settings are included. Ghosts and editor courses stay on this device.</p>
 <button id="downloadSave">Export save</button><button id="restoreSave">Import save</button><input hidden type="file" accept=".json" id="importSave">
 <p><a href="https://github.com/Hridyansh177/Parkour_Labs/issues/new" target="_blank" rel="noopener noreferrer">Report a bug or leave feedback ↗</a></p>
 <button id="rs">Reset progress</button>`;
 const trialBest=L.get('pl_mcc28',{}).score;
 if(section==='stats'){
  const data=summary(PR);
  return `<div class="career"><div><h3>Run history</h3><dl>
  ${line('Attempts',PR.attempts)}${line('Recorded results',TABS.reduce((n,[id])=>n+(PR.modes?.[id]||0),0))}${line('Falls',PR.falls)}${line('Gold times',tally.gold||0)}
  ${line('Flawless finishes',tally.clean||0)}${line('Personal bests beaten',data.pbs)}
  ${line('Distinct Remix seeds',data.seeds)}${line('Daily clears',data.days)}
  ${line('Wool placed in clears',data.blocks)}${line('Best Trials score',trialBest??'—')}</dl></div>
  <div><h3>Time played · ${playTime(data.totalMs)}</h3>
  <table><thead><tr><th>Mode</th><th>Results</th><th>Time</th></tr></thead><tbody>
  ${TABS.map(([id,name])=>`<tr><td>${name}</td><td>${PR.modes?.[id]||0}</td><td>${playTime(PR.profile.time[id])}</td></tr>`).join('')}</tbody></table>
  <p>Most results · ${TABS.find(([id])=>id===data.favorite)?.[1]||'—'}</p>
  <small>Time starts with this update. Practice counts toward time. Menus, pauses and hidden tabs are excluded. Trials results include timeouts.</small></div></div>`;
 }
 const cleared=list=>list.filter(c=>PR.done[c.id]).length;
 const totalClean=MAIN.concat(PRACTICE).filter(c=>PR.clean?.[c.id]).length;
 const next=MAIN.find(c=>!PR.done[c.id]);
 return `${xpPanel()}<div class="career"><div><h3>Course progress</h3><dl>
 ${line('Main routes',cleared(MAIN)+' / '+MAIN.length)}${line('Extra practice',cleared(PRACTICE)+' / '+PRACTICE.length)}
 ${line('Clean courses',totalClean+' / '+(MAIN.length+PRACTICE.length))}
 ${line('Trials best',(trialBest??'—')+' / 90')}</dl>
 <p>${next?'Next up · '+next.name:'All main routes complete'}</p></div>
 <div>${PR.rewards.showcase?.length?'<h3>Achievement showcase</h3>'+showcase():'<h3>Latest achievements</h3>'+recentBadges()}</div></div>`;
}
function recentBadges(){
 const earned=PR.rewards.earned;
 if(!earned.length)return '<p>Finish an official course to earn your first achievement.</p>';
 const items=collection(PR);
 return earned.slice(-3).reverse().map(id=>{
  const a=items.find(item=>item.id===id);
  return `<p class="recentAward"><b>${a.name}</b><small>${a.goal}</small></p>`;
 }).join('');
}
function saveName(name){
 if(name!==''&&!validName(name))return false;
 const profile={...PR.profile,name};
 try{localStorage.setItem('pl_prog',JSON.stringify({...PR,profile}))}
 catch{return false}
 PR.profile=profile;
 return true;
}
function bindRecords(){
 const picker=findUI('recordGroup'),list=findUI('recordList');
 function render(){
  const group=picker.value;
  if(group==='obstacles'&&Object.keys(PR.best).some(k=>k.endsWith('@routes2'))&&
    requestMode('obstacles',()=>stats('records','obstacles')))return;
  const rows=recordRows(PR,group,group==='campaign'?MAIN:group==='extra'?PRACTICE:OBSTACLE_COURSES);
  if(!rows.length){list.innerHTML='<p>No times yet. Finish a course in this category to set a record.</p>';return}
  function page(first){
   const shown=rows.slice(first,first+12);
   list.innerHTML=`<table><thead><tr><th>${group==='daily'?'Date (UTC)':'Course'}</th><th>Best</th>${group==='daily'?'':'<th>'+(group==='remix'?'Seed':'Medal')+'</th>'}</tr></thead>
   <tbody>${shown.map(r=>`<tr><td>${r.name}</td><td>${fmt(r.time)}</td>${group==='daily'?'':'<td>'+(r.course?medalOf(r.course,r.time):'')+'</td>'}</tr>`).join('')}</tbody></table>
   ${group==='remix'?'<small>Intermediate and Insane share an initial in saved records. The option code follows each seed.</small>':''}
   ${rows.length>12?`<div class="recordPages"><button ${first?'':'disabled'}>Previous</button>${first+1}–${first+shown.length} of ${rows.length}<button ${first+12>=rows.length?'disabled':''}>Next</button></div>`:''}`;
   if(group==='remix')list.querySelectorAll('tbody tr').forEach((tr,i)=>{
    const row=shown[i];tr.lastElementChild.textContent=row.seed+' · '+row.variant;
   });
   const [prev,next]=list.querySelectorAll('button');
   if(prev){prev.onclick=()=>page(first-12);next.onclick=()=>page(first+12)}
  }
  page(0);
 }
 picker.onchange=render;render();
}
function stats(section='overview',group='campaign'){
 if(typeof section!=='string')section='overview';
 const tabs=[['overview','Overview'],['missions','Missions'],['achievements','Achievements'],['cosmetics','Cosmetics'],['records','Records'],['stats','Statistics'],['save','Saves']];
 const profile=PR.profile,title=titleOf(PR),tint=equipped(PR,'body')?.colors[0]??S.runnerColor??(styles[S.outfit]||styles[0])[1];
 ov.innerHTML=`<div class="pn ledger playerBook">
 <header class="identity">
 <svg viewBox="0 0 64 80" aria-hidden="true">
 ${portrait(equipped(PR,'model')?.id,tint,equipped(PR,'body')?.colors)}</svg>
 <div><h2 id="who">${profile.name||'Player'}</h2><span class="wornTitle">${title||xpLabel()}</span>
 <small>${title?xpLabel()+' · ':''}${PR.rewards.earned.length} achievements</small></div>
 <button id="rename">Edit name</button><button id="bk">Back</button></header>
 <form id="nameForm" hidden><label>Nickname <input id="nickname" aria-describedby="nameHint" maxlength="16" autocomplete="off" value="${profile.name}"></label>
 <button class="pri">Save name</button><button type="button" id="cancelName">Cancel</button>
 <small role="status" id="nameHint">Use 2–16 letters, numbers, underscores or hyphens. Leave blank to reset. Local until you submit a time.</small></form>
 <nav aria-label="Profile sections">${tabs.map(([id,label])=>`<button data-page="${id}" aria-pressed="${section===id}">${label}</button>`).join('')}</nav>
 <section class="bookPage">${profileBook(section)}</section></div>`;
 findUI('bk').onclick=()=>menu(MENU_TAB);
 const form=findUI('nameForm'),input=findUI('nickname');
 findUI('rename').onclick=()=>{form.hidden=false;input.focus();input.select()};
 findUI('cancelName').onclick=()=>{form.hidden=true;input.value=PR.profile.name;findUI('rename').focus()};
 form.onsubmit=e=>{
  e.preventDefault();const name=input.value.trim();
  if(!saveName(name)){
   form.querySelector('small').textContent=name&&!validName(name)?'Use 2–16 letters, numbers, underscores or hyphens.':'Could not save. Check available storage.';
   input.focus();return;
  }
  findUI('who').textContent=name||'Player';form.hidden=true;findUI('rename').focus();
 };
 ov.querySelectorAll('[data-page]').forEach(btn=>btn.onclick=()=>{
  stats(btn.dataset.page);ov.querySelector('[data-page][aria-pressed=true]')?.focus({preventScroll:true});
 });
 if(section==='cosmetics')bindWardrobe();
 if(section==='achievements')for(const button of ov.querySelectorAll('[data-pin]'))button.onclick=()=>{
  const id=button.dataset.pin,pins=PR.rewards.showcase||[],add=!pins.includes(id);
  if(!PR.rewards.earned.includes(id))return;
  if(add&&pins.length>=3){toast('Unpin an achievement to make room.');return}
  const rewards={...PR.rewards,showcase:add?[...pins,id]:pins.filter(pin=>pin!==id)};
  try{localStorage.setItem('pl_prog',JSON.stringify({...PR,rewards}))}
  catch{toast('Could not save your showcase.');return}
  PR.rewards=rewards;
  button.setAttribute('aria-pressed',String(add));button.textContent=add?'Unpin':'Pin';
  findUI('badgeShelf').innerHTML=showcase();
 };
 if(section==='records'){findUI('recordGroup').value=group;bindRecords()}
 if(findUI('playerTitle'))findUI('playerTitle').onchange=e=>{
  const previous=PR.rewards.title;
  if(!equip(PR,e.target.value)){e.target.value=previous;return}
  try{localStorage.setItem('pl_prog',JSON.stringify(PR))}
  catch{equip(PR,previous);e.target.value=previous;toast('Could not save title');return}
  const badge=ov.querySelector('.identity .wornTitle');
  badge.textContent=titleOf(PR)||xpLabel();
  badge.nextElementSibling.textContent=(titleOf(PR)?xpLabel()+' · ':'')+PR.rewards.earned.length+' achievements';
  toast(titleOf(PR)?'Equipped · '+titleOf(PR):'Title removed');
 };
 if(findUI('prestige'))findUI('prestige').onclick=confirmPrestige;
 if(section!=='save')return;
 findUI('downloadSave').onclick=downloadSave;findUI('restoreSave').onclick=()=>findUI('importSave').click();findUI('importSave').onchange=e=>importSave(e.target.files[0]);
 findUI('rs').onclick=()=>{if(confirm('Reset profile, course progress and saved ghosts? The Trials best is kept.')){
  try{localStorage.removeItem('pl_recovery')}catch{}
  clearGhosts();resetProgress();
  PR.progress=createProgress(PR);initRewards(PR,MAIN,PRACTICE,0,[]);applyOutfit();save();menu(MENU_TAB)
 }};
}
const BL=[['f','Forward'],['b','Back'],['l','Left'],['r','Right'],['jump','Jump'],['sneak','Sneak'],['sprint','Sprint'],['view','Camera view'],['resp','Respawn at checkpoint'],['restart','Restart course'],['mark','Save practice point (unranked)'],['use','Interact'],['leave','Leave Trials branch'],['dbg','Practice overlay'],['keys','Keystroke display']];
let ctrlBack=menu;
function sprintOptions(){
 return '<label>Sprint ('+kn(B.sprint)+') <select id="sprintMode"><option value="toggle">Toggle</option><option value="hold">Hold</option></select></label>'+
  '<label><input type="checkbox" id="tapSprint"> Double-tap Forward ('+kn(B.f)+') to sprint</label>';
}
function bindSprintOptions(){
 const mode=findUI('sprintMode'),tap=findUI('tapSprint');
 mode.value=S.holdSprint?'hold':'toggle';tap.checked=!!S.doubleTapSprint;
 mode.onchange=()=>{S.holdSprint=mode.value==='hold';sprintControl.reset();L.set('pl_set',S)};
 tap.onchange=()=>{S.doubleTapSprint=tap.checked;L.set('pl_set',S)};
}
function controlsPanel(b){if(b)ctrlBack=b;ov.style.display='flex';
 ov.innerHTML=`<div class="pn"><h2>Controls</h2><div class="sub">Click an action, then press its new key (Esc cancels). Ladders: face the wall and hold Forward or Jump to climb, release to slide down, Sneak to hold position. There is no ladder jump-off in 1.18.1. Aim at a wooden hatch or gate and press Interact. Choose either mouse button or keyboard only in Settings. To crawl, walk against the raised hatch and close it over your head. Look up on ladders to open the top hatch. Sneak slows you and stops you falling off edges; a 1.5-high crouch also fits under low ceilings. Tap Sprint once to keep sprinting whenever you move forward. Tap again to walk. Respawn returns to the last checkpoint. Restart resets the whole course.</div>${sprintOptions()}`+BL.map(([k,n])=>`<label style="display:flex;justify-content:space-between;align-items:center">${n}<button data-k="${k}" style="min-width:140px">${bindCap===k?'Press a key\u2026':kn(B[k])}</button></label>`).join('')+`<button class="pri" id="bk">Back</button><button id="rs">Reset defaults</button></div>`;
 bindSprintOptions();ov.querySelectorAll('[data-k]').forEach(e=>e.onclick=()=>{bindCap=e.dataset.k;controlsPanel()});bk.onclick=()=>{bindCap=null;ctrlBack()};rs.onclick=()=>{resetBindings();S.holdSprint=S.doubleTapSprint=false;sprintControl.reset();L.set('pl_set',S);syncRetryKey();L.set('pl_keys',B);controlsPanel()}}
// Previews only use HTML and SVG. The course renderer stays idle in the profile.
function wardrobe(){
 return `<div class="locker"><div><label>Cosmetics <select id="slotPick">${Object.entries(slots).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label>
 <div id="gearList" aria-label="Preview options"></div></div>
 <div id="gearView" aria-live="polite"></div></div>`;
}
function gearPreview(slot,item,back=false){
 const chosen=key=>key===slot?item:equipped(PR,key);
 const [,shirt,wool]=styles[S.outfit]||styles[0],base=S.runnerColor??shirt;
 const body=chosen('body')?.colors,model=chosen('model')?.id,trail=chosen('trail'),aura=chosen('aura');
 const [sleeve,block]=chosen('kit')?.colors||[shirt,wool];
 const hex=n=>'#'+n.toString(16).padStart(6,'0');
 if(slot==='aim')return `<span class="aimDemo" data-aim="${item?.id||''}"></span>`;
 if(slot==='frame'||slot==='finish')return `<div class="sampleMedal" data-frame="${chosen('frame')?.id||''}" data-finish="${chosen('finish')?.id||''}"><strong class="award">Gold</strong></div>`;
 if(slot==='kit')return `<svg viewBox="0 0 160 92" aria-hidden="true">
 <path fill="${hex(sleeve)}" d="M24 26h32v54H24z"/><path fill="#e0a97a" d="M24 56h32v24H24z"/>
 <path fill="${hex(block)}" d="M80 27l28-14 28 14v38l-28 14-28-14z"/>
 <path fill="#fff" opacity=".3" d="M80 27l28-14 28 14-28 14z"/><path fill="#000" opacity=".24" d="M108 41l28-14v38l-28 14z"/></svg>`;
 const dots=trail?Array.from({length:12},(_,i)=>{
  const [,drift,spread,size]=trail.motion;
  return `<rect x="${87-i*6}" y="${70-i*drift*5+Math.sin(i*2.4)*spread*42}" width="${size*(60-i*3)}" height="${size*(60-i*3)}" fill="${hex(trail.colors[i%trail.colors.length])}"/>`;
 }).join(''):'';
 return `<svg viewBox="0 0 160 92" aria-hidden="true">${dots}
 <g transform="translate(${trail?76:48} 5)">
 <ellipse cx="32" cy="78" rx="17" ry="3" fill="#071613" opacity=".65"/>
 <g opacity="${(100-(S.runnerTransparency??54))/100}">${portrait(model,base,body,back,slot==='pose'?item?.id:'')}</g>
 ${aura?Array.from({length:6},(_,i)=>'<rect x="'+(30+23*Math.cos(i*Math.PI/3))+'" y="'+((aura.id==='crown'?8:45)+Math.sin(i*Math.PI/3)*7)+'" width="4" height="4" fill="'+hex(aura.colors[i%2])+'"/>').join(''):''}</g></svg>`;
}
function bindWardrobe(){
 const picker=findUI('slotPick'),list=findUI('gearList'),view=findUI('gearView');
 let back=false;
 const defaults={model:'Courier',body:'My color',trail:'Off',aura:'Off',pose:'Standing',kit:'My outfit',aim:'Classic',finish:'Classic',frame:'Off'};
 function goal(item){
  if(item.level)return 'Level '+item.level;
  const a=rewardCatalog.find(a=>a.id===item.badge);
  return a.hidden?'Secret achievement in '+a.section:a.goal;
 }
 function preview(item){
  const slot=picker.value,id=item?.id||'',can=!item||available(PR,item);
  const current=(PR.cosmetics?.[slot]||'')===id;
  const showRunner=['model','body','trail','aura','pose'].includes(slot);
  const note=slot==='pose'?'Shown when you finish a multiplayer race.':
   ['trail','aura'].includes(slot)&&(lowGraphics()||reducedMotion.matches)?'Effects are paused on Performance graphics and with reduced motion.':
   showRunner?(S.runnerTransparency===100?'Your runner is hidden. Lower transparency in Settings.':'Visible in third person. Customize transparency in Settings.'):
   slot==='aim'&&!S.xh?'Enable the crosshair in Settings to see this in play.':
   slot==='finish'?'Plays on completion when motion is enabled.':slot==='frame'?'Shown on the results screen.':'Visible while building in Obstacles.';
  for(const button of list.children)button.setAttribute('aria-pressed',String(button.dataset.item===id));
  view.innerHTML=`<div class="gearStage">${gearPreview(slot,item,back)}${showRunner?'<button class="turnRunner" id="turnRunner">'+(back?'Front view':'Back view')+'</button>':''}</div><h3>${item?.name||defaults[slot]}</h3>
   <p>${can?note:'Unlock · '+goal(item)}</p><button class="pri" id="wear" ${!can||current?'disabled':''}>${current?'Equipped':can?'Equip':'Locked'}</button>`;
  if(showRunner){
   const turn=findUI('turnRunner');
   turn.onclick=()=>{
    back=!back;
    view.querySelector('svg').outerHTML=gearPreview(slot,item,back);
    turn.textContent=back?'Front view':'Back view';
   };
  }
  findUI('wear').onclick=()=>{
   const next={...PR};
   if(!choose(next,slot,id))return;
   try{localStorage.setItem('pl_prog',JSON.stringify(next))}
   catch{toast('Could not save cosmetics. Check available storage.');return}
   PR.cosmetics=next.cosmetics;applyOutfit();
   ov.querySelector('.identity svg').innerHTML=portrait(equipped(PR,'model')?.id,S.runnerColor??(styles[S.outfit]||styles[0])[1],runner.palette);
   refresh();
   list.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
 }
 function refresh(){
  const slot=picker.value,current=equipped(PR,slot);
  list.replaceChildren();
  for(const item of [null,...items.filter(a=>a.slot===slot)]){
   const button=document.createElement('button');
   button.dataset.item=item?.id||'';
   const status=current===item?'Equipped':!item||available(PR,item)?'Available':item.level?'Lv. '+item.level:'Locked';
   const icon=slot==='model'?`<svg viewBox="0 0 64 80" aria-hidden="true">${portrait(item?.id,S.runnerColor??(styles[S.outfit]||styles[0])[1],runner.palette)}</svg>`:
    item?.colors?`<i class="swatches" aria-hidden="true">${item.colors.slice(0,4).map(n=>'<i style="background:#'+n.toString(16).padStart(6,'0')+'"></i>').join('')}</i>`:'';
   button.innerHTML=`<span>${icon}${item?.name||defaults[slot]}</span><small>${status}</small>`;
   button.onclick=()=>preview(item);list.append(button);
  }
  preview(current);
 }
 picker.onchange=refresh;refresh();
}
const styles=[
 ['Ember',0xe8523b,0xffffff],['Lagoon',0x239b98,0x70eeee],['Honey',0xd88924,0xffce4e],
 ['Iris',0x8854d9,0xcfa0ff],['Blossom',0xd34283,0xff9fae]
];
function applyOutfit(){
 const [,base,savedWool]=styles[S.outfit]||styles[0];
 runner.select(equipped(PR,'model')?.id);
 runner.palette=equipped(PR,'body')?.colors;
 runner.kit=equipped(PR,'kit')?.colors;
 const [shirt,wool]=runner.kit||[base,savedWool];
 trailView.select(equipped(PR,'trail'),equipped(PR,'aura'));
 UI.xh.dataset.aim=equipped(PR,'aim')?.id||'';
 ov.dataset.finish=equipped(PR,'finish')?.id||'';
 ov.dataset.frame=equipped(PR,'frame')?.id||'';
 armJoint.children[1].material.color.setHex(shirt);runner.dress(S.runnerColor??base,wool,S.runnerTransparency);
 woolMesh?.material.color.setHex(wool);heldWool?.material.color.setHex(wool);
}
function bindRunner(){
 const color=findUI('runnerColor'),slider=findUI('runnerTransparency'),preview=findUI('runnerPreview');
 function refresh(){
  const [,shirt,wool]=styles[S.outfit]||styles[0];
  const tint=S.runnerColor??shirt,t=S.runnerTransparency??54;
  color.value='#'+tint.toString(16).padStart(6,'0');
  slider.value=t;findUI('runnerPercent').textContent=t+'%';
  preview.innerHTML=portrait(equipped(PR,'model')?.id,tint,runner.palette);
  preview.style.opacity=(100-t)/100;
  runner.dress(tint,runner.kit?.[1]??wool,t);
 }
 const persist=()=>L.set('pl_set',S);
 color.oninput=()=>{if(runner.palette){choose(PR,'body','');applyOutfit();save()}S.runnerColor=parseInt(color.value.slice(1),16);refresh()};
 slider.oninput=()=>{S.runnerTransparency=+slider.value;refresh()};
 color.onchange=slider.onchange=persist;
 findUI('runnerReset').onclick=()=>{
  if(runner.palette){choose(PR,'body','');applyOutfit();save()}
  delete S.runnerColor;delete S.runnerTransparency;refresh();persist();
 };
 refresh();
 return refresh;
}
function videoSettings(){
 const count=PR.rewards.earned.length;
 return `<label>Graphics <select id="quality"><option value="auto">Automatic</option><option value="low">Performance</option><option value="normal">Balanced</option><option value="high">Detailed</option></select></label>
 <fieldset class="runnerSettings"><legend>Third-person body</legend>
 <svg viewBox="0 0 64 80" aria-hidden="true">
  <g id="runnerPreview"></g>
 </svg>
 <div><label>Color <input type="color" id="runnerColor"></label>
 <label>Transparency <output id="runnerPercent" for="runnerTransparency"></output>
 <input type="range" id="runnerTransparency" min="0" max="100" step="1"></label></div>
 <button type="button" id="runnerReset">Reset body</button></fieldset>
 <label>Sleeve & wool <select id="outfit">${styles.map(([name],i)=>`<option value="${i}" ${i>count?'disabled':''}>${name}${i>count?' · '+i+' achievements':''}</option>`).join('')}</select></label>
 ${runner.palette||runner.kit?'<small>Changing a color or outfit replaces its equipped cosmetic.</small>':''}
 <label>Run HUD <select id="hudStyle"><option value="standard">Standard</option><option value="minimal">Minimal</option></select></label>
 <label><input type="checkbox" id="medalPace" ${S.medalPace!==false?'checked':''}> Show medal countdown in Standard HUD</label>
 <small>${kn(B.dbg)} toggles diagnostics · ${kn(B.keys)} toggles keystrokes</small>
 <label><input type="checkbox" id="fpsMeter" ${S.fps?'checked':''}> Show FPS</label>
 <label><input type="checkbox" id="bridgeHelp" ${S.assist!==false?'checked':''}> Bridge aim assist</label>
 <label><input type="checkbox" id="landingHelp" ${S.landing?'checked':''}> Mark ground directly below while airborne (standard courses)</label>
 <button id="expandGame">Toggle fullscreen</button>`;
}
function bindVideo(){
 findUI('hudStyle').value=S.minimalHud?'minimal':'standard';
 findUI('hudStyle').onchange=e=>{S.minimalHud=e.target.value==='minimal';hud.classList.toggle('minimal',S.minimalHud);save()};
 findUI('medalPace').onchange=e=>{S.medalPace=e.target.checked;save()};
 findUI('quality').value=S.quality;
 findUI('quality').onchange=e=>{S.quality=e.target.value;updateDetail(S.quality==='high')};
 const refreshRunner=bindRunner();
 findUI('outfit').value=S.outfit||0;
 findUI('outfit').onchange=e=>{if(runner.kit)choose(PR,'kit','');S.outfit=+e.target.value;applyOutfit();refreshRunner();save()};
 findUI('fpsMeter').onchange=e=>{S.fps=e.target.checked;findUI('fps').textContent='';save()};
 findUI('landingHelp').onchange=e=>{S.landing=e.target.checked;landingMarker.visible=false;save()};
 findUI('bridgeHelp').onchange=e=>{
  S.assist=e.target.checked;builder?.setBridgeAssist(S.assist);
  if(woolOutline)woolOutline.userData.count=-1;
  save()
 };
 findUI('expandGame').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{toast('Fullscreen unavailable in this window')}
 };
}
function markIntroSeen(){
 if(!S.tutorialSeen){S.tutorialSeen=true;L.set('pl_set',S)}
}
function welcome(){
 ov.innerHTML='<section class="pn pierWelcome"><div class="vista">'+routePreview(introCourse)+'</div>'+
 '<div class="pierCopy"><small>PARKOUR LAB &nbsp; / &nbsp; FIRST PIER</small><h1>Your first run</h1>'+
 '<p>Jump across the docks, sprint over the long gaps and learn how to return to a checkpoint.</p>'+
 '<p class="pierGoal">Aim for 60 seconds. Take longer if you need to.</p>'+
 '<button class="pri" id="beginIntro">Start tutorial</button><button id="skipIntro">Skip to menu</button>'+
 '<small>Keyboard and mouse required. Replay anytime under How to play.</small></div></section>';
 findUI('beginIntro').onclick=tutorial;
 findUI('skipIntro').onclick=()=>{markIntroSeen();menu('campaign')};
}
function tutorial(){
 markIntroSeen();sprintControl.reset();G.friend=null;
 ACTIVE=COURSES;MENU_TAB='campaign';
 beginCourse(introCourse,{list:[introCourse]});
}
function lessonHint(){
 const el=findUI('lesson');
 if(!G.lesson){el.textContent='';return}
 G.lessonSprint=PS.sprint;
 const labels={};
 for(const k of ['f','jump','sprint','resp','l','r'])labels[k]=kn(B[k]);
 el.textContent=pierHint(G.lesson-1,labels,S.holdSprint,PS.sprint);
}
function lessonComplete(){
 G.done=G.paused=true;G.run=false;G.started=false;
 if(document.pointerLockElement)document.exitPointerLock();
 hud.style.display='none';ov.style.display='flex';sfx('win');
 ov.innerHTML='<section class="pn result"><small>FIRST PIER</small><h2>Tutorial complete</h2>'+
 '<strong class="award">'+fmt(G.t)+(G.t<=60?' · Goal reached':'')+'</strong>'+
 '<p>You made it across. Take those jumps into Dockside Dash.</p>'+
 '<button class="pri" id="introCampaign">Play Dockside Dash</button>'+
 '<button id="repeatIntro" data-retry>Retry tutorial</button><button id="introMenu">Menu</button></section>';
 findUI('introCampaign').onclick=()=>{ACTIVE=COURSES;start(0)};
 findUI('repeatIntro').onclick=tutorial;
 findUI('introMenu').onclick=()=>menu('campaign');
}
function settings(back){const row=(k,l,mn,mx,st)=>`<label>${l}: <b id="v_${k}">${S[k]}</b><input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${S[k]}"></label>`;
 ov.style.display='flex';ov.innerHTML=`<div class="pn"><h2>Settings</h2>${sprintOptions()}${row('mousePercent','Mouse sensitivity (%)',0,200,1)}${row('fov','Field of view (°)',30,110,1)}${row('fovEffects','FOV effects (%)',0,100,1)}${row('vol','Sound volume',0,1,.1)}<label><input type="checkbox" id="tp" ${S.tp?'checked':''}> Default to third-person camera</label>${row('chase','Third-person distance (blocks)',2,4,.25)}<small>Press ${kn(B.view)} to switch views. Scroll in third person to zoom.</small><label><input type="checkbox" id="xh2" ${S.xh?'checked':''}> Show crosshair</label><label><input type="checkbox" id="raceGhost" ${S.ghost!==false?'checked':''}> Race your fastest recorded run</label><small>Ghost recording starts on your next run. Saved on this device.</small><label><input type="checkbox" id="viewBobbing" ${S.bob?'checked':''}> View bobbing</label>${videoSettings()}<label>Interact with gates and trapdoors <select id="mouseUse">${Object.entries(mouseChoices).map(([k,v])=>`<option value="${k}" ${(S.mouseUse??'both')===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Timer position <select id="timerSide"><option value="left">Top left</option><option value="right">Top right</option><option value="center">Top center</option></select></label><button id="kb">Key bindings</button><button class="pri" id="bk">Back</button></div>`;
 ov.querySelectorAll('input[type=range][data-k]').forEach(e=>e.oninput=()=>{S[e.dataset.k]=+e.value;document.getElementById('v_'+e.dataset.k).textContent=e.value;save()});document.getElementById('raceGhost').onchange=e=>{
  S.ghost=e.target.checked;
  if(!S.ghost){G.friend=null;stopGhost()}
  save()
 };document.getElementById('mouseUse').onchange=e=>{S.mouseUse=e.target.value;save()};
 bindSprintOptions();const side=findUI('timerSide');side.value=S.timerSide||'left';
 side.onchange=()=>{hud.dataset.timer=S.timerSide=side.value;save()};
 document.getElementById('viewBobbing').onchange=e=>{S.bob=e.target.checked;save()};bindVideo();kb.onclick=()=>controlsPanel(()=>settings(back));tp.onchange=()=>{S.tp=tp.checked;setThirdPerson(S.tp);save()};xh2.onchange=()=>{S.xh=xh2.checked;save()};bk.onclick=back}
function pause(){if(!G.started||G.done)return;stopPlay(true);G.paused=true;builder?.cancel();G.useDown=false;G.usePressed=false;ov.style.display='flex';
 ov.innerHTML=`<div class="pn"><h2>Paused</h2><button class="pri" id="a">Resume</button><button id="b">Return to checkpoint</button><button id="c">${G.trial?'Restart trials':'Restart course'}</button><button id="d">Settings</button><button id="e">${PLAYTEST?'Back to editor':'Exit to menu'}</button></div>`;
 if(G.lesson){e.textContent='Skip tutorial';c.textContent='Restart tutorial'}
 a.onclick=resume;b.onclick=()=>{respawn(false,true);resume()};c.onclick=quickRetry;d.onclick=()=>settings(pause);
 if(G.trial?.practice){b.textContent='Restart challenge';b.onclick=retryPractice;c.textContent='Choose challenge';c.onclick=practiceMenu}
 e.onclick=PLAYTEST?()=>parent.postMessage({type:'pl-exit'},'*'):()=>menu(G.tab||MENU_TAB)}
let inviteCode=PLAYTEST?'':(QS.get('room')||'').trim().toUpperCase();
if(inviteCode)history.replaceState(null,'',location.pathname);
function openInitialScreen(){
const ghostHash=!PLAYTEST&&!inviteCode&&location.hash.startsWith('#ghost=')?location.hash:'';
// Pasting a fragment into the current tab does not reload the document.
if(!PLAYTEST)window.addEventListener('hashchange',()=>{
 if(!location.hash.startsWith('#ghost=')||G.online||closeLobby)return;
 if(G.paused&&ov.querySelector('#myRuns,#rxRuns,#beginIntro,.runBook,.resultActions,.pierWelcome')){
  challengeGhost(location.hash);
 }else toast('Open the ghost link in a new tab to keep this run.');
});
const shared=ghostHash?null:readRoute(location.search);
if(shared&&!PLAYTEST){RX=shared;MENU_TAB='remix';saveRX();history.replaceState(null,'',location.pathname)}
load(PLAYTEST?CUSTOM[0]:COURSES[0]);
 G.camP.set(0,3,6);
 if(PLAYTEST){start(0);pause();return}
 if(ghostHash)return challengeGhost(ghostHash);
 if(offerIntro({seen:S.tutorialSeen,attempts:PR.attempts,invite:inviteCode,shared,playtest:PLAYTEST}))return welcome();
 menu(inviteCode?'multiplayer':MENU_TAB);
}
function currentSeed(){return routeQuery(RX)}

function captureBinding(e){
 if(!bindCap)return false;
 e.preventDefault();
 if(e.code!=='Escape'){
  B[bindCap]=e.code;
  if(bindCap==='restart')syncRetryKey();
  L.set('pl_keys',B);
 }
 bindCap=null;
 controlsPanel();
 return true;
}

return {
  openInitialScreen, remixPlay, menu, lessonComplete, xpPanel, favorite, shareRun,
  showBoard, copyRoute, start, retryPractice, startPractice, practiceMenu, captureBinding,
  pause, lessonHint, cancelGeneration, currentSeed, applyOutfit
};
}
