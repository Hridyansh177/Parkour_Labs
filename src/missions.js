import {levelFloor} from './progression.js';

const modes=['campaign','remix','obstacles','trials'];
const names=['Campaign courses','Remix routes','Obstacles tiers','scoring Trials runs'];
const dayMs=86400000;
const week=d=>Math.floor((d+3)/7); // Epoch was Thursday. Reset on Monday.
const date=d=>new Date(d*dayMs).toISOString().slice(0,10);
const goal=(name,target,xp,metric='run',mode)=>({name,target,xp,metric,mode});
function matches(m,r){
 switch(m.metric){
  case 'mode':return r.mode===m.mode;
  case 'clean':return !!r.clean;
  case 'silver':return r.medal>=2;
  case 'gold':return r.medal===3;
  case 'medal':return !!r.medal;
  default:return true;
 }
}
function modeGoal(i,weekly){
 const mode=modes[i],target=weekly?[6,5,4,2][i]:1;
 const label=weekly?names[i]:['a Campaign course','a Remix route','an Obstacles tier','a Trials run with points'][i];
 return goal('Finish '+(weekly?target+' ':'')+label,target,weekly?300:65,'mode',mode);
}
function goals(d){
 const w=week(d);
 const daily=[
  goal('Finish a run',1,35),
  modeGoal(d%4,false),
  [goal('Finish without falling',1,75,'clean'),
   goal('Earn silver or better',1,75,'silver'),
   goal('Finish 3 runs',3,75),
   goal('Earn 2 medals on timed courses',2,75,'medal'),
   goal('Finish 2 runs without falling',2,75,'clean')][d%5]
 ];
 const weekly=[
  goal('Finish 15 runs',15,250),
  modeGoal((w+1)%4,true),
  [goal('Earn 4 gold medals',4,350,'gold'),
   goal('Finish 6 runs without falling',6,350,'clean'),
   goal('Earn silver or better 8 times',8,350,'silver')][w%3]
 ];
 return {daily,weekly};
}
const periods=['daily','weekly'];
export function validMissions(s){
 if(!s||!Number.isInteger(s.day)||s.day<0||s.day>2932896)return false;
 const tasks=goals(s.day);
 return periods.every(k=>Array.isArray(s[k])&&s[k].length===3&&tasks[k].every((m,i)=>
  Number.isInteger(s[k][i])&&s[k][i]>=0&&s[k][i]<=m.target));
}

// Resolve dates only when opening the profile or processing an official result.
export function missionBoard(p,day){
 const s=p.missions,d=Math.max(s?.day||0,Date.parse(day)/dayMs);
 const board=goals(d);
 for(const k of periods){
  const active=s&&(k==='daily'?s.day===d:week(s.day)===week(d));
  board[k].forEach((m,i)=>{m.value=active?s[k][i]:0});
 }
 return {...board,day:d,tomorrow:date(d+1),monday:date(week(d)*7+4)};
}

export function advanceMissions(p,run,xp,day){
 xp.missionXP=0;xp.completed=[];
 const board=missionBoard(p,day);
 // A clock correction must not reopen an earlier reward period.
 if(board.day>Date.parse(day)/dayMs)return;
 const state={day:board.day};
 for(const k of periods){
  state[k]=board[k].map(m=>{
   const value=Math.min(m.target,m.value+Number(matches(m,run)));
   if(value===m.target&&m.value<m.target){
    const amount=Math.min(m.xp,levelFloor(100)-p.progress.xp);
    p.progress.xp+=amount;xp.amount+=amount;xp.missionXP+=amount;
    xp.completed.push(m.name);
    xp.parts.push([k==='daily'?'Daily mission':'Weekly mission','+'+amount+' XP']);
   }
   return value;
  });
 }
 p.missions=state;
}
