import assert from 'node:assert/strict';
import {browserSource} from './browser-source.js';
import {runInNewContext} from 'node:vm';
import {newProfile,validName,playClock,playTime,summary,recordRows} from '../src/profile.js';
import {restore,backup} from '../src/launch.js';

const p={done:{},best:{},falls:1,attempts:3};
assert.deepEqual(restore(backup({pl_prog:p})).pl_prog,p);
p.profile=newProfile();
for(const name of ['Runner_42','Hridyansh','AB','dash-1'])assert.ok(validName(name));
for(const name of ['a','<b>','A B','a'.repeat(17),null,34])assert.ok(!validName(name));
p.profile.name='Runner_42';
const clock=playClock();
clock.start('campaign',100);
clock.start('campaign',500);
assert.equal(clock.stop(p.profile,2100),true);
assert.equal(clock.stop(p.profile,3000),false);
clock.start('trials',10000);clock.stop(p.profile,70000);
clock.start('trials',80000);clock.stop(p.profile,80500);
assert.equal(p.profile.time.campaign,2000);
assert.equal(p.profile.time.trials,60500);
assert.equal(playTime(62500),'1m 02s');
assert.equal(playTime(3661000),'1h 01m');
assert.equal(summary(p).totalMs,62500);
assert.deepEqual(restore(backup({pl_prog:p})).pl_prog,p);
for(const change of [{name:'<img>'},{time:{campaign:-1}},{time:{fake:10}},{time:[]},{time:{trials:1.1}},{version:2}]){
 assert.throws(()=>restore(backup({pl_prog:{...p,profile:{...p.profile,...change}}})));
}
p.modes={campaign:4,remix:6,custom:1};
p.best={'route-one':15,'obs-2@routes2':23,'remix-m-abc-msj-classic':32,'remix-m-abc-msj-mixed9-1':45,'custom-1':1};
p.daily={'2027-01-03':21,'2027-01-05':23};
p.rewards={stats:{pbs:10,blocks:500},seeds:['abc']};
const s=summary(p);
assert.equal(s.favorite,'remix');
assert.equal(s.days,2);
assert.equal(s.pbs,10);
assert.equal(s.blocks,500);
assert.equal(s.seeds,1);
assert.equal(recordRows(p,'remix').length,2);
assert.equal(recordRows(p,'daily')[0].name,'2027-01-05');
const routes=[{id:'obs-2',name:'Course',mode:'obstacles',medals:[60,40,25]}];
assert.equal(recordRows(p,'obstacles',routes)[0].time,23);
console.log('Profile name, migration, play clock, statistics and records passed');

import {titleOf,collection,initRewards} from '../src/rewards.js';
import {createProgress,levelInfo} from '../src/progression.js';
const page=browserSource('game-state','menus','render-loop');
const slice=(a,b)=>page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)));
const PR={...p,profile:structuredClone(p.profile),progress:createProgress(p)};
initRewards(PR,[],[],0,[]);
const ui={PR,awards:()=>[],bestKey:c=>c.id,playTime,summary,recordRows,validName,levelInfo,collection,titleOf,MAIN:[],PRACTICE:[],OBSTACLE_COURSES:routes,
 TABS:[['campaign','Campaign'],['remix','Remix'],['trials','Trials']],L:{get:()=>({score:42})},S:{},styles:[['Ember',0xe8523b]],
 fmt:t=>t+'s',medalOf:()=> 'Gold',localStorage:{setItem(){}},toast(){}};
runInNewContext(slice('function xpLabel(','const BL='),ui);
assert.ok(ui.profileBook('overview').includes('42'));
assert.ok(ui.profileBook('stats').includes('1m 02s'));
assert.ok(ui.profileBook('achievements').includes('playerTitle'));
assert.ok(ui.profileBook('save').includes('downloadSave'));
assert.ok(ui.profileBook('records').includes('recordGroup'));
assert.equal(ui.saveName('bad name'),false);
assert.equal(ui.saveName('Runner-7'),true);
ui.localStorage.setItem=()=>{throw Error('full')};
assert.equal(ui.saveName('Lost'),false);
assert.equal(PR.profile.name,'Runner-7');
assert.ok(!slice('function frame(now)',"document.addEventListener('visibilitychange'").includes('playClock('));
console.log('Profile sections and nickname persistence passed');

const hooks={G:{tab:'remix',paused:false,done:false},PR:{profile:newProfile()},document:{hidden:false},
 PLAYTEST:false,playClock,performance:{now:()=>now},L:{set(){writes++}}};
let now=10,writes=0;
runInNewContext(slice('const activeTime=playClock();','const G='),hooks);
hooks.trackPlay();now=110;hooks.stopPlay(true);now=210;hooks.stopPlay(true);
assert.equal(writes,1);
hooks.document.hidden=true;hooks.trackPlay();now=1010;hooks.stopPlay();
hooks.document.hidden=false;hooks.G.paused=true;hooks.trackPlay();now=1110;hooks.stopPlay();
hooks.G.paused=false;hooks.trackPlay();now=1210;hooks.stopPlay();
assert.equal(hooks.PR.profile.time.remix,200);
assert.ok(!slice('function frame(now)',"addEventListener('pagehide'").includes('activeTime.'));
const rows={innerHTML:'',querySelectorAll:()=>[]};
ui.findUI=id=>id==='recordGroup'?{value:'daily'}:rows;
ui.bindRecords();
assert.ok(rows.innerHTML.includes('Date (UTC)'));
assert.ok(rows.innerHTML.includes('2027-01-05'));
console.log('Active time boundaries and daily records passed');
