import assert from 'node:assert/strict';
import {browserSource} from './browser-source.js';
import {createProgress,levelInfo,levelFloor,credit,prestige,validProgress} from '../src/progression.js';
import {backup,restore} from '../src/launch.js';

const empty=()=>({best:{},done:{},falls:0,attempts:0});
const fresh=()=>createProgress(empty());
const run={mode:'campaign',key:'route-one',difficulty:'Beginner'};
for(let i=1;i<=100;i++){
 const p={...fresh(),xp:levelFloor(i)};
 assert.equal(levelInfo(p).level,i);
 if(i>1)assert.equal(levelInfo({...p,xp:p.xp-1}).level,i-1);
}
let p=fresh();
assert.equal(levelInfo(p).rank,'Rookie');
assert.equal(prestige(p),false);
const repeats=Array.from({length:4},()=>credit(p,run).amount);
assert.deepEqual(repeats,[40,20,10,4]);
for(let i=0;i<8;i++)assert.equal(credit(p,{...run,key:'route-'+i}).amount,40);
assert.equal(p.recent.length,8);
assert.equal(credit(p,run).amount,40);
assert.equal(credit(fresh(),{...run,first:true,clean:true,medal:3}).amount,94);
assert.equal(credit(fresh(),{...run,pb:true,medal:2}).amount,60);
assert.equal(credit(fresh(),{...run,medal:1}).amount,44);
for(const mode of ['custom','dev','practice','playtest']){
 const state=fresh();
 assert.equal(credit(state,{...run,mode}).amount,0);
 assert.deepEqual(state,fresh());
}
const daily={mode:'remix',key:'remix-a-day',difficulty:'Advanced',mixed:true,day:'2027-01-03'};
const d=fresh();
assert.equal(credit(d,daily).amount,230);
assert.equal(credit(d,daily).amount,40);
assert.equal(credit(d,{...daily,key:'new',day:null}).amount,80);
assert.equal(credit(fresh(),{...daily,day:null,mixed:false,difficulty:'Nightmare'}).amount,130);
assert.equal(credit(fresh(),{mode:'obstacles',key:'obs-4@routes2',difficulty:'Expert'}).amount,150);
assert.equal(credit(fresh(),{mode:'trials',score:90}).amount,450);
assert.equal(credit(fresh(),{mode:'trials',score:0}).amount,0);
for(let i=1;i<=10;i++){
 p.xp=levelFloor(100)-1;
 assert.equal(credit(p,run).amount,1);
 assert.equal(levelInfo(p).rank,'Mythic');
 assert.equal(prestige(p),true);
 assert.equal(p.prestige,i);
 assert.equal(levelInfo(p).level,1);
 assert.equal(prestige(p),false);
}
p.xp=levelFloor(100);
assert.equal(prestige(p),false);
assert.equal(credit(p,run).amount,0);
assert.ok(validProgress(p));
console.log('Level boundaries, bonuses, repeats, exclusions and prestige passed');

for(const [n,difficulty,amount] of [[5,'Master',180],[6,'Insane',215],[7,'Nightmare',250]]){
 assert.equal(credit(fresh(),{mode:'obstacles',key:'obs-'+n+'@routes2',difficulty}).amount,amount);
}
const old={...empty(),best:{'route-one':21,'obs-1@routes2':35,'remix-i-42-msj-classic':22,'custom-1':8},daily:{'2027-01-03':22}};
const migrated=createProgress(old,[{id:'route-one',difficulty:'Beginner'}],10);
assert.equal(migrated.xp,40+50+40+150+50);
const data={pl_prog:{...old,progress:migrated},pl_mcc28:{score:10}};
assert.deepEqual(restore(backup(data)),data);
assert.deepEqual(createProgress(restore(backup(data)).pl_prog,[],90),migrated);
assert.equal(credit(migrated,daily).amount,80);
for(const invalid of [{xp:-1},{xp:1.5},{xp:levelFloor(100)+1},{prestige:11},{recent:Array(9).fill('x')},{version:2},{lastDaily:123}]){
 assert.throws(()=>restore(backup({pl_prog:{...old,progress:{...migrated,...invalid}}})));
}
console.log('One-time migration, backup round trip and invalid data passed');

import {runInNewContext} from 'node:vm';
const html=browserSource('results','menus','render-loop');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const course={id:'route-one',difficulty:'Beginner',medals:[55,40,25]};
const ui={PR:{...empty(),progress:fresh()},G:{course,tab:'campaign',falls:0,t:20},MAIN:[course],PRACTICE:[],
 PLAYTEST:false,credit,levelInfo,prestige,bestKey:c=>c.id,utcDay:()=>daily.day,confirm:()=>true,
 localStorage:{setItem(){}},stats(){},toast(){}};
runInNewContext(section('function runXP(','function finish(){')+section('function xpLabel(','function profileBook()'),ui);
assert.equal(ui.runXP(undefined,true).amount,94);
for(const tab of ['custom','campaign']){
 ui.G.tab=tab;ui.G.course={...course};
 assert.equal(ui.runXP(undefined,true).amount,0);
}
ui.G.tab='remix';ui.G.course={...course,remix:{difficulty:'Advanced',mixed:true,day:daily.day}};
assert.equal(ui.runXP(30,true).amount,318);
assert.equal(ui.runXP(20,false).amount,74);
ui.PLAYTEST=true;
assert.equal(ui.runXP(undefined,true).amount,0);
assert.ok(ui.xpPanel().includes('XP'));
ui.PR.progress.xp=levelFloor(100);
assert.ok(ui.xpPanel().includes('id="prestige"'));
ui.confirm=()=>false;
ui.confirmPrestige();
assert.equal(ui.PR.progress.prestige,0);
ui.confirm=()=>true;
ui.localStorage.setItem=()=>{throw Error('quota')};
ui.confirmPrestige();
assert.equal(ui.PR.progress.prestige,0);
ui.localStorage.setItem=()=>{};
ui.confirmPrestige();
assert.equal(ui.PR.progress.prestige,1);
assert.equal(ui.PR.progress.xp,0);
assert.ok(!ui.xpPanel().includes('id="prestige"'));
assert.ok(!section('function frame(now)',"document.addEventListener('visibilitychange'").includes('credit('));
console.log('Game eligibility, daily, profile and confirmed prestige passed');

ui.PLAYTEST=false;
ui.G.course.remix.seed='42';
ui.G.course.remix.day=null;
ui.G.course.id='remix-a-42-msj-classic';
ui.G.course.remix.mixed=false;
assert.equal(ui.runXP(20,false).rate,100);
ui.G.course.id='remix-a-42-ms-classic';
assert.equal(ui.runXP(20,false).rate,50,'toggling jitter cannot reset repeat history');
ui.G.course.remix.seed='43';
assert.equal(ui.runXP(20,false).rate,100);
ui.G.manual={};
assert.equal(ui.runXP(undefined,true).amount,0);
ui.G.manual=null;

const trials={...ui,PR:{...empty(),progress:fresh()},G:{course:{name:'End'},falls:1,trial:{score:40,points:20,multiplier:2}},
 L:{get:()=>({score:48}),set(){}},save(){},hud:{style:{}},document:{},sfx(){},
 ov:{style:{},querySelectorAll:()=>[{},{}]},medalLine:()=>'',practiceResult(){}};
runInNewContext(section('function xpLabel(','function profileBook()')+section('function trialResult()','return { trialResult,'),trials);
trials.G.trial.practice=true;
trials.trialResult();
assert.equal(trials.PR.progress.xp,0);
trials.G.trial.practice=false;
trials.trialResult();
trials.trialResult();
assert.equal(trials.PR.progress.xp,200);
assert.equal(trials.PR.modes.trials,1);
assert.ok(trials.ov.innerHTML.includes('+200 XP'));
console.log('Remix seed identity and single Trials payout passed');
