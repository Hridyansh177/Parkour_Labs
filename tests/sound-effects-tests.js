import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMusic } from '../src/music.js';
import { cueNames, renderCue, createEffects, createFootsteps, bindMenuSounds } from '../src/sound-effects.js';

let bytes = 0;
for (const key of cueNames) {
  const pcm = renderCue(key);
  bytes += pcm.byteLength;
  assert.ok(pcm.some(x => Math.abs(x) > .01), key);
  assert.ok(pcm.every(x => Math.abs(x) <= 1), key);
}
assert.ok(bytes < 1024 * 1024);

let context, buffers = 0, stopped = 0;
const starts = [];
globalThis.window = {
  AudioContext: class {
    constructor() { context = this; this.currentTime = 0; this.state = 'running'; }
    createGain() { return { gain: {}, connect() {}, disconnect() {} }; }
    createBuffer(_, length) {
      buffers++;
      return { getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      return { playbackRate: {}, connect() {}, disconnect() {},
        start(at) { starts.push(at); }, stop() { stopped++; this.onended(); } };
    }
  }
};
const settings = {vol: 0};
const fx = createEffects(settings);
fx.unlock();
assert.equal(context, undefined);
settings.vol = .5;
fx.unlock();
for (let i = 0; i < 9; i++) {
  fx.play('stone');
  fx.play('stone');
  assert.equal(starts.length, Math.min(i + 1, 7));
  context.currentTime += .06;
}
assert.equal(buffers, 1);
for (const key of ['record','gold','level','cp']) fx.play(key, 1, 1, .5);
assert.equal(starts.length, 10);
assert.ok(starts.at(-1) > context.currentTime);
fx.clear();
assert.equal(stopped, 10);
fx.play('stone');
settings.vol = 0;
fx.volume();
fx.play('ice');
assert.equal(stopped, 11);
assert.equal(starts.length, 11);

const heard = [];
const steps = createFootsteps(key => heard.push(key));
const runner = Object.freeze({ground:true, sprint:true});
for (let i = 0; i < 8; i++) steps.tick(runner, {}, 'wood', 5, 0);
steps.tick({}, {jumped:true}, 'wood', 5, .42);
steps.tick({}, {}, 'stone', 4, -.6);
steps.tick(runner, {landed:true,landSpeed:-.8}, 'ice', 5, 0);
steps.tick({}, {bounced:true}, 'slime', 0, .3);
for (let i = 0; i < 5; i++) steps.tick({ladder:true}, {}, 'wood', 0, .2);
assert.deepEqual(heard, ['sprint','wood','jump','wind','slide','thump','bounce','wood']);
// A landing gets one impact, scaled by velocity. Tiny corrections stay silent.
const impacts=[];
const drop=createFootsteps((...args)=>impacts.push(args));
for(const landSpeed of [-.1,-.35,-.92])drop.tick(runner,{landed:true,landSpeed},'stone',0,0);
assert.deepEqual(impacts.map(hit=>hit[0]),['thump','thump']);
assert.ok(impacts[0][1]<impacts[1][1]&&impacts[0][2]>impacts[1][2]);
console.log('Sound checks passed', cueNames.length, 'cues,', bytes, 'bytes');

// Verify the packed PCM and the exact slices used by the player.
const wav = readFileSync(new URL('../audio/pixel.wav',import.meta.url));
const cueFile = readFileSync(new URL('../audio/cues.wav',import.meta.url));
assert.equal(cueFile.readUInt32LE(24),24000);
assert.equal(cueFile.readUInt16LE(22),1);
assert.ok(cueFile.length<750000);
assert.equal(wav.readUInt32LE(24),44100);
assert.equal(wav.readUInt32LE(40),44100*2*3);
for(let i=0;i<12;i++){
  const slice=wav.subarray(44+i*22050,44+(i+1)*22050);
  assert.equal(slice.readInt16LE(0),0);
  assert.equal(slice.readInt16LE(slice.length-2),0);
  assert.ok(slice.some(byte=>byte!==0));
}
const offsets = [];
globalThis.fetch = async path => {
  if(path==='audio/cues.wav?v=2')return {ok:true,arrayBuffer:async()=>cueFile};
  assert.equal(path,'audio/pixel.wav');
  return {ok:true,arrayBuffer:async()=>wav};
};
const proto = window.AudioContext.prototype;
proto.decodeAudioData = async data => ({duration:data.readUInt32LE(40)/data.readUInt32LE(28)});
const original = proto.createBufferSource;
proto.createBufferSource = function(){
  return {...original.call(this),start(_,offset,length){
    offsets.push([offset,length]);
  }};
};
const pack = createEffects({vol:.5});
pack.unlock();
await new Promise(resolve=>setImmediate(resolve));
for(const key of ['wood','wood','wood','stone','metal','stone','ice','ice','ice','jump','thump','bounce']){
  pack.play(key);
  pack.clear();
}
assert.deepEqual(offsets,Array.from({length:12},(_,i)=>[i/4,.25]));
offsets.length=0;
let frame=0;
for(const key of ['hover','select','back','toggleOn','toggleOff','place','break','open','close','fall','respawn','cp','win','record','gold','level','prestige','sprint','wind','slide']){
  pack.play(key);
  pack.clear();
  const [offset,duration]=offsets.shift();
  assert.equal(Math.round(offset*24000),frame,key);
  const end=frame+Math.round(duration*24000);
  assert.ok(cueFile.subarray(44+2*frame,44+2*end).some(x=>x),key);
  assert.ok(cueFile.subarray(44+2*end,44+2*(end+240)).every(x=>!x),key);
  frame=end+240;
}
assert.equal(frame*2+44,cueFile.length);

let streams=0,player;
globalThis.document={hidden:false};
globalThis.Audio=class {
  constructor(){ streams++; player=this; this.paused=true; }
  async play(){this.paused=false}
  pause(){this.paused=true}
};
const prefs={music:.2};
const music=createMusic(prefs);
music.select('lobby');
assert.equal(streams,0);
music.unlock();
assert.equal(player.src,'audio/daybreak.mp3');
assert.ok(player.loop);
for(const mode of ['remix','multiplayer','trials','campaign','obstacles','tutorial','lobby']){
  player.volume=0;
  music.select(mode);
  const track=mode==='lobby'?'daybreak':['remix','multiplayer'].includes(mode)?'stride':'dusk';
  assert.equal(player.src,'audio/'+track+'.mp3');
}
document.hidden=true;
music.visibility();
assert.ok(player.paused);
document.hidden=false;
music.visibility();
assert.ok(!player.paused);
prefs.music=0;
music.volume();
assert.ok(player.paused);
assert.equal(streams,1);
console.log('Punchy slices, music routing, visibility and mute passed');

// Exercise playback at the real track boundaries and after a loop wrap.
const requests=[];
globalThis.fetch=async path=>{
  requests.push(path);
  return {ok:true,arrayBuffer:async()=>path};
};
proto.decodeAudioData=async path=>({duration:path.includes('stride')?80:60});
const audioSettings={music:.2,vol:.5};
const effects=createEffects(audioSettings);
const score=createMusic(audioSettings,effects.prepare);
const motion=createFootsteps(effects.play,score,effects);
score.unlock();
effects.unlock();
assert.deepEqual(requests,['audio/cues.wav?v=2']);
effects.menu('select');
await new Promise(resolve=>setImmediate(resolve));
assert.equal(offsets.length,1);
assert.equal(offsets[0][0],1752/24000);
offsets.length=0;
let variant=0;
for(const [mode,time,expected] of [['campaign',8,10],['remix',43.9,75],['multiplayer',0,0],['trials',48.2,55]]){
  player.volume=0;
  score.select(mode);
  await new Promise(resolve=>setImmediate(resolve));
  player.currentTime=time;
  player.volume=.2;
  motion.reset();
  effects.clear();
  for(let i=0;i<8;i++)motion.tick(runner,{},'metal',5,0);
  motion.tick({}, {jumped:true},'stone',5,.4);
  motion.tick(runner,{landed:true,landSpeed:-.62},'stone',5,-.62);
  assert.deepEqual(offsets.splice(0),[
    [279686/24000,6440/24000],[.75+variant*.25,.25],[expected,1.25],
    [2.25,.25],[expected+1.25,2],[2.5,.25],[expected+3.25,1.75]
  ]);
  variant=(variant+1)%3;
}
assert.deepEqual(requests,['audio/cues.wav?v=2','audio/pixel.wav','audio/smooth-dusk.mp3','audio/smooth-stride.mp3']);
// Even with long overlapping tails, both contacts of a chained jump fit.
effects.clear();
for(let i=0;i<8;i++){
  context.currentTime+=.12;
  effects.ripple(score,'step',1);
}
motion.tick(runner,{landed:true,landSpeed:-.62},'stone',5,-.62);
motion.tick({}, {jumped:true},'stone',5,.4);
assert.equal(offsets.length,7);
assert.deepEqual(offsets.splice(5),[[2.5,.25],[2.25,.25]]);
offsets.length=0;
audioSettings.music=0;
score.volume();
effects.clear();
motion.tick({}, {jumped:true},'stone',5,.4);
assert.deepEqual(offsets,[[2.25,.25]]);
assert.equal(requests.length,4);
console.log('Smooth movement, track boundaries, loop wrap and reuse passed');

const handlers={},ui=[];
bindMenuSounds({addEventListener:(event,fn)=>handlers[event]=fn},key=>ui.push(key));
const target={textContent:'Back to Trials',getAttribute:()=>null,contains:x=>x===target,closest:()=>target};
handlers.pointerover({target});
handlers.pointerover({target,relatedTarget:target});
handlers.pointerover({target,pointerType:'touch'});
handlers.click({target});
target.textContent='Settings';
handlers.click({target});
await new Promise(resolve=>setTimeout(resolve,5));
for(const checked of [true,false])handlers.change({target:{type:'checkbox',checked}});
assert.deepEqual(ui,['hover','back','select','toggleOn','toggleOff']);
console.log('20 cue slices and menu feedback passed');

// A sustained movement updates a single source, even across many audio ticks.
const loops=[],targets=[],oneShots=[];
proto.createGain=()=>({
  gain:{cancelScheduledValues(){},setTargetAtTime(value){targets.push(value)}},
  connect(){},disconnect(){}
});
proto.createBufferSource=function(){
  return {...original.call(this),start(at,offset,length){
    if(this.loop){this.offset=offset;loops.push(this)}
    else oneShots.push({source:this,end:at+length/this.playbackRate.value});
  },stop(when){this.deadline=when;if(when===undefined)this.onended()}};
};
audioSettings.music=.2;
score.volume();
motion.reset();
effects.clear();
const sliding=Object.freeze({ground:true,sprint:false});
for(let i=0;i<50;i++){
  context.currentTime+=.05;
  for(const hit of oneShots)if(hit.end<=context.currentTime&&hit.source){
    hit.source.onended();
    hit.source=null;
  }
  motion.tick(sliding,{},'ice',i<10?2:6,0);
}
assert.equal(loops.length,1);
assert.equal(loops[0].offset,318286/24000);
assert.ok(targets.includes(.13)&&targets.includes(.39));
assert.equal(loops[0].deadline,context.currentTime+.28);
motion.tick({}, {},'stone',0,-.7);
assert.equal(loops[0].deadline,context.currentTime+.06);
assert.equal(loops.length,2);
assert.equal(loops[1].offset,286366/24000);
for(const source of loops){
  assert.ok(source.offset<source.loopStart&&source.loopStart<source.loopEnd);
  assert.ok(source.loopEnd<frame/24000);
}
motion.reset();
assert.equal(loops[1].deadline,context.currentTime+.06);
audioSettings.vol=0;
effects.volume();
motion.tick(sliding,{},'ice',4,0);
assert.equal(loops.length,2);
console.log('Sustained ice, wind, fade-out and mute passed');
