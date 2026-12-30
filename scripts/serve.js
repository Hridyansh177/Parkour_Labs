// Development reads live files. Release servers prepare the public files once at startup.
// ES modules cannot be loaded from file://, so run the game through this: `npm start`.
import {serveClip,isClip} from './clip.js';
import {boards} from './boards.js';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {extname,join,normalize,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const port=+(process.env.PORT||process.argv[2])||8080;
const types={'.jpg':'image/jpeg','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.map':'application/json'};

const board=boards(join(root,'.parkour-scores.json.verified'));
const manifest=join(root,'scripts/assets.json');
const cache=existsSync(manifest)?new Map():null;
if(cache)for(const file of JSON.parse(readFileSync(manifest,'utf8'))){
  if(isClip('/'+file))continue;
  const identity=readFileSync(join(root,file));
  const tag='W/"'+createHash('sha256').update(identity).digest('hex')+'"';
  if(file.endsWith('.jpg')){cache.set('/'+file,{identity,tag});continue}
  const br=brotliCompressSync(identity,{params:{[constants.BROTLI_PARAM_QUALITY]:4}});
  cache.set('/'+file,{identity,tag,br,gzip:gzipSync(identity)});
}
function encoding(header=''){
  const weights=new Map(header.toLowerCase().split(',').map(item=>{
    const [name,q]=item.trim().split(/\s*;\s*q=/);
    return [name,q===undefined?1:Number(q)];
  }));
  const quality=name=>weights.get(name)??weights.get('*')??0;
  const best=quality('br')>=quality('gzip')?'br':'gzip';
  return quality(best)>0&&quality(best)>=(weights.get('identity')??0)?best:'identity';
}
export const server=createServer(async(req,res)=>{
  try{
    let p=decodeURIComponent(new URL(req.url,'http://x').pathname);
    if(p==='/api/board')return board(req,res);
    if(p.includes('\\')||p.includes(':')||p.split('/').some(part=>part.startsWith('.')))throw 0;
    if(p.endsWith('/'))p+='index.html';
    if(isClip(p))return serveClip(req,res,p);
    if(cache){
      const asset=cache.get(p);
      if(!asset)throw 0;
      const headers={'Vary':'Accept-Encoding','ETag':asset.tag,'Cache-Control':'public, no-cache'};
      if(req.headers['if-none-match']===asset.tag)return res.writeHead(304,headers).end();
      const type=asset.br?encoding(req.headers['accept-encoding']):'identity';
      if(type!=='identity')headers['Content-Encoding']=type;
      headers['Content-Type']=types[extname(p)];
      headers['Content-Length']=asset[type].length;
      return res.writeHead(200,headers).end(asset[type]);
    }
    if(!/^\/(?:landing\.html|landing\/(?:campaign|remix|trials|share)\.jpg|mobile\.html|dockside\.jpg|index\.html|editor\.html|launch\.css|(?:icon|wordmark)\.svg|src\/[\w-]+\.js|scripts\/mixed-worker\.js|multiplayer\/(?:(?:lobby|view|client|protocol|prediction|simulation|preview|course|remotes)\.js|lobby\.css))$/.test(p))throw 0;
    const file=normalize(join(root,p));
    if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end('Forbidden');return}
    if(!(await stat(file)).isFile())throw 0;
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(await readFile(file));
  }catch(e){res.writeHead(404,{'Content-Type':'text/plain'}).end('Not found')}
});
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)server.listen(port,'127.0.0.1',()=>console.log(`Parkour Lab: http://localhost:${port}/  (Ctrl+C to stop)`));
