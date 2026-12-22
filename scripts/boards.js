// Small, opt-in, self-reported boards for a single server. No identity or replay verification.
import {MAIN_ROUTES} from '../src/courses.js';
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
const courses=new Set(MAIN_ROUTES.map(c=>c.boardId||c.id));
export function boards(file,day=()=>new Date().toISOString().slice(0,10)){
 let data={};
 if(file)try{data=JSON.parse(readFileSync(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
 let windowStart=0,posts=0;
 return async (req,res)=>{
  function reply(status,out){
   res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(out));
  }
  const key=new URL(req.url,'http://localhost').searchParams.get('course');
  if(!courses.has(key)&&key!=='daily-'+day())return reply(400,[]);
  const old=data[key]||[];
  if(req.method==='GET')return reply(200,old);
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(400,[]);
  if(Date.now()-windowStart>60000){windowStart=Date.now();posts=0}
  if(++posts>120)return reply(429,[]);
  let name,ticks,raw='';
  try{
   for await(const chunk of req){raw+=chunk;if(raw.length>256)return reply(413,[])}
   ({name,ticks}=JSON.parse(raw));
  }catch{return reply(400,[])}
  if(typeof name!=='string'||!/^[A-Za-z0-9_-]{2,16}$/.test(name)||!Number.isSafeInteger(ticks)||ticks<20||ticks>72000)return reply(400,[]);
  const list=data[key]||[],different=r=>r.name.toLowerCase()!==name.toLowerCase();
  if(list.some(r=>!different(r)&&r.ticks<=ticks))return reply(200,list);
  const rows=[...list.filter(different),{name,ticks}].sort((a,b)=>a.ticks-b.ticks).slice(0,25);
  const next={...data,[key]:rows};
  for(const k of Object.keys(next))if(k.startsWith('daily-')&&k!=='daily-'+day())delete next[k];
  if(file)try{
   writeFileSync(file+'.tmp',JSON.stringify(next));
   renameSync(file+'.tmp',file);
  }catch{return reply(503,[])}
  data=next;
  reply(200,rows);
 };
}
