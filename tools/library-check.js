// Search + record: node tools/library-check.js [--only prefix] [--out file.json] [--lookahead N]
// Re-runs the (slow, ~1 min per course) feasibility search for the training library and writes the results that
// tests/library-tests.js replays (witness input sequences) and checks (hardest-jump rate, route bypasses, geometry hash).
// Results are written after each course, so an interrupted run keeps the completed witnesses.
// Run it again whenever src/library-courses.js changes; the tests fail on a stale geometry hash.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {LIBRARY_DEFINITIONS} from '../src/library-courses.js';
import {buildCourse,validateCourse} from '../src/course-builder.js';
import {analyse} from './library-planner.js';

export const geometryHash=c=>crypto.createHash('sha1').update(JSON.stringify(c.solids.map(p=>[p.id,p.kind,p.t,p.x,p.y,p.z,p.w,p.d,p.th??null]))).digest('hex').slice(0,16);

const arg=(n,d)=>{const i=process.argv.indexOf(n);return i>=0?process.argv[i+1]:d};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const only=arg('--only',''),out=arg('--out',''),look=+arg('--lookahead',3);
  const res={};
  // Write after every course so a long search that is interrupted keeps the completed witnesses.
  const write=()=>{if(out)fs.writeFileSync(out,JSON.stringify(res))};
  for(const d of LIBRARY_DEFINITIONS){
    if(only&&!d.id.startsWith(only))continue;
    const errs=validateCourse(d,{playable:true});if(errs.length){console.log(d.id,'INVALID',errs);process.exitCode=1;continue}
    const c=buildCourse(d),route=c.solids.filter(p=>p.kind==='platform'),t0=Date.now();
    const full=analyse(c.solids,route,{lookahead:look,gates:new Set(d.library.gates)});
    const rest=analyse(c.solids,route,{lookahead:1,restOnly:true});
    const trans=rest.trans.slice(0,-1);
    const rates=trans.map(t=>t.ok?+(100*t.succRest/Math.max(1,t.triedRest)).toFixed(2):0);
    res[d.id]={geometryHash:geometryHash(c),finishReached:full.finishReached,shortcuts:full.shortcuts,
      restRatesPct:rates,hardestRestRatePct:Math.min(...rates.filter(x=>x>0)),
      // A zero rest rate can mean either "not reachable at all" or "reachable only with carried speed".
      // Keep both facts: `unreachable` is the hard failure, `impossibleFromRest` is the sampled-rest signal.
      impossibleFromRest:rates.map((x,i)=>x===0?i+1:null).filter(Boolean),
      unreachable:trans.map((t,i)=>t.ok?null:i+1).filter(Boolean),
      witness:full.witness};
    console.log(d.id.padEnd(16),'finish',full.finishReached,'hardest',res[d.id].hardestRestRatePct+'%','shortcuts',full.shortcuts.length,`${((Date.now()-t0)/1000).toFixed(0)}s`);
    write();
  }
  write();
}
