// Run from the repo root with Node 22+ and Chrome. No game server required.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {harbourArt} from '../src/menu-scene.js';
import {trialsHome} from '../src/trials-menu.js';
import {remixScenery} from '../src/remix-menu.js';
const read=f=>readFileSync(f,'utf8');
const trial=trialsHome({courseData:{names:{}}}).match(/<svg class="trialSky"[\s\S]*?<\/svg>/)[0];
const remix=remixScenery('177',{kind:'balloon',palette:['3986ce','ffe9a7','97ccdf','fff4d5','414479','ff6447']},false);
const body=s=>s.slice(s.indexOf('>')+1,s.lastIndexOf('</svg>'));
const icon=body(read('icon.svg')),word=body(read('wordmark.svg'));
const ink='#081f21',cream='#fff7de',gold='#ffcf5a';
const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const mark=(x,y,w)=>`<g transform="translate(${x} ${y}) scale(${w/32})" shape-rendering="crispEdges">${icon}</g>`;
const title=(x,y,w)=>`<g transform="translate(${x} ${y}) scale(${w/92})" shape-rendering="crispEdges">${word}</g>`;
const art=(s,x,y,w,h,v)=>`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${v}" preserveAspectRatio="none" overflow="hidden">${body(s)}</svg>`;
const text=(x,y,size,str,c=cream,weight=800,anchor='start',mono=false)=>`<text x="${x}" y="${y}" font-family="${mono?'Consolas,monospace':'Segoe UI,Arial,sans-serif'}" font-size="${size}" font-weight="${weight}" letter-spacing="${size*(mono?.055:-.028)}" text-anchor="${anchor}" fill="${c}">${str}</text>`;
const defs=`<defs>
<linearGradient id="wash"><stop stop-color="#051b20" stop-opacity=".97"/><stop offset=".46" stop-color="#092427" stop-opacity=".88"/><stop offset=".59" stop-color="#072029" stop-opacity="0"/></linearGradient>
<linearGradient id="fade" x2="0" y2="1"><stop stop-color="#051c24"/><stop offset="1" stop-color="#051c24" stop-opacity="0"/></linearGradient>
<linearGradient id="night" x2="0" y2="1"><stop stop-color="#081c20"/><stop offset="1" stop-color="#18443a"/></linearGradient>
</defs>`;
const files={};
function add(id,w,h,svg){
 files[id]={w,h,source:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${svg}</svg>`};
}
function stars(w,h){
 return Array.from({length:42},(_,i)=>rect((i*719+i*i*13+113)%w,(i*137+i*i*41+65)%h,i%3?4:7,i%3?4:7,i%4?'#88dac84d':'#ffcf5a88')).join('');
}
add('Shared/avatar',1024,1024,rect(0,0,1024,1024,'#122b23')+mark(112,112,800));
const harbour=(w,h,v)=>art(harbourArt,0,0,w,h,v)+rect(0,0,w,h,'url(#wash)');
add('YouTube/channel-banner',2560,1440,rect(0,0,2560,1440,'#3586ae')+art(harbourArt,0,60,2560,1440,'184 0 320 180')+rect(0,0,2560,1440,'url(#wash)')+
 mark(550,611,160)+title(738,635,790)+text(741,804,40,'PLAY FREE ON DESKTOP',gold,700,'start',true));
const thumbnail=harbour(1920,1080,'201 0 320 180')+
 mark(120,250,144)+title(120,462,920)+text(129,712,62,'OFFICIAL TRAILER',gold,700,'start',true);
add('YouTube/trailer-thumbnail',1920,1080,thumbnail);
add('YouTube/trailer-thumbnail-4k',3840,2160,'<g transform="scale(2)">'+thumbnail+'</g>');
add('Reddit/community-banner',1080,128,harbour(1080,128,'102 50 460 54.52')+mark(44,24,80)+title(148,41,368));
add('Discord/server-banner',960,540,art(trial,0,0,960,540,'326 0 314 176.625')+rect(0,0,960,125,'url(#fade)'));
add('Discord/event-cover',1600,900,art(trial,0,0,1600,900,'301 0 320 180')+
 rect(0,0,1600,900,'url(#wash)')+title(96,177,460)+text(90,440,148,'Race your')+text(90,582,148,'friends.',gold)+text(98,714,38,'PRIVATE ROOMS  /  2–8 PLAYERS',cream,700,'start',true));
add('Reddit/launch-post',1600,900,harbour(1600,900,'208 0 320 180')+
 mark(87,203,128)+title(88,381,736)+text(90,594,48,'First-person parkour in your browser.',cream,700)+text(93,681,36,'FREE ON DESKTOP',gold,700,'start',true));
function poster(s,v,n,heading,sub,color){
 const p=rect(0,0,1080,1350,'url(#night)')+stars(1080,280)+art(s,0,270,1080,810,v)+rect(0,270,1080,160,'url(#fade)')+
 rect(0,264,1080,6,color)+mark(69,82,112)+title(212,97,644)+text(1008,154,32,'0'+n+'/03',cream,700,'end',true)+
 rect(0,1073,1080,7,color)+text(64,1190,82,heading,cream,900)+text(68,1270,36,sub,color,700,'start',true);
 add('Instagram/carousel-0'+n,1080,1350,p);
}
poster(harbourArt,'282 0 240 180',1,'Find your footing.','20 CAMPAIGN COURSES',gold);
poster(remix,'170 0 216 162',2,'Share a seed.','REMIX  /  SAME COURSE, NEW RIVAL','#9ce8c6');
poster(trial,'371 0 240 180',3,'Beat the clock.','PARKOUR TRIALS  /  15 MINUTES','#ffbb9b');
add('Instagram/story',1080,1920,rect(0,0,1080,1920,'url(#night)')+stars(1080,546)+mark(460,214,160)+title(80,420,920)+
 art(harbourArt,0,610,1080,855,'300 0 227.37 180')+rect(0,604,1080,6,gold)+rect(0,1458,1080,7,gold)+
 text(540,1564,52,'Play free on desktop',cream,800,'middle'));

// Render each composition in an isolated blank tab, with no network assets.
async function render(files){
 const png=c=>c.toDataURL('image/png').split(',')[1];
 const out={},sheet=document.createElement('canvas');
 sheet.width=1200;sheet.height=1060;
 const ctx=sheet.getContext('2d');
 ctx.fillStyle='#071718';ctx.fillRect(0,0,1200,1060);
 ctx.fillStyle='#fff7de';ctx.font='bold 24px Segoe UI';ctx.fillText('PARKOUR LAB     /     SOCIAL KIT',32,42);
 const cells=[[32,70,142],[196,70,452],[670,70,498],[32,350,540],[595,350,280],[895,350,273],[32,441,540],[32,786,186],[233,786,186],[434,786,186],[700,550,261]];
 ctx.font='bold 12px Consolas';ctx.fillStyle='#a3e6c9';ctx.fillText('YouTube mobile crop',32,321);
 let i=0;
 for(const [key,{w,h,source}] of Object.entries(files)){
  const img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
  await img.decode();
  const c=document.createElement('canvas');c.width=w;c.height=h;
  c.getContext('2d').drawImage(img,0,0);
  out[key]=png(c);
  if(key.endsWith("-4k"))continue;
  const [x,y,width]=cells[i++],height=h*width/w;
  ctx.drawImage(c,x,y,width,height);
  if(key==="YouTube/channel-banner"){ctx.drawImage(c,509,509,1542,422,32,263,150,41)}
  ctx.fillStyle='#a3e6c9';ctx.font='bold 13px Consolas';ctx.fillText(key.replace('/',' / '),x,y+height+17);
 }
 out.preview=png(sheet);
 return out;
}
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
mkdirSync('.local-review',{recursive:true});
const child=spawn(chrome,['--headless','--disable-background-networking','--no-first-run','--no-default-browser-check','--user-data-dir='+mkdtempSync(resolve('.local-review/social-')),'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','inherit','pipe','pipe'],windowsHide:true});
let id=0,sessionId,buf='';
const pending=new Map();
child.stdio[4].setEncoding('utf8').on('data',d=>{
 buf+=d;
 while(buf.includes('\0')){
  const n=buf.indexOf('\0'),msg=JSON.parse(buf.slice(0,n));buf=buf.slice(n+1);
  pending.get(msg.id)?.(msg.result);pending.delete(msg.id);
 }
});
function send(method,params={}){
 return new Promise(r=>{pending.set(++id,r);child.stdio[3].write(JSON.stringify({method,params,id,sessionId})+'\0')});
}
const timer=setTimeout(()=>child.kill(),30000);
try{
 const {targetId}=await send('Target.createTarget',{url:'about:blank'});
 sessionId=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 const result=await send('Runtime.evaluate',{expression:'('+render.toString()+')('+JSON.stringify(files)+')',awaitPromise:true,returnByValue:true});
 if(result.exceptionDetails)throw Error(result.result.description);
 for(const [name,b64] of Object.entries(result.result.value)){
  const file=resolve('branding/social',name+'.png');
  mkdirSync(resolve(file,'..'),{recursive:true});
  const bytes=Buffer.from(b64,'base64');
  if(files[name]&&(bytes.readUInt32BE(16)!==files[name].w||bytes.readUInt32BE(20)!==files[name].h))throw Error(name);
  writeFileSync(file,bytes);console.log(name,bytes.length);
 }
}finally{clearTimeout(timer);child.kill()}
