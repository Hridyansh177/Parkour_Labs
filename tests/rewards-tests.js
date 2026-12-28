import assert from 'node:assert/strict';
import {validRewards,catalog,initRewards,syncChapters,awardFinish,equip,titleOf,collection} from '../src/rewards.js';
import {notebook,recordCup} from '../src/run-records.js';
import {awards,recordRun,restore,backup} from '../src/launch.js';
import {createProgress,levelFloor,levelInfo,prestige,credit} from '../src/progression.js';
import {MAIN_ROUTES as main} from '../src/courses.js';

const make=()=>{
 const p={best:{},done:{},falls:0,attempts:0};
 p.progress=createProgress(p);
 return p;
};
function init(p=make(),score=0){
 initRewards(p,main,[],score,awards(p));
 return p;
}
{
 const save=init();
 save.rewards.earned.push('chapter2');
 save.rewards.stats.chapter2=1;
 for(const c of main.slice(0,4))save.done[c.id]=true;
 assert.equal(syncChapters(save,main),true);
 assert.equal(save.rewards.stats.chapter2,0);
 assert.ok(save.rewards.earned.includes('chapter2')&&save.rewards.earned.includes('chapter1'));
 const xp=save.progress.xp;
 assert.equal(syncChapters(save,main),false);
 assert.equal(save.progress.xp,xp);
}
{
 const save=init();
 for(const c of main.slice(0,5))save.best[c.id]=c.medals[2];
 syncChapters(save,main);
 assert.equal(save.rewards.stats.goldRoutes,5);
 assert.ok(save.rewards.earned.includes('goldRoutes'));
 const xp=save.progress.xp;
 const stricter=main.map(c=>({...c,medals:c.medals.map(t=>t-.5)}));
 assert.equal(syncChapters(save,stricter),true);
 assert.equal(save.rewards.stats.goldRoutes,0);
 assert.equal(save.best[main[0].id],main[0].medals[2]);
 assert.ok(save.rewards.earned.includes('goldRoutes'));
 assert.equal(save.progress.xp,xp);
}
const finish=(p,run)=>{
 const xp=credit(p.progress,run);
 awardFinish(p,run,xp,main,[]);
 return xp;
};
assert.ok(catalog.length>=50&&catalog.length<=60);
assert.equal(new Set(catalog.map(a=>a.id)).size,catalog.length);
for(const a of catalog)assert.ok(a.xp>=50&&a.xp<=500);
const p=init(),before=structuredClone(p);
assert.equal(equip(p,'summit'),false);
for(const mode of ['custom','dev','playtest','practice'])finish(p,{mode,key:'demo',clean:true});
finish(p,{mode:'trials',score:80,practice:true});
assert.deepEqual(p,before);
const run={mode:'remix',mixed:true,difficulty:'Nightmare',key:'night',seed:'ice',clean:true,medal:3,first:true};
const result=finish(p,run);
assert.ok(result.unlocks.some(a=>a.name==='Unbreakable'));
assert.ok(result.awardXP>=500);
assert.equal(p.progress.xp,result.amount);
assert.equal(equip(p,'unbreakable'),true);
assert.equal(titleOf(p),'Untouchable');
assert.equal(finish(p,run).awardXP,0);
assert.equal(p.rewards.seeds.length,1);
for(let i=0;i<105;i++)finish(p,{...run,key:'s'+i,seed:String(i)});
assert.equal(p.rewards.seeds.length,100);
assert.ok(p.rewards.earned.includes('seeds100'));
assert.deepEqual(restore(backup({pl_prog:p})).pl_prog,p);
for(const bad of [{title:'<b>'},{earned:['fake']},{seeds:Array(101).fill('a')},{stats:{runs:-1}}]){
 assert.throws(()=>restore(backup({pl_prog:{...p,rewards:{...p.rewards,...bad}}})));
}
p.progress.xp=levelFloor(100);
assert.equal(prestige(p.progress),true);
assert.equal(titleOf(p),'Untouchable');
assert.equal(equip(p,''),true);
assert.equal(titleOf(p),'');
console.log('One-time awards, bounded seed tracking, prestige and titles passed');

const old=make();
for(const c of main){old.best[c.id]=c.medals[2];old.done[c.id]=true}
old.daily={'2026-12-29':1,'2026-12-30':1,'2026-12-31':1,'2027-01-01':1,'2027-01-02':1,'2027-01-03':1,'2027-01-04':1};
recordRun(old,{mode:'campaign',gold:true,clean:true});
init(old,90);
for(const name of ['First finish','Gold rush','Against Gravity','Consistency','Perfection'])
 assert.ok(collection(old).some(a=>a.earned&&a.name===name),name);
const once=structuredClone(old);
init(old,90);
assert.deepEqual(old,once);
const t=init();
finish(t,{mode:'trials',score:45,multiplier:1,medals:[15,5,5,5]});
assert.ok(t.rewards.earned.includes('collector'));
assert.ok(!t.rewards.earned.includes('summit'));
finish(t,{mode:'trials',score:90,multiplier:2,medals:[15,5,5,5]});
assert.ok(equip(t,'summit'));
assert.ok(t.rewards.earned.includes('perfect'));
const o=init();
for(let i=1;i<=4;i++)finish(o,{mode:'obstacles',key:'obs-'+i,id:'obs-'+i,placed:250,clean:true});
assert.ok(o.rewards.earned.includes('architect')&&o.rewards.earned.includes('bridgeGod'));
for(let i=5;i<=7;i++)finish(o,{mode:'obstacles',key:'obs-'+i,id:'obs-'+i,placed:20,clean:true});
assert.equal(o.rewards.cleanTiers.length,7);
assert.ok(validRewards(JSON.parse(JSON.stringify(o.rewards))));
o.progress.xp=levelFloor(100)-1;
assert.equal(finish(o,run).amount,1);
assert.equal(o.progress.xp,levelFloor(100));
console.log('Legacy migration, UTC streak, Trials, building and level cap passed');

import {browserSource} from './browser-source.js';
import {runInNewContext} from 'node:vm';
const html=browserSource('game-state','game','results','menus','render-loop');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const ui={PR:init(),collection,titleOf,equip,levelInfo};
runInNewContext(section('function rewardLines(','function profileBook('),ui);
const locked=ui.badgeBook();
assert.ok(!locked.includes('Unbreakable')&&!locked.includes('Untouchable'));
const payout=finish(ui.PR,run);
assert.ok(ui.rewardLines(payout).includes('Untouchable'));
assert.ok(ui.badgeBook().includes('Unbreakable'));
assert.ok(ui.badgeBook().includes('Untouchable'));
assert.ok(html.includes('id="playerTitle"'));
assert.ok(!section('function frame(now)',"document.addEventListener('visibilitychange'").includes('awardFinish('));
assert.ok(!section('function tick(){','function trialTransition(').includes('collection('));
assert.ok(html.includes('awardFinish(PR,')&&html.includes('initRewards(PR,'));
console.log('Hidden milestones, titles and results UI passed');

// Exercise the actual completion hooks without a renderer.
const game={...ui,PR:init(),G:{course:main[0],t:1,idx:0,falls:0,tab:'campaign',list:main},
 MAIN:main,COURSES:main,PRACTICE:[],PLAYTEST:false,recordCup,notebook,credit,awardFinish,recordRun,levelInfo,
 bestKey:c=>c.id,utcDay:()=>'',saveGhost(){},save(){},sfx(){},finishSplits:()=>({pb:true,html:'split rows'}),
 document:{},ov:{style:{},querySelector:()=>({})},medalOf:()=>'Gold',replay:null,findUI:()=>({}),quickRetry(){},b1:{},b2:{},b3:{}};
runInNewContext(section('function runXP(','// ---------- UI ----------')+section('function xpLabel(','function profileBook('),game);
game.finish();
const screen=game.ov.innerHTML;
assert.ok(screen.includes('First Campaign medal')&&screen.includes('Play Beacon Walk'));
assert.ok(screen.indexOf('id="b2"')<screen.indexOf('id="b1"'));
assert.ok(screen.indexOf('data-retry')<screen.indexOf('class="clearDetails"'));
assert.ok(screen.indexOf('class="clearDetails"')<screen.indexOf('id="copyScore"'));
assert.equal(game.b1.onclick,game.quickRetry);
let nextIndex;
game.start=i=>{nextIndex=i};
game.b2.onclick();
assert.equal(nextIndex,1);
assert.ok(screen.includes('Gold rush')&&screen.includes('Achievements +'));
assert.ok(screen.indexOf('id="b1"')<screen.indexOf('split rows'),'Retry stays above split rows');
const paid=game.PR.progress.xp;
game.finish();
assert.equal(game.PR.progress.xp,paid);
console.log('Course completion, quick retry and duplicate finish guard passed');
