import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {missionBoard,validMissions} from '../src/missions.js';
import {credit,createProgress,levelFloor,prestige} from '../src/progression.js';
import {initRewards,awardFinish} from '../src/rewards.js';
import {backup,restore} from '../src/launch.js';

const p={best:{},done:{},attempts:0,falls:0};
p.progress=createProgress(p);
initRewards(p,[],[],0,[]);
const monday='2027-01-04',next='2027-01-11';
const board=(day=monday)=>missionBoard(p,day);
function finish(day=monday,options={}){
 const run={mode:'campaign',key:'a',difficulty:'Beginner',...options};
 const xp=credit(p.progress,run),before=p.progress.xp;
 awardFinish(p,run,xp,[],[],day);
 const after=JSON.stringify(p);
 awardFinish(p,run,xp,[],[],day);
 assert.equal(JSON.stringify(p),after);
 assert.equal(p.progress.xp-before,(xp.missionXP||0)+(xp.awardXP||0));
 return xp;
}
assert.deepEqual(restore(backup({pl_prog:p})).pl_prog,p);
assert.equal(board().daily.length,3);
assert.equal(board().weekly.length,3);
assert.deepEqual(board().weekly,board('2027-01-10').weekly);
assert.notDeepEqual(board().weekly,board(next).weekly);
assert.notDeepEqual(board().daily,board('2027-01-05').daily);
for(const options of [{practice:true},{manual:true},{playtest:true},{mode:'trials',score:0}])finish(monday,options);
assert.equal(p.missions,undefined);
const first=finish();
assert.ok(first.missionXP>0&&first.completed.length);
assert.equal(board().daily[0].value,1);
assert.equal(board().weekly[0].value,1);
assert.equal(finish().missionXP,0);
assert.ok(board('2027-01-05').daily.every(m=>!m.value));
assert.equal(board('2027-01-05').weekly[0].value,2);
assert.ok(board(next).weekly.every(m=>!m.value));
assert.equal(finish('2027-01-03').missionXP,0);
assert.deepEqual(restore(backup({pl_prog:p})).pl_prog,p);
for(const bad of [null,{}, {...p.missions,daily:[-1,0,0]}, {...p.missions,weekly:[1e9,0,0]}]){
 assert.equal(validMissions(bad),false);
 assert.throws(()=>restore(backup({pl_prog:{...p,missions:bad}})));
}
p.progress.xp=levelFloor(100);
assert.equal(finish(next).missionXP,0);
assert.ok(prestige(p.progress));
assert.equal(finish(next).missionXP,0);
const modes=new Set();
for(let i=0;i<28;i++){
 const day=new Date(Date.UTC(2027,1,i+1)).toISOString().slice(0,10);
 const mode=board(day).daily[1].mode;
 modes.add(mode);
 for(let j=0;j<4;j++)finish(day,{mode,score:35,medals:[10],multiplier:1.5,placed:25,seed:'abc',clean:true,medal:3,mixed:true});
 assert.ok(board(day).daily[1].value>0);
 assert.ok(validMissions(p.missions));
}
assert.equal(modes.size,4);
assert.ok(JSON.stringify(p.missions).length<150);
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const ui={PR:p,missionBoard,utcDay:()=>monday,titleOf:()=>'',levelInfo:()=>({})};
runInNewContext(slice('function missionBook()', 'function profileBook()'),ui);
const page=ui.missionBook();
assert.equal(page.match(/<progress /g).length,6);
assert.ok(page.includes('Weekly')&&page.includes('Daily')&&page.includes('UTC'));
runInNewContext(slice('function rewardLines(', 'function profileBook()'),ui);
assert.ok(ui.rewardLines(first).includes('Finish a run'));
assert.ok(html.includes("['missions','Missions']"));
assert.equal(html.match(/awardFinish\(PR,.*utcDay\(\)\)/g).length,2);
assert.doesNotMatch(slice('function frame(now)',"document.addEventListener('visibilitychange'"),/missionBoard|advanceMissions/);
console.log('Mission rotation, payouts, prestige, eligibility and backups passed');
