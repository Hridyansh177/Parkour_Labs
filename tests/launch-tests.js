import assert from 'node:assert/strict';
import {dailyProgress,daily,routeQuery,readRoute,awards,backup,restore,recordRun} from '../src/launch.js';
const history={'2026-12-29':10,'2026-12-31':9,'2027-01-01':8};
assert.equal(dailyProgress(history,'2027-01-02').streak,2);
assert.equal(dailyProgress(history,'2027-01-03').streak,0);
for(const time of [8,7])recordRun({daily:history,done:{},best:{}},{mode:'remix',day:'2027-01-02',time});
const week=dailyProgress(history,'2027-01-02');
assert.equal(week.streak,3);
assert.equal(history['2027-01-02'],7);
assert.equal(week.days.length,7);
assert.equal(week.days[6].done,true);
const today=daily('2026-12-25');
assert.deepEqual(today,daily('2026-12-25'));
assert.notEqual(today.seed,daily('2026-12-26').seed);
for(const route of [today,{...today,style:'classic',seed:'snow + ice',mods:{noSprint:true,oneLife:true},mirror:false,jitter:false}]){
 assert.deepEqual(readRoute(routeQuery(route)),route);
}
assert.equal(readRoute('?seed=%3Cimg%3E&rank=Expert&style=mixed'),null);
assert.equal(readRoute('?seed=1&rank=invalid&style=mixed'),null);
const progress={done:{},best:{},falls:2,attempts:4};
const first=recordRun(progress,{mode:'remix',clean:true,gold:true,day:'2026-12-25',time:52});
assert.ok(first.includes('First finish')&&first.includes('Clean sweep')&&first.includes('Gold rush'));
assert.deepEqual(recordRun(progress,{mode:'remix',day:'2026-12-25',time:54}),[]);
assert.equal(progress.daily['2026-12-25'],52);
assert.ok(awards(progress).some(a=>a.name==='Daily driver'&&a.earned));
const data={pl_prog:progress,pl_set:{fov:75},pl_keys:{jump:'Space'},pl_mcc28:{score:42},pl_remix:today};
assert.deepEqual(restore(backup(data)),data);
assert.throws(()=>restore('{}'));
assert.throws(()=>restore(backup({...data,pl_prog:{...progress,best:{bad:'<b>'}}})));
assert.throws(()=>restore(backup({...data,pl_keys:{jump:'<script>'}})));
assert.throws(()=>restore(backup({...data,pl_set:{fov:'<b>'}})));
assert.throws(()=>restore(backup({...data,pl_set:{outfit:'constructor'}})));
assert.throws(()=>restore(backup({...data,pl_prog:{...progress,clean:1}})));
assert.throws(()=>restore(backup({...data,pl_remix:{...today,difficulty:['Expert']}})));
const colors={...data,pl_set:{runnerColor:0,runnerTransparency:100}};
assert.deepEqual(restore(backup(colors)),colors);
for(const pl_set of [{runnerColor:-1},{runnerColor:0x1000000},{runnerTransparency:101},{runnerTransparency:'50'}])
 assert.throws(()=>restore(backup({...data,pl_set})));
console.log('Daily, links, achievements and backup checks passed');
