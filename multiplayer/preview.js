import { createPrediction } from './prediction.js';
import { createRemotes } from './remotes.js';

// No distance guesses on switchbacks. Equal checkpoint records share a place.
function liveCompare(a,b,trials) {
  if (a.dnf!==b.dnf) return a.dnf?1:-1;
  if (trials) return b.score-a.score;
  if (a.elapsedTicks!=null || b.elapsedTicks!=null)
    return (a.elapsedTicks??Infinity)-(b.elapsedTicks??Infinity);
  return b.splits.length-a.splits.length ||
    (a.splits.at(-1)?.tick??0)-(b.splits.at(-1)?.tick??0);
}
function gapAtSplit(self,other) {
  if(!self || !other)return '';
  for(let i=self.splits.length-1;i>=0;i--){
    const a=self.splits[i], b=other.splits.find(s=>s.cp===a.cp);
    if(b){
      const diff=(a.tick-b.tick)/20;
      return (diff>0?'+':'')+diff.toFixed(2)+' s vs '+other.name;
    }
  }
  return '';
}
function write(node,text) {
  if(node.textContent!==text)node.textContent=text;
}

// The game owns the scene and camera. Only this adapter writes a render pose.
// No solo tick, profile, ghost, achievement or saved time runs in a race.
export function startPreview(game, course, session, client, playerId, room) {
  const {G,PS,B,kn,canvas,cameraMotion,runnerMotion} = game;
  const now=client.serverNow;
  const pingMs=client.pingMs;
  const prediction=createPrediction({course,session,now,send:client.send,pingMs,
    onMovement(p,event,previous){
      if(!dnf&&!finished&&!watched)game.movementSound?.(p,event,
        Math.hypot(p.x-previous.x,p.z-previous.z)*session.tickRate,p.y-previous.y);
    }
  });
  const {sim,previous}=prediction;
  const remotes=createRemotes({...game,now,playerId,roster:room.players,pingMs});
  const actions=[],held=[], input={held,actions};
  const keys=G.keys, axes=['f','b','l','r','sneak','jump'];
  const hud=document.createElement('aside');
  hud.className='mpRace';
  hud.innerHTML='<div></div><strong></strong><span></span><small></small><b role="status"></b>'+
    '<section class="mpPositions"><header></header><ol></ol><div></div></section>';
  const [title,clock,line,hint,countdown,board]=hud.children;
  const [heading,list,ping]=board.children;
  title.textContent=(course.name||'Parkour Trials')+(room.rules.rounds>1?' · '+session.round+'/'+room.rules.rounds:'');
  heading.textContent=sim.trial?'Live scores':'Checkpoint standings';
  // A reconnect may see fewer lobby seats than the race's original roster.
  const rows=Array.from({length:8},()=>{
    const li=document.createElement('li');
    li.hidden=true;
    li.innerHTML='<i></i><span></span><em></em>';
    list.append(li);
    return li;
  });
  let self, gap='', watchName='', finished=false;
  let last=-1,teleports=0,dirty=true,dnf=false,players=[],watched,visible=true;
  const release=()=>{
    for(const k in keys) keys[k]=false;
    game.sprintControl.releaseForward();prediction.clearActions();actions.length=0;
  };
  const lock=()=>{if(document.pointerLockElement!==canvas)release();};
  function key(e) {
    if(e.code==='Escape') return release();
    if(e.ctrlKey && !Object.values(B).includes(e.code))return;
    if(e.code==='Tab'||Object.values(B).includes(e.code))e.preventDefault();
    keys[e.code]=true;
    if(e.repeat)return;
    if(e.code===B.view)game.toggleView();
    else if(e.code==='Tab')visible=remotes.toggle();
    else if(e.code===B.leave && (dnf||finished))client.leave();
    else if(e.code===B.leave && sim.trial && ['bonus','ending'].includes(sim.trial.phase) && !e.shiftKey)actions.push('leaveBranch');
    else if(e.code===B.leave)client.send('stopPreview',{roundId:session.roundId});
    else if(e.code===B.resp)actions.push('respawn');
    else if(e.code===B.restart)actions.push('restart');
    else if(e.code===B.use)actions.push('use');
    else if(e.code===B.jump)actions.push('jump');
    else if(e.code==='KeyN' && (finished||dnf) && !sim.map) {
      const others=players.filter(canWatch);
      observe(others[others.findIndex(p=>p.id===watched)+1]);
    }
  }
  function mouse(e,interact) {
    if(document.pointerLockElement!==canvas){
      if(e.button===0)canvas.requestPointerLock()?.catch(()=>{});
    } else if(interact && actions.length<8)actions.push('use');
  }
  const canWatch=p=>p.id!==playerId && !p.dnf && p.connected && p.elapsedTicks==null;
  function observe(p) {
    watched=p?.id;watchName=p?.name||'';
    dirty=true;
    if(!watched)reset();
  }
  function reconcile(msg) {
    if(!prediction.reconcile(msg))return;
    remotes.snapshot(msg);
    players=msg.players.slice().sort((a,b)=>liveCompare(a,b,sim.trial));
    const prior=self;
    self=players.find(p=>p.id===playerId);
    if(prior&&self&&!prior.dnf&&prior.elapsedTicks==null){
      if(self.elapsedTicks!=null)game.sfx?.('win');
      else if(self.falls>prior.falls){
        game.sfx?.('fall');game.sfx?.('respawn',.65,1,.19);
      }else if(self.resetId!==prior.resetId)game.sfx?.('respawn',.65);
      else if(self.splits.length>prior.splits.length)game.sfx?.('cp');
    }
    const wasRacing=!finished&&!dnf;
    dnf=!!self?.dnf;
    finished=self?.elapsedTicks!=null;
    if((dnf||finished)&&!sim.map&&(wasRacing || watched&&!players.some(p=>p.id===watched&&canWatch(p)))) {
      observe(players.find(canWatch));
    }
    const opponent=players.find(p=>p.id!==playerId && !p.dnf);
    gap=sim.trial?'':gapAtSplit(self,opponent);
    let place=1;
    for(let i=0;i<players.length;i++){
      const p=players[i],row=rows[i];
      if(row.hidden)row.hidden=false;
      if(i && liveCompare(players[i-1],p,sim.trial))place=i+1;
      row.classList.toggle('mpSelf',p===self);
      row.classList.toggle('mpWatching',p.id===watched);
      write(row.children[0],p.dnf?'–':String(place));
      write(row.children[1],p.name);
      write(row.children[2],p.dnf?'DNF':!p.connected?'Offline':sim.trial?p.score+' pts':
        p.elapsedTicks!=null?(p.elapsedTicks/20).toFixed(2)+' s':p.splits.length?'CP '+p.splits.length:'Start');
    }
    dirty=true;
  }
  function reset() {
    game.resetStride?.();
    teleports=prediction.teleports;
    G.yaw=sim.yaw;G.pitch=sim.pitch;
    cameraMotion.reset(G.yaw,G.pitch);runnerMotion.reset();
  }
  function updateHud(tick,watch) {
    const elapsed=tick-session.startTick;
    const remaining=Math.max(0,Math.ceil((session.limitTicks-Math.max(0,elapsed))/20));
    const time=(self?.elapsedTicks??Math.max(0,elapsed))/20;
    const left=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')+' left';
    write(clock,watch?'Watching '+watchName:dnf?'DNF':(finished?'Finish · ':'')+time.toFixed(finished?2:1)+' s');
    const info=sim.trial?sim.score+' pts':gap || 'Falls '+sim.falls;
    write(line,(watch?(dnf?'DNF':time.toFixed(2)+' s'):info)+'  ·  '+left);
    write(ping,client.pingMs==null?'Connecting…':client.pingMs+' ms');
    const done=dnf||finished;
    write(hint,(document.pointerLockElement===canvas?'Esc release':'Click to look')+
      '  ·  Tab '+(visible?'hide':'show')+' runners'+(done&&!sim.map?'  ·  N switch camera':'')+
      '  ·  '+(!done&&sim.trial?'Shift + ':'')+kn(B.leave)+(done?' leave':' forfeit')+
      (!done&&sim.trial?'  ·  '+kn(B.leave)+' leave path':''));
    const count=elapsed<0?String(Math.min(3,Math.ceil(-elapsed/20))):elapsed<14?'GO!':'';
    if(countdown.textContent!==count){
      countdown.textContent=count;
      countdown.classList.toggle('mpGo',count==='GO!');
      if(count&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        countdown.animate?.([{opacity:.4,scale:'1.3'},{opacity:1,scale:'1'}],160);
    }
  }
  function frame() {
    held.length=0;
    for(const k of axes)if(keys[B[k]])held.push(k);
    const sprint=game.sprintControl.button(keys[B.sprint]);
    if(sprint)held.push(sprint);
    input.yaw=G.yaw;input.pitch=G.pitch;
    const steps=dnf?0:prediction.advance(input);
    actions.length=0;
    const watch=watched && remotes.sample(watched);
    if(steps||dirty) {
      if(teleports!==prediction.teleports)reset();
      Object.assign(PS,sim.state);
      G.pp=previous;
      G.speed=Math.hypot(PS.x-previous.x,PS.z-previous.z)*20;
      if(sim.map)sim.map.showRhythm(sim.cp,sim.state);
      else for(let i=0;i<rt.trapdoors.length;i++){
        const door=rt.trapdoors[i], open=sim.rt.trapdoors[i].open;
        if(door.open!==open)rt.setOpen(door,open);
      }
      if(steps)cameraMotion.tick(PS,G.speed/20,G.yaw,G.pitch);
      dirty=false;
    }
    if(watch){
      PS.pose=watch.pose;PS.x=watch.x;PS.y=watch.y;PS.z=watch.z;G.pp=PS;
      G.yaw=watch.yaw;G.pitch=watch.pitch;
    }
    const tick=Math.floor(now()/50);
    if(last!==tick){last=tick;updateHud(tick,watch);}
    return prediction.alpha;
  }
  function destroy() {
    document.removeEventListener('pointerlockchange',lock);
    window.removeEventListener('blur',release);
    release();hud.remove();remotes.destroy();game.exit();
  }
  release();
  const rt=game.enter(course,{key,mouse,frame,draw:p=>remotes.draw(p)},sim);
  reset();
  document.body.append(hud);
  document.addEventListener('pointerlockchange',lock);
  window.addEventListener('blur',release);
  return {reconcile,destroy};
}
