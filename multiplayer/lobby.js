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
  const host = game.onlineRooms ? 'parkour-lab-races.onrender.com' : location.host;
  const endpoint = local ? 'ws://127.0.0.1:8787' + PATH : 'wss://' + host + PATH;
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
    healthURL: game.onlineRooms ? 'https://' + host + '/health' : null,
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
      if (!['connected','connecting','waking'].includes(value) && !result?.ranked) end();
      view.status(value);
    }
  });
  const view = mountLobby({
    root, courses, ranks, inviteCode, inviteURL, back,
    local, send: client.send, leave: client.leave, identity, playerName:game.playerName
  });
  if (game.lobbyHeader) {
    root.classList.add('home','mpHome');
    root.insertAdjacentHTML('afterbegin', '<div class="homeBar">'+game.lobbyHeader+'</div>');
    for (const button of root.querySelectorAll('[data-tab]')) {
      if (button.dataset.tab === 'multiplayer') button.setAttribute('aria-current','page');
      else button.onclick = () => game.navigate(button.dataset.tab);
    }
    const hero = document.createElement('section');
    hero.className = 'arenaHero';
    const label = local ? 'PRIVATE RACE' : 'PUBLIC BETA';
    hero.innerHTML = arena + '<div class="arenaCopy"><strong>'+label+' · 2–8 PLAYERS</strong></div><button type="button" id="seaMotion"></button>';
    root.querySelector('.homeBar').after(hero);
    hero.querySelector('.arenaCopy').append(root.querySelector('#mpTitle'), root.querySelector('.mpIntro'));
    game.bindSceneMotion();
  }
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

// Shared across visits. Lane markers and the finish arch are static SVG.
const arena = `<svg class="arenaArt" viewBox="0 0 640 170" aria-hidden="true" preserveAspectRatio="xMaxYMid slice" shape-rendering="crispEdges">
<defs>
 <linearGradient id="raceSky" x2="0" y2="1">
 <stop stop-color="#242951"/><stop offset=".48" stop-color="#775797"/><stop offset=".8" stop-color="#f89188"/><stop offset="1" stop-color="#ffb370"/>
 </linearGradient>
 <pattern id="checker" width="14" height="14" patternUnits="userSpaceOnUse">
 <rect width="14" height="14" fill="#fff3c9"/><path fill="#202842" d="M0 0h7v7H0zm7 7h7v7H7z"/>
 </pattern>
 <g id="raceTower"><path fill="#181d3a" d="M0 130V0h26v130z"/><path fill="#393565" d="M0 0h7v130H0z"/><path fill="currentColor" d="M0 4h26v3H0zm0 6h26v2H0zm11 10h4v3h-4zm7 0h4v3h-4zm0 7h4v3h-4zm-7 6h4v3h-4zm-11 9h26v4H0z"/></g>
 <g id="raceStep"><path fill="#171f34" d="M0 0h52v11H0z"/><path fill="currentColor" d="M0 1h52v4H0z"/><path fill="#e0e1e9" d="M0 0l6-9h40l6 9z"/><path fill="#b0b0d3" d="M0 0l6-9h6L8 0zM44 0l-4-9h6l6 9z"/></g>
 <g id="raceLine"><use href="#raceStep" x="0" y="0"/><use href="#raceStep" transform="translate(22 -20) scale(.8)"/><use href="#raceStep" transform="translate(39 -36) scale(.65)"/><use href="#raceStep" transform="translate(54 -50) scale(.52)"/><use href="#raceStep" transform="translate(65 -61) scale(.42)"/></g>
</defs>
<rect width="640" height="170" fill="url(#raceSky)"/>
<path fill="#fff4be" d="M362 22h38v38h-38z"/>
<path fill="#ffb395" d="M296 48h43v-6h20v6h12v4h-75zm220 11h32v-5h29v4h22v4h-83z"/>
<path fill="#e2c1ff" opacity=".22" d="M326 83L384 0h24l-76 86zM571 82L504 0h-31l94 85z"/>
<path fill="#55406a" d="M200 170V57h50v26h40v-8h26v18h27V62h18v25h14v-8h12v14h30v-16h30v31h57V67h20v25h20V77h27V45h30v48h40v77z"/>
<g color="#64efd2"><use href="#raceTower" x="314" y="79"/><use href="#raceTower" x="398" y="98"/><use href="#raceTower" x="572" y="74"/></g>
<g color="#f58ead"><use href="#raceTower" x="349" y="93"/><use href="#raceTower" x="536" y="101"/><use href="#raceTower" x="612" y="38"/></g>
<path fill="#292343" d="M300 170v-47h49v19h20v-19h45v-19h109v31h51v-23h66v58z"/>
<g class="raceLights" fill="#ffde83"><path d="M322 28h3v3h-3zm29 36h3v3h-3zm65-48h3v3h-3zm141 14h4v4h-4zm31 4h2v2h-2zm-76-8h4v4h-4zm-129 43h3v3h-3zm142 11h3v3h-3z"/></g>
<path fill="#191d35" d="M414 101V42h100v59h-11V67h-78v34z"/>
<rect x="420" y="47" width="89" height="14" fill="url(#checker)"/>
<path fill="#ffcf58" d="M412 39h104v5H412zm10 25h84v3h-84z"/>
<path fill="#dc9871" d="M418 40V14h2v26zm90 0V14h2v26z"/>
<path fill="#4ce4c7" d="M418 15h-26v5h4v5h-4v4h26zm-1 54h5v28h-5z"/>
<path fill="#ff6f9a" d="M510 15h26v5h-4v5h4v4h-26zm-4 54h5v28h-5z"/>
<path fill="#fff3cc" d="M419 98h90l7 8H412z"/>
<use href="#raceLine" transform="translate(367 166)" color="#4ce4c7"/>
<use href="#raceLine" transform="translate(561 166) scale(-1 1)" color="#ff7198"/>
</svg>`;
