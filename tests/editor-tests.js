// Course Builder model tests: compile -> existing schema -> buildCourse -> real physics tick().
import {newCourse,compile,serialize,fromCourse,key,BLOCKS} from '../src/editor-model.js';
import {buildCourse} from '../src/course-builder.js';
import {createState,tick} from '../src/physics.js';
import {createRuntime} from '../src/mechanics.js';
let pass=0,fail=0;const ok=(c,n)=>{c?pass++:(fail++,console.log('FAIL',n));c&&console.log('PASS',n)};
const put=(m,x,y,z,b,s='main')=>m.blocks.set(key(x,y,z),{b,s});
const m=newCourse('T');put(m,0,0,0,'spawn');for(let z=-1;z>=-3;z--)for(let x=0;x<2;x++)put(m,x,0,z,'stone');put(m,0,0,-4,'ice');put(m,0,0,-5,'checkpoint');put(m,0,0,-6,'slime');put(m,0,0,-7,'finish');
let r=compile(m);ok(!r.errors,'valid course compiles '+(r.errors||''));const c=r.course;
ok(c.start.x===.5&&c.start.y===1&&c.start.z===.5,'spawn cell becomes the start platform on integer coordinates');
const stone=c.sections.find(s=>s.id==='main').platforms.filter(p=>p.surface==='stone');ok(stone.length===1&&stone[0].width===2&&stone[0].depth===3,'plain blocks merge into one 2x3 platform');
ok(c.sections.flatMap(s=>s.platforms||[]).every(p=>Number.isInteger(p.x*2)&&Number.isInteger(p.y)&&Number.isInteger(p.width)),'all boxes lie on block boundaries');
const b=buildCourse(c);ok(b.checkpoints.length===1&&b.finishes.length===1,'checkpoint and finish reach the engine');
ok(b.solids.some(p=>p.t==='ice')&&b.solids.some(p=>p.t==='slime'),'ice and slime use the engine surfaces');
const re=fromCourse(JSON.parse(JSON.stringify(c)));ok(re.blocks.size===m.blocks.size&&compile(re).course.sections.length===c.sections.length,'save -> reload round trip keeps every block');
ok(JSON.stringify(serialize(re).blocks.sort())===JSON.stringify(serialize(m).blocks.sort()),'block types, sections and coordinates survive the round trip');
// the same engine the game runs: stand on the start platform, sprint-walk forward onto the stone, stay grounded
const rt=createRuntime(b),s=createState(c.start.x,c.start.y+.01,c.start.z);let on=null;
for(let i=0;i<40;i++){tick(s,{f:true,b:false,l:false,r:false,jump:false,jumpPressed:false,sneak:false,sprintKey:false,yaw:0},rt.world,undefined,rt.env);rt.tick();if(s.ground)on=s.on}
ok(on&&s.z<-1&&s.ground,'walking north from the spawn is held up by the same collision the game uses (z='+s.z.toFixed(2)+')');
const e1=compile(newCourse());ok(e1.errors&&e1.errors.length,'missing spawn/finish is rejected');
const m2=newCourse();put(m2,0,0,0,'spawn');put(m2,1,0,0,'stone');ok(compile(m2).errors[0].includes('finish'),'finish is required');
const bad=JSON.parse(JSON.stringify(c));bad.editor.blocks[0][3]='nope';let t=false;try{fromCourse(bad)}catch(x){t=true}ok(t,'import rejects unknown block types');
ok(!Object.values(BLOCKS).some(x=>!['stone','ice','slime'].includes(x.surface)),'every palette block maps to an engine surface');
console.log(`\n${pass} passed, ${fail} failed (editor tests)`);process.exit(fail?1:0);
