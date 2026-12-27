import {readRoute} from './launch.js';
import {week,weeklyCourses,courseKey} from './run-records.js';
export async function readGhost(file,courses){
 if(!file||file.size>1600000)throw Error();
 const {format,id,key,time,frames}=JSON.parse(await file.text());
 const course=courses.find(c=>c.id===id);
 if(format!=='pl-ghost-1'||!course||key!==courseKey(course)||!Number.isFinite(time)||time<=0||time>600||
  !Array.isArray(frames)||frames.length<10||frames.length>60000||frames.length%5||
  !frames.every((n,i)=>Number.isFinite(n)&&Math.abs(n)<100000&&(i%5!==4||Math.abs(n)<=2)))throw Error();
 return {course,run:{key,time,frames:Float32Array.from(frames)}};
}
export function downloadGhost(course,run){
 const link=document.createElement('a');
 link.download='parkour-'+course.id+'.ghost.json';
 link.href=URL.createObjectURL(new Blob([JSON.stringify({format:'pl-ghost-1',id:course.id,key:run.key,time:run.time,frames:Array.from(run.frames)})],{type:'application/json'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
export async function copyText(text,toast){
 try{await navigator.clipboard.writeText(text);toast('Copied to clipboard')}
 catch{prompt('Copy this text',text)}
}

export function openBook({ov,challengeGhost,main,courses,profile,play,back,save,tutorial,backup,restore,toast,tab='Favorites'}){
 const book=profile.book, cup=weeklyCourses(main);
 const panel=document.createElement('div');panel.className='pn runBook';
 ov.replaceChildren(panel);
 function el(parent,tag,text,cls=''){
  const node=document.createElement(tag);node.className=cls;node.textContent=text;parent.append(node);return node;
 }
 function button(parent,text,fn,cls=''){
  const b=el(parent,'button',text,cls);b.onclick=fn;return b;
 }
 function picker(label,fn){
  const input=el(panel,'input','');input.type='file';input.hidden=true;input.accept='.json';
  input.onchange=()=>{const file=input.files[0];input.value='';if(file)fn(file)};
  button(panel,label,()=>input.click());
 }
 function star(ref){
  if(book.stars.includes(ref))book.stars=book.stars.filter(x=>x!==ref);
  else if(book.stars.length<60)book.stars.unshift(ref);
  else return toast('Remove a favorite first. You can keep 60.');
  save();render();
 }
 function row(ref,detail){
  const c=courses.find(c=>c.id===ref),r=!c&&readRoute(ref);
  if(!c&&!r)return;
  const item=el(panel,'div','','bookRow');
  const title=c?c.name:(r.style==='mixed'?'Mixed':'Classic')+' / '+r.difficulty+' #'+r.seed;
  const label=button(item,title,()=>play(c,r),'bookTitle');
  const best=c&&profile.best[c.id];
  el(label,'small',detail||(c?(best?'Best '+best.toFixed(2)+'s':c.difficulty):Object.keys(r.mods).join(' + ')||'Standard rules'));
  const saved=book.stars.includes(ref);
  const toggle=button(item,saved?'★':'☆',()=>star(ref),'bookStar');
  toggle.setAttribute('aria-label',(saved?'Remove favorite ':'Favorite ')+title);
  toggle.setAttribute('aria-pressed',String(saved));
 }
 function render(){
  panel.replaceChildren();
  const header=el(panel,'header','');el(header,'h2','My runs');button(header,'Back',back);
  const nav=el(panel,'nav','');
  for(const name of ['Favorites','Recent','Weekly cup','Mastery','Help']){
   const b=button(nav,name,()=>{tab=name;render()},tab===name?'pri':'');b.setAttribute('aria-pressed',String(tab===name));
  }
  if(tab==='Help'){
   el(panel,'p','Use a keyboard and mouse. Learn sprint jumps, sneaking and checkpoint resets on the first course.');
   button(panel,'Play tutorial',tutorial);
   el(panel,'h3','Save and recovery');
   el(panel,'p','Progress stays in this browser. Export before switching addresses or devices. Ghosts and editor maps are separate.');
   button(panel,'Download backup',backup);picker('Restore backup',restore);
   el(panel,'h3','Report a problem');
   el(panel,'p','Include the course, what happened and how to reproduce it. The report opens for review before you send it.');
   button(panel,'Draft GitHub issue',()=>{
    const course=courses.find(c=>c.id===book.recent[0]);
    const body=['Course or seed: '+(course?.name||book.recent[0]||''),'What happened: ','Steps to reproduce: ','Expected result: ','Window: '+innerWidth+' x '+innerHeight].join('\n');
    window.open('https://github.com/Hridyansh177/Parkour_Labs/issues/new?body='+encodeURIComponent(body),'_blank','noopener,noreferrer');
   });
  }else if(tab==='Weekly cup'){
   const times=book.week===week()?book.times:[];
   const results=cup.map((c,i)=>times[i]);
   const total=results.every(Boolean)?results.reduce((a,b)=>a+b,0):null;
   el(panel,'p','Three courses, one combined time. Improve each leg until Monday at 00:00 UTC. Race the same lineup in a private Grand Prix.');
   el(panel,'h3',total?'Total '+total.toFixed(2)+'s':results.filter(Boolean).length+' / 3 finished');
   cup.forEach((c,i)=>row(c.id,results[i]?'Cup best '+results[i].toFixed(2)+'s':'Leg '+(i+1)));
   if(total)button(panel,'Copy cup result',()=>copyText('Parkour Lab / Weekly cup '+week()+' / '+total.toFixed(2)+'s\n'+cup.map((c,i)=>c.name+' '+results[i].toFixed(2)+'s').join('\n'),toast));
  }else if(tab==='Mastery'){
   const gold=c=>profile.best[c.id]<=c.medals[2],clean=c=>!!profile.clean?.[c.id];
   const mastered=main.filter(c=>gold(c)&&clean(c)).length;
   el(panel,'h3',mastered+' / '+main.length+' mastery medals');
   el(panel,'p',book.perfect+' clean gold runs since tracking began.');
   el(panel,'p','Earn gold and a fall-free finish on each course. Separate runs count.');
   for(const c of main)row(c.id,[gold(c)&&clean(c)?'◆ Mastered':gold(c)?'Get a clean finish':clean(c)?'Reach gold':'Gold + clean finish',c.medals[2].toFixed(2)+'s'].join(' / '));
  }else{
   const list=tab==='Recent'?book.recent:book.stars;
   if(!list.length)el(panel,'p',tab==='Recent'?'Start a Campaign course or Remix seed to see it here.':'Star a recent run or use Favorite on the finish screen to save a course or seed.');
   list.forEach(ref=>row(ref));
   el(panel,'h3','Race a friend');
   el(panel,'p','Open a shared Campaign or Remix link, or load a Campaign ghost file.');
   button(panel,'Paste ghost link',()=>{
    const link=prompt('Paste the full ghost race link');
    if(!link)return;
    const offset=link.indexOf('#ghost=');
    if(offset<0)return toast('That link has no ghost');
    challengeGhost(link.slice(offset).trim());
   });
   picker('Load ghost',async file=>{
    try{
     const {course,run}=await readGhost(file,courses);
     if(!panel.isConnected)return;
     button(panel,'Race '+course.name+' / '+run.time.toFixed(2)+'s',()=>play(course,null,run),'pri').focus();
    }catch{toast('Invalid ghost or course version. Ask for a new export.')}
   });
  }
 }
 render();
}
