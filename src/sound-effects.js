// Small mono effects. Generate once at a fixed rate, resample on the audio thread.
const rate=24000, tau=2*Math.PI;
const chimes={
 cp:[740,1110],win:[440,554,740],record:[554,830,988,1480],
 gold:[740,988,1480,1976],level:[370,554,740,932,1109],
 prestige:[185,277,415,554,740,1109,1480],respawn:[370,740]
};
// Seconds, body frequency, pitch sweep, resonance, noise level, noise smoothing.
const textures={
 stone:[.115,145,-66,.23,.72,.48],wood:[.14,215,-54,.34,.44,.31],
 metal:[.19,690,-38,.14,.54,.65],grass:[.16,110,-52,.12,.77,.36],
 wool:[.13,124,-64,.2,.63,.17],ice:[.13,1280,-350,.09,.39,.68],
 ladder:[.12,310,-80,.29,.42,.27],slime:[.16,132,110,.34,.22,.22],
 jump:[.145,123,160,.16,.5,.14],sprint:[.22,80,60,0,.62,.095],
 bounce:[.29,130,510,.32,.14,.1],thump:[.2,98,-68,.4,.29,.12],
 slide:[.27,810,90,.027,.27,.6],wind:[.43,0,0,0,.91,.06],
 place:[.115,208,-140,.36,.61,.26],break:[.18,185,-88,.14,.8,.52],
 latch:[.104,430,-110,.3,.6,.46],fall:[.27,254,-198,.28,.35,.16]
};
export const cueNames=Object.keys(textures).concat(Object.keys(chimes));
export function renderCue(key){
 const notes=chimes[key];
 if(notes){
  const spacing=key==='respawn' ? .055 :key==='prestige' ? .112 :.082;
  const tail=key==='prestige' ? .7 :key==='respawn' ? .19 :.38;
  const data=new Float32Array(Math.ceil(rate*(tail+spacing*(notes.length-1))));
  notes.forEach((hz,j)=>{
   const start=Math.round(j*spacing*rate),phase=tau*hz/rate;
   for(let i=0;i<tail*rate;i++){
    const u=i/(tail*rate),p=phase*i;
    const envelope=Math.min(1,i/95)*(1-u)**3;
    data[start+i]+=.19*envelope*(Math.sin(p)+.24*Math.sin(p*2.005)+.11*Math.sin(p*3.02));
   }
  });
  return data;
 }
 const [seconds,hz,sweep,tone,hiss,filter]=textures[key];
 const data=new Float32Array(Math.round(seconds*rate));
 const airy=key==='slide'||key==='wind'||key==='sprint';
 let seed=193,noise=0,body=0,phase=0;
 for(let i=0;i<data.length;i++){
  const u=i/data.length;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  noise+=filter*(seed/2147483648-1-noise);
  body+=.06*(noise-body);
  phase+=tau*(hz+sweep*u)/rate;
  const env=airy?Math.sin(Math.PI*u):Math.min(1,i/42)*(1-u)**3;
  let grain=key==='ice'||key==='slide'?noise-body:noise;
  if(key==='break'||key==='grass')grain*=.76+.48*Math.sin(u*34);
  const partial=key==='metal'?2.63:key==='wood'||key==='ladder'?1.62:2;
  data[i]=env*(tone*(Math.sin(phase)+.32*Math.sin(phase*partial))+hiss*grain);
 }
 return data;
}

// Punchy B: three steps per surface, then takeoff, landing and rebound.
// Each mono slice fades to zero before the next quarter-second boundary.
const family={grass:'wood',wool:'wood',slime:'wood',metal:'stone'};
const slots={wood:0,stone:3,ice:6,jump:9,thump:10,bounce:11};
// Start and length in 24 kHz frames. Each approved clip has a 10 ms guard.
const clips={
 hover:[0,1512],select:[1752,3336],back:[5328,4032],toggleOn:[9600,3720],toggleOff:[13560,3720],
 place:[17520,4959],break:[22719,9063],open:[32022,5694],close:[37956,7971],
 fall:[46167,7200],respawn:[53607,10008],cp:[63855,17124],win:[81219,30360],
 record:[111819,35856],gold:[147915,43247],level:[191402,23844],prestige:[215486,63960],
 // For sustained sounds, the last two offsets bound a matched zero-crossing loop.
 sprint:[279686,6440],wind:[286366,31680,19807,27603],slide:[318286,46800,11848,25929]
};
export function createEffects(settings){
 let ctx,master,pixel,cues,requested=null,pendingMenu,ambient;
 const banks=new Map();
 const ripples=new Set();
 // Each harmony has two five-second sets of step, lift and landing tails.
 // Decode at the asset rate once, off the game loop (8.96 MB for both tracks).
 function prepare(track){
  if(track!==requested||globalThis.document?.hidden){
   ambience(null);
   for(const source of ripples)source.stop();
   ripples.clear();
  }
  requested=track;
  if(!ctx?.decodeAudioData||!settings.vol)return;
  loadBank('cues');
  if(track==='daybreak')return;
  // The short contact layer plays independently of music volume and fades.
  loadBank(null);
  if(track)loadBank(track);
 }
 async function loadBank(track){
  if(banks.has(track))return;
  banks.set(track,null);
  try{
   const sheet=track==='cues';
   const response=await fetch(sheet?'audio/cues.wav?v=2':track?'audio/smooth-'+track+'.mp3':'audio/pixel.wav');
   if(!response.ok)throw Error('Audio unavailable');
   const decoder=track&&window.OfflineAudioContext?new window.OfflineAudioContext(sheet?1:2,1,sheet?rate:16000):ctx;
   const buffer=await decoder.decodeAudioData(await response.arrayBuffer());
   if(buffer.duration<(sheet?365326/rate:track==='stride'?80:track?60:3)-.01)throw Error('Incomplete audio');
   if(!track)pixel=buffer;
   banks.set(track,buffer);
   if(sheet){
    cues=buffer;
    const queued=pendingMenu;
    pendingMenu=null;
    if(queued&&performance.now()-queued.time<300&&!globalThis.document?.hidden)play(queued.key);
   }
  }catch{
   banks.delete(track);
  }
 }
 const variants={wood:0,stone:0,ice:0};
 const samples=new Map(),voices=new Set(),last=new Map();
 function cache(key){
  if(samples.has(key))return samples.get(key);
  const pcm=renderCue(key),buffer=ctx.createBuffer(1,pcm.length,rate);
  buffer.getChannelData(0).set(pcm);
  samples.set(key,buffer);
  return buffer;
 }
 function volume(){
  if(settings.vol&&master)prepare(requested);
  if(master)master.gain.value=Math.min(1,Math.max(0,Number(settings.vol)||0));
  if(!settings.vol)clear();
 }
 function clear(){
  ambient=null;
  pendingMenu=null;
  for(const source of voices){
   try{source.stop()}catch{}
  }
  voices.clear();
  ripples.clear();
  last.clear();
 }
 function unlock(){
  if(!settings.vol||ctx?.state==='running')return;
  try{
   if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    master=ctx.createGain();master.connect(ctx.destination);volume();
    // One sample per idle slice. No per-frame synthesis or audio downloads.
    const pending=cueNames.filter(key=>!clips[key]&&!Object.hasOwn(slots,family[key]||key));
    function warm(){
     if(!pending.length||!settings.vol)return;
     try{cache(pending.shift())}catch{return}
     if(pending.length)window.requestIdleCallback(warm);
    }
    if(window.requestIdleCallback)window.requestIdleCallback(warm);
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
 }
 function start(buffer,gain,pitch,when,offset,length,loop){
  const source=ctx.createBufferSource(),level=ctx.createGain();
  source.buffer=buffer;source.playbackRate.value=pitch;level.gain.value=gain;
  source.connect(level);level.connect(master);
  source.onended=()=>{
   if(ambient?.source===source)ambient=null;
   voices.delete(source);ripples.delete(source);source.disconnect();level.disconnect();
  };
  if(loop){
   source.loop=true;
   source.loopStart=(loop[0]+loop[2])/rate;
   source.loopEnd=(loop[0]+loop[3])/rate;
  }
  if(length)source.start(when,offset,length);
  else source.start(when,offset||0);
  voices.add(source);
  if(loop)ambient={source,gain:level.gain,clip:loop};
  return source;
 }
 // One shared voice for air or ice. Renew its stop time only while moving,
 // so a pause, finish or lost connection cannot leave a loop running.
 function ambience(key,gain){
  if(!ambient&&!key)return;
  if(!cues||!settings.vol||ctx.state!=='running')return;
  const clip=clips[key],now=ctx.currentTime;
  try{
   if(ambient&&ambient.clip!==clip){
    const old=ambient;
    ambient=null;
    old.gain.setTargetAtTime(0,now,.012);
    old.source.stop(now+.06);
   }
   if(!clip)return;
   if(!ambient){
    if(voices.size>=7)return;
    start(cues,0,1,now,clip[0]/rate,0,clip);
   }
   ambient.gain.cancelScheduledValues(now);
   ambient.gain.setTargetAtTime(gain,now,.035);
   ambient.gain.setTargetAtTime(0,now+.14,.025);
   ambient.source.stop(now+.28);
  }catch{
   try{ambient?.source.stop()}catch{}
   ambient=null;
  }
 }
 function ripple(music,kind,strength){
  const track=music.track,bank=banks.get(track);
  // Leave two movement voices for a landing followed by an immediate jump.
  if(!bank||!settings.vol||ctx.state!=='running'||ripples.size>=5||voices.size>=7)return;
  const level=music.volumeNow;
  if(!level)return;
  const now=ctx.currentTime;
  if(now-(last.get(kind)??-1)<.09)return;
  // Follow the stream's own clock, including pauses, retries and loop wraps.
  const stride=track==='stride';
  const half=Math.min(stride?15:11,Math.floor(music.time/(stride?240/88:4)));
  const offset=half*5+(kind==='step'?0:kind==='lift'?1.25:3.25);
  const length=kind==='step'?1.25:kind==='lift'?2:1.75;
  try{
   ripples.add(start(bank,level*2*strength,1,now,offset,length));
   last.set(kind,now);
  }catch{}
 }
 function play(key,gain=1,pitch=1,delay=0){
  if(!settings.vol||ctx?.state!=='running'||!master||gain<=0)return;
  const now=ctx.currentTime;
  // Reserve the final slots for progression and finish feedback.
  const cooldown=key==='sprint'?.27:key==='hover'?.1:.045;
  if(voices.size>=(chimes[key]?10:7)||now-(last.get(key)??-1)<cooldown)return;
  try{
   const clip=clips[key];
   if(clip&&cues){
    start(cues,gain,pitch,now+delay,clip[0]/rate,clip[1]/rate);
    last.set(key,now);
    return;
   }
   if(key==='open'||key==='close')key='latch';
   const sample=family[key]||key;
   const slot=pixel?slots[sample]:undefined;
   if(pixel&&sample!==key){
    pitch*=key==='metal'?1.16:.82;
    gain*=key==='metal'?.95:.72;
   }
   if(slot===undefined)start(cache(key),gain,pitch,now+delay);
   else{
    const variant=slot<9?variants[sample]:0;
    if(slot<9)variants[sample]=(variant+1)%3;
    start(pixel,gain,pitch,now+delay,(slot+variant)*.25,.25);
   }
   last.set(key,now);
  }catch{} // An unavailable audio device must never interrupt a run.
 }
 function menu(key){
  if(!settings.vol||!ctx)return;
  if(!cues){
   if(key!=='hover')pendingMenu={key,time:performance.now()};
   return;
  }
  play(key);
 }
 return {unlock,play,menu,volume,clear,prepare,ripple,ambience,hasTrack:track=>requested===track};
}

// Delegate to the persistent overlay so replacing a panel never adds listeners.
export function bindMenuSounds(root,menu){
 const control='button:enabled,a[href],[role="button"]:not([aria-disabled="true"])';
 root.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch')return;
  const button=e.target.closest(control);
  if(button&&!button.contains(e.relatedTarget))menu('hover');
 });
 root.addEventListener('click',e=>{
  const button=e.target.closest(control);
  if(!button||button.id==='prestige'||button.getAttribute('aria-disabled')==='true')return;
  const back=/^(back|cancel|close|leave|exit|return)\b/i.test((button.getAttribute('aria-label')||button.textContent).trim());
  // A course launch clears old sounds synchronously.
  setTimeout(()=>menu(back?'back':'select'),0);
 },true);
 root.addEventListener('change',e=>{
  if(e.target.type==='checkbox')menu(e.target.checked?'toggleOn':'toggleOff');
  else if(e.target.matches('select,input[type="radio"]'))menu('select');
 },true);
}

export function createFootsteps(play,music,effects){
 let stride,foot,sprinting,medium;
 function reset(){stride=0;foot=1;sprinting=false;medium=null;effects?.ambience?.(null)}
 reset();
 function tick(p,event,surface,speed,dy){
  const smooth=music&&music.track!=='daybreak'&&music.enabled&&effects.hasTrack(music.track);
  const ripple=effects?.ripple;
  if(event.jumped){
   play('jump',p.sprint ? 1 : .8,p.sprint?1:.97);
   if(smooth)ripple(music,'lift',1);
  }
  const fast=p.sprint&&p.ground&&speed>4;
  if(fast&&!sprinting&&!event.landed)play('sprint',.55);
  sprinting=fast;
  const wind=!p.ground&&!p.ladder&&dy<-.48&&!event.fell&&!event.bounced;
  const next=wind?'wind':p.ground&&surface==='ice'&&speed>1?'slide':null;
  if(next||medium){
   const gain=wind?Math.min(.66,-dy*.55):Math.min(.39,speed*.065);
   if(effects?.ambience)effects.ambience(next,gain);
   else if(next&&next!==medium)play(next,gain);
   medium=next;
  }
  if(event.landed||event.bounced){
   const force=Math.min(1,Math.max(0,(Math.abs(event.landSpeed||0)-.2)/.72));
   if(event.bounced){
    play('bounce',.66+.32*force);
    if(smooth)ripple(music,'lift',1.08);
   }else if(force>.01){
    const tone=surface==='wood'?.94:surface==='ice'?1.08:1;
    play('thump',.53+.68*force,tone*(1.06-force*.14));
    if(smooth)ripple(music,'land',Math.min(1.1,.78+force*.48));
   }
   stride=0;
  }else if(p.ladder){
   stride+=Math.abs(dy);
   if(stride>=.94){
    stride=0;foot=-foot;
    play('wood',.54,1.14+foot*.035);
    if(smooth)ripple(music,'step',.72);
   }
  }else if(!p.ground)stride=0;
  else if(speed>.1){
   stride+=speed/20;
   if(stride>=1.85){
    stride-=1.85;foot=-foot;
    const strength=p.pose==='crouch' ? .29 :(p.sprint?1:.76)*(1+foot*.055);
    play(surface,strength,1+foot*.016);
    if(smooth)ripple(music,'step',strength);
   }
  }
 }
 return {tick,reset};
}
