// One record per change of controls or aim. Zero duration denotes an action
// between physics ticks. Preserve double precision at narrow landing edges.
export const VERSION=1, MAX_TICKS=72000, MAX_ACTIONS=512, SIZE=19;
export function hasStarted(p,start){
 return Math.hypot(p.x-start.x,p.z-start.z)>.02||p.y>start.y+.01;
}
export function createRecorder(){
 const chunks=[],capacity=SIZE*256;
 let ticks,actions,view,offset,last,flags,yaw,pitch,valid;
 function reset(){
  ticks=actions=0;view=null;offset=capacity;last=flags=-1;valid=true;
  return api;
 }
 function record(count,bits,y,p){
  if(offset===capacity){
   const idx=Math.floor((last+1)/256);
   view=chunks[idx]??=new DataView(new ArrayBuffer(capacity));
   offset=0;
  }
  view.setUint16(offset,count);
  view.setUint8(offset+2,bits);
  view.setFloat64(offset+3,y);
  view.setFloat64(offset+11,p);
  offset+=SIZE;last++;
  flags=count?bits:-1;yaw=y;pitch=p;
 }
 function tick(i){
  if(!valid||++ticks>MAX_TICKS){valid=false;return}
  const bits=i.f|i.b<<1|i.l<<2|i.r<<3|i.jump<<4|i.sneak<<5|i.sprintKey<<6|(!i.sprintAllowed)<<7;
  if(flags===bits&&yaw===i.yaw&&pitch===i.pitch){
   const n=view.getUint16(offset-SIZE);
   if(n<65535){view.setUint16(offset-SIZE,n+1);return}
  }
  record(1,bits,i.yaw,i.pitch);
 }
 function action(id,y=0,p=0){
  if(!valid||++actions>MAX_ACTIONS){valid=false;return}
  record(0,id,y,p);
 }
 function encode(){
  if(!valid||!ticks)return null;
  const parts=[];
  for(let n=0;n<=last;n+=256){
   parts.push(String.fromCharCode(...new Uint8Array(chunks[n/256].buffer,0,Math.min(256,last+1-n)*SIZE)));
  }
  return btoa(parts.join(''));
 }
 const api={tick,reset,encode,use:(y,p)=>action(1,y,p),respawn:()=>action(2),get valid(){return valid}};
 return reset();
}
