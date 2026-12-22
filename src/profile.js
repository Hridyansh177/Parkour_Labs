const modes=['campaign','trials','remix','obstacles','custom'];
export const newProfile=()=>({version:1,name:'',time:{}});
export const validName=name=>typeof name==='string'&&/^[A-Za-z0-9_-]{2,16}$/.test(name);
export function validProfile(p){
 return !!p&&p.version===1&&(p.name===''||validName(p.name))&&!!p.time&&typeof p.time==='object'&&!Array.isArray(p.time)
  &&Object.entries(p.time).every(([mode,ms])=>modes.includes(mode)&&Number.isSafeInteger(ms)&&ms>=0);
}

// Only lifecycle events supply timestamps. A duplicated pause or focus event is harmless.
export function playClock(){
 let start=null,mode;
 return {
  start(tab,now){
   if(start!==null||!modes.includes(tab))return;
   mode=tab;start=now;
  },
  stop(profile,now){
   if(start===null)return false;
   const elapsed=Math.round(Math.max(0,now-start));
   start=null;
   profile.time[mode]=(profile.time[mode]||0)+elapsed;
   return elapsed>0;
  }
 };
}
export function playTime(ms=0){
 const seconds=Math.floor(ms/1000),minutes=Math.floor(seconds/60);
 const two=n=>String(n).padStart(2,'0');
 if(minutes>=60)return Math.floor(minutes/60)+'h '+two(minutes%60)+'m';
 return minutes?minutes+'m '+two(seconds%60)+'s':seconds+'s';
}

const rankNames={b:'Beginner',i:'Intermediate / Insane',a:'Advanced',e:'Expert',m:'Master',n:'Nightmare'};
// Older records identify the rank by initial only. Never infer which of the two I ranks was played.
function remixKey(id){
 if(id.length>512)return null;
 const match=/^remix-([biaemn])-(.+?)-(msj|ms|mj|sj|m|s|j|x)(-[a-z0-9]+)?-(classic|mixed\d+-[a-z0-9]+)$/.exec(id);
 if(!match)return null;
 const [,rank,seed,flags,mods,style]=match;
 return {seed,name:(style==='classic'?'Classic':'Mixed')+' · '+rankNames[rank],variant:flags+(mods||'')};
}
export function summary(p){
 const stats=p.rewards?.stats||{};
 let favorite=null,top=0;
 for(const mode of modes){
  const finishes=p.modes?.[mode]||0;
  if(finishes>top){favorite=mode;top=finishes}
 }
 const seeds=new Set();
 for(const key of Object.keys(p.best)){
  const route=remixKey(key);
  if(route)seeds.add(route.seed);
 }
 return {favorite,totalMs:Object.values(p.profile.time).reduce((a,b)=>a+b,0),days:Object.keys(p.daily||{}).length,
  seeds:Math.max(seeds.size,p.rewards?.seeds?.length||0),pbs:stats.pbs||0,blocks:stats.blocks||0};
}

export function recordRows(p,group,courses=[]){
 if(group==='daily')return Object.keys(p.daily||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse()
  .map(name=>({name,time:p.daily[name]}));
 if(group==='remix'){
  const rows=[];
  for(const [id,time] of Object.entries(p.best)){
   const route=remixKey(id);
   if(route)rows.push({...route,id,time});
  }
  return rows.reverse();
 }
 return courses.flatMap(course=>{
  const key=course.mode==='obstacles'?course.id+'@routes2':course.id;
  return p.best[key]===undefined?[]:[{name:course.name,time:p.best[key],course}];
 });
}
