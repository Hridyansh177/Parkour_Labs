// Shared settings, profile and live course bindings. Heavy modes load on demand.
import { createRecorder } from './verified-run.js';
import { COURSES as CAMPAIGN, FIRE_ESCAPE, LIBRARY_COURSES, MAIN_ROUTES as MAIN, ROOFTOP, buildCourse } from './courses.js';
import { TRAINING_COURSES } from './training-courses.js';
import { normalizeCourse } from './course-builder.js';
import { createSprintControl, migrateSprintKey } from './sprint-control.js';
import { awards, backup, restore } from './launch.js';
import { newProfile, playClock, validProfile } from './profile.js';
import { createProgress, validProgress } from './progression.js';
import { initRewards, syncChapters, validRewards } from './rewards.js';
import { validMissions } from './missions.js';
import { archiveBeacon } from './beacon.js';
import { archiveVent } from './vent.js';
import { archiveDelta } from './delta.js';
import { archiveSpillway } from './spillway.js';
import { archiveSpring } from './spring.js';
import { archiveTunnel } from './tunnel.js';
import { archiveSlalom } from './slalom.js';
import { archiveBell } from './bell.js';
import { archiveWindows } from './window-walk.js';
import { archiveFinalRoutes } from './final-routes.js';
import { archiveVault } from './vault.js';
import { archiveCrane } from './crane.js';
import { archiveFreight } from './freight.js';
import { archiveNeedle } from './needle.js';
import { archiveDrift } from './drift.js';
import { archiveRelay } from './relay.js';
import { archiveBreakwater } from './breakwater.js';
import { archiveClock } from './clockwork.js';
import { archiveSwitchback } from './switchback.js';
import { archiveSummit } from './summit.js';
import { archiveCampaignRoutes } from './route-guide.js';
import { validCosmetics } from './cosmetics.js';
import { createState } from './physics.js';
import { createTimingTracker } from './practice-hud.js';

const runRecorder=createRecorder();
let createBuilder,BUILD;
let trailer,loadPrototype;
// dev-only:start
const DEV=new URLSearchParams(location.search).has('dev');
if(DEV)loadPrototype=()=>import('./millrace.js');
const DEV_COURSES=DEV?(await import('./dev-courses.js')).DEV_COURSES:[];
if(['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('record')==='1'){
 trailer=await import('./trailer-recorder.js');
}
// dev-only:end
let generateRemix,remixId,mixedId,obstacleLayout,compileMixed,classicThemes,themeForSeed,mixedScenery;
let trials=[],trialRun,createCourse,checkpoint,courseData,practiceRows,createPractice,createMillrace,millraceRows;
let obstacleThemes,obstacleScenery,OBSTACLE_COURSES=[];
let openLobby,trialsHome,remixHome,remixScenery,courseHome;
const modeImports={
 multiplayer:async()=>{
  const lobby=await import('../multiplayer/lobby.js');
  await lobby.loadStyles();
  openLobby=lobby.openLobby;
 },
 trials:async()=>{
  [{courses:trials,createRace:trialRun,createCourse,checkpoint,courseData,practiceRows,createPractice},{trialsHome},{createMillrace,millraceRows}]=await Promise.all([import('./mcc28.js'),import('./trials-menu.js'),loadPrototype?.()??{}]);
 },
 remix:async()=>{
  [{generateClassic:generateRemix,classicId:remixId},{mixedId,obstacleLayout,compileMixed},{classicThemes,themeForSeed,mixedScenery},{remixHome,remixScenery}]=await Promise.all([
   import('./remix.js'),import('./mixed.js'),import('./mixed-scenery.js'),import('./remix-menu.js')]);
 },
 custom:async()=>{({courseHome}=await import('./course-menu.js'))},
 obstacles:async()=>{
  [{createBuilder,BUILD},{obstacleThemes,obstacleScenery},{OBSTACLE_COURSES},{courseHome}]=await Promise.all([
   import('./building.js'),import('./obstacle-scenery.js'),import('./obstacle-courses.js'),import('./course-menu.js')]);
 }
};
// Four new routes per chapter. Practice retains its original records.
const CHAPTERS=[
 ['Find your feet',['t-gap-basics','b1-hops','t-sprint-launch','b2-sprint','t-diagonal-drift','t-upward-bound','b3-levels','b5-chains']],
 ['Change of pace',['t-three-block','i3-threes','t-momentum-line','i4-ceilings']],
 ['Around the bend',['t-neo-intro','neo','i2-corners']],
 ['Under pressure',['t-double-neo','a1-neo-gauntlet','a3-fours','t-quad-run','a4-quads','t-final-mix','a5-finale']],
 ['Summit',['marathon']]
].map(([name,extra],i)=>[name,MAIN.slice(i*4,i*4+4).map(c=>c.id),extra]);
const byId=new Map([...MAIN,...CAMPAIGN,...TRAINING_COURSES,...LIBRARY_COURSES].map(c=>[c.id,c]));
const PRACTICE=CHAPTERS.flatMap(([,_,ids])=>ids.map(id=>byId.get(id)));
const COURSES=[...MAIN,...PRACTICE,...(DEV?[...DEV_COURSES,ROOFTOP,FIRE_ESCAPE]:[])];
// Course Builder: published courses (localStorage pl_published) form the 'My courses' tab; ?playtest runs the editor's draft.
const QS=new URLSearchParams(location.search),PLAYTEST=QS.has('playtest');
const readCustom=k=>{try{return Object.values(JSON.parse(localStorage.getItem(k)||'{}')).flatMap(c=>{try{const n=normalizeCourse(c);buildCourse(n);return[n]}catch(e){return[]}})}catch(e){return[]}};
const CUSTOM=readCustom(PLAYTEST?'pl_playtest':'pl_published');
if(DEV||CUSTOM.some(c=>c.buildBounds))await modeImports.obstacles();
const REMIX=[]; // the one generated course currently loaded in the Remix tab
const listFor=t=>t==='trials'?trials:t==='custom'?CUSTOM:t==='remix'?REMIX:t==='obstacles'?OBSTACLE_COURSES:COURSES;
const tabOf=l=>l===trials?'trials':l===CUSTOM?'custom':l===REMIX?'remix':l===OBSTACLE_COURSES?'obstacles':'campaign';
// ---------- Config ----------
// Minecraft-style tick physics (20 TPS). Units: blocks, blocks per tick.
const TICK=.05;
const MAT={wall:0x4b5560,ice:0xa8e6ff,n:0x7a8794,cp:0x35e0e8,start:0x8be02a,finish:0xffd23f,slime:0x59d86b,wood:0xa9783f,ladder:0xc89a5c,trapdoor:0x8a5d2e};
// ---------- Storage ----------
const L={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v&&typeof v==='object'?{...d,...v}:d}catch(e){return d}},set(k,v){if(trailer)return;try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let S=L.get('pl_set',{sens:1,fov:100,tp:false,vol:.5,xh:true,fovk:true});delete S.jbuf;delete S.slide;
S.music??=S.vol===0?0:.2;
S.fovEffects??=S.fovk?100:0;
if(S.mousePercent===undefined){
 // Keep customised turn rates close to the old linear slider on migration.
 S.mousePercent=S.sens===1?100:Math.max(0,Math.min(200,Math.round((Math.cbrt(.0022*(S.sens||1)*180/Math.PI/1.2)-.2)*200/.6)));

 L.set('pl_set',S);
}
// Older saves enabled bobbing automatically. Start steady until the player opts in.
if(!S.bobDefaultUpdated){
 S.bob=false;
 S.bobDefaultUpdated=true;
 L.set('pl_set',S);
}
const BD={f:'KeyW',b:'KeyS',l:'KeyA',r:'KeyD',jump:'Space',sneak:'ShiftLeft',sprint:'KeyF',view:'KeyV',resp:'KeyR',restart:'KeyT',mark:'KeyP',use:'KeyE',leave:'KeyQ',dbg:'KeyG',keys:'KeyK'};
const mouseChoices={both:'Either button',left:'Left-click',right:'Right-click',off:'Keyboard only'};
function interactHint(){
 const mode=S.mouseUse??'both';
 return mode==='off'?kn(B.use):(mode==='both'?'Left or right-click':mouseChoices[mode])+' / '+kn(B.use);
}
let B={...BD,...L.get('pl_keys',BD)};
if(!S.sprintBindingUpdated){
 if(migrateSprintKey(B,S))L.set('pl_keys',B);
 L.set('pl_set',S);
}
if(trailer)Object.assign(S,{bob:true,tp:false,ghost:false});
const sprintControl=createSprintControl(S);
const kn=c=>String(c).replace(/^(Key|Digit)/,'').replace(/(Left|Right)$/,' $1');
// Take one recoverable snapshot at startup, never inside movement or render ticks.
let recoveredProgress=false;
try{
 const current=!trailer&&localStorage.getItem('pl_prog');
 if(current&&localStorage.getItem('pl_migrate')==='1.18.1'){
  let value;
  try{value=JSON.parse(current)}catch{}
  if(value?.best&&value?.done&&Number.isFinite(value.attempts)&&Number.isFinite(value.falls)){
   const snapshot=backup({pl_prog:value});
   restore(snapshot);
   localStorage.setItem('pl_recovery',snapshot);
  }else{
   const prior=restore(localStorage.getItem('pl_recovery'));
   localStorage.setItem('pl_prog',JSON.stringify(prior.pl_prog));recoveredProgress=true;
  }
 }
}catch{}
let PR=L.get('pl_prog',{best:{},done:{},falls:0,attempts:0});
// 1.18.1 migration (one-time): 1.8.9 times/medals are not comparable to 1.18.1 movement, so progress and
// custom courses are reset. Key bindings and display settings are kept.
try{
  if(!trailer&&localStorage.getItem('pl_migrate')!=='1.18.1'){
    PR={best:{},done:{},falls:0,attempts:0};
    L.set('pl_prog',PR);L.set('pl_set',S);
    localStorage.removeItem('pl_published');localStorage.removeItem('pl_playtest');
    localStorage.setItem('pl_migrate','1.18.1');
  }
  // Remix v2: the same id now maps to different patterns, so old Remix bests/completions are not comparable.
  if(PR.remixGen!==2){
    PR.best=PR.best||{};PR.done=PR.done||{};
    for(const k of Object.keys(PR.best))if(k.startsWith('remix-'))delete PR.best[k];
    for(const k of Object.keys(PR.done))if(k.startsWith('remix-'))delete PR.done[k];
    PR.remixGen=2;L.set('pl_prog',PR);
  }
}catch(e){}
// Keep earned progress. The old pier's times, splits and ghosts belong to its layout.
function carryDocksideClear(p){
 if(p.done['route-quay']||p.best['route-quay']!==undefined)p.done['route-quay-v2']=true;
 if(p.clean?.['route-quay'])p.clean['route-quay-v2']=true;
}
carryDocksideClear(PR);
if(!validProfile(PR.profile))PR.profile=newProfile();
if(!validProgress(PR.progress)){
 PR.progress=createProgress(PR,[...MAIN,...PRACTICE],L.get('pl_mcc28',{}).score);
 L.set('pl_prog',PR);
}
if(!validRewards(PR.rewards)){
 initRewards(PR,MAIN,PRACTICE,L.get('pl_mcc28',{}).score,awards(PR));
 L.set('pl_prog',PR);
}
if(!validMissions(PR.missions))delete PR.missions;
archiveBeacon(PR);
archiveVent(PR);
archiveDelta(PR);
archiveSpillway(PR);
archiveSpring(PR);
archiveTunnel(PR);
archiveSlalom(PR);
archiveBell(PR);
archiveWindows(PR);
archiveFinalRoutes(PR);
archiveVault(PR);
archiveCrane(PR);
archiveFreight(PR);
archiveNeedle(PR);
archiveDrift(PR);
archiveRelay(PR);
archiveBreakwater(PR);
archiveClock(PR);
archiveSwitchback(PR);
archiveSummit(PR);
archiveCampaignRoutes(PR,MAIN);
if(syncChapters(PR,MAIN))L.set('pl_prog',PR);
if(!validCosmetics(PR))delete PR.cosmetics;
const save=()=>{L.set('pl_set',S);L.set('pl_prog',PR)};
// ---------- Game state ----------
// The HTML shell starts Three.js in parallel with the module graph.
await engineReady;
const activeTime=playClock();
function trackPlay(){
 if(!G.lesson&&!G.online&&!PLAYTEST&&!document.hidden&&!G.paused&&!G.done)activeTime.start(G.tab,performance.now());
}
function stopPlay(persist=false){
 if(activeTime.stop(PR.profile,performance.now())&&persist)L.set('pl_prog',PR);
}
const G={stopPlay,course:null,idx:0,list:null,tab:'campaign',run:false,paused:true,started:false,t:0,falls:0,cp:0,rp:null,coy:0,buf:0,yaw:0,pitch:0,useDown:false,usePressed:false,keys:{},splits:null,done:false,camP:new THREE.Vector3(),obs:null,obsStart:false};
const PS=createState(); // the single physics state (x,y,z,vx,vy,vz,ground,on,sprint,jcd,pose,fallDistance,ladder)
const keys=G.keys;
function toast(s){const t=document.getElementById('toast');t.textContent=s;t.style.opacity=1;clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.opacity=0,1400)}
const fmt=t=>t===undefined?'—':t.toFixed(2)+'s';
const medalOf=(c,t)=>t===undefined?'':t<=c.medals[2]?'🥇 Gold':t<=c.medals[1]?'🥈 Silver':t<=c.medals[0]?'🥉 Bronze':'Finished';
function courseGoal(c,tab,falls){
 if(c.mode==='obstacles'){
  const biome=obstacleThemes[c.id].name;
  if(falls===undefined)return biome+' · Par '+c.par+'s<br>'+c.hints[0];
  return (c.hints[G.cp?1:0]||c.hints[0])+'<br>'+kn(B.sneak)+' to sneak · Right-click once per block · Left-click to remove';
 }
 if(tab==='campaign'&&LIBRARY_COURSES.includes(c))return falls===undefined?(PR.clean?.[c.id]?'Clean run earned':'Goal · Zero falls'):(falls?'Clean run missed':'Clean run active');
 if(tab!=='campaign'||!c.medals)return '';
 const best=PR.best[c.id]??Infinity,i=c.medals.findIndex(t=>best>t);
 return i<0?'Gold earned':['Bronze','Silver','Gold'][i]+' target · '+fmt(c.medals[i]);
}
const medalNames=['Stone','Bronze','Silver','Gold'];
const medalLine=r=>r.medals.map((n,i)=>n+' '+medalNames[i]).join(' · ');
const utcDay=()=>new Date().toISOString().slice(0,10);
const findUI=id=>document.getElementById(id);
const bestKey=c=>c.mode==='obstacles'?c.id+'@routes2':c.id;
let TM=createTimingTracker();

function resetTiming(){TM=createTimingTracker()}
function resetBindings(){B={...BD}}
function consumeRecovery(){
 const recovered=recoveredProgress;
 recoveredProgress=false;
 return recovered;
}
function resetProgress(){
 PR={best:{},done:{},falls:0,attempts:0,remixGen:2,campaignVersion:5,beaconVersion:2,ventVersion:2,deltaVersion:2,spillwayVersion:3,springVersion:2,tunnelVersion:2,slalomVersion:3,bellVersion:2,windowVersion:2,finalRoutesVersion:2,vaultVersion:3,craneVersion:3,freightVersion:3,needleVersion:3,driftVersion:4,relayVersion:3,breakwaterVersion:3,clockVersion:3,switchbackVersion:3,summitVersion:4,profile:newProfile()};
}

export {
  trialsHome, createMillrace, millraceRows, remixHome, remixScenery, courseHome,
  B, BUILD, CHAPTERS, COURSES, CUSTOM, DEV, DEV_COURSES,
  G, L, MAT, OBSTACLE_COURSES, PLAYTEST, PR, PRACTICE,
  PS, QS, REMIX, S, TICK, TM, bestKey,
  byId, checkpoint, classicThemes, compileMixed, consumeRecovery, courseData, courseGoal,
  createBuilder, createCourse, createPractice, findUI, fmt, generateRemix, interactHint,
  keys, kn, listFor, medalLine, medalNames, medalOf, mixedId,
  mixedScenery, modeImports, mouseChoices, obstacleLayout, obstacleScenery, obstacleThemes, openLobby,
  practiceRows, remixId, resetBindings, resetProgress, resetTiming, runRecorder, save,
  sprintControl, stopPlay, tabOf, themeForSeed, toast, trackPlay, trialRun,
  trials, utcDay, trailer
};
