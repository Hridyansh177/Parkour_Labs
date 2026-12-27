import { spawn } from 'node:child_process';
import { extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { serveClip } from '../scripts/clip.js';
import { graph } from '../scripts/build-release.js';
import { createService } from './server.js';

// Separate ephemeral listener. No development APIs, disk paths or test accounts.
const types={'.jpg':'image/jpeg','.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'};
const assets=new Map();
for(const [file,source] of graph(['index.html','editor.html'])){
  if(file==='dockside.mp4')continue;
  const body=Buffer.from(source);
  assets.set('/'+file,{body,compressed:gzipSync(body),type:types[extname(file)]});
}
let origin;
function serveGame(req,res){
  const path=req.url.split('?')[0];
  if(origin&&path==='/dockside.mp4'&&['GET','HEAD'].includes(req.method))return serveClip(req,res);
  const asset=assets.get(path==='/'?'/index.html':path);
  if(!origin || !asset || !['GET','HEAD'].includes(req.method))return res.writeHead(404).end();
  const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
  const body=gzip?asset.compressed:asset.body;
  res.writeHead(200,{
    'Content-Type':asset.type+'; charset=utf-8','Content-Length':body.length,
    'Vary':'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{}),
    'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
    'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'
  });
  res.end(req.method==='HEAD'?undefined:body);
}
const service=createService({ranked:false,capacity:16,serveGame,requireOrigin:true,
  origins:[],checkOrigin:value=>!!origin && value===origin});
const port=await service.listen(0);
const tunnel=spawn(process.env.CLOUDFLARED || 'cloudflared',
  ['tunnel','--no-autoupdate','--protocol','http2','--url','http://127.0.0.1:'+port],
  {windowsHide:true,stdio:['ignore','pipe','pipe']});
let recent='';
function log(chunk){
  recent=(recent+chunk).slice(-4096);
  const url=recent.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
  if(url && !origin){origin=url;console.log('Game link',origin);}
  if(/ ERR |Registered tunnel connection/.test(chunk.toString()))console.error(chunk.toString().trim());
}
tunnel.stdout.on('data',log);
tunnel.stderr.on('data',log);
tunnel.on('error',err=>console.error(err.message));
tunnel.on('close',code=>{
  if(!origin)console.error(recent);
  process.exitCode=code||0;
  service.close();
});
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>tunnel.kill());
