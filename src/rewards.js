import {advanceMissions} from './missions.js';
import {levelFloor,levelInfo} from './progression.js';
import {items} from './cosmetics.js';

// Stable IDs double as title keys. Text always comes from the catalog, never a save.
export const catalog=[];
function group(section,rows){
 for(const [id,name,goal,metric,target,xp,title='',hidden=false] of rows)
  catalog.push({id,name,goal,metric,target,xp,title,hidden,section});
}
group('Milestones',[
 ['first','First finish','Complete a course','runs',1,50],
 ['clean','Clean sweep','Finish without falling','clean',1,50,'Surefooted'],
 ['gold','Gold rush','Earn a gold time','gold',1,75,'Gold Runner'],
 ['regular','Regular','Complete ten runs','runs',10,100],
 ['flawless','Flawless','Finish five runs without falling','clean',5,100],
 ['runs50','In Stride','Complete 50 runs','runs',50,150],
 ['runs100','Centurion','Complete 100 runs','runs',100,250,'Centurion'],
 ['runs500','Long Haul','Complete 500 runs','runs',500,500],
 ['clean25','Steady Hands','Finish 25 runs without falling','clean',25,200],
 ['gold10','Gold Standard','Earn 10 gold times','gold',10,150],
 ['gold50','Gilded','Earn 50 gold times','gold',50,350,'The Golden'],
 ['pb','A Little Faster','Improve a personal best','pbs',1,50],
 ['pb10','Chasing Time','Improve 10 personal bests','pbs',10,150,'The Speedrunner'],
 ['pb50','Clockwork','Improve 50 personal bests','pbs',50,350],
 ['cleanGold','Perfect Pace','Earn gold without falling','cleanGold',1,125,'Swiftfoot']
]);
group('Campaign',[
 ['chapter1','On the Map','Clear chapter 1','chapter1',1,75],
 ['chapter2','Pick Up Speed','Clear chapter 2','chapter2',1,100],
 ['chapter3','Around the Bend','Clear chapter 3','chapter3',1,125],
 ['chapter4','Under Pressure','Clear chapter 4','chapter4',1,150],
 ['chapter5','High Ground','Clear chapter 5','chapter5',1,200],
 ['campaign','Against Gravity','Clear all 20 main routes','routes',20,350,'Gravity Defier'],
 ['fiveClean','No Missteps','Clear five different main routes without falling','cleanRoutes',5,125],
 ['allClean','Unshaken','Clear every main route without falling','cleanRoutes',20,500,'The Unshaken'],
 ['goldRoutes','Fast Lane','Earn gold on five main routes','goldRoutes',5,175],
 ['allGold','Golden Route','Earn gold on every main route','goldRoutes',20,500,'Route Master'],
 ['extra','Detour','Finish five different Extra Practice courses','extras',5,100],
 ['extra15','Taking the Scenic Route','Finish 15 different Extra Practice courses','extras',15,200]
]);
group('Remix',[
 ['classic','Back to Basics','Finish a Classic seed','classic',1,50],
 ['mixed','Mixed Bag','Finish a Mixed seed','mixed',1,50],
 ['classic25','Old School','Finish 25 Classic runs','classic',25,150,'The Original'],
 ['mixed25','Adaptable','Finish 25 Mixed runs','mixed',25,150],
 ['seeds10','Curious','Clear 10 different Remix seeds','seeds',10,100],
 ['seeds50','Trailblazer','Clear 50 different Remix seeds','seeds',50,200],
 ['seeds100','Seed Hunter','Clear 100 different Remix seeds','seeds',100,350,'Seed Hunter'],
 ['expert','Expert Touch','Clear Expert Mixed without falling','expert',1,200],
 ['master','Precisionist','Clear Master Mixed without falling','master',1,300,'The Precisionist'],
 ['insane','On the Edge','Finish Insane Mixed','insane',1,250,'Edge Runner'],
 ['night','Night shift','Finish Nightmare Remix','night',1,150],
 ['terror','Night Terror','Finish Nightmare Mixed','terror',1,300,'Nightmare Conqueror'],
 ['unbreakable','Unbreakable','Finish Nightmare without falling','unbreakable',1,500,'Untouchable',true]
]);
group('Obstacles',[
 ['bridge','Bridge builder','Finish an Obstacles course','bridges',1,50,'Bridge Builder'],
 ['allBridges','Across the Divide','Finish four Obstacles courses','tiers',4,200],
 ['cleanBridge','Safe Crossing','Finish an Obstacles course without falling','cleanTiers',1,100],
 ['bridgeGod','Bridge God','Clear four different Obstacles courses without falling','cleanTiers',4,400,'Master Builder'],
 ['blocks100','Brick by Brick','Place 100 blocks in completed Obstacles runs','blocks',100,100],
 ['architect','Architect','Place 1,000 blocks in completed Obstacles runs','blocks',1000,300,'The Architect']
]);
group('Parkour Trials',[
 ['medal','On the Board','Score a point in Trials','score',1,50],
 ['stone','Stone Path','Collect all 15 stone medals in one run','stone',15,150],
 ['bonus','Branch Out','Collect five bonus medals in one run','bonus',5,100],
 ['collector','The Collector','Collect all 15 bonus medals in one run','bonus',15,350,'The Collector'],
 ['ending','Across the Line','Complete any ending before time runs out','ending',1,150],
 ['medium','Taking Chances','Complete the Medium ending','medium',1,200],
 ['summit','The Summit','Complete the Hard ending','summit',1,350,'Parkour Warrior'],
 ['score60','High Score','Score 60 points in Trials','score',60,250],
 ['perfect','Perfection','Score 90 out of 90','score',90,500,'The Perfectionist',true]
]);
group('Daily',[
 ['daily','Daily driver','Complete a daily challenge','days',1,50],
 ['explorer','Explorer','Play seven different dailies to the finish','days',7,150,'Explorer'],
 ['streak','Consistency','Finish seven consecutive UTC dailies','streak',7,250,'Daybreak'],
 ['month','Around the Calendar','Finish 30 different dailies','days',30,350]
]);

const byId=new Map(catalog.map(a=>[a.id,a]));
const metrics=new Set(catalog.map(a=>a.metric));
export function validRewards(r){
 const unique=(a,n,test)=>Array.isArray(a)&&a.length<=n&&new Set(a).size===a.length&&a.every(test);
 return !!r&&r.version===1&&unique(r.earned,catalog.length,id=>byId.has(id))
  &&(r.showcase===undefined||unique(r.showcase,3,id=>r.earned.includes(id)))
  &&(r.title===''||r.earned.includes(r.title)&&!!byId.get(r.title)?.title)
  &&unique(r.seeds,100,s=>typeof s==='string'&&s.length>0&&s.length<=256)
  &&unique(r.cleanTiers,7,id=>typeof id==='string'&&/^obs-[1-7]$/.test(id))
  &&r.stats!==null&&typeof r.stats==='object'&&!Array.isArray(r.stats)
  &&Object.entries(r.stats).every(([k,n])=>metrics.has(k)&&Number.isFinite(n)&&n>=0);
}
export function titleOf(p){
 const r=p.rewards;
 return r?.earned.includes(r.title)?byId.get(r.title)?.title||'':'';
}
export function equip(p,id){
 if(id!==''&&(!byId.get(id)?.title||!p.rewards.earned.includes(id)))return false;
 p.rewards.title=id;
 return true;
}
export function collection(p){
 const r=p.rewards;
 return catalog.map(a=>{
  const earned=r.earned.includes(a.id);
  return {...a,earned,value:earned?a.target:Math.min(a.target,r.stats[a.metric]||0)};
 });
}

// Recalculate small fixed course sets on relevant finishes only.
function campaign(p,main,extras){
 const s=p.rewards.stats,done=c=>!!p.done[c.id]||p.best[c.id]!==undefined;
 s.routes=main.filter(done).length;
 s.cleanRoutes=main.filter(c=>p.clean?.[c.id]).length;
 s.extras=extras.filter(done).length;
 chapterStats(p,main);
}
function chapterStats(p,main){
 const s=p.rewards.stats,done=c=>!!p.done[c.id]||p.best[c.id]!==undefined;
 const gold=main.filter(c=>p.best[c.id]<=c.medals[2]).length;
 let changed=s.goldRoutes!==gold;
 s.goldRoutes=gold;
 for(let i=0;i<5;i++){
  const chapter=main.slice(i*4,i*4+4);
  const key='chapter'+(i+1),value=Number(chapter.length===4&&chapter.every(done));
  if(s[key]!==value)changed=true;
  s[key]=value;
 }
 return changed;
}
// Reconcile existing saves when chapters or medal targets change. Earned badges stay earned.
export function syncChapters(p,main){
 if(!chapterStats(p,main))return false;
 unlock(p,null);
 return true;
}
function days(p){
 const s=p.rewards.stats;
 let last=-Infinity,n=0;
 const dates=Object.keys(p.daily||{}).sort();
 s.days=dates.length;
 for(const key of dates){
  const day=Date.parse(key+'T00:00:00Z')/86400000;
  if(!Number.isInteger(day))continue;
  n=day===last+1?n+1:1;last=day;
  if(n>=7){s.streak=7;break}
  s.streak=Math.max(s.streak||0,n);
 }
}
function seed(r,key){
 if(key&&r.seeds.length<100&&key.length<=256&&!r.seeds.includes(key))r.seeds.push(key);
 r.stats.seeds=r.seeds.length;
}
function unlock(p,xp,legacy=[]){
 const r=p.rewards,seen=new Set(r.earned);
 const fresh=catalog.filter(a=>!seen.has(a.id)&&((r.stats[a.metric]||0)>=a.target||legacy.includes(a.name)));
 for(const a of fresh)r.earned.push(a.id);
 const bonus=Math.min(levelFloor(100)-p.progress.xp,fresh.reduce((n,a)=>n+a.xp,0));
 p.progress.xp+=bonus;
 if(xp){
  xp.unlocks=fresh;xp.awardXP=bonus;xp.amount+=bonus;
  const {level,prestige}=levelInfo(p.progress);
  xp.newLooks=items.filter(item=>item.badge?fresh.some(a=>a.id===item.badge):
   !prestige&&item.level>xp.before&&item.level<=level).map(item=>item.name);
 }
}
export function initRewards(p,main,extras,score,legacy){
 if(validRewards(p.rewards))return;
 const r=p.rewards={version:1,title:'',seeds:[],cleanTiers:[],earned:[],stats:{}};
 const s=r.stats;
 s.runs=p.finishes||0;s.clean=p.flawless||0;s.gold=p.golds||0;s.bridges=p.modes?.obstacles||0;
 s.score=Math.min(90,score||0);
 if(s.score===90)Object.assign(s,{stone:15,bonus:15,ending:1,summit:1});
 if(s.score>45)s.ending=1;
 if(s.score>67.5)s.summit=1;
 campaign(p,main,extras);days(p);
 s.tiers=0;
 for(const id of Object.keys(p.best)){
  if(/^obs-[1-7]@routes2$/.test(id))s.tiers++;
  const m=/^remix-([biaemn])-(.+?)-(?:msj|ms|mj|sj|m|s|j|x)(?:-[a-z0-9]+)?-(classic|mixed\d+-[a-z0-9]+)$/.exec(id);
  if(!m)continue;
  const style=m[3]==='classic'?'classic':'mixed';
  s[style]=(s[style]||0)+1;seed(r,m[2]);
  if(m[1]==='n'){s.night=1;if(style==='mixed')s.terror=1}
 }
 s.bridges=Math.max(s.bridges,s.tiers);
 s.clean=Math.max(s.clean,s.cleanRoutes);
 s.gold=Math.max(s.gold,s.goldRoutes);
 unlock(p,null,legacy.filter(a=>a.earned).map(a=>a.name));
}

export function awardFinish(p,run,xp,main,extras,day){
 // credit() supplies before only for eligible results, including those at the level cap.
 if(!xp.before||xp.unlocks)return;
 const r=p.rewards,s=r.stats;
 const add=(k,n=1)=>{s[k]=(s[k]||0)+n};
 if(run.pb&&!run.first)add('pbs');
 if(run.mode==='trials'){
  const [stone,...bonus]=run.medals||[0];
  s.score=Math.max(s.score||0,run.score);
  s.stone=Math.max(s.stone||0,stone);
  s.bonus=Math.max(s.bonus||0,bonus.reduce((sum,n)=>sum+n,0));
  if(run.multiplier>1)s.ending=1;
  if(run.multiplier===1.5)s.medium=1;
  if(run.multiplier===2)s.summit=1;
 }else{
  add('runs');
  if(run.clean)add('clean');
  if(run.medal===3){add('gold');if(run.clean)s.cleanGold=1}
  if(run.mode==='campaign')campaign(p,main,extras);
  if(run.mode==='remix'){
   add(run.mixed?'mixed':'classic');seed(r,run.seed);
   if(run.difficulty==='Nightmare'){
    s.night=1;if(run.mixed)s.terror=1;if(run.clean)s.unbreakable=1;
   }
   if(run.mixed&&run.difficulty==='Insane')s.insane=1;
   if(run.mixed&&run.clean&&run.difficulty==='Expert')s.expert=1;
   if(run.mixed&&run.clean&&run.difficulty==='Master')s.master=1;
   if(run.day)days(p);
  }
  if(run.mode==='obstacles'){
   add('bridges');add('blocks',run.placed||0);
   if(run.clean&&!r.cleanTiers.includes(run.id))r.cleanTiers.push(run.id);
   s.cleanTiers=r.cleanTiers.length;
   s.tiers=[1,2,3,4,5,6,7].filter(n=>p.best['obs-'+n+'@routes2']!==undefined||r.cleanTiers.includes('obs-'+n)).length;
  }
 }
 if(day)advanceMissions(p,run,xp,day);
 unlock(p,xp);
}
