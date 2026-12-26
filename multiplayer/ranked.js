// Disposable local rehearsal. These test seats are deliberately not public identities.
import { randomUUID } from 'node:crypto';
import { safeIdentity } from '../src/identity.js';
import { createRequire } from 'node:module';
import { MAIN_ROUTES } from '../src/courses.js';

export function createLedger(path = ':memory:') {
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY, outcome TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ratings(id TEXT PRIMARY KEY, rating INTEGER, games INTEGER);
    CREATE TABLE IF NOT EXISTS changes(match TEXT, player TEXT, delta INTEGER, PRIMARY KEY(match,player));`);
  const read = id => db.prepare('SELECT rating,games FROM ratings WHERE id=?').get(id) ?? {rating:1000,games:0};
  function record(result) {
    const {matchId,standings} = result;
    db.exec('BEGIN IMMEDIATE');
    try {
      const old = db.prepare('SELECT outcome FROM matches WHERE id=?').get(matchId);
      if (old) { db.exec('COMMIT'); return JSON.parse(old.outcome).ratings; }
      const stats = standings.map(p=>read(p.id));
      const [a,b] = stats;
      const actual = standings[0].place === standings[1].place ? .5 : standings[0].place < standings[1].place ? 1 : 0;
      const change = Math.round(24 * (actual - 1/(1+10**((b.rating-a.rating)/400))));
      const ratings = standings.map(({id},i)=>{
        const delta = i ? -change : change;
        const {rating,games} = stats[i];
        db.prepare('INSERT OR REPLACE INTO ratings VALUES(?,?,?)').run(id,rating+delta,games+1);
        db.prepare('INSERT INTO changes VALUES(?,?,?)').run(matchId,id,delta);
        return {id,before:rating,after:rating+delta,delta,provisional:games<10};
      });
      db.prepare('INSERT INTO matches VALUES(?,?)').run(matchId,JSON.stringify({...result,ratings}));
      db.exec('COMMIT');
      return ratings;
    } catch (err) { db.exec('ROLLBACK'); throw err; }
  }
  return {read,record,close:()=>db.close()};
}

export function createRanked({send,now,start,enabled,ledgerPath}) {
  const ledger = enabled && createLedger(ledgerPath);
  const waiting = new Map(), seats = new Map(), cooldown = new Map(), live = new Map();
  let timer, next = 0;
  const report = (peer,status,data={})=>send(peer,'queueState',{status,...data});
  function drop(p,reason) {
    waiting.delete(p.peer);
    seats.delete(p.id);
    report(p.peer,reason);
    if (!waiting.size) { clearInterval(timer); timer=null; }
  }
  function cancel(p,reason) {
    const pair = p.offer?.players;
    if (!pair) return drop(p,reason);
    for (const q of pair) {
      if (q===p || reason==='expired' && !q.accepted) {
        cooldown.set(q.id,now()+15000);
        drop(q,reason);
      } else {
        q.offer=null;
        report(q.peer,'waiting',{rating:q.rating});
      }
    }
  }
  function match() {
    const time=now();
    for (const p of waiting.values()) {
      if (p.offer && p.offer.until<=time) cancel(p,'expired');
      if (p.offer || !waiting.has(p.peer)) continue;
      const range = player=>Math.min(300,100+50*Math.floor((time-player.since)/15000));
      const q = [...waiting.values()].find(q=>q!==p && !q.offer && Math.abs(q.rating-p.rating)<=Math.min(range(p),range(q)));
      if (!q) continue;
      const course=MAIN_ROUTES[next++ % Math.min(3,MAIN_ROUTES.length)];
      const offer={players:[p,q],id:randomUUID(),course,until:time+10000};
      for (const r of offer.players) {
        r.offer=offer; r.accepted=false;
        report(r.peer,'offer',{offerId:offer.id,course:course.name,opponent:(r===p?q:p).name,rating:r.rating});
      }
    }
  }
  function handle(peer,msg) {
    if (!['queue','cancelQueue','accept'].includes(msg.type)) return false;
    const p=waiting.get(peer);
    if (!enabled) report(peer,'disabled');
    else if (msg.type==='queue' && !p) {
      const id=msg.account;
      if (typeof id!=='string' || !/^Test(?:[1-9]|1[0-6])$/.test(id) || seats.has(id)) report(peer,'unavailable');
      else if (cooldown.get(id)>now()) report(peer,'cooldown');
      else {
        const {rating}=ledger.read(id);
        const seat={id,name:id,identity:safeIdentity(msg.identity),peer,rating,since:now()};
        waiting.set(peer,seat); seats.set(id,seat);
        report(peer,'waiting',{rating});
        if (!timer) timer=setInterval(match,1000).unref();
        match();
      }
    } else if (!p) report(peer,'cancelled');
    else if (msg.type==='cancelQueue') cancel(p,'cancelled');
    else if (msg.type==='accept' && p.offer && msg.offerId===p.offer.id) {
      if (now()>=p.offer.until) cancel(p,'expired');
      else {
        p.accepted=true;
        report(peer,'accepted');
        const {players,course}=p.offer;
        if (players.every(q=>q.accepted)) {
          for(const q of players) waiting.delete(q.peer);
          if (!waiting.size) {clearInterval(timer);timer=null;}
          const id=start(players.map(({id,name,peer,identity})=>({id,name,peer,identity})),course.id);
          if (id) live.set(id,players);
          else for(const q of players) drop(q,'cancelled');
        }
      }
    }
    return true;
  }
  function result(outcome) {
    const players=live.get(outcome.matchId);
    if (!players) return;
    live.delete(outcome.matchId);
    for(const p of players) seats.delete(p.id);
    if (outcome.void || !['FINISH','FORFEIT','TIMEOUT'].includes(outcome.reason)) return;
    try { outcome.ratings=ledger.record(outcome); }
    catch { outcome.ratingError=true; }
  }
  return {handle,result,busy:peer=>waiting.has(peer),
    disconnect(peer){const p=waiting.get(peer);if(p)cancel(p,'cancelled');},
    close(){clearInterval(timer);if(ledger)ledger.close();}};
}
