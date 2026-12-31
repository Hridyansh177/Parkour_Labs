// Run explicitly with Node. Default to an isolated loopback service.
// --live uses the deployed private-room service, one room at a time.
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { connect, sampleClock } from './client.js';
import { createService } from './server.js';
import { createPrediction } from './prediction.js';
import { createPlaybackClock } from './remotes.js';
import { resolveCourse } from './course.js';
import { BUILD, PATH } from './protocol.js';

const live = process.argv.includes('--live');
// Keep the authoritative server off the clients' event loop.
if (process.send && process.argv.includes('--loopback')) {
  const server = createService();
  process.on('disconnect', async () => { await server.close(); });
  process.send(await server.listen(0));
  await once(process, 'disconnect');
} else {
const sizes = process.argv.slice(2).filter(a=>a!=='--live').map(Number);
if (!sizes.length) sizes.push(2,3,4,5,6,7,8);
if (sizes.some(n=>!Number.isInteger(n)||n<2||n>8)||new Set(sizes).size!==sizes.length)
  throw Error('Specify each room size once, from 2 to 8.');
const service = live ? null : fork(new URL(import.meta.url), ['--loopback']);
const host = 'parkour-lab-races.onrender.com';
const url = live ? 'wss://' + host + PATH : 'ws://127.0.0.1:' + (await once(service,'message'))[0] + PATH;
const now = () => performance.now();
const percentile = (values, p) => {
  if (!values.length) throw Error('No samples');
  return +values.slice().sort((a,b) => a-b)[Math.ceil(p * values.length)-1].toFixed(1);
};
if (live) {
  // The deployed service requires the game's configured WebSocket Origin.
  globalThis.WebSocket = class extends WebSocket {
    constructor(endpoint) { super(endpoint, { origin:'https://hridyansh177.github.io' }); }
  };
}
async function health(retries=4) {
  const res = await fetch('https://' + host + '/health', {signal:AbortSignal.timeout(90000)});
  if (!res.ok) throw Error('Health HTTP ' + res.status);
  const h = await res.json();
  if (h.connections && retries) { await sleep(2500); return health(retries-1); }
  if (h.status !== 'ok' || h.build !== BUILD || h.connections !== 0)
    throw Error('Live service busy or incompatible, stopping. Connections: ' + h.connections);
}
// Compare both presentation clocks against identical recorded arrival times.
// Use a fixed 60 Hz timeline, excluding the first second of startup.
function playback(seats) {
  const tracks = seats.map(p => ({
    arrivals: Array.from(p.times, ([tick, {t}]) => ({
      tick, time: t + p.clock.offsetMs - p.session.startTick * 50
    })),
    index: 0, latest: 0, buffer: Math.min(150, p.clock.rttMs / 2),
    clock: createPlaybackClock(p.clock.rttMs)
  }));
  const stats = [0,1].map(() => ({holds:0, maxStep:0, delays:[], spreads:[]}));
  for (let frame=0; frame<480; frame++) {
    const ms = frame * 1000 / 60;
    const positions = [[],[]];
    for (const p of tracks) {
      while (p.arrivals[p.index]?.time <= ms) {
        const {tick,time} = p.arrivals[p.index++];
        p.latest = tick * 50;
        p.clock.observe(tick,time);
        // Pre-adaptive buffer from a156a37.
        const age = time - p.latest;
        if (age >= 0 && age < 300) {
          const target = Math.min(150, age + Math.min(20, age * .4));
          p.buffer += Math.max(-1, Math.min(3, (target - p.buffer) * .15));
        }
      }
      const values = [Math.min(p.latest,ms-100-p.buffer),p.clock.sample(ms) ?? 0];
      if (frame >= 60) values.forEach((value,i) => {
        const step = value - p.previous[i];
        if (step <= 0) stats[i].holds++;
        stats[i].maxStep = Math.max(stats[i].maxStep,step);
        stats[i].delays.push(ms-value);
        positions[i].push(value);
      });
      p.previous = values;
    }
    if (frame >= 60) positions.forEach((v,i) => stats[i].spreads.push(Math.max(...v)-Math.min(...v)));
  }
  return stats.map(s => ({holds:s.holds,maxStep:Math.round(s.maxStep),
    delay50:percentile(s.delays,.5),spread95:percentile(s.spreads,.95)}));
}
async function race(n) {
  const seats = Array.from({length:n}, (_,i) => ({name:'Probe'+i, times:new Map(), gaps:[], rtt:[]}));
  const [owner] = seats;
  const lag=monitorEventLoopDelay({resolution:10});
  let error, timer, closing = false;
  async function until(condition) {
    const limit = now()+14000;
    while (!condition()) {
      if (error) throw error;
      if (now()>limit) throw Error('Timeout waiting for '+condition);
      await sleep(15);
    }
    if (error) throw error;
  }
  function receive(p, m) {
    if (closing) return;
    if (['roomError','error','simulationEnd','result','left'].includes(m.type))
      throw Error(m.code || m.reason || m.type);
    if (m.type==='roomState') p.room=m.room;
    if (m.type==='manifest') {
      const {course,digest}=resolveCourse(m.rules,m.round);
      p.course=course;
      p.client.send('loaded',{build:BUILD,digest,roundId:m.roundId});
    }
    if (m.type==='simulation') {
      p.session=m;
      p.pred=createPrediction({course:p.course,session:m,send:p.client.send,
        now:()=>now()+p.clock.offsetMs,pingMs:p.clock.rttMs});
    }
    if (m.type==='snapshot') {
      const t=now();
      if (m.players.length!==n || m.players.some(r=>!r.connected) || !p.pred.reconcile(m))
        throw Error('Incomplete roster or rejected snapshot');
      const tick=m.tick-p.session.startTick;
      if (!tick || tick>160) return;
      if (p.last) p.gaps.push(t-p.last);
      p.last=t;
      p.times.set(tick,{t,state:JSON.stringify(m.players)});
      p.ack=m.ack;
    }
  }
  try {
    await Promise.allSettled(seats.map(async p=>{
      try {
        p.client=await connect(url,{timeoutMs:10000,onEvent:m=>{
          try {receive(p,m)} catch(e){error??=e}
        }});
        p.client.closed.then(()=>{if(!closing)error??=Error('Unexpected disconnect')});
        p.clock=await sampleClock(p.client);
      } catch(e){error??=e}
    }));
    if(error) throw error;
    owner.client.send('createRoom',{name:owner.name});
    await until(()=>owner.room);
    for(const p of seats.slice(1)) p.client.send('joinRoom',{name:p.name,code:owner.room.code});
    await until(()=>seats.every(p=>p.room?.players.length===n));
    for(const p of seats) p.client.send('ready',{ready:true});
    await until(()=>owner.room.players.every(p=>p.ready));
    owner.client.send('startPreview',{revision:owner.room.revision});
    await until(()=>seats.every(p=>p.pred));
    if(seats.some(p=>p.session.startTick!==owner.session.startTick||p.session.roundId!==owner.session.roundId))
      throw Error('Mismatched starts');
    lag.enable();
    timer=setInterval(()=>{
      for(const p of seats) {
        const tick=p.pred.tick-p.session.startTick;
        p.pred.advance({held:tick%55<34?['f','sprintKey','jump']:['b'],yaw:0,pitch:0});
      }
    },16);
    await until(()=>seats.every(p=>p.times.size));
    for(let i=0;i<8;i++){
      const start=now();
      await Promise.all(seats.map(async p=>p.rtt.push((await p.client.ping()).rttMs)));
      await sleep(Math.max(0,1000-(now()-start)));
    }
    await until(()=>seats.every(p=>p.pred.tick-p.session.startTick>=165));
    const spread=[];
    let mismatches=0;
    for(const [tick,frame] of owner.times){
      const batch=seats.map(p=>p.times.get(tick));
      if(batch.some(x=>!x))continue;
      if(batch.some(x=>x.state!==frame.state))mismatches++;
      const times=batch.map(x=>x.t);
      spread.push(Math.max(...times)-Math.min(...times));
    }
    const ping=seats.flatMap(p=>p.rtt),gaps=seats.flatMap(p=>p.gaps);
    const [original,adaptive] = playback(seats);
    console.log(JSON.stringify({players:n,original,adaptive,clientLoopMaxMs:Math.round(lag.max/1e6),rtt50:percentile(ping,.5),rtt95:percentile(ping,.95),
      spread95:percentile(spread,.95),gap95:percentile(gaps,.95),maxGap:percentile(gaps,1),
      common:spread.length,mismatches,minAck:Math.min(...seats.map(p=>p.ack)),
      corrections:seats.reduce((s,p)=>s+p.pred.corrections,0)}));
    if(mismatches || seats.some(p=>!p.ack)) throw Error('Synchronization check failed');
    if(spread.length<72) { console.error('Low snapshot cadence:',n); process.exitCode=1; }
  } finally {
    lag.disable();
    clearInterval(timer);
    closing=true;
    for(const p of seats)if(p.room)p.client.send('leave');
    await Promise.allSettled(seats.map(p=>p.client?.close()));
  }
}
try {
  for(const n of sizes){
    if(live)await health();
    await race(n);
    await sleep(1500);
  }
  if(live)await health();
} finally {service?.disconnect()}
}
