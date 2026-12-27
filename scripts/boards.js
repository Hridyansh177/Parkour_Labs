import {MAIN_ROUTES} from '../src/courses.js';
import {VERSION} from '../src/verified-run.js';
import {readFileSync} from 'node:fs';
import {rename,writeFile} from 'node:fs/promises';
import {Worker} from 'node:worker_threads';

const courses=new Set(MAIN_ROUTES.map(c=>c.boardId||c.id));
function verifyInWorker(key,body){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./verify-run.js',import.meta.url),{
   workerData:{boardJob:true,key,body},execArgv:[]
  });
  const timer=setTimeout(()=>worker.terminate(),10000);
  worker.once('message',resolve);
  worker.once('error',reject);
  worker.once('exit',()=>{clearTimeout(timer);reject(Error('Verifier stopped'))});
 });
}

export function boards(file,day=()=>new Date().toISOString().slice(0,10),verify=verifyInWorker){
 let data={};
 if(file)try{
  const saved=JSON.parse(readFileSync(file,'utf8'));
  if(saved.version===VERSION&&saved.boards)data=saved.boards;
 }catch(e){if(e.code!=='ENOENT')throw e}
 let windowStart=0,posts=0,pending=0,queue=Promise.resolve();
 const active=key=>courses.has(key)||key==='daily-'+day();
 async function submit(key,body){
  const {status,row}=await verify(key,body);
  if(status!==200)return [status,[]];
  if(!active(key))return [409,[]];
  const list=data[key]||[],different=r=>r.name.toLowerCase()!==row.name.toLowerCase();
  if(list.some(r=>!different(r)&&r.ticks<=row.ticks))return [200,list];
  const rows=[...list.filter(different),row].sort((a,b)=>a.ticks-b.ticks).slice(0,25);
  if(!rows.includes(row))return [200,list];
  const next={...data,[key]:rows};
  for(const k of Object.keys(next))if(!active(k))delete next[k];
  if(file){
   await writeFile(file+'.tmp',JSON.stringify({version:VERSION,boards:next}));
   await rename(file+'.tmp',file);
  }
  data=next;
  return [200,rows];
 }
 return async (req,res)=>{
  function reply(status,out){
   res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Board-Version':String(VERSION)}).end(JSON.stringify(out));
  }
  const key=new URL(req.url,'http://localhost').searchParams.get('course');
  if(!active(key))return reply(400,[]);
  if(req.method==='GET')return reply(200,data[key]||[]);
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(400,[]);
  if(Date.now()-windowStart>60000){windowStart=Date.now();posts=0}
  if(++posts>120||pending>=4)return reply(429,[]);
  pending++;
  try{
   let raw='',size=0;
   for await(const chunk of req){
    size+=chunk.length;
    if(size>1900000)return reply(413,[]);
    raw+=chunk;
   }
   // Serialize verification and commits. Board reads never wait for a replay.
   queue=queue.then(()=>submit(key,raw)).catch(()=>[503,[]]);
   reply(...await queue);
  }catch{reply(400,[])}
  finally{pending--}
 };
}
