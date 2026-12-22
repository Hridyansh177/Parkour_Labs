// BoxWorld tests: clipping, strict overlap, removal and the oversized escape hatch.
// Run: npm test   (or: node tests/box-world-tests.js)
import {BoxWorld} from '../src/box-world.js';
import {bounds} from '../src/physics.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const box=(minX,maxX,minY,maxY,minZ,maxZ)=>({minX,maxX,minY,maxY,minZ,maxZ});
const around=s=>{const b=bounds(s);return box(b[0]-1,b[1]+1,b[2]-1,b[3]+1,b[4]-1,b[5]+1)};
const solid=(x,y,z,w,d,th=1)=>({x,y,z,w,d,th,t:'n'});

// ── seq order ──
{const solids=[solid(0,0,0,1,1),solid(2,0,0,1,1),solid(4,0,0,1,1)];
 const p=BoxWorld.fromSolids(solids).query(box(3.5,4.5,-.5,.5,-.5,.5));
 ok('fromSolids keeps array order as seq',p.length>0&&p.every(q=>q.seq===2),`${p.length} pieces seq ${p.map(q=>q.seq)}`)}

// ── one block, one piece ──
{const s=solid(.5,0,.5,1,1),w=BoxWorld.fromSolids([s]),p=w.query(around(s));
 const b=bounds(s);
 ok('1x1x1 solid on a cell is one piece with identical bounds',p.length===1&&
   Object.is(p[0].minX,b[0])&&Object.is(p[0].maxX,b[1])&&Object.is(p[0].minY,b[2])&&
   Object.is(p[0].maxY,b[3])&&Object.is(p[0].minZ,b[4])&&Object.is(p[0].maxZ,b[5]),
   `${p.length} pieces`)}

// ── a platform that spans four x-columns and two z-columns ──
{const s=solid(0,0,0,3,2),p=BoxWorld.fromSolids([s]).query(around(s));
 const outer=p.filter(q=>q.maxX-q.minX===.5);
 ok('3-wide platform centred on 0 (w=3,d=2,th=1,y=0) clips to 8 pieces',p.length===8,`${p.length} pieces`);
 ok('the two outer x pieces are half a block wide',outer.length===4&&new Set(outer.map(q=>q.minX)).size===2,`${outer.length} outer pieces`)}

// ── no arithmetic on source edges ──
{const solids=[solid(0,0,0,3,2),solid(-.5,2,.5,5,5,5),solid(2.25,-1,-3.5,1.5,2.5,.5)];
 for(const s of solids){const b=bounds(s),edges=[b[0],b[1],b[2],b[3],b[4],b[5]];
   const p=BoxWorld.fromSolids([s]).query(around(s));
   const bad=p.some(q=>[q.minX,q.maxX,q.minY,q.maxY,q.minZ,q.maxZ].some((e,i)=>
     !Object.is(e,edges[i])&&!Number.isInteger(e)));
   ok(`piece edges are bit-identical to source edges or integers (${JSON.stringify(b)})`,p.length>0&&!bad)}}

// ── query is strict ──
{const w=BoxWorld.fromSolids([solid(0,0,0,3,2)]);
 const touch=box(-.2,.2,0,1,-.2,.2);
 const over=box(-.2,.2,-1e-9,1,-.2,.2);
 ok('query is strict: touching the top face returns nothing',w.query(touch).length===0);
 ok('query is strict: overlapping by 1e-9 returns pieces',w.query(over).length>0)}

// ── removal ──
{const a=solid(0,0,0,1,1),b=solid(10,0,0,1,1),w=BoxWorld.fromSolids([a,b]);
 ok('remove returns true and size decrements',w.remove(b)&&w.size===1&&w.solids().length===1);
 ok('removed solid: has() is false and query returns nothing',!w.has(b)&&w.query(box(9.5,10.5,-.5,.5,-.5,.5)).length===0);
 ok('the other solid is still there',w.has(a)&&w.query(box(-.5,.5,-.5,.5,-.5,.5)).length>0);
 ok('removing twice returns false',!w.remove(b))}

// ── oversized sources bypass the grid ──
{const big=solid(0,0,0,100,100),t0=performance.now(),w=BoxWorld.fromSolids([big]),ms=performance.now()-t0;
 const p=w.query(box(-.5,.5,-.5,.5,-.5,.5));
 ok('a 100x100 th=1 solid (10,000 cells) is still found by query and loads in under 200 ms',
   p.length===1&&p[0].src===big&&ms<200,`${ms.toFixed(1)} ms, ${p.length} pieces`)}

// ── point lookups ──
{const s=solid(1,0,0,2,2),w=BoxWorld.fromSolids([s]);
 ok('columnPieces is half-open: platform x in [0,2) contains x=0 but not x=2',
   w.columnPieces(0,0).length>0&&w.columnPieces(2,0).length===0,
   `x=0: ${w.columnPieces(0,0).length}, x=2: ${w.columnPieces(2,0).length}`);
 ok('columnPieces returns only pieces of the column',w.columnPieces(0,0).every(p=>p.src===s));
 ok('isCellFree false inside a platform, true above it',!w.isCellFree(0,-1,0)&&w.isCellFree(0,0,0)&&w.cellPieces(0,-1,0).length>0)}

// ── raycast ──
{const s=solid(.5,0,.5,1,1),w=BoxWorld.fromSolids([s]);
 const hit=w.raycast([.5,3,.5],[0,-1,0],10);
 ok('raycast straight down from (0.5,3,0.5) onto a platform top y=0 → t=3, face [0,1,0], cell [0,-1,0]',
   !!hit&&hit.t===3&&hit.face[0]===0&&hit.face[1]===1&&hit.face[2]===0&&
   hit.cell[0]===0&&hit.cell[1]===-1&&hit.cell[2]===0&&hit.src===s,hit?`t=${hit.t} face=${hit.face} cell=${hit.cell}`:'null');
 ok('raycast point is the hit point',!!hit&&hit.point[0]===.5&&hit.point[1]===0&&hit.point[2]===.5);
 ok('raycast beyond maxDist → null',w.raycast([.5,3,.5],[0,-1,0],2.9)===null)}
{const a=solid(.5,1,.5,1,1),b=solid(2.5,1,.5,1,1),w=BoxWorld.fromSolids([a,b]);
 const hit=w.raycast([-1,.5,.5],[1,0,0],10);
 ok('raycast side hit gives face [-1,0,0]',!!hit&&hit.t===1&&hit.face[0]===-1&&hit.face[1]===0&&hit.face[2]===0,hit?`face=${hit.face}`:'null');
 ok('raycast hits the nearer of two solids',!!hit&&hit.src===a)}
{const big=solid(0,0,0,100,100),w=BoxWorld.fromSolids([big]);
 const hit=w.raycast([.5,3,.5],[0,-1,0],10);
 ok('raycast also finds oversized sources',!!hit&&hit.src===big&&hit.t===3,hit?`t=${hit.t}`:'null')}

console.log(`\n${pass} passed, ${fail} failed (box-world tests)`);process.exit(fail?1:0);
