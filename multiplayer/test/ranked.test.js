import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLedger,createRanked } from '../ranked.js';

const standings=[{id:'Test1',place:1},{id:'Test2',place:2}];
test('journal survives reopening, rolls back a failed commit and applies a match once',t=>{
  const dir=mkdtempSync(join(tmpdir(),'pl-ledger-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'ratings.db');
  let ledger=createLedger(path);
  const result={matchId:'one',standings};
  assert.deepEqual(ledger.record(result).map(r=>r.delta),[12,-12]);
  ledger.close();
  ledger=createLedger(path);
  try {
    assert.deepEqual(ledger.record(result).map(r=>r.delta),[12,-12]);
    assert.throws(()=>ledger.record({matchId:'bad',standings:[standings[0],standings[0]]}));
    assert.equal(ledger.read('Test1').games,1);
    assert.equal(ledger.read('Test1').rating,1012);
    assert.equal(ledger.read('Test2').rating,988);
    assert.equal(ledger.record({matchId:'tie',standings:standings.map(p=>({...p,place:1}))}).reduce((n,p)=>n+p.delta,0),0);
  } finally { ledger.close(); }
});

test('local queue reserves seats, handles a dodge, requires both accepts and voids interrupted matches',t=>{
  let ms=0,started=0;
  const events=new Map();
  const q=createRanked({enabled:true,now:()=>ms,send:(peer,type,msg)=>events.set(peer,msg),
    start:()=>String(++started)});
  t.after(()=>q.close());
  const enter=(peer,account)=>q.handle(peer,{type:'queue',account});
  enter(1,'Test1'); enter(2,'Test1'); assert.equal(events.get(2).status,'unavailable');
  enter(2,'Test2');
  const accept=peer=>q.handle(peer,{type:'accept',offerId:events.get(peer).offerId});
  accept(1);assert.equal(started,0);
  q.disconnect(2);enter(2,'Test2');assert.equal(events.get(2).status,'cooldown');
  ms=16000;enter(2,'Test2');accept(1);accept(2);
  assert.equal(started,1);
  q.result({matchId:'1',void:true,reason:'SERVER_LAG',standings});
  enter(1,'Test1');assert.equal(events.get(1).rating,1000);
  enter(2,'Test2');accept(1);accept(2);
  const outcome={matchId:'2',reason:'FINISH',standings};
  q.result(outcome);q.result(outcome);
  enter(1,'Test1');assert.equal(events.get(1).rating,1012);
});
