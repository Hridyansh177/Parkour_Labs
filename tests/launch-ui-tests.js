import {browserSource} from './browser-source.js';
import assert from 'node:assert/strict';
import {impactPool} from '../src/world-effects.js';
import {MAIN_ROUTES as MAIN,buildCourse} from '../src/courses.js';
import {createCoach,coachTip} from '../src/campaign-coach.js';
import {dailyProgress} from '../src/launch.js';
import {glyph} from '../src/menu-scene.js';
const page=browserSource('html','game-state','world-renderer','ghost-race','game','results','run-hud','menus','input','render-loop');
// Campaign milestones are derived from distinct main clears, independent of XP.
{
 const PR={done:{},best:{},daily:{}},S={},ov={style:{}},hud={style:{}};
 const buttons={},G={falls:1,t:48.35},document={documentElement:{hasAttribute:()=>false}};
 let played,focused;
 const ctx={MAIN,COURSES:MAIN,PR,S,ov,hud,G,document,DEV:false,glyph,dailyProgress,
  CHAPTERS:Array.from({length:5},(_,i)=>['Chapter',MAIN.slice(i*4,i*4+4).map(c=>c.id),[]]),
  byId:new Map(MAIN.map(c=>[c.id,c])),utcDay:()=>'2026-01-01',harbourArt:'',
  fmt:n=>n.toFixed(2)+'s',medalOf:()=>'',courseGoal:()=>'Silver target',
  leaveLesson:()=>{},sfx:()=>{},tutorial:()=>{},start:i=>played=i,
  findUI:id=>buttons[id]??={focus(){focused=id}}};
 const menu=browserSource('menus');
 const build=new Function(...Object.keys(ctx),'let ACTIVE;'+
  menu.slice(menu.indexOf('let chapterIndex='),menu.indexOf('function wireCampaign('))+
  menu.slice(menu.indexOf('function lessonComplete('),menu.indexOf('function settings(back)'))+
  'return {campaignGrid,lessonComplete,openingGoal}');
 const {campaignGrid,lessonComplete,openingGoal}=build(...Object.values(ctx));
 lessonComplete();
 assert.equal(focused,'introCampaign');
 assert.match(ov.innerHTML,/Play Dockside Dash/);
 buttons.introCampaign.onclick();assert.equal(played,0);
 assert.match(campaignGrid(),/Start here[\s\S]*First medal[\s\S]*44.00s/);
 assert.match(campaignGrid(),/class="moreChallenges"/);
 assert.doesNotMatch(openingGoal({name:'Practice',objective:'Turn left'}),/Bronze/);
 PR.book={recent:{}};
 assert.match(campaignGrid(),/First medal/);
 for(let i=0;i<3;i++){
  PR.done[MAIN[i].id]=true;PR.best[MAIN[i].id]=21;
  const grid=campaignGrid();
  assert.ok(grid.includes('aria-label="Play '+MAIN[i+1].name+'"'));
  assert.equal(grid.includes('Personal best'),i<2);
  assert.equal(grid.includes('campaignMissions'),i===2);
  assert.ok(grid.includes('id="dailyRun"')&&grid.includes('id="board"'));
 }
 document.documentElement.hasAttribute=()=>true;
 assert.match(campaignGrid(),/offlineBoard/);
 assert.doesNotMatch(campaignGrid(),/id="board"/);
 for(const c of MAIN)PR.done[c.id]=true;
 assert.doesNotMatch(campaignGrid(),/Up next|Start here|First medal/);
 assert.match(campaignGrid(),/Replay course/);
 console.log('First Pier handoff, Campaign milestones and static rankings passed');
}
// Exercise the fast retry cleanup without loading a scene or stepping physics.
{
 const setup=page.slice(page.indexOf('function beginCourse('),page.indexOf('// ---------- Game tick'));
 const cleanup=setup.slice(setup.indexOf('impacts.clear();'),setup.indexOf('else load(c);'));
 const clearRun=new Function('impacts','rt','builder','reuse',cleanup);
 const pool=impactPool({Matrix4:class{},Color:class{}},null);
 let resets=0,clears=0;
 const rt={reset(){resets++}};
 clearRun(pool,rt,null,true);
 clearRun(pool,rt,{clear(){clears++}},true);
 assert.equal(resets,2);
 assert.equal(clears,1);
}
for(const item of ['dailyRun','copyRoute','profileBook','downloadSave','importSave','showBoard','recordRun(PR','readRoute(location.search)','icon.svg','launch.css']){
 assert.ok(page.includes(item),item);
}
const frame=page.slice(page.indexOf('function frame(now)'),page.indexOf("document.addEventListener('visibilitychange'"));
for(const item of ['fetch(','localStorage','recordRun(','routeQuery(','JSON.stringify'])assert.ok(!frame.includes(item),item);
for(const item of ['function watchReplay','function practicePoint','function tutorial','function videoSettings','function quickRetry','landingMarker','requestFullscreen','fpsMeter','setBridgeAssist','applyOutfit'])assert.ok(page.includes(item),item);
assert.ok(page.indexOf('if(G.manual)return')<page.indexOf('const ghostResult=saveGhost()')&&page.includes('if(G.manual)return'));
// Exercise the actual playback branch without a WebGL renderer.
const pose={position:{set(x,y,z){Object.assign(this,{x,y,z})}},material:{},scale:{},rotation:{},instanceMatrix:{}};
const playback=new Function('ghostBody','ghostPart','replay','viewer','ghostStride','TICK',
 page.slice(page.indexOf('function ghostFrame('),page.indexOf('function practicePoint('))+';ghostFrame(false,0,null)');
const replay={frames:[0,0,0,0,1.8, 1,0,0,0,1.8, 80,0,0,0,-1.8]};
playback(pose,()=>{},replay,{time:.025},5,.05);
assert.equal(pose.position.x,.5);
playback(pose,()=>{},replay,{time:.075},5,.05);
assert.equal(pose.position.x,1,'never interpolate across respawns');
playback(pose,()=>{},replay,{time:.1},5,.05);
assert.equal(pose.position.x,80,'show final recorded position');
assert.ok(page.includes('data-celebrate'),'PB only celebration');
const practice=new Function('G','PS','UI','toast','B','kn','builder','replay','ghostKey',
 page.slice(page.indexOf('function practicePoint()'),page.indexOf('function stopGhost('))+';practicePoint();return {replay,ghostKey}');
const g={},hud={split:{}},state={ground:true,on:{kind:'platform'},x:2,y:4,z:6};
const saved=practice(g,state,hud,()=>{},{},String,null,{},'course');
assert.equal(g.manual.z,6);
assert.equal(saved.ghostKey,'');
assert.equal(saved.replay,null);
assert.match(hud.split.textContent,/Unranked/);
console.log('Launch UI and gameplay loop checks passed');

// Exercise the run display without WebGL and count text/markup writes on idle updates.
{
 const dock=MAIN[0],plats=buildCourse(dock).solids;
 const done=Object.fromEntries(MAIN.slice(1,4).map(c=>[c.id,true]));
 assert.equal(createCoach(MAIN,dock,done),null);
 assert.equal(createCoach(MAIN,dock,{[dock.id]:true}),null);
 assert.equal(createCoach(MAIN,{},{}),null);
 assert.equal(createCoach(MAIN,dock,{}).tip,'');
 const tip=(attempt,controls={})=>coachTip(dock,plats,13,attempt,{jump:'J',sprint:'X',...controls});
 assert.equal(tip({misses:1}),'');
 assert.match(tip({misses:2,jumped:false}),/Press J/);
 const missed={misses:2,jumped:true,sprinting:false};
 assert.match(tip(missed),/sprint \(X\)/);
 assert.match(tip(missed,{hold:true}),/Hold X/);
 assert.match(tip(missed,{enabled:true}),/Sprint is on/);
 assert.doesNotMatch(tip({...missed,sprinting:true}),/sprint/i);
}
{
 let writes=0;
 const nodes={};
 function element(id){
  return nodes[id]??={style:{},get textContent(){return this.value??''},
   set textContent(value){this.value=value;writes++},set innerHTML(value){this.value=value;writes++}};
 }
 const settings={},state={tab:'campaign',t:5,falls:1,rules:{checkpointsActive:true,lives:Infinity},splits:{rows:[1]}};
 const course={name:'Run',medals:[40,30,20],objective:'Jump'};
 const display=new Function('document','hud','G','S','UI',`
 const hudSchedule={};
 const PR={best:{id:35}},fmt=t=>t.toFixed(2)+'s',LIBRARY_COURSES=[],PS={sprint:true},
 cpTotal=2,progress=()=>40,replay=null,trialHud=()=>['Trial','10 points'],rhythmHud=()=>'',
 courseGoal=()=>G.obs?'Bridge':'',MODIFIER_IDS=[];
 ${page.slice(page.indexOf('const runUI='),page.indexOf('function trialHud('))}
 return {setupHud,updateRunHud};`)({getElementById:element},{classList:{toggle(){}}},state,settings,{info:element('info'),right:element('right')});
 const start=c=>{display.setupHud(c,'id');display.updateRunHud(c,{})};
 start(course);
 assert.equal(nodes.checkCount.value,'CP 1/2');
 assert.match(nodes.pace.value,/Silver.*25.0s left/);
 assert.equal(nodes.paceTrack.hidden,false);
 assert.equal(nodes.paceFill.style.transform,'scaleX(0.84)');
 assert.equal(nodes.info.value,'Jump');
 writes=0;
 for(let i=0;i<100;i++)display.updateRunHud(course,{});
 assert.equal(writes,0);
 state.t=13;settings.medalPace=false;
 display.updateRunHud(course,{});
 assert.equal(nodes.info.value,'');
 assert.equal(nodes.pace.value,'Silver · 30.00s');
 assert.equal(nodes.paceTrack.hidden,true);
 state.coach={tip:''};state.routeStep=2;settings.medalPace=true;
 const dock={...course,id:'route-quay-v2',medals:[44,27,18]};
 display.setupHud(dock,'unplayed');display.updateRunHud(dock,{});
 assert.match(nodes.info.value,/right.*pier/);
 state.t=45;display.updateRunHud(dock,{});
 assert.equal(nodes.info.value,'');
 assert.match(nodes.pace.value,/finish still counts/);
 assert.equal(nodes.paceTrack.hidden,true);
 state.falls++;display.updateRunHud(dock,{});
 assert.match(nodes.info.value,/right.*pier/);
 state.coach.tip='Specific tip';display.updateRunHud(dock,{});
 assert.equal(nodes.info.value,'Specific tip');
 settings.coaching=false;display.updateRunHud(dock,{});
 assert.equal(nodes.info.value,'Jump');
 assert.match(nodes.pace.value,/over/);
 state.coach=null;state.falls=1;state.t=13;
 state.trial={};start({});
 assert.equal(nodes.info.value,'Trial');
 state.trial=null;state.obs={};start({});
 assert.equal(nodes.info.value,'Bridge');
 state.obs=null;start(course);
 assert.equal(nodes.info.value,'Jump');
 settings.minimalHud=true;state.rules.lives=3;state.tab='remix';
 start({name:'Mixed',remix:{mods:{}}});
 assert.equal(nodes.fallCount.value,'Falls 1/3');
 console.log('HUD transitions and unchanged display checks passed');
}

// Compare individual legs against the previous PB, including a faster overall run.
{
 const view=new Function(page.slice(page.indexOf('function finishHeader('),page.indexOf('function finish(){'))+';return finishHeader')();
 const milestone=new Function(page.slice(page.indexOf('function campaignMilestone('),page.indexOf('function finish(){'))+';return campaignMilestone')();
 const profile={best:{},done:{}},dock=MAIN[0];
 assert.equal(milestone(dock,47,MAIN,profile),'First clear');
 profile.done[dock.id]=true;profile.best[dock.id]=47;
 assert.equal(milestone(dock,44,MAIN,profile),'First Campaign medal');
 profile.best[dock.id]=44;
 assert.equal(milestone(dock,40,MAIN,profile),'');
 assert.match(view(dock,44,47,1,1,'First Campaign medal',80),/Bronze[\s\S]*\+80 XP/);
 assert.doesNotMatch(view(dock,47,undefined,0,1,'First clear'),/Bronze|Previous best/);
 const course={name:'Sprint',medals:[22,16,12]};
 assert.match(view(course,12,undefined,0),/First clear/);
 assert.match(view(course,12,undefined,0),/All medals earned/);
 assert.match(view(course,14.05,undefined,0),/Cut 2.05s for Gold/);
 assert.doesNotMatch(view(course,12,undefined,0),/Previous best/);
 assert.match(view(course,12,12,0),/Matched personal best/);
 assert.match(view(course,12,14,0),/−2.00s/);
 assert.match(view(course,14,12,1),/\+2.00s/);
 const recap=new Function('G','PR','bestKey','fmt',page.slice(page.indexOf('function splitLabel('),page.indexOf('function runXP('))+';return finishSplits()');
 const finish=rows=>recap({course,t:12,splits:{rows,finish:()=>({delta:-1})}},{},()=>'',t=>t.toFixed(2)+'s').html;
 assert.match(finish([{number:1,time:4,delta:-2},{number:2,time:9,delta:-.5}]),/CP 1 → CP 2.*\+1.50s/);
 assert.doesNotMatch(finish([{number:2,time:6,delta:null}]),/Most time lost/);
 let clicks=0;
 const overlay={querySelector:()=>({click(){clicks++}})};
 const retry=new Function('ov','G','B',page.slice(page.indexOf('function retryFromResult('),page.indexOf('function quickRetry('))+';return retryFromResult')(overlay,{done:true,paused:true},{restart:'KeyY'});
 const event={code:'KeyY',preventDefault(){}};
 assert.equal(retry({...event,code:'KeyT'}),false);
 assert.equal(retry({...event,repeat:true}),false);
 assert.equal(retry({...event,target:{matches:()=>true}}),false);
 assert.equal(retry(event),true);
 overlay.querySelector=()=>null;
 assert.equal(retry(event),false);
 assert.equal(clicks,1);
 console.log('Finish comparisons, segment loss and remapped retry passed');
}
