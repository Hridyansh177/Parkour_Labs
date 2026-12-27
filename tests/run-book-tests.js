import {strict as assert} from 'node:assert';
import {MAIN_ROUTES as main} from '../src/courses.js';
import {ghostLink,openGhostLink} from '../src/ghost-link.js';
import {daily,routeQuery} from '../src/launch.js';
import {readGhost} from '../src/run-book.js';
import {backup,restore} from '../src/launch.js';
import {notebook,recordCup,weeklyCourses,courseKey} from '../src/run-records.js';
const profile={best:{},done:{},attempts:0,falls:0};
const book=notebook(profile);
const cup=weeklyCourses(main);
assert.equal(new Set(cup).size,3);
for(const c of cup){recordCup(book,main,c,5);recordCup(book,main,c,7)}
assert.deepEqual(book.times,[5,5,5]);
book.stars.push(main[0].id);
assert.deepEqual(restore(backup({pl_prog:profile})).pl_prog,profile);
const c=main[0],file={format:'pl-ghost-1',id:c.id,key:courseKey(c),time:0.1,frames:[0,0,0,0,1.8,0,0,0,0,1.8]};
const read=()=>readGhost(new Blob([JSON.stringify(file)]),main);
assert.equal((await read()).course,c);
file.frames[2]=null;await assert.rejects(read());
file.frames[2]=0;file.key='other';await assert.rejects(read());
console.log('Run history backup, weekly records and ghost file validation passed');

const base='https://example.org/game/?room=PRIVATE#old';
const frames=Float32Array.of(0,.01,0,0,1.8, 1.237,2,-3,9,-1.5, 0,0,0,-2,.6);
const sample={time:.1,key:courseKey(c),frames};
const link=new URL(await ghostLink(base,c.id,sample));
assert.equal(link.search,'');
assert.equal(link.pathname,'/game/');
assert.ok(!link.href.includes('PRIVATE'));
const result=await openGhostLink(link.hash,main);
assert.equal(result.course,c);
assert.equal(result.run.time,sample.time);
for(let i=0;i<frames.length;i++){
 const diff=result.run.frames[i]-frames[i];
 assert.ok(Math.abs(i%5===3?Math.atan2(Math.sin(diff),Math.cos(diff)):diff)<.002);
}
await assert.rejects(openGhostLink(link.hash.slice(0,-6),main));
await assert.rejects(openGhostLink(link.hash,[{...c,sections:[]}]));
await assert.rejects(ghostLink(base,c.id,{...sample,time:.2}));
for(const style of ['classic','mixed']){
 const route={...daily('2027-01-01'),style};
 const hash=new URL(await ghostLink(base,routeQuery(route),sample)).hash;
 assert.deepEqual((await openGhostLink(hash,main)).route,route);
}
console.log('Ghost links passed for course versions, poses, teleports, timing and seed options');
