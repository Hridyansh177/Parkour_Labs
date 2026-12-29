// A single streaming player survives course resets. Timers run only during fades.
export function createMusic(settings,prepare){
 let player,unlocked=false,wanted='daybreak',current='',timer;
 const level=()=>Math.max(0,Math.min(1,Number(settings.music)||0));
 function fade(target,ms,done){
  clearInterval(timer);
  const from=player.volume,start=performance.now();
  timer=setInterval(()=>{
   const t=Math.min(1,(performance.now()-start)/ms);
   player.volume=from*(1-t)+target*t;
   if(t===1){clearInterval(timer);done?.()}
  },25);
 }
 function sync(){
  clearInterval(timer);
  if(unlocked)prepare?.(level()?wanted:null);
  if(!unlocked||!level()||document.hidden){
   player?.pause();
   return;
  }
  try{
   if(!player){
    player=new Audio();
    player.loop=true;
    player.preload='none';
   }
   if(current!==wanted){
    if(!player.paused&&player.volume>.001){
     fade(0,220,sync);
     return;
    }
    player.src='audio/'+wanted+'.mp3';
    current=wanted;
   }
   if(player.paused){
    player.volume=0;
    player.play().catch(()=>{}); // Retry a blocked start on the next gesture.
    fade(level(),450);
   }else fade(level(),100);
  }catch{} // Playback may be unavailable in an embedded browser.
 }
 function select(mode){
  const next=mode==='lobby'?'daybreak':mode==='remix'||mode==='multiplayer'?'stride':'dusk';
  if(next===wanted)return;
  wanted=next;
  sync();
 }
 function unlock(){
  if(unlocked&&(!player||!player.paused||!level()))return;
  unlocked=true;
  sync();
 }
 return {select,unlock,volume:sync,visibility:sync,
  get enabled(){return !!settings.music},
  get track(){return wanted},
  get time(){return player?.currentTime||0},
  get volumeNow(){return current===wanted&&!player?.paused?player.volume:0}
 };
}
