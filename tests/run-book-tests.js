import {strict as assert} from 'node:assert';
import {MAIN_ROUTES as main} from '../src/courses.js';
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
