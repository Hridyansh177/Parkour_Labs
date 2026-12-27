// Visual samples only. No profile, input replay or remote file fetch.
import {readRoute,routeQuery} from './launch.js';
import {courseKey} from './run-records.js';

const limit=12000, stride=5, maxBytes=limit*stride*4+1024;
function check(ok){if(!ok)throw Error('Invalid ghost link')}
async function transform(bytes,stream){
 const reader=new Blob([bytes]).stream().pipeThrough(stream).getReader();
 const parts=[];
 let length=0;
 for(;;){
  const {value,done}=await reader.read();
  if(done)break;
  length+=value.length;
  if(length>maxBytes+1024){await reader.cancel();throw Error('Ghost too large')}
  parts.push(value);
 }
 return new Uint8Array(await new Blob(parts).arrayBuffer());
}

// Store channel deltas together so repeated strides and stationary poses compress well.
const scale=[256,256,256,1024,10];
export async function ghostLink(base,ref,{key,time,frames}){
 const count=frames.length/stride;
 check(Number.isInteger(count)&&count>=2&&count<=limit&&Math.round(time*20)===count-1);
 const meta=new TextEncoder().encode(JSON.stringify([ref,key]));
 check(meta.length<=1022);
 const bytes=new Uint8Array(2+meta.length+frames.length*4),view=new DataView(bytes.buffer);
 view.setUint16(0,meta.length);
 bytes.set(meta,2);
 let offset=meta.length+2;
 for(let k=0;k<stride;k++){
  let prev=0;
  for(let i=k;i<frames.length;i+=stride){
   const v=k===3?frames[i]%(2*Math.PI):frames[i];
   check(Number.isFinite(v)&&Math.abs(v)<100000);
   const next=Math.round(v*scale[k]);
   view.setInt32(offset,next-prev,true);
   prev=next;offset+=4;
  }
 }
 const packed=await transform(bytes,new CompressionStream('deflate'));
 let raw='';
 for(let i=0;i<packed.length;i+=8192)raw+=String.fromCharCode(...packed.subarray(i,i+8192));
 const url=new URL(base);
 url.search='';
 url.hash='ghost=1.'+btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 return url.href;
}

export async function openGhostLink(hash,courses){
 check(hash.length<=324000&&/^#ghost=1\.[A-Za-z0-9_-]+$/.test(hash));
 const raw=atob(hash.slice(9).replaceAll('-','+').replaceAll('_','/'));
 const bytes=await transform(Uint8Array.from(raw,c=>c.charCodeAt(0)),new DecompressionStream('deflate'));
 const view=new DataView(bytes.buffer);
 let offset=view.getUint16(0)+2;
 const count=(bytes.length-offset)/(stride*4);
 check(offset<=1024&&Number.isInteger(count)&&count>=2&&count<=limit);
 const [ref,key]=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(2,offset)));
 check(typeof ref==='string'&&ref.length<=400&&typeof key==='string');
 const course=courses.find(c=>c.id===ref);
 const route=course?null:readRoute(ref);
 check(course?courseKey(course)===key:route&&routeQuery(route)===ref);
 const frames=new Float32Array(count*stride);
 for(let k=0;k<stride;k++){
  let value=0;
  for(let i=k;i<frames.length;i+=stride){
   value+=view.getInt32(offset,true);offset+=4;
   check(k===4?[6,15,18].includes(Math.abs(value)):Math.abs(value)<scale[k]*(k===3?7:100000));
   frames[i]=value/scale[k];
  }
 }
 return {course,route,run:{key,time:(count-1)/20,frames}};
}
