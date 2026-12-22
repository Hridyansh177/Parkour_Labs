// Offline input search. Only the small control tapes are read by the replay test.
import {readFileSync,writeFileSync} from 'node:fs';
import {checkpoint,courseData,createCourse,createPractice,practiceRows} from '../src/mcc28.js';
import {createState} from '../src/physics.js';
const file=new URL('../tests/fixtures/trials-routes.json',import.meta.url);
const runs=JSON.parse(readFileSync(file));
const ids=process.argv.slice(2);
// node tools/trials-search.js [challenge IDs] fills missing runs or replaces named ones.
// VERIFY=1 rebuilds and compares all tapes in memory. No browser code imports this tool.
const verify=process.env.VERIFY==='1';
const budget=Number(process.env.BUDGET||25000);
function solve(id){
 const a=checkpoint(id),run=createPractice(id),leg=run.leg;
 const bonus=leg<10&&leg%2===1;
 const b=run.next?checkpoint(run.next):leg<10&&!bonus?checkpoint(leg*10+20):
   courseData.portals[bonus?(leg-1)*10:'emh'[leg-10]];
 const pos=s=>bonus?a.x-s.x:s.z-a.z,side=s=>bonus?s.z-a.z:s.x-a.x;
 const len=pos(b);
 // Technical routes need finer velocity bins and a wider fan of takeoff angles.
 const technical=['42','82','e1e','e3m','e2h'].includes(id);
 const width=technical?(id==='e3m'?360:270):180;
 let seed=(+process.env.SEED||(technical?6:1))*12345+leg;
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const pick=l=>l[Math.floor(rnd()*l.length)];
 const maps=new Map();
 function move(s,yaw,flags){
   const key=Math.floor(s.x/16)+','+Math.floor(s.z/16);
   if(!maps.has(key))maps.set(key,createCourse());
   const m=maps.get(key);
   m.beat=s.time;m.near(s);
   if(s.started)s.time++;
   m.motion.step(s,{yaw,f:!!(flags&1),sprintKey:!!(flags&2),jump:!!(flags&4),sneak:!!(flags&8),classicSneak:true},s.time);
   if(Math.hypot(s.x-a.x,s.z-a.z)>.02||s.y>a.y+.02)s.started=true;
   run.move(s);
 }
 const s=createState(a.x,a.y+.01,a.z);
 s.time=0;s.started=false;
 const tape=[];
 function drive(s,tape,yaw,flags){
   move(s,yaw,flags);
   const last=tape.at(-1);
   if(last&&last[1]===yaw&&last[2]===flags)last[0]++;
   else tape.push([1,yaw,flags]);
 }
 for(let i=0;i<3;i++)drive(s,tape,0,0);
 if(id==='e3h'){
   function aim(x,z,jump=false,forward=true,sprint=false){
     drive(s,tape,Math.atan2(s.x-x,s.z-z),+forward+2*sprint+4*jump);
   }
   for(let i=0;i<22&&s.z<1012.4;i++)aim(-44.55,1016,false,true,true);
   for(let h=9;h<=26;h++){
     const x=h%4===1||h%4===2?-43.68:-41.32,z=h%4===1||h%4===0?1015.9:1018.1;
     if(h>9&&h%2===1)aim(x,z,false,true,true);
     for(let i=0;i<18;i++){
       aim(x,z,i===0,Math.hypot(x-s.x,z-s.z)>.32,true);
       if(s.ground)break;
     }
     for(let i=0;i<16;i++)aim(x,z,false,Math.hypot(x-s.x,z-s.z)>.09);
   }
   for(let i=0;i<120&&run.phase!=='done';i++)aim(-42.5,1041,i===1||i===23,true,true);
   if(run.phase==='done')return tape;
 }
 const root={s,tape,score:0},states=[root],cells=new Map();
 const fmt=s=>[pos(s),side(s),s.y].map(v=>v.toFixed(1)).join('/');
 function unpack(node){return node?[...unpack(node.parent),...node.tape]:[]}
 for(let attempt=0;attempt<budget;attempt++){
   const parent=states[Math.floor(rnd()**3*states.length)];
   const s={...parent.s},tape=[];

   // Line up on the outside edge, wait out the panes, then carry air speed
   // from a setup jump into the rising neo. The two walls are half a cycle apart.
   if(id==='e2h'&&rnd()<.35){
     const d=pos(s)>18?20:10;
     if(pos(s)>d-1.7&&pos(s)<d+1.2){
       const sign=Math.sign(side(s))||1;
       const x=a.x+sign*(1.49+(rnd()-.5)*.065),z=a.z+d-.923+(rnd()-.5)*.06;
       for(let i=0;i<55;i++){
         const dx=s.x+s.vx*2.2-x,dz=s.z+s.vz*2.2-z;
         drive(s,tape,Math.atan2(dx,dz),Math.hypot(dx,dz)>.03?9:8);
       }
       if(!s.ground||Math.abs(s.x-x)>.08||Math.abs(s.z-z)>.08)continue;
       for(let i=0;i<10;i++)drive(s,tape,0,0);
       while(s.time%42!==(d===10?12:33))drive(s,tape,0,0);
       drive(s,tape,Math.PI,3);
       for(let t=0;t<12;t++)drive(s,tape,Math.PI,t===0?4:3);
       if(!s.ground)continue;
       const angle=.36+rnd()*.05;
       for(let t=0;t<9;t++)drive(s,tape,Math.PI-sign*(t===0?angle:.4),t===0?7:3);
       if(!s.ground||pos(s)<d+3)continue;
       const node={s:{...s},tape,parent,score:d+3.5};
       states.unshift(node);continue;
     }
   }
   let heading=(id==='42'&&pos(s)>10&&side(s)<-1.6?Math.atan2(s.x-a.x+11,s.z-a.z-3):Math.atan2(s.x-b.x,s.z-b.z))+(technical&&rnd()<.45?pick([-1,1])*(.7+rnd()*1.6):0);
   if(id==='e1e'&&s.y>=14.9&&s.y<15.7&&pos(s)>20){
     heading=Math.atan2(side(s)+4.25,27-pos(s));
   }
   if(id==='42'&&pos(s)>16&&pos(s)<19.5){
     heading=Math.atan2(20-pos(s),side(s)+1);
   }
   const yaw=Math.round((heading+(rnd()-.5)*pick([0,.4,1.3,2.4,3.6]))*1000)/1000;
   const delay=pick([0,0,0,1,1,2,3,4,6,9,13,18]);
   const stride=pick([3,3,3,3,3,1,0]);
   const turn=pick([2,4,6,9,16]),yaw2=Math.round((yaw+(rnd()-.5)*pick(technical?[0,2,3,4,5,6]:[0,1,2,4,6]))*1000)/1000;
   const jump=technical?pick([7,7,7,5,4]):7;
   const air=pick([3,3,3,1,0]);
   for(let t=0;t<delay+21;t++){
     const k=t-delay;
     drive(s,tape,k<turn?yaw:yaw2,k<0?stride:k===0?jump:k<turn?3:air);
     if(run.phase==='done'){
       console.log('CLEAR',id,attempt,s.time,fmt(s));return [...unpack(parent),...tape];
     }
     if(s.y<a.y-16||s.y<parent.s.y-7||Math.abs(side(s))>14)break;
     if(s.ground&&(k>0||k===-1||t===delay-3||t===3)){
       const d=pos(s),err=Math.abs(side(s)-side(b)*d/len);
       let score=d-.25*err+.5*(s.y-a.y)-Math.max(0,d-len)*2;
       if(!technical)score=d-.45*err+.8*(s.y-a.y)-Math.max(0,d-len)*2;
       if(id==='e3m')score=d-.1*err+2.1*(s.y-a.y)-Math.max(0,d-len)*2;
       if(id==='82')score=d-.2*err+(d<=10?Math.min(5.5,s.y)*1.6:9);
       if(id==='e1e')score=d*.4+3*s.y+(s.y>=14.9&&s.y<15.7&&d>20?-side(s)*.65:0);
       if(id==='42')score=d+((side(s)>1||d>=19)&&d>9?12:0)+.25*s.y;
       if(id==='e2h'&&err>3.6)break;
       const key=[d,side(s),s.y,s.vx*5,s.vz*5].map(x=>Math.round(x*(technical?3:2))).join(',');
       if(!cells.has(key)&&score>states[0].score-10){
         const node={s:{...s},tape:tape.map(v=>v.slice()),parent,score};
         cells.set(key,node);
         states.push(node);states.sort((a,b)=>b.score-a.score);
         if(states.length>width)states.pop();
       }
       if(k>0)break;
     }
   }
 }
 console.log('OPEN',id,courseData.names[id],fmt(states[0].s),'goal',fmt(b),cells.size);
}
for(const id of ids.length?ids:practiceRows.flatMap(r=>r.ids)){
 if(!verify&&runs[id]&&!ids.length)continue;
 const tape=solve(id);
 if(!tape){process.exitCode=1;continue}
 if(verify){
   if(JSON.stringify(tape)!==JSON.stringify(runs[id]))throw Error('Route changed: '+id);
 }else{
   runs[id]=tape;writeFileSync(file,JSON.stringify(runs));
 }
}
