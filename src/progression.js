import {RANKS} from './remix-rules.js';

const ranks=[
 [5,'Rookie','#d1dbdd'],[10,'Runner','#86e79d'],[20,'Freerunner','#6ee5e6'],
 [30,'Specialist','#88baff'],[40,'Expert','#cd9aff'],[50,'Master','#ffd564'],
 [65,'Grandmaster','#ff897c'],[80,'Elite','#ff9dda'],[99,'Legend','#ff617e'],[100,'Mythic','#ffe486']
];
const campaign=[40,60,80,100,120],classic=[25,40,55,70,90,110,130];
const mixed=[40,60,80,105,135,165,200],obstacles=[50,80,115,150];
export const maxPrestige=10;
// Level 1 takes 100 XP. Each subsequent level costs 20 more.
export const levelFloor=level=>(level-1)*(100+10*(level-2));
const cap=levelFloor(100);
const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
const inRange=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
export function validProgress(p){
 return !!p&&p.version===1&&inRange(p.xp,cap)&&inRange(p.prestige,maxPrestige)
  &&Array.isArray(p.recent)&&p.recent.length<=8&&p.recent.every(k=>typeof k==='string'&&k.length<=256)
  &&(p.lastDaily===null||typeof p.lastDaily==='string'&&dayPattern.test(p.lastDaily));
}
function baseXP(run){
 const rank=Math.max(0,RANKS.indexOf(run.difficulty));
 switch(run.mode){
  case 'campaign':return campaign[Math.min(4,rank)];
  case 'obstacles':return obstacles[Math.min(3,rank)];
  case 'remix':return (run.mixed?mixed:classic)[rank];
  case 'trials':return Number.isFinite(run.score)&&run.score>0&&run.score<=90?run.score*5:0;
  default:return 0;
 }
}

// Old saves prove best results, not the number of eligible attempts. Credit each once.
export function createProgress(save,courses=[],trialScore=0){
 if(validProgress(save.progress))return save.progress;
 const p={version:1,xp:0,prestige:0,recent:[],lastDaily:null};
 for(const c of courses)if(save.done[c.id]||save.best[c.id]!==undefined)
  p.xp+=baseXP({mode:'campaign',difficulty:c.difficulty});
 for(const id of Object.keys(save.best)){
  const obs=/^obs-([1-4])@routes2$/.exec(id);
  if(obs)p.xp+=obstacles[Number(obs[1])-1];
  const rx=/^remix-([biaemn])-.+-(classic|mixed\d+-[a-z0-9]+)$/.exec(id);
  // Intermediate and Insane share 'i' in old IDs. Use the lower verified value.
  if(rx)p.xp+=(rx[2]==='classic'?classic:mixed)[RANKS.findIndex(rank=>rank[0].toLowerCase()===rx[1])];
 }
 for(const day of Object.keys(save.daily||{}))if(dayPattern.test(day)){
  p.xp+=150;
  if(!p.lastDaily||day>p.lastDaily)p.lastDaily=day;
 }
 p.xp=Math.min(cap,Math.round(p.xp+baseXP({mode:'trials',score:trialScore})));
 return p;
}
export function levelInfo(p){
 let level=1;
 while(level<100&&levelFloor(level+1)<=p.xp)level++;
 const [,rank,color]=ranks.find(([end])=>level<=end);
 const atCap=level===100;
 return {level,rank,color,prestige:p.prestige,atCap,canPrestige:atCap&&p.prestige<maxPrestige,
  current:p.xp-levelFloor(level),needed:atCap?0:levelFloor(level+1)-levelFloor(level)};
}
export function prestige(p){
 if(!levelInfo(p).canPrestige)return false;
 p.prestige++;p.xp=0;
 return true;
}

// Only successful official results reach this function. Keep the history bounded across prestiges.
export function credit(p,run){
 const base=baseXP(run);
 if(!base||run.practice||run.manual||run.playtest)return {amount:0};
 const key=run.mode==='trials'?'trials':run.key?.slice(0,256);
 if(!key)return {amount:0};
 const count=p.recent.filter(k=>k===key).length;
 const rate=[100,50,25,10][Math.min(3,count)];
 const bonus=(run.first?50:run.pb?25:0)+(run.clean?35:0)+([0,10,25,50][run.medal]||0);
 const daily=run.mode==='remix'&&run.mixed&&dayPattern.test(run.day)&&(!p.lastDaily||run.day>p.lastDaily);
 if(daily)p.lastDaily=run.day;
 const earned=Math.round(base*Math.min(250,100+bonus)*rate/10000)+(daily?150:0);
 const before=levelInfo(p).level,amount=Math.min(earned,cap-p.xp);
 p.xp+=amount;
 p.recent.push(key);
 if(p.recent.length>8)p.recent.shift();
 const parts=[[run.mode==='trials'?'Trials score':'Completion',base+' XP']];
 if(run.first)parts.push(['First clear','+50%']);
 else if(run.pb)parts.push(['New personal best','+25%']);
 if(run.clean)parts.push(['No falls','+35%']);
 if(run.medal)parts.push([['','Bronze','Silver','Gold'][run.medal],'+'+[0,10,25,50][run.medal]+'%']);
 if(rate<100)parts.push(['Repeat rate',rate+'%']);
 if(daily)parts.push(['Daily clear','+150 XP']);
 return {amount,before,rate,daily:!!daily,parts};
}
