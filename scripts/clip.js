import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';

// Safari probes a small byte range before playback. Stream only what it requests.
const media=new Map([
 ['/dockside.mp4','video/mp4'],['/audio/pixel.wav','audio/wav'],['/audio/cues.wav','audio/wav'],
 ['/audio/smooth-dusk.mp3','audio/mpeg'],['/audio/smooth-stride.mp3','audio/mpeg'],
 ['/audio/daybreak.mp3','audio/mpeg'],['/audio/stride.mp3','audio/mpeg'],['/audio/dusk.mp3','audio/mpeg']
]);
export const isClip=path=>media.has(path);
export async function serveClip(req,res,path='/dockside.mp4'){
 if(!isClip(path))return res.writeHead(404).end();
 try{
  const file=new URL('..'+path,import.meta.url);
  const {size}=await stat(file);
  const headers={'Content-Type':media.get(path),'Accept-Ranges':'bytes','Cache-Control':'public, max-age=3600'};
  let start=0,end=size-1;
  const range=req.headers.range;
  if(range){
   const parts=/^bytes=(\d*)-(\d*)$/.exec(range);
   if(parts){
    start=parts[1]?Number(parts[1]):Math.max(size-Number(parts[2]),0);
    if(parts[1]&&parts[2])end=Math.min(end,Number(parts[2]));
   }
   if(!parts||start>end)return res.writeHead(416,{'Content-Range':'bytes */'+size}).end();
   headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
  }
  res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1});
  if(req.method==='HEAD')return res.end();
  await pipeline(createReadStream(file,{start,end}),res);
 }catch{
  if(!res.headersSent)res.writeHead(404).end();
  else res.destroy();
 }
}
