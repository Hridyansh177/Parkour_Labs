// Deterministic jump-feasibility planner + witness replay for the training library.
//
// WHAT THIS IS: a small, fixed grid of input policies (yaw offsets x sprint/walk x take-off tick x start positions) run through
// the project's own physics tick(). It answers "is there ANY idealised input sequence that gets from the start to the finish
// of this course under the current engine?" and records one such sequence (a witness) per course.
//
// WHAT THIS IS NOT: proof that a human can do it, and not proof of vanilla Minecraft parity. The engine itself is only
// source-audited, not real-game-verified (see README). Idealisations: yaw is chosen freely, inputs are perfect, a player may
// stand still on any platform position ("rest" start). Mid-air yaw changes are limited to "re-aim at the target".
//
// Used by tools/library-check.js (search, slow) and tests/library-tests.js (replay of stored witnesses, fast).
import {tick,createState,PROFILE,bounds} from '../src/physics.js';

const D2R=Math.PI/180, EPS=1e-6;
export const overlapXZ=(b,s)=>{const[x0,x1,,,z0,z1]=bounds(b);return s.x+.3>x0+EPS&&s.x-.3<x1-EPS&&s.z+.3>z0+EPS&&s.z-.3<z1-EPS};
export const centreIn=(b,s)=>{const[x0,x1,,,z0,z1]=bounds(b);return s.x>x0&&s.x<x1&&s.z>z0&&s.z<z1};
const standingOn=(world,s)=>world.filter(b=>Math.abs(b.y-s.y)<1e-4&&overlapXZ(b,s));
const aim=(s,t)=>Math.atan2(-(t.x-s.x),-(t.z-s.z));
const mkBase=sprint=>({f:true,b:false,l:false,r:false,sneak:false,sprintKey:sprint,jumpPressed:false});

// One jump attempt from state s0 standing on `cur`, aimed at `target`.
//   cfg = {yaw, sprint, k, reaim, off}: yaw = absolute yaw (rad); sprint=false releases W for one tick first (walk jump);
//   k = pre-run ticks before the take-off tick; reaim = null | air-tick from which yaw is re-aimed at the target (+off deg).
// Support may be lost only on the LAST pre-run tick: the jump then happens on the 'coyote' tick (onGround is still set from the
// previous move - vanilla EntityLivingBase.onLivingUpdate jumps on onGround, which moveEntity updates at the end of the tick).
export function trial(world,s0,target,cfg,P=PROFILE,cur=null){
  const s={...s0};let yaw=cfg.yaw;const base=mkBase(cfg.sprint);
  if(!cfg.sprint)tick(s,{...base,f:false,jump:false,yaw},world,P);
  for(let i=0;i<cfg.k;i++){tick(s,{...base,jump:false,yaw},world,P);if(!s.ground)return null;if(cur&&!overlapXZ(cur,s)&&i<cfg.k-1)return null}
  if(cur&&cfg.k===0&&!overlapXZ(cur,s))return null;
  const ev=tick(s,{...base,jump:true,yaw},world,P);if(!ev.jumped)return null;
  const y0=s0.y;let air=0,prev=s;
  for(let n=0;n<90;n++){
    if(cfg.reaim!==null&&air>=cfg.reaim)yaw=aim(s,target)+cfg.off*D2R;
    prev={...s};tick(s,{...base,jump:false,yaw},world,P);air++;
    if(s.ground)break;if(s.y<y0-12)return{fell:true};
  }
  if(!s.ground)return{fell:true};
  // the platform that actually gave ground contact: Y is resolved from the start-of-tick position, so a last-pixel landing can
  // slide just past the edge; when nothing supports the final position, let the next ticks (W held) settle it.
  const supp=world.filter(b=>Math.abs(b.y-s.y)<1e-4&&overlapXZ(b,prev));
  for(let q=0;q<3&&!supp.length&&!standingOn(world,s).length;q++){tick(s,{...base,jump:false,yaw},world,P);if(!s.ground&&s.y<y0-1)return{fell:true}}
  const on=standingOn(world,s);
  if(supp.length)return{s,on:supp,lead:supp.find(b=>on.includes(b))||supp[0]};
  return{s,on,lead:s.on||on[0]||null};
}
// Walk (no jump) towards `tgt` until some other platform supports the player: sprinting across a 1-block gap works through step-up.
export function walk(world,s0,tgt,cfg,P=PROFILE,cur=null){
  const s={...s0};const base={...mkBase(cfg.sprint),jump:false,yaw:cfg.yaw};
  if(!cfg.sprint)tick(s,{...base,f:false},world,P);
  for(let n=0;n<70;n++){tick(s,base,world,P);if(s.y<s0.y-1)return null;
    if(s.ground&&s.on&&s.on!==cur)return{s,lead:s.on}}
  return null;
}
// rest states: standing still (zero velocity) at the rear / middle / front of a platform, on the line towards the target
export function restStates(world,p,target,fine=[0,.07,.14,.21]){
  const[x0,x1,,y1,z0,z1]=bounds(p);let ux=target.x-p.x,uz=target.z-p.z;const L=Math.hypot(ux,uz)||1;ux/=L;uz/=L;
  const inP=q=>q.x>=x0+.3&&q.x<=x1-.3&&q.z>=z0+.3&&q.z<=z1-.3;
  const clampP=(x,z)=>({x:Math.min(x1-.3,Math.max(x0+.3,x)),z:Math.min(z1-.3,Math.max(z0+.3,z))});
  const out=[];let best=null;
  for(let T=L;T<L+40;T+=.05){const q={x:target.x-ux*T,z:target.z-uz*T};if(inP(q))best=q}
  if(!best)best=clampP(p.x,p.z);
  for(const f of fine)out.push({x:best.x+ux*f,z:best.z+uz*f});
  out.push(clampP(p.x,p.z));
  let fe=null;for(let T=L;T>0;T-=.02){const q={x:target.x-ux*T,z:target.z-uz*T};if(inP(q)){fe=q;break}}
  if(fe)out.push(fe);
  return out.map(o=>restState(world,p,o.x,o.z));
}
export function restState(world,p,x,z){const s=createState(x,bounds(p)[3]+.01,z);for(let i=0;i<3;i++)tick(s,{yaw:0},world);return s}

const OFFS=[-6,0,6],REAIM=[null,0,4],KMAX=45;
const quant=s=>[Math.round(s.x*25),Math.round(s.z*25),Math.round(s.vx*60),Math.round(s.vz*60)].join(',');

// Search the course. `route` = platform records in play order (route[0] = start, last = finish).
// Returns {finishReached, trans[], shortcuts[], witness[]|null}
//   trans[i]: {ok, okRest, triedRest, succRest}   - jump i -> i+1: from-rest success fraction over the sampled take-offs
//   shortcuts: jumps that land on a platform >=2 ahead while skipping a gate / checkpoint / finish
//   gates = ids of platforms carrying the course's technique (Neo / head-hitter landings ...)
export function analyse(world,route,{gates=new Set(),lookahead=3,P=PROFILE,restOnly=false,maxStates=60,fine=[0,.07,.14,.21]}={}){
  const idx=new Map(route.map((p,i)=>[p,i]));
  const reached=route.map(()=>new Map());
  const trans=route.map(()=>({ok:false,options:0,okRest:false,triedRest:0,succRest:0}));
  const shortcuts=[],seenSC=new Set();
  const seed=[...restStates(world,route[0],route[1]||route[0],fine).map((s,i)=>({s,pos:{x:s.x,z:s.z}}))];
  for(const sd of seed)reached[0].set(quant(sd.s),{s:sd.s,rest:true,via:null});
  const add=(j,s,via)=>{const key=quant(s);if(!reached[j].has(key))reached[j].set(key,{s:{...s},rest:false,via});};
  for(let i=0;i<route.length-1;i++){
    const next=route[i+1];
    const states=[...reached[i].values()].slice(0,maxStates);
    const rs=restStates(world,route[i],next,fine).map(s=>({s,rest:true,pos:{x:+s.x.toFixed(4),z:+s.z.toFixed(4)}}));
    const all=restOnly?rs:[...states.filter(x=>!x.rest),...rs];
    for(const st of all){
      const start=st.rest?{kind:'rest',pos:st.pos||{x:+st.s.x.toFixed(4),z:+st.s.z.toFixed(4)}}:{kind:'carry'};
      // walking (no jump) onto a later platform
      for(const off of [-6,0,6])for(const sprint of [true,false]){
        const cfg={yaw:aim(st.s,next)+off*D2R,sprint};const w=walk(world,st.s,next,cfg,P,route[i]);
        if(w&&idx.has(w.lead)){const j=idx.get(w.lead);if(j>i){add(j,w.s,{type:'walk',from:i,to:j,parent:st,start,cfg});if(j===i+1)trans[i].ok=true}}
      }
      for(let ahead=1;ahead<=lookahead&&i+ahead<route.length;ahead++){
        const tgt=route[i+ahead];
        for(const off of OFFS)for(const reaim of REAIM)for(const sprint of [true,false])for(let k=0;k<=KMAX;k++){
          const cfg={yaw:aim(st.s,tgt)+off*D2R,sprint,k,reaim,off};
          const r=trial(world,st.s,tgt,cfg,P,route[i]);
          if(r===null){if(k>0)break;else continue}
          if(st.rest&&ahead===1)trans[i].triedRest++;
          if(r.fell)continue;
          const lead=r.lead&&idx.has(r.lead)?r.lead:r.on.find(b=>idx.has(b));
          if(!lead)continue;const j=idx.get(lead);if(j<=i)continue;
          if((lead.t==='cp'||lead.t==='finish')&&!centreIn(lead,r.s))continue;
          if(j===i+1){const t=trans[i];t.ok=true;t.options++;if(st.rest){t.okRest=true;t.succRest++}}
          add(j,r.s,{type:'jump',from:i,to:j,parent:st,start,cfg:{...cfg,target:tgt.id}});
          if(j>i+1){
            const g=route.slice(i+1,j).filter(p=>gates.has(p.id)||p.role==='checkpoint'||p.role==='finish');
            const kk=i+'>'+j;
            if(g.length&&!seenSC.has(kk)){seenSC.add(kk);shortcuts.push({from:route[i].id,to:lead.id,skippedGates:g.map(p=>p.id)})}
          }
        }
      }
    }
  }
  const last=route.length-1,fin=route[last];
  let witness=null;
  const end=[...reached[last].values()].find(e=>centreIn(fin,e.s));
  if(end){witness=[];for(let e=end;e&&e.via;e=e.via.parent)witness.unshift({type:e.via.type,from:route[e.via.from].id,to:route[e.via.to].id,
    start:e.via.start,cfg:e.via.cfg});}
  return{reached:reached.map(m=>m.size),finishReached:!!end,trans,shortcuts,witness};
}

// Re-run a stored witness through the physics: returns {ok, failedAt, ticksApprox}. Deterministic and fast.
export function replay(world,route,witness,P=PROFILE){
  const byId=new Map(route.map(p=>[p.id,p]));let cur=null,total=0;
  for(let n=0;n<witness.length;n++){
    const w=witness[n],from=byId.get(w.from),to=byId.get(w.to);
    const s0=w.start.kind==='rest'?restState(world,from,w.start.pos.x,w.start.pos.z):cur;
    if(!s0)return{ok:false,failedAt:n,why:'no start state'};
    let r;
    if(w.type==='walk'){const q=walk(world,s0,to,w.cfg,P,from);r=q&&{s:q.s,lead:q.lead}}
    else r=trial(world,s0,byId.get(w.cfg.target),w.cfg,P,from);
    if(!r||r.fell||!r.lead)return{ok:false,failedAt:n,why:'did not land'};
    const lead=w.type==='walk'?r.lead:(r.lead&&byId.has(r.lead.id)?r.lead:(r.on||[]).find(b=>byId.has(b.id)));
    if(!lead||lead.id!==w.to)return{ok:false,failedAt:n,why:`landed on ${lead&&lead.id}, expected ${w.to}`};
    if((to.t==='cp'||to.t==='finish')&&!centreIn(to,r.s))return{ok:false,failedAt:n,why:'centre not on checkpoint/finish'};
    cur={...r.s};total++;
  }
  return{ok:true,steps:total,final:cur};
}
