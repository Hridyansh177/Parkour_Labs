// Minimal zero-dependency static server for local development.
// ES modules cannot be loaded from file://, so run the game through this: `npm start`.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {extname,join,normalize,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const port=+process.env.PORT||8080;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.map':'application/json'};

createServer(async(req,res)=>{
  try{
    let p=decodeURIComponent(new URL(req.url,'http://x').pathname);
    if(p.endsWith('/'))p+='index.html';
    const file=normalize(join(root,p));
    if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end('Forbidden');return}
    if(!(await stat(file)).isFile())throw 0;
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(await readFile(file));
  }catch(e){res.writeHead(404,{'Content-Type':'text/plain'}).end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log(`Parkour Lab: http://localhost:${port}/  (Ctrl+C to stop)`));
