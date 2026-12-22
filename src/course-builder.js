// Course data model + geometry builder. Pure data -> data: no DOM, no Three.js, no physics.
//
// ───────────────────────────────── SCHEMA ─────────────────────────────────
// A course is plain data:
//   { id, name, difficulty, category, estimate, medals:[bronze,silver,gold], requires:[courseId...],
//     techniques?: [techniqueId...],                  // optional tags from src/techniques.js
//     drill?: {objective?, attempts?, resetTo?:'start'|'checkpoint', success?, fail?:[string]},  // optional training metadata
//     mode?: 'obstacles',                             // Phase 3 timed bridging course
//     buildBounds?: {x0,x1,y0,y1,z0,z1},              // integer cells where blocks may be placed; required with mode
//     par?: number, timeLimit?: number,               // seconds; par required with mode, timeLimit optional
//     start?:  {x,y,z,width,depth,heading},          // default 6x6 platform at the origin, heading 'N'
//     sections:[ Section, ... ] }
//
// Section (compiled in ascending `order`, ties/absent -> array order):
//   { id, order?, origin?:{x,y,z,heading},            // pen pose; default = continue where the previous section ended
//     steps?:     [Step...],                          // turtle path: platforms placed relative to the previous one
//     platforms?: [ExplicitPlatform...],              // absolute platforms (after the steps)
//     statics?:   [ExplicitStatic...],                // absolute walls / ceilings / blocks
//     volumes?:   [Volume...],                        // NON-solid zones                       (future mechanics, inert)
//     interactives?: [Interactive...] }               // things that change/move at run time   (future mechanics, inert)
//
// Step (heading-relative; heading 0 = 'N' = −Z, the direction every original course runs):
//   { gap, rise?, shift?, width, length?, height?, surface?, role?, turn?|heading?, repeat?, id?, obstacles?:[Obstacle...] }
//   gap     edge-to-edge distance from the previous platform to this one, measured along the (new) heading
//   rise    height change (this platform's top = previous top + rise)           default 0
//   shift   lateral offset of the centre, + = to the pilot's right                default 0
//   width   size ACROSS the heading;  length  size ALONG it (default: role/surface table below)
//   height  platform thickness (default 1);  surface 'stone'|'ice'|'slime';  role 'normal'|'checkpoint'|'finish'
//   turn    'left'|'right'|'around' (or ±90/180) before this step, or heading:'N'|'E'|'S'|'W' (absolute)
//   repeat  n >= 1: emit the step n times (e.g. {repeat:8, gap:2, rise:1, turn:'right', width:2} = spiral staircase)
//   After a turn the gap is measured from the previous platform's edge that faces the new heading.
//
// Obstacle (static, solid; attached to a step):  { kind:'wall'|'ceiling'|'block', anchor:'gap'|'platform',
//   lateral?, along?, length?, width?, height?, topAbove? (wall/block), clearance? (ceiling), surface? }
//   anchor 'gap'      centred mid-gap (width/length default: platform width / gap), lateral measured from the pre-shift centre line
//   anchor 'platform' centred on the step's platform
//   wall/block  top = (higher of the two neighbouring tops | platform top) + topAbove, extends `height` downward
//   ceiling     underside = reference top + clearance, `height` thick (default 1); this is how head-hitters / low ceilings are built
//
// ExplicitPlatform / ExplicitStatic / Volume / Interactive use WORLD axes:
//   { kind?, id?, x, y(top surface), z, width(X), depth(Z), height(thickness), surface?, role?, ...extra }
//
// ───────────────────── STATIC GEOMETRY vs MECHANIC OBJECTS ─────────────────────
// Static geometry (start, steps, platforms, obstacles, statics) is compiled into `solids`. Volumes (ladders) and
// interactives (trapdoors, movers) are compiled into separate lists with resolved boxes and are NEVER in `solids`;
// src/mechanics.js turns them into runtime objects (a ladder env for the physics tick, trapdoor colliders that join
// the physics world while closed). See MECHANIC_STATUS for what is implemented.
//   Ladder      {kind:'ladder', id?, x,y(top),z, width,depth, height(required), facing:'N'|'E'|'S'|'W', enabled?}
//               a vanilla ladder block column: the box is the climbable cell, `facing` points from the wall toward the
//               climber, and the 3/16 collision panel sits on the wall side (rungs are drawn on that side). Hold Forward
//               or Jump to climb; release to slide; Sneak holds position. enabled:false = decoration only (no collision).
//   Trapdoor    {kind:'trapdoor', id, x,y(top of the closed slab),z, width?,depth? (closed footprint, world X / Z; default 1 x 1),
//               thickness? (default 3/16), half?:'bottom'|'top' (1.18.1 HALF; default bottom), hinge:'N'|'E'|'S'|'W',
//               state?:'closed'|'open', enabled?}
//               Closed = a 3/16 slab in the chosen half. Open = a full-block-height 3/16 plate on the hinge side.
//               Both states are solid, and the collision box is the very box that is drawn.
//               enabled:false = cannot be toggled (stays in its initial state).
//   Wall jump   surface:'wall-jump' is accepted for legacy data but is a plain wall in 1.18.1 (the mechanic is removed).
//   Decor       (section.decor, non-solid, drawn only) {kind:'sign', x,y(centre),z, width,height, facing:'N'|'E'|'S'|'W', title?, lines:[...]}
//               {kind:'arrow', from:{x,y,z}, to:{x,y,z}, color?}  -- instructions / direction markers; never in `solids`.
// Compiled solids keep the engine's record shape {x, y(top), z, w, d, t, th?} plus metadata (id, kind, role, ...).
// Engine limitation: boxes are axis-aligned, so headings are the four compass directions only.

import {fromLegacy} from './course-legacy.js';
import {isTechnique} from './techniques.js';

export const HEADINGS={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
const COMPASS=['N','E','S','W'];
export const SURFACES={stone:'n',ice:'ice',slime:'slime'};   // value = engine surface code (physics.js reads `t`)
export const ROLES=['normal','checkpoint','finish'];          // 'start' is reserved for course.start
export const CATEGORIES=['course','skill','championship'];
export const STATIC_KINDS=['wall','ceiling','block'];
export const VOLUME_KINDS=['ladder'];
export const INTERACTIVE_KINDS=['trapdoor','mover'];
export const DECOR_KINDS=['sign','arrow'];
export const INERT_SURFACES=['wall-jump'];                    // legacy: accepted on statics, behaves as a plain wall
export const MECHANIC_STATUS=Object.freeze({ladder:'implemented',trapdoor:'implemented','wall-jump':'removed',mover:'declared-only'});
export const DEFAULT_TRAPDOOR_HEIGHT=3/16; // vanilla TrapDoorBlock slab thickness
export const DEFAULT_START=Object.freeze({x:0,y:0,z:0,width:6,depth:6,heading:'N'});
export const DRILL_RESET=Object.freeze(['start','checkpoint']);

export class CourseError extends Error{constructor(id,errors){super(`Invalid course "${id}":\n - `+errors.join('\n - '));this.errors=errors}}

const TURNS={left:-1,right:1,around:2,back:2,'-90':-1,'90':1,'180':2,'270':-1,'-270':1};
const isNum=v=>typeof v==='number'&&Number.isFinite(v);
const isStr=v=>typeof v==='string'&&v.length>0;
const quarterTurns=t=>TURNS[String(t)];
const turned=(h,t)=>COMPASS[((COMPASS.indexOf(h)+quarterTurns(t))%4+4)%4];
// Platform length (along the heading) when a step does not give one: same table the original builder used.
export const defaultLength=(role,surface)=>role==='finish'?6:role==='checkpoint'?4:surface==='ice'?4:2;
const surfaceCode=(surface)=>SURFACES[surface]||'wall'; // statics only take a surface code when physics understands it
const sorted=sections=>sections.map((s,i)=>[s,i]).sort((a,b)=>(a[0].order??a[1])-(b[0].order??b[1])||a[1]-b[1]).map(x=>x[0]);

// ───────────────────────────── validation ─────────────────────────────
function checkBox(o,label,err){
  for(const k of['x','y','z'])if(!isNum(o[k]))err(`${label}: "${k}" must be a number`);
  for(const k of['width','depth'])if(!isNum(o[k])||o[k]<=0)err(`${label}: "${k}" must be a positive number`);
  if(o.height!==undefined&&(!isNum(o.height)||o.height<=0))err(`${label}: "height" must be a positive number`);
}
function checkObstacle(o,label,err,step){
  if(!o||typeof o!=='object')return err(`${label}: must be an object`);
  if(!STATIC_KINDS.includes(o.kind))err(`${label}: kind "${o.kind}" is not one of ${STATIC_KINDS.join('|')}`);
  const anchor=o.anchor??'gap';
  if(anchor!=='gap'&&anchor!=='platform')err(`${label}: anchor must be 'gap' or 'platform'`);
  for(const k of['lateral','along','topAbove','clearance'])if(o[k]!==undefined&&!isNum(o[k]))err(`${label}: "${k}" must be a number`);
  for(const k of['length','width','height'])if(o[k]!==undefined&&(!isNum(o[k])||o[k]<=0))err(`${label}: "${k}" must be a positive number`);
  if(anchor==='gap'&&o.length===undefined&&!(step.gap>0))err(`${label}: needs an explicit "length" (the step has no gap to span)`);
  if(o.surface!==undefined&&!(o.surface in SURFACES)&&!INERT_SURFACES.includes(o.surface))err(`${label}: unknown surface "${o.surface}"`);
  if(o.enabled!==undefined&&typeof o.enabled!=='boolean')err(`${label}: "enabled" must be true or false`);
}
// Optional drill metadata (training mode). Purely declarative: detection lives in the technique phase.
function checkDrill(d,err){
  if(!d||typeof d!=='object'||Array.isArray(d))return err('"drill" must be an object');
  if(d.objective!==undefined&&!isStr(d.objective))err('drill.objective must be a non-empty string');
  if(d.attempts!==undefined&&(!Number.isInteger(d.attempts)||d.attempts<1))err('drill.attempts must be an integer >= 1');
  if(d.resetTo!==undefined&&!DRILL_RESET.includes(d.resetTo))err(`drill.resetTo must be one of ${DRILL_RESET.join('|')}`);
  if(d.success!==undefined&&!isStr(d.success))err('drill.success must be a non-empty string');
  if(d.fail!==undefined&&(!Array.isArray(d.fail)||!d.fail.every(isStr)))err('drill.fail must be an array of non-empty strings');
}
function checkObstacleFields(def,err){
  if(def.mode!==undefined&&def.mode!=='obstacles')err('"mode" must be "obstacles" when present');
  const b=def.buildBounds;
  if(b!==undefined){
    if(!b||typeof b!=='object'||Array.isArray(b))err('"buildBounds" must be an object with integer x0,x1,y0,y1,z0,z1');
    else{
      for(const k of['x0','x1','y0','y1','z0','z1'])if(!Number.isInteger(b[k]))err(`buildBounds.${k} must be an integer`);
      for(const[a,c]of[['x0','x1'],['y0','y1'],['z0','z1']])if(Number.isInteger(b[a])&&Number.isInteger(b[c])&&!(b[a]<b[c]))err(`buildBounds.${a} must be less than ${c}`);
    }
  }
  if(def.mode==='obstacles'){
    if(def.buildBounds===undefined)err('obstacles courses need "buildBounds"');
    if(def.par===undefined)err('obstacles courses need "par"');
  }
  if(def.par!==undefined&&(!isNum(def.par)||def.par<=0))err('"par" must be a positive number of seconds');
  if(def.timeLimit!==undefined&&(!isNum(def.timeLimit)||def.timeLimit<=0))err('"timeLimit" must be a positive number of seconds');
}
export function validateCourse(def,{playable=false}={}){
  const e=[],err=m=>e.push(m);
  if(!def||typeof def!=='object')return['course must be an object'];
  const ids=new Set(['start']);const claim=(id,label)=>{if(id===undefined)return;if(!isStr(id))return err(`${label}: id must be a non-empty string`);if(ids.has(id))err(`${label}: duplicate id "${id}"`);ids.add(id)};
  const st={...DEFAULT_START,...(def.start||{})};
  checkBox(st,'start',err);if(!HEADINGS[st.heading])err(`start: heading "${st.heading}" must be N|E|S|W`);
  if(!Array.isArray(def.sections)||!def.sections.length)err('"sections" must be a non-empty array');
  let finishes=0;const secIds=new Set();
  (Array.isArray(def.sections)?def.sections:[]).forEach((sec,si)=>{
    const sl=`section ${si+1}${sec&&sec.id?` "${sec.id}"`:''}`;
    if(!sec||typeof sec!=='object')return err(`${sl}: must be an object`);
    if(!isStr(sec.id))err(`${sl}: "id" must be a non-empty string`);else if(secIds.has(sec.id))err(`${sl}: duplicate section id`);else secIds.add(sec.id);
    if(sec.order!==undefined&&!isNum(sec.order))err(`${sl}: "order" must be a number`);
    if(sec.origin){for(const k of['x','y','z'])if(!isNum(sec.origin[k]))err(`${sl}: origin.${k} must be a number`);if(!HEADINGS[sec.origin.heading])err(`${sl}: origin.heading must be N|E|S|W`)}
    for(const k of['steps','platforms','statics','volumes','interactives','decor'])if(sec[k]!==undefined&&!Array.isArray(sec[k]))err(`${sl}: "${k}" must be an array`);
    (sec.steps||[]).forEach((s,i)=>{
      const l=`${sl} step ${i+1}`;if(!s||typeof s!=='object')return err(`${l}: must be an object`);
      claim(s.id,l);
      if(!isNum(s.gap)||s.gap<0)err(`${l}: "gap" must be a number >= 0`);
      if(!isNum(s.width)||s.width<=0)err(`${l}: "width" must be a positive number`);
      for(const k of['length','height'])if(s[k]!==undefined&&(!isNum(s[k])||s[k]<=0))err(`${l}: "${k}" must be a positive number`);
      for(const k of['rise','shift'])if(s[k]!==undefined&&!isNum(s[k]))err(`${l}: "${k}" must be a number`);
      if(s.surface!==undefined&&!(s.surface in SURFACES))err(`${l}: unknown surface "${s.surface}" (${Object.keys(SURFACES).join('|')})`);
      if(s.role!==undefined&&!ROLES.includes(s.role))err(`${l}: unknown role "${s.role}" (${ROLES.join('|')})`);
      if(s.turn!==undefined&&s.heading!==undefined)err(`${l}: use "turn" or "heading", not both`);
      if(s.turn!==undefined&&quarterTurns(s.turn)===undefined)err(`${l}: unknown turn "${s.turn}"`);
      if(s.heading!==undefined&&!HEADINGS[s.heading])err(`${l}: heading "${s.heading}" must be N|E|S|W`);
      if(s.repeat!==undefined&&(!Number.isInteger(s.repeat)||s.repeat<1))err(`${l}: "repeat" must be an integer >= 1`);
      if(s.role==='finish')finishes+=s.repeat||1;
      (s.obstacles||[]).forEach((o,j)=>checkObstacle(o,`${l} obstacle ${j+1}`,err,s));
    });
    (sec.platforms||[]).forEach((p,i)=>{const l=`${sl} platform ${i+1}`;claim(p&&p.id,l);if(!p||typeof p!=='object')return err(`${l}: must be an object`);checkBox(p,l,err);
      if(p.surface!==undefined&&!(p.surface in SURFACES))err(`${l}: unknown surface "${p.surface}"`);
      if(p.role!==undefined&&!ROLES.includes(p.role))err(`${l}: unknown role "${p.role}"`);if(p.role==='finish')finishes++});
    (sec.statics||[]).forEach((o,i)=>{const l=`${sl} static ${i+1}`;claim(o&&o.id,l);if(!o||typeof o!=='object')return err(`${l}: must be an object`);
      if(!STATIC_KINDS.includes(o.kind))err(`${l}: kind "${o.kind}" is not one of ${STATIC_KINDS.join('|')}`);checkBox(o,l,err);
      if(o.surface!==undefined&&!(o.surface in SURFACES)&&!INERT_SURFACES.includes(o.surface))err(`${l}: unknown surface "${o.surface}"`);
      if(o.enabled!==undefined&&typeof o.enabled!=='boolean')err(`${l}: "enabled" must be true or false`)});
    (sec.volumes||[]).forEach((o,i)=>{const l=`${sl} volume ${i+1}`;claim(o&&o.id,l);if(!o||typeof o!=='object')return err(`${l}: must be an object`);
      if(!VOLUME_KINDS.includes(o.kind))err(`${l}: kind "${o.kind}" is not one of ${VOLUME_KINDS.join('|')}`);checkBox(o,l,err);
      if(o.kind==='ladder'){if(!HEADINGS[o.facing])err(`${l}: ladder needs facing N|E|S|W (from the wall toward the climber)`);if(!isNum(o.height))err(`${l}: ladder needs a "height"`)}
      if(o.enabled!==undefined&&typeof o.enabled!=='boolean')err(`${l}: "enabled" must be true or false`)});
    (sec.interactives||[]).forEach((o,i)=>{const l=`${sl} interactive ${i+1}`;claim(o&&o.id,l);if(!o||typeof o!=='object')return err(`${l}: must be an object`);
      if(!INTERACTIVE_KINDS.includes(o.kind))err(`${l}: kind "${o.kind}" is not one of ${INTERACTIVE_KINDS.join('|')}`);checkBox(o.kind==='trapdoor'?{width:1,depth:1,...o}:o,l,err);
      if(o.kind==='trapdoor'){for(const k of['thickness','openHeight'])if(o[k]!==undefined&&(!isNum(o[k])||o[k]<=0))err(`${l}: "${k}" must be a positive number`);if(!HEADINGS[o.hinge])err(`${l}: trapdoor needs hinge N|E|S|W`);if(o.half!==undefined&&o.half!=='bottom'&&o.half!=='top')err(`${l}: trapdoor half must be 'bottom' or 'top'`);if(o.state!==undefined&&o.state!=='open'&&o.state!=='closed')err(`${l}: trapdoor state must be 'open' or 'closed'`);if(!isStr(o.id))err(`${l}: trapdoor needs an id`)}
      if(o.enabled!==undefined&&typeof o.enabled!=='boolean')err(`${l}: "enabled" must be true or false`)});
    (sec.decor||[]).forEach((o,i)=>{const l=`${sl} decor ${i+1}`;if(!o||typeof o!=='object')return err(`${l}: must be an object`);
      if(!DECOR_KINDS.includes(o.kind))return err(`${l}: kind "${o.kind}" is not one of ${DECOR_KINDS.join('|')}`);
      const pt=(p,n)=>{if(!p||!['x','y','z'].every(k=>isNum(p[k])))err(`${l}: ${n} must be {x,y,z} numbers`)};
      if(o.kind==='sign'){pt(o,'sign position (x,y,z)');if(!isNum(o.width)||o.width<=0||!isNum(o.height)||o.height<=0)err(`${l}: sign needs positive width and height`);
        if(!HEADINGS[o.facing])err(`${l}: sign facing must be N|E|S|W`);if(!Array.isArray(o.lines)||!o.lines.length||!o.lines.every(isStr))err(`${l}: sign needs "lines": a non-empty array of strings`)}
      if(o.kind==='arrow'){pt(o.from,'arrow "from"');pt(o.to,'arrow "to"');if(o.from&&o.to&&o.from.x===o.to.x&&o.from.y===o.to.y&&o.from.z===o.to.z)err(`${l}: arrow "from" and "to" must differ`)}
    });
  });
  // Optional technique tags and drill metadata. Absent by default, so existing courses are unchanged.
  if(def.techniques!==undefined){
    if(!Array.isArray(def.techniques))err('"techniques" must be an array of technique ids');
    else{const seen=new Set();def.techniques.forEach((t,i)=>{
      if(!isTechnique(t))err(`techniques[${i}]: unknown technique "${t}"`);
      else if(seen.has(t))err(`techniques[${i}]: duplicate technique "${t}"`);
      else seen.add(t);});}
  }
  if(def.drill!==undefined)checkDrill(def.drill,err);
  checkObstacleFields(def,err);
  if(playable){
    for(const k of['id','name','difficulty'])if(!isStr(def[k]))err(`"${k}" must be a non-empty string`);
    if(!CATEGORIES.includes(def.category))err(`"category" must be one of ${CATEGORIES.join('|')}`);
    if(!Array.isArray(def.medals)||def.medals.length!==3||!def.medals.every(isNum)||!(def.medals[0]>def.medals[1]&&def.medals[1]>def.medals[2]))err('"medals" must be [bronze, silver, gold] times, strictly decreasing');
    if(!Array.isArray(def.requires)||!def.requires.every(isStr))err('"requires" must be an array of course ids');
    if(finishes!==1)err(`a playable course needs exactly one finish platform (found ${finishes})`);
  }
  // Obstacles courses are whole-block. Compile only when the metadata is valid, so this cannot mask a
  // schema error (and compileCourse does not call back into validateCourse).
  if(def.mode==='obstacles'&&!e.length){
    const {solids}=compileCourse(def);
    const off=solids.find(s=>[s.x-s.w/2,s.x+s.w/2,s.z-s.d/2,s.z+s.d/2,s.y-(s.th||1),s.y]
      .some(v=>Math.abs(v-Math.round(v))>1e-9));
    if(off)err(`edge not on a block boundary (solid "${off.id??off.kind}")`);
  }
  return e;
}
// Cross-course rules: unique ids, `requires` must point at known courses and be acyclic.
export function validateCourseSet(courses){
  const e=[],byId=new Map();
  for(const c of courses){if(byId.has(c.id))e.push(`duplicate course id "${c.id}"`);byId.set(c.id,c);
    for(const m of validateCourse(c,{playable:true}))e.push(`${c.id}: ${m}`)}
  for(const c of courses)for(const r of c.requires||[]){if(r===c.id)e.push(`${c.id}: requires itself`);else if(!byId.has(r))e.push(`${c.id}: requires unknown course "${r}"`)}
  const state={};const visit=(id,path)=>{if(state[id]===2||!byId.has(id))return;if(state[id]===1){e.push(`requires cycle: ${[...path,id].join(' -> ')}`);return}
    state[id]=1;for(const r of byId.get(id).requires||[])visit(r,[...path,id]);state[id]=2};
  for(const id of byId.keys())visit(id,[]);
  return e;
}
// Fills the aliases the game UI reads (diff/est) and metadata defaults. Does not touch the geometry.
export const normalizeCourse=def=>({category:'course',requires:[],techniques:[],...def,diff:def.diff??def.difficulty,est:def.est??def.estimate});

// ───────────────────────────── geometry ─────────────────────────────
const dims=(f,along,across)=>f[0]!==0?{w:along,d:across}:{w:across,d:along}; // along/across -> world X/Z sizes

function platformRecord({id,x,y,z,w,d,height=1,surface='stone',role='normal',section,heading,color}){
  const rec={x,y,z,w,d,t:role==='start'?'start':role==='checkpoint'?'cp':role==='finish'?'finish':SURFACES[surface]};
  if(height!==1)rec.th=height;
  Object.assign(rec,{id,kind:'platform',role,surface,section});
  if(heading)rec.heading=heading;
  if(color!==undefined)rec.color=color; // visual only (Course Builder block colours)
  return rec;
}
function staticRecord({id,kind,x,y,z,w,d,height,surface,enabled,section}){
  const rec={x,y,z,w,d,t:surfaceCode(surface)};
  if(height!==1)rec.th=height;
  Object.assign(rec,{id,kind,role:'normal',surface:surface||'stone',section});
  return rec;
}
const boxOf=(o,section,defaultHeight=1)=>({kind:o.kind,id:o.id,section,x:o.x,y:o.y,z:o.z,w:o.width,d:o.depth,th:o.height??defaultHeight});
const extra=(o)=>{const{kind,id,x,y,z,width,depth,height,...rest}=o;return rest};

function expandSteps(steps,secId){
  const out=[];let n=0;
  for(const s of steps||[]){const{repeat=1,...base}=s;for(let k=0;k<repeat;k++){n++;out.push({...base,id:base.id!==undefined?(repeat>1?`${base.id}_${k+1}`:base.id):`${secId}.${n}`})}}
  return out;
}

function compileCourse(def){
  const st={...DEFAULT_START,...(def.start||{})};
  const solids=[],volumes=[],interactives=[],decor=[],sectionInfo=[];
  // start platform + initial pen (pen = centre of the previous platform's leading edge)
  const sf=HEADINGS[st.heading];
  const start=platformRecord({id:'start',x:st.x,y:st.y,z:st.z,w:st.width,d:st.depth,role:'start',section:null,heading:st.heading});
  solids.push(start);
  let pen={x:st.x+sf[0]*(sf[0]!==0?st.width/2:st.depth/2),y:st.y,z:st.z+sf[1]*(sf[0]!==0?st.width/2:st.depth/2),h:st.heading,last:start};

  for(const sec of sorted(def.sections)){
    const first=solids.length;
    if(sec.origin)pen={x:sec.origin.x,y:sec.origin.y,z:sec.origin.z,h:sec.origin.heading,last:null};
    for(const s of expandSteps(sec.steps,sec.id)){
      let h=pen.h;
      if(s.heading!==undefined)h=s.heading;else if(s.turn!==undefined)h=turned(h,s.turn);
      const f=HEADINGS[h],r=[-f[1],f[0]];
      if(h!==pen.h&&pen.last){ // turning: continue from the previous platform's edge that faces the new heading
        const L=pen.last,half=f[0]!==0?L.w/2:L.d/2;
        pen={...pen,x:L.x+f[0]*half,z:L.z+f[1]*half};
      }
      pen.h=h;
      const role=s.role||'normal',surface=s.surface||'stone',length=s.length??defaultLength(role,surface),gap=s.gap;
      const rise=s.rise||0,shift=s.shift||0,nextY=pen.y+rise,height=s.height??1;
      // platform geometry (emitted after the step's obstacles, matching the original emission order)
      const px=pen.x+f[0]*gap+r[0]*shift,pz=pen.z+f[1]*gap+r[1]*shift;
      const cx=px+f[0]*(length/2),cz=pz+f[1]*(length/2);
      const {w,d}=dims(f,length,s.width);
      let n=0;
      for(const o of s.obstacles||[]){
        const anchor=o.anchor||'gap';
        const bx=anchor==='gap'?pen.x+f[0]*(gap/2):cx,bz=anchor==='gap'?pen.z+f[1]*(gap/2):cz;
        const lat=o.lateral||0,al=o.along||0;
        const ox=bx+r[0]*lat+f[0]*al,oz=bz+r[1]*lat+f[1]*al;
        const ref=anchor==='gap'?Math.max(pen.y,nextY):nextY;
        const oh=o.height??(o.kind==='wall'?6:1);
        const top=o.kind==='ceiling'?ref+(o.clearance??2)+oh:ref+(o.topAbove??(o.kind==='wall'?2:0));
        const od=dims(f,o.length??(anchor==='gap'?gap:length),o.width??s.width);
        solids.push(staticRecord({id:`${s.id}.${o.kind}${++n}`,kind:o.kind,x:ox,y:top,z:oz,w:od.w,d:od.d,height:oh,surface:o.surface,enabled:o.enabled,section:sec.id}));
      }
      pen.x=px;pen.z=pz;pen.y=nextY;
      const rec=platformRecord({id:s.id,x:cx,y:pen.y,z:cz,w,d,height,surface,role,section:sec.id,heading:h});
      solids.push(rec);
      pen.x+=f[0]*length;pen.z+=f[1]*length;pen.last=rec;
    }
    for(const p of sec.platforms||[])solids.push(platformRecord({id:p.id??`${sec.id}.p${solids.length}`,x:p.x,y:p.y,z:p.z,w:p.width,d:p.depth,height:p.height??1,surface:p.surface||'stone',role:p.role||'normal',section:sec.id,color:p.color}));
    for(const o of sec.statics||[])solids.push(staticRecord({id:o.id??`${sec.id}.${o.kind}${solids.length}`,kind:o.kind,x:o.x,y:o.y,z:o.z,w:o.width,d:o.depth,height:o.height??1,surface:o.surface,enabled:o.enabled,section:sec.id}));
    // mechanic objects future-mechanic data: resolved boxes + params, never added to `solids`
    for(const o of sec.volumes||[])volumes.push({...boxOf(o,sec.id),enabled:o.enabled!==false,...(o.kind==='ladder'?{facing:o.facing}:{}),params:extra(o)});
    for(const o of sec.interactives||[]){
      if(o.kind==='trapdoor'){ // standard trapdoor = 1x1 footprint, 3/16 thick; width/depth are WORLD X/Z extents of the closed slab
        const t={width:1,depth:1,...o,height:o.thickness??o.height??DEFAULT_TRAPDOOR_HEIGHT};
        interactives.push({...boxOf(t,sec.id),enabled:o.enabled!==false,hinge:o.hinge,half:o.half,open:o.state==='open',openHeight:o.openHeight,params:extra(o)});
      }else interactives.push({...boxOf(o,sec.id),enabled:o.enabled!==false,params:extra(o)});
    }
    for(const o of sec.decor||[])decor.push({...o,id:o.id??`${sec.id}.${o.kind}${decor.length+1}`,section:sec.id});
    sectionInfo.push({id:sec.id,order:sec.order??null,firstSolid:first,solidCount:solids.length-first});
  }
  const checkpoints=solids.filter(p=>p.role==='checkpoint');checkpoints.forEach((p,i)=>{p.checkpoint=i+1});
  const finish=solids.filter(p=>p.role==='finish');
  const b={min:{x:Infinity,y:Infinity,z:Infinity},max:{x:-Infinity,y:-Infinity,z:-Infinity}};
  for(const p of solids){b.min.x=Math.min(b.min.x,p.x-p.w/2);b.max.x=Math.max(b.max.x,p.x+p.w/2);b.min.z=Math.min(b.min.z,p.z-p.d/2);b.max.z=Math.max(b.max.z,p.z+p.d/2);b.min.y=Math.min(b.min.y,p.y-(p.th||1));b.max.y=Math.max(b.max.y,p.y)}
  return{id:def.id,solids,start,checkpoints,finish:finish[0]||null,finishes:finish,volumes,interactives,decor,sections:sectionInfo,bounds:b};
}
export function buildCourse(input){
  const def=input&&Array.isArray(input.steps)&&!Array.isArray(input.sections)?fromLegacy(input):input;
  const errors=validateCourse(def);
  if(errors.length)throw new CourseError(def&&def.id,errors);
  return compileCourse(def);
}
// Back-compat entry point used by the game and the physics tests: returns the solid boxes, in route order.
export const build=c=>buildCourse(c).solids;

