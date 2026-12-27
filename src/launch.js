import {validMissions} from './missions.js';
import {validCosmetics} from './cosmetics.js';
import {validProfile} from './profile.js';
import {validRewards} from './rewards.js';
import {validProgress} from './progression.js';
import {RANKS,MODIFIER_IDS} from './remix-rules.js';

// Calendar and storage stay in the browser. The same UTC date gives every player the same route.
export function daily(day){
 return {seed:'day-'+day,style:'mixed',difficulty:'Advanced',mirror:true,slabs:true,jitter:true,mods:{}};
}
export function routeQuery(r){
 return new URLSearchParams({seed:r.seed,rank:r.difficulty,style:r.style||'classic',
  options:['mirror','slabs','jitter'].map(k=>r[k]===false?'0':'1').join(''),
  mods:MODIFIER_IDS.filter(k=>r.mods?.[k]).join(',')}).toString();
}
export function readRoute(query){
 const q=new URLSearchParams(query),seed=q.get('seed'),difficulty=q.get('rank'),style=q.get('style');
 const flags=q.get('options')??'111',mods={};
 if(!seed||seed.length>24||seed!==seed.trim()||/[<>&"'\x00-\x1f]/.test(seed)||!RANKS.includes(difficulty)||
   !['mixed','classic'].includes(style)||!/^[01]{3}$/.test(flags))return null;
 for(const k of (q.get('mods')||'').split(',').filter(Boolean)){
  if(!MODIFIER_IDS.includes(k))return null;
  mods[k]=true;
 }
 return {seed,difficulty,style,mirror:flags[0]==='1',slabs:flags[1]==='1',jitter:flags[2]==='1',mods};
}

export function awards(p){
 return [
  ['First finish','Complete a course',Object.keys(p.done).length>0||p.finishes>0],
  ['Clean sweep','Finish without falling',Object.keys(p.clean||{}).length>0||p.flawless>0],
  ['Gold rush','Earn a gold time',p.golds>0],
  ['Daily driver','Complete a daily challenge',Object.keys(p.daily||{}).length>0],
  ['Bridge builder','Finish an Obstacles course',p.modes?.obstacles>0],
  ['Night shift','Finish Nightmare Remix',!!p.nightmare],
  ['Regular','Complete ten runs',p.finishes>=10],
  ['Explorer','Play seven different dailies to the finish',Object.keys(p.daily||{}).length>=7]
 ].map(([name,goal,earned])=>({name,goal,earned}));
}
// Seven UTC dates, oldest first. Yesterday's streak stays live until today ends.
export function dailyProgress(history={},today){
 const midnight=Date.parse(today+'T00:00:00Z');
 const date=offset=>new Date(midnight-offset*86400000).toISOString().slice(0,10);
 const cleared=key=>Number.isFinite(history?.[key])&&history[key]>0;
 const days=Array.from({length:7},(_,i)=>{
  const key=date(6-i);
  return {key,done:cleared(key)};
 });
 const start=days[6].done?0:1;
 let streak=0;
 while(cleared(date(start+streak)))streak++;
 return {days,streak};
}

export function recordRun(p,{mode,day,time,clean,gold,nightmare}){
 const before=awards(p);
 p.finishes=(p.finishes||0)+1;
 p.modes??={};p.modes[mode]=(p.modes[mode]||0)+1;
 if(clean)p.flawless=(p.flawless||0)+1;
 if(gold)p.golds=(p.golds||0)+1;
 if(nightmare)p.nightmare=true;
 if(day){p.daily??={};p.daily[day]=Math.min(time,p.daily[day]??Infinity)}
 return awards(p).filter((a,i)=>a.earned&&!before[i].earned).map(a=>a.name);
}

export const saveKeys=['pl_prog','pl_set','pl_keys','pl_remix','pl_mcc28'];
export const backup=data=>JSON.stringify({format:'parkour-lab-1',data},null,2);
export function restore(text){
 const {format,data}=JSON.parse(text,(k,v)=>{
  if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid key');
  return v;
 });
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const number=x=>Number.isFinite(x)&&x>=0;
 const check=ok=>{if(!ok)throw Error('Invalid Parkour Lab backup')};
 check(format==='parkour-lab-1'&&obj(data)&&Object.keys(data).every(k=>saveKeys.includes(k)&&obj(data[k])));
 const p=data.pl_prog;
 check(obj(p)&&obj(p.done)&&obj(p.best)&&number(p.attempts)&&number(p.falls));
 if(p.profile!==undefined)check(validProfile(p.profile));
 if(p.rewards!==undefined)check(validRewards(p.rewards)&&validProgress(p.progress));
 if(p.progress!==undefined)check(validProgress(p.progress));
 if(p.missions!==undefined)check(validMissions(p.missions));
 check(validCosmetics(p));
 if(p.clean!==undefined)check(obj(p.clean));
 if(p.splits!==undefined)check(obj(p.splits));
 for(const map of [p.best,p.daily,p.modes])if(map!==undefined)check(obj(map)&&Object.values(map).every(number));
 for(const key of ['finishes','golds','flawless'])if(key in p)check(number(p[key]));
 for(const item of Object.values(p.splits||{}))check(number(item.time)&&obj(item.times)&&Object.values(item.times).every(number));
 check(Object.values(data.pl_keys||{}).every(v=>typeof v==='string'&&/^[a-zA-Z0-9]{1,32}$/.test(v)));
 for(const [k,v] of Object.entries(data.pl_set||{})){
  check(typeof v==='boolean'||Number.isFinite(v)||(typeof v==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(v)));
  if(k==='runnerColor')check(Number.isInteger(v)&&v>=0&&v<=0xffffff);
  if(k==='runnerTransparency')check(Number.isInteger(v)&&v>=0&&v<=100);
  if(k==='outfit')check(Number.isInteger(v)&&v>=0&&v<=4);
  if(k==='fov')check(number(v)&&v>=30&&v<=110);
 }
 if(data.pl_remix)check(RANKS.includes(data.pl_remix.difficulty)&&obj(data.pl_remix.mods)&&typeof data.pl_remix.seed==='string'&&readRoute(routeQuery(data.pl_remix)));
 if(data.pl_mcc28?.score!==undefined)check(number(data.pl_mcc28.score));
 return data;
}
