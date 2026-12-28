import assert from 'node:assert/strict';
import {introCourse,offerIntro,introResume,setIntroProgress} from '../src/intro-course.js';
import {buildCourse} from '../src/course-builder.js';
const {solids,checkpoints,finish}=buildCourse(introCourse);
assert.equal(checkpoints.length,2);
assert.equal(solids.at(-1),finish);
assert.equal(solids[4].t,'cp');
assert.equal(solids[9].t,'cp');
const gaps=solids.slice(1).map((p,i)=>solids[i].z-p.z-(p.d+solids[i].d)/2);
assert.ok(gaps.every(g=>g>=1&&g<=3));
assert.equal(Math.max(...gaps.slice(0,4)),2);
assert.ok(gaps.includes(3));
assert.ok(solids.every(p=>p.w>=4));
assert.equal(offerIntro({attempts:0}),true);
for(const reason of ['seen','attempts','shared','playtest','invite'])assert.equal(offerIntro({[reason]:true}),false);
import {pierCoach} from '../src/pier-coach.js';
import {createSprintControl} from '../src/sprint-control.js';
const settings={};
for(const n of [0,1,2]){
 setIntroProgress(settings,'started',n,n*12.5,n);
 const saved=JSON.parse(JSON.stringify(settings));
 assert.ok(offerIntro({state:saved.tutorialState,attempts:0}));
 for(const reason of ['shared','playtest','invite','attempts'])
  assert.equal(offerIntro({state:saved.tutorialState,[reason]:true}),false);
 assert.deepEqual(introResume(saved),{checkpoint:n,elapsed:n*12.5,falls:n});
}
assert.equal(introResume({...settings,tutorialCheckpoint:3}).checkpoint,0);
for(const state of ['completed','skipped']){
 setIntroProgress(settings,state);
 assert.equal(introResume(settings),null);
 assert.equal(offerIntro({state,seen:settings.tutorialSeen}),false);
 assert.equal(settings.tutorialCheckpoint,undefined);
}
const keys={f:'Up',jump:'J',sprint:'X',resp:'Y',l:'Left',r:'Right'};
const pierHint=(i,k,hold,sprinting)=>pierCoach(i,k,{hold,sprinting}).hint;
assert.equal(pierCoach(0,keys).stage,1);
assert.match(pierCoach(0,keys).hint,/Up/);
assert.match(pierCoach(0,keys,{forward:true}).hint,/J just before/);
assert.match(pierCoach(1,keys).status,/First jump/);
assert.deepEqual([1,4,5,9,14].map(i=>pierCoach(i,keys).stage),[2,3,4,5,6]);
assert.equal(pierCoach(9,keys).key,'r');
assert.equal(pierCoach(12,keys).key,'l');
assert.notEqual(pierCoach(12,keys,{misses:2}).hint,pierCoach(12,keys).hint);
const control=createSprintControl({});
control.press(false);
const idle=pierCoach(5,keys,{enabled:control.button(false)==='sprintKey'});
assert.equal(idle.status,'Sprint ON');
assert.doesNotMatch(idle.hint,/Tap X/);
assert.match(pierHint(4,keys,false,false),/Press Y/);
assert.match(pierHint(5,keys,false,false),/Tap X/);
assert.match(pierHint(5,keys,true,false),/Hold X/);
assert.doesNotMatch(pierHint(5,keys,true,true),/Hold X/);
console.log('First visit, tutorial geometry, checkpoints and remapped instructions passed');
