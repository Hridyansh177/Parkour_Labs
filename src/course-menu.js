// Only built while the Obstacles or My courses menu is open. The existing route
// buttons still handle launching, unlocks, medals and saved times.
import {glyph} from './menu-scene.js';

const style=`<style>
.courseShelf .shelfHero{position:relative;isolation:isolate;overflow:hidden;border-radius:7px;box-shadow:0 4px #0a1616;background:#112936;color:#fff9e8;display:flex;align-items:center;min-height:clamp(235px,23vw,316px)}
.shelfHero>.shelfArt,.shelfHero:after{position:absolute;pointer-events:none;inset:0;height:100%;width:100%;z-index:-2}
.shelfHero:after{content:'';background:linear-gradient(90deg,#0d232afa,#0d242de8 25%,#11283099 39%,transparent 59%);z-index:-1}
.courseShelf .shelfCopy{box-sizing:border-box;padding:clamp(22px,3vw,46px);padding-right:0;width:46%}
.shelfCopy h2{font:950 clamp(36px,4vw,60px)/1.05 system-ui;letter-spacing:-.04em;margin:10px 0;text-shadow:0 4px #102230}
.shelfCopy p{font-size:clamp(14px,1.17vw,17px);line-height:1.45;max-width:42ch;margin:0 0 18px;color:#f6f9f3}
.shelfCopy .launchCourse{flex-wrap:wrap}
.shelfCopy .launchCourse a{font-weight:800;background:var(--ac);box-shadow:0 4px #bb7528,inset 0 2px #ffdf8a;padding:12px 20px;color:#142923;text-decoration:none;border-radius:3px}
.shelfCopy .launchCourse a:hover{background:#ffdf88}
.courseShelf .cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:22px}
.courseShelf .track{margin:22px 0 14px;color:var(--cy);font:700 13px monospace;letter-spacing:.05em}
.courseShelf progress{height:7px}
.courseShelf .card.route{margin:0;display:flex;flex-direction:column;align-items:stretch;gap:6px;position:relative;padding:16px;background:#192e2b;border-color:#34504a;overflow-wrap:anywhere}
.courseShelf .card.route.next{background:#213b33;border-color:#9ab769}
.courseShelf .card.route:enabled:hover{background:#274740;border-color:var(--cy)}
.courseShelf .card.route.lock{opacity:.72}
@media(min-width:1050px) and (max-height:900px){
 .bridgeShelf .shelfHero{min-height:clamp(204px,28vh,250px)}
 .bridgeShelf .cards{gap:10px;margin-bottom:12px}
 .bridgeShelf .card.route{gap:3px;padding:12px}
}
.courseShelf .card.route .cardtop{margin-bottom:6px;font:700 12px monospace;color:var(--cy)}
.courseShelf .next .cardtop span{color:var(--ac)}
.courseShelf .card.route b{margin:0;font-size:18px}
.courseShelf .card.route small{margin:0 0 5px;line-height:1.45;color:#bdd1ca}
.courseShelf .card.route small.record{margin:auto 0 0;border-top:1px solid #ffffff1c;padding-top:10px;font-weight:600}
.courseShelf .route>svg{position:absolute;right:13px;top:36px;width:37px;height:37px}
.courseShelf .route>svg~b,.courseShelf .route>svg~b+small{padding-right:36px}
.shelfSteps{padding:24px 0 28px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.shelfSteps section{padding:4px 20px 4px 0}
.shelfSteps h3{font-size:18px;margin:0 0 8px}
.shelfSteps h3 span{color:var(--ac);font:700 14px monospace;margin-right:10px}
.shelfSteps p{color:#bcd1ca;margin:0;line-height:1.5;font-size:15px}
@media(prefers-reduced-motion:no-preference){
 .shelfHero:not(.still) .shelfMist{animation:shelfBreeze 13s ease-in-out infinite alternate}
 .shelfHero:not(.still) .shelfPulley{animation:shelfLift 5s ease-in-out infinite alternate}
 @keyframes shelfBreeze{to{transform:translateX(24px)}}
 @keyframes shelfLift{to{transform:translateY(-11px)}}
}
@media(max-width:1020px){
 .courseShelf .cards{grid-template-columns:repeat(2,minmax(0,1fr))}
 .courseShelf .shelfCopy{width:51%}
}
@media(max-width:680px){
 .courseShelf .shelfHero{padding-top:145px}
 .shelfHero>.shelfArt{width:570px;height:150px;left:auto;right:0}
 .shelfHero:after{display:none}
 .courseShelf .shelfCopy{padding:18px 18px 22px;width:100%;background:#112936}
 .courseShelf .cards,.shelfSteps{grid-template-columns:1fr}
}
</style>`;

function block(x,y,top,light,dark,s=1){
 return `<g transform="translate(${x} ${y}) scale(${s})"><path fill="#${light}" d="M-12 0 0 5v13l-12-5z"/><path fill="#${dark}" d="M0 5 12 0v13L0 18z"/><path fill="#${top}" d="m-12 0 12-5 12 5-12 5z"/></g>`;
}
const wool=(x,y)=>block(x,y,'ffedb9','e8ac62','9f6641');
function oak(x,y,s){
 return `<g transform="translate(${x} ${y}) scale(${s})"><path fill="#623d3b" d="M-5 0v-42h11V0z"/><path fill="#995535" d="M-5 0v-42h5V0z"/>
 ${block(-9,-43,'aace4c','4c9b51','286557',1.35)}${block(12,-42,'cde466','72ad42','24605a',1.3)}
 ${block(0,-57,'e7ec71','90c449','417f50',1.55)}
 <path fill="#427e45" d="M-24-29h2v17h-2zm4 0h2v11h-2zm35 1h2v13h-2z"/></g>`;
}

function brook(){
 return `<defs><linearGradient id="brookSky" x2="0" y2="1"><stop stop-color="#3891cc"/><stop offset=".64" stop-color="#c1f5de"/><stop offset="1" stop-color="#567ba1"/></linearGradient></defs>
 <rect width="640" height="160" fill="url(#brookSky)"/>
 <path fill="#fff2ad" d="M408 19h37v37h-37z"/>
 <path class="shelfMist" fill="#fffbdc" d="M239 35h37v-8h22v-7h29v11h29v10H239zm127 16h30v-5h16v5h10v5h-56zm90-20h15v-7h29v-6h17v8h16v9h-77z"/>
 <path fill="#73baba" d="M189 160V78h92V61h33V49h18v10h18v11h22v15h24v10h29V81h21V69h29V53h19V40h16v22h26v14h104v84z"/>
 <path fill="#428f91" d="M218 160V74h64v11h19v11h31V79h27v12h20v14h38v6h42V91h30V71h22v11h17v-9h40v-9h72v96z"/>
 <path fill="#276977" d="M259 160V95h18v-7h20v22h26v9h44v13h102v-6h66v-15h105v49z"/>
 <path fill="#65cec6" d="M350 131h290v29H350z"/><path fill="#c2f4da" d="M358 143h50v2h-50zm68 9h54v2h-54zm-28-16h21v2h-21zm89 4h42v3h-42z"/>
 <path fill="#845341" d="M495 86 640 72v88H514v-24h-19z"/>
 <path fill="#623d3b" d="M576 100 640 80v80h-87v-37h23zM505 117h14v12h-14zm21-9h24v11h-24z"/>
 <path fill="#3b9252" d="M495 85h145v25h-63v9h-14v-6h-54v-9h-14z"/>
 <path fill="#9cd759" d="m495 85 65-23 80 12v20l-68 16z"/>
 <path fill="#c9ee67" d="m495 85 65-23 10 3-63 24z"/>
 <path fill="#6bdbef" d="M529 95l17 6v59h-17z"/><path fill="#ccefd8" d="M532 99h4v45h-4zm7 22h3v36h-3z"/>
 ${oak(614,80,1.1)}${oak(584,75,.68)}
 <path fill="#774137" d="M546 85V41h4v44z"/><path fill="#ef512d" d="M550 42h29v16h-29z"/><path fill="#ff9955" d="M550 42h29v3h-29z"/>
 ${block(538,78,'fff579','ffbf36','c67a2f',1.1)}
 ${wool(504,86)}${wool(480,96)}${wool(456,106)}${wool(432,96)}${wool(408,86)}${wool(384,96)}${wool(360,106)}${wool(336,116)}
 <path fill="#814639" d="M156 125h203v35H156z"/><path fill="#427342" d="M156 125h203v16h-31v12H156z"/>
 <path fill="#9acc55" d="m165 118 115-22 79 29-94 35H165z"/>
 ${oak(260,116,1.2)}${oak(297,119,.55)}`;
}

function workshop(){
 const girders=Array.from({length:10},(_,i)=>`<path d="M${388+19*i} 21l10 11 9-11"/>`).join('');
 return `<defs><linearGradient id="workshopSky" x2="0" y2="1"><stop stop-color="#524688"/><stop offset=".64" stop-color="#f59f90"/><stop offset="1" stop-color="#ffe8a3"/></linearGradient>
 <pattern id="studioGrid" width="48" height="20" patternUnits="userSpaceOnUse"><path fill="none" stroke="#638ba0" d="M0 10 24 0 48 10 24 20z"/></pattern></defs>
 <rect width="640" height="160" fill="url(#workshopSky)"/>
 <path fill="#ffde98" d="M338 47h46v46h-46z"/>
 <path fill="#ffcfb4" class="shelfMist" d="M266 45h37v-6h19v5h26v6h-82zm225 17h39v-5h31v9h-70zm-174 4h30v-5h17v8h-47z"/>
 <path fill="#725883" d="M202 132V62h104v28h21V77h18v20h37V80h18V63h20v40h49V90h20V72h24v17h12V76h34V56h28V32h34v39h19v61z"/>
 <path fill="#383965" d="M215 132V79h47v20h38V85h16v17h18v-9h27v13h37v10h75v-8h29V94h33v17h40V83h24V60h41v72z"/>
 <path fill="#ffc86e" d="M343 98h8v3h-8zm-33-6h4v4h-4zm205 10h9v3h-9zm77-10h4v4h-4zm17-22h7v3h-7zm13 0h7v3h-7z"/>
 <path fill="#213356" d="M0 130h640v30H0z"/><path fill="url(#studioGrid)" d="M0 130h640v30H0z"/>
 <path fill="none" stroke="#ef903e" stroke-width="4" d="M521 134V12h14v122M388 21h190v11H388z"/>
 <g fill="none" stroke="#ffc95a" stroke-width="2">${girders}<path d="m522 35 13 15-13 15 13 15-13 15 13 15-13 15M388 21h190M521 21v112"/></g>
 <path fill="#263756" d="M549 34h29v10h-29zM493 33h24v21h-24zM511 119h34v12h-34z"/>
 <path fill="#8de5ef" d="M497 36h7v10h-7zm10 0h7v10h-7z"/>
 <g class="shelfPulley">
 <path fill="#27304c" d="M438 33h2v36h-2zm11 0h2v36h-2z"/>
 ${block(444,69,'ffef98','f5ae45','cd6333',1.45)}
 </g>
 ${block(576,104,'7bdee2','4986b5','285680',1.7)}${block(536,121,'7bdee2','4986b5','285680',1.7)}
 ${block(495,133,'7bdee2','4986b5','285680',1.7)}${block(536,99,'c8f587','7cbc68','487970',1.7)}
 ${block(372,123,'87c1ee','5e7cc7','344782',1.55)}${block(335,139,'87c1ee','5e7cc7','344782',1.55)}
 ${block(372,103,'ffce91','ea8060','a74b57',1.55)}
 <path fill="#baeeff33" stroke="#e1fbff" stroke-dasharray="3 2" d="m425 117 19-8 19 8v20l-19 8-19-8zm0 0 19 8 19-8m-19 8v20"/>`;
}

export function courseHome(tab,courses,profile,grid,bestKey,still){
 const custom=tab==='custom';
 const cleared=c=>custom?profile.done[c.id]:profile.best[bestKey(c)]!==undefined;
 const available=c=>c.requires.every(id=>profile.done[id]);
 const next=courses.find(c=>!cleared(c)&&available(c))||courses.find(c=>cleared(c)||available(c));
 const play=next?`<button class="pri" data-i="${courses.indexOf(next)}">${glyph('play')} ${cleared(next)?'Replay':'Play'} ${custom?'course':next.name}</button>`:'';
 const builder='<a href="editor.html">Open Course Builder ↗</a>';
 return `${style}<section class="courseShelf${custom?'':' bridgeShelf'}">
 <div class="shelfHero${still?' still':''}">
 <svg class="shelfArt" viewBox="0 0 640 160" preserveAspectRatio="none" aria-hidden="true">${custom?workshop():brook()}</svg>
 <div class="shelfCopy"><div class="courseMeta">${custom?'Your workshop':'Bridging'} <i></i> ${courses.length} ${courses.length===1?'course':'courses'}</div>
 <h2>${custom?'My courses':'Obstacles'}</h2>
 <p>${custom?'Build a route, test every jump and publish it here. Your courses stay in this browser.':'Bridge the gap with unlimited wool. Reach the gold pad before time runs out.'}</p>
 <div class="launchCourse">${custom?builder:''}${play}</div></div>
 <button id="seaMotion" aria-label="Pause scenery" title="Pause scenery"></button>
 </div>
 ${courses.length?grid(courses):`<div class="shelfSteps">
 <section><h3><span>01</span>Build</h3><p>Place a start, a finish and the jumps between them.</p></section>
 <section><h3><span>02</span>Playtest</h3><p>Try your route from the editor and tune the gaps.</p></section>
 <section><h3><span>03</span>Publish</h3><p>Choose Publish in the editor to add your first course here.</p></section>
 </div>`}
 </section>`;
}
