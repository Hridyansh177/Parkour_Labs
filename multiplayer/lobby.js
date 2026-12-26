import { createLobbyClient } from './client.js';
import { startPreview } from './preview.js';
import { resolveCourse } from './course.js';
import { PATH, BUILD } from './protocol.js';
import { mountLobby } from './view.js';
import { readIdentity, identityPortrait } from '../src/identity.js';

export function loadStyles() {
  return new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('./lobby.css', import.meta.url);
    css.onload = resolve;
    css.onerror = () => {
      css.remove();
      reject(new Error('Lobby stylesheet unavailable'));
    };
    document.head.append(css);
  });
}

export function openLobby(overlay, courses, ranks, inviteCode, back, game) {
  const root = document.createElement('div');
  overlay.replaceChildren(root);
  // Use the development companion only on a local origin. Invitations never
  // choose a WebSocket server or include the private reconnect credential.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const endpoint = local ? 'ws://127.0.0.1:8787' + PATH : 'wss://' + location.host + PATH;
  const inviteURL = code => {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('room', code);
    return url.href;
  };
  let preview,playerId,room,manifest,course,result;
  const identity=readIdentity();
  const outfits=new Map();
  const panel=document.createElement('section');
  panel.className='pn mpLobby mpResult';
  panel.hidden=true;
  overlay.append(panel);
  function show(title) {
    panel.replaceChildren();
    panel.classList.remove('mpStandings');
    panel.hidden=false;root.hidden=true;
    row(title,'h2');
  }
  function row(text,tag='p') {
    const el=document.createElement(tag);
    el.textContent=text;
    panel.append(el);
    return el;
  }
  function button(text,fn) {
    const b=row(text,'button');
    b.onclick=fn;
    return b;
  }
  function end() {
    preview?.destroy();
    preview=manifest=course=result=null;
    panel.hidden=true;root.hidden=false;
  }
  function cancel() {

    client.close();
    end();
  }
  function queue(msg) {
    show('Ranked rehearsal');
    const status=msg.status;
    if(status==='waiting')row('Looking for an opponent at '+msg.rating+' Elo.');
    else if(status==='offer'){
      row(msg.opponent+' on '+msg.course);
      row('180 seconds. Accept within 10 seconds.');
      button('Accept race',()=>client.send('accept',{offerId:msg.offerId})).className='pri';
    }else if(status==='accepted')row('Waiting for your opponent...');
    else {
      row(({disabled:'Ranked is offline.',cooldown:'Wait 15 seconds after declining a match.',
        unavailable:'That test account is in use.',expired:'The offer expired.'})[status]||'Queue closed.');
      button('Back',cancel);
      return;
    }
    button('Cancel',()=>{client.send('cancelQueue');cancel();});
  }
  async function prepare(msg) {
    end();manifest=msg;
    show('Round '+msg.round+' / '+msg.rules.rounds);
    row('Checking the course with the server...');
    try {
      await game.prepare(msg.rules.mode);
      if(manifest!==msg)return;
      const built=resolveCourse(msg.rules,msg.round);
      course=built.course;
      client.send('loaded',{roundId:msg.roundId,digest:built.digest,build:BUILD});
      row(course.name+' / Waiting for players');
    } catch {
      if(manifest===msg)client.send('loaded',{roundId:msg.roundId,digest:'error',build:BUILD});
    }
  }
  function results(msg) {
    const trials=(manifest?.rules||room?.rules)?.mode==='trials';
    const title=course?.name || (trials?'Parkour Trials':'Sprint');
    const overall=msg.rounds>1 && msg.final;
    const order=overall?msg.totals:msg.standings;
    const finishers=order.filter(p=>overall?p.points>0:!p.dnf &&
      (p.elapsedTicks!=null || msg.reason==='FORFEIT'));
    const winner=finishers[0];
    end();result=msg;
    show(msg.void?'Race cancelled':!winner?'No finishers':finishers[1]?.place===1?'Shared victory':
      (winner.id===playerId?'You win':winner.name+' wins')+(overall?' the Grand Prix':''));
    panel.classList.add('mpStandings');
    row([title,msg.rounds>1?'Round '+msg.round+' of '+msg.rounds:'',
      msg.void?msg.reason.replaceAll('_',' ').toLowerCase():msg.reason==='TIMEOUT'?'Time expired':''
    ].filter(Boolean).join('  ·  '),'small');
    const points=n=>Number(n.toFixed(2))+' pts';
    const time=p=>p.dnf?'DNF':p.elapsedTicks==null?(msg.reason==='FORFEIT'?'Opponent withdrew':'Still racing'):
      trials?points(p.score):(p.elapsedTicks/20).toFixed(2)+' s';
    if (!msg.void && winner) {
      const podium=row('','ol');
      podium.className='mpPodium';
      for(const p of finishers.slice(0,3)) {
        const step=document.createElement('li');
        step.dataset.place=p.place;
        step.innerHTML=identityPortrait(outfits.get(p.id),p.place===1);
        const label=document.createElement('b'), value=document.createElement('small');
        label.textContent=p.name;
        value.textContent=overall?points(p.points):time(p);
        step.append(label,value);
        podium.append(step);
      }
    }
    if (!msg.void) {
      const table=row('','ol');
      table.className='mpPlaces';
      table.setAttribute('aria-label',overall?'Grand Prix standings':'Race standings');
      for (const p of order) {
        const run=msg.standings.find(r=>r.id===p.id);
        const total=msg.totals.find(r=>r.id===p.id);
        const item=document.createElement('li');
        item.classList.toggle('mpSelf',p.id===playerId);
        const gap=run?.elapsedTicks-msg.standings[0].elapsedTicks;
        const delta=msg.rounds>1?points(total.points)+' total':
          trials?'':gap>0?'+'+(gap/20).toFixed(2)+' s':'';
        for (const text of [p.place,p.name+(playerId===p.id?' (you)':''),run?time(run):'Left',delta]) {
          const cell=document.createElement('div');
          cell.textContent=text;
          item.append(cell);
        }
        table.append(item);
      }
    }
    if(msg.ranked){
      const rating=msg.ratings?.find(p=>p.id===playerId);
      if(rating)row('Test rating '+rating.before+' to '+rating.after+(rating.provisional?' (provisional)':''));
      if(msg.ratingError)row('Test rating could not be saved.');
      button('Queue again',()=>{cancel();joinQueue();}).className='pri';
      button('Back',cancel);
    } else {
      if(!msg.void){
        const vote=button(msg.final?'Rematch':'Next round',()=>{
          if(client.send('rematchVote',{roundId:msg.roundId}))vote.disabled=true;
        });
        vote.className='pri';vote.id='mpVote';
        row('','small').id='mpVotes';
      }
      button('Back to lobby',()=>client.send('stopPreview',{roundId:msg.roundId})).id='mpReturn';
    }
  }
  const client = createLobbyClient(endpoint, {
    syncClock: true,
    onPing: ms=>view.ping(ms),
    onEvent(msg) {
      switch(msg.type) {
        case 'joined': playerId=msg.playerId;break;
        case 'roomState':
          if(room?.code!==msg.room.code || (!manifest&&!result))outfits.clear();
          room=msg.room;
          for(const p of room.players)outfits.set(p.id,p.identity);
          break;
        case 'queueState':return queue(msg);
        case 'manifest':return prepare(msg);
        case 'snapshot':return preview?.reconcile(msg);
        case 'simulation':
          if(!course||manifest?.roundId!==msg.roundId)return;
          try { preview=startPreview(game,course,msg,client,playerId,room); }
          catch(err) {console.error(err);client.send('stopPreview',{roundId:msg.roundId});}
          return;
        case 'result':return results(msg);
        case 'rematchState':{
          const votes=panel.querySelector('#mpVotes');
          if(votes)votes.textContent=msg.votes.length+' of '+room.players.length+' ready';
          return;
        }
        case 'simulationEnd':case 'left':end();break;
        case 'roomError':if(!panel.hidden&&!preview)end();break;
      }
      view.event(msg);
    },
    onStatus(value) {
      if (value !== 'connected' && value !== 'connecting' && !result?.ranked) end();
      view.status(value);
    }
  });
  const view = mountLobby({
    root, courses, ranks, inviteCode, inviteURL, back,
    local, send: client.send, leave: client.leave, identity, playerName:game.playerName
  });
  const account=root.querySelector('#mpAccount');
  function joinQueue() {
    const queued=client.send('queue',{account:account.value,identity});
    if(queued){show('Connecting...');button('Cancel',cancel);}
  }
  root.querySelector('#mpFind').onclick=joinQueue;
  panel.addEventListener('keydown',e=>e.stopPropagation());
  // Typing a name or seed must never change gameplay bindings or HUD flags.
  root.addEventListener('keydown', event => event.stopPropagation());
  window.addEventListener('pagehide', client.leave);
  return () => {
    window.removeEventListener('pagehide', client.leave);
    end();panel.remove();view.destroy();
    client.leave();
    root.remove();
  };
}
