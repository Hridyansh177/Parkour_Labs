// Menu-only postcards. No world construction, animation loop or physics ticks.
const stamps={
 blossom:'<path fill="#63384a" d="M-3 0v-21h-7v-9h4v6h5v-7h5v11h5v-6h5v8H4V0z"/><path fill="#ef7598" d="M-23-24v-13h7v-6h10v-5H9v7h10v7h6v10h-7v4H9v-6H-7v5h-9v-3z"/><path fill="#ffbebd" d="M-23-32v-5h7v-6h10v-5H9v6h-9v6h-12v4zm24 1v-4h14v4z"/>',
 balloon:'<path fill="#432d48" d="M-6 0v-7h2v-10h2v10h5v-10h2v10h2v7z"/><path fill="currentColor" d="M-5-14v-5h-6v-6h-5v-21h5v-6h6v-4H6v4h6v6h5v21h-5v6H6v5z"/><path fill="#ffeac2" d="M-4-52h9v8h3v17H5v8h-9v-8h-3v-17h3z"/>',
 mill:'<path fill="#ffdeb0" d="M-15 0v-31h5v-8h20v8h5V0z"/><path fill="currentColor" d="M-18-31v-4h5v-4h6v-5H7v5h6v4h5v4z"/><path fill="#683735" d="M-4 0v-10h8V0z"/><g transform="rotate(36 0 -30)" fill="#6f4734"><path d="M-29-34h23v3H6v-1h23v6H6v-3H-6v1h-23z"/><path transform="rotate(90 0 -30)" d="M-29-34h23v3H6v-1h23v6H6v-3H-6v1h-23z"/></g>',
 pagoda:'<path fill="currentColor" d="M-12 0v-24h3v-14H9v14h3V0z"/><path fill="#ffd98b" d="M-7-10h14v6H-7zm0-13H7v6H-7zm2-14H5v6H-5z"/><path fill="#37213f" d="M-22-17h10v-3h24v3h10v4h-44zm4-14h10v-3H8v3h10v4h-36zm5-13h8v-4h4v-6h2v6h4v4h8v4h-26z"/>',
 spore:'<path fill="#87d6b9" d="M-6 0v-20h-6v-9h24v9H6V0z"/><path fill="currentColor" d="M-22-23v-10h6v-9h9v-5H8v5h9v10h6v9z"/><path fill="#ffedfb" d="M-11-40h8v8h-8zm18 6h6v5H7z"/>',
 orbit:'<path fill="#abb6df" d="M-2 0v-13h-5v-18h-17v-4h17v-11h5v-10h3v10h5v11h18v4H6v18H2V0z"/><path fill="#393e92" stroke="#7c9ae6" stroke-width="2" d="M-28-44h16v22h-16zm40 0h16v22H12z"/><path fill="currentColor" d="M-6-26H6v6H-6z"/>',
 watcher:'<path fill="#201932" d="M-8 0v-19h-10v-7h-5v-30h5v7h6v6h24v-6h6v-7h5v30h-5v7H8V0z"/><path fill="currentColor" d="M-14-32v-5h8v-4H6v4h8v5H6v4H-6v-4z"/><path fill="#fff4e0" d="M-2-39h4v10h-4z"/>',
 pine:'<path fill="#453a32" d="M-3 0v-17h6V0z"/><path fill="#1d644c" d="M-17-9v-5h5v-7h5v-4h-6v-5h5v-7h4v-6h-3v-5h4v-8h6v8h4v5H4v6h4v7h5v5H7v4h5v7h5v5z"/><path fill="currentColor" d="M-12-18h5v-4h5v6h-10zm4-12v-6h5v6z"/>',
 port:'<path fill="#263044" d="M-15 0v-4h-6v-6h42v6h-5v4zM-2-10v-46h3v46z"/><path fill="#fff0c4" d="M-19-13v-8h5v-8h5v-8h5v24zm23 0v-34h4v8h4v7h4v10h4v9z"/><path fill="currentColor" d="M1-55h13v6H1zM-18-7h37v3h-37z"/>',
 mesa:'<path fill="#b26040" d="M-26 0v-9h8v-21h5v-17h-4v-8H6v8H3v29h7v-21h11v24h5V0z"/><path fill="#f4a868" d="M-17-55H6v5h-23zm4 16H3v4h-16zm-4 16H3v6h-20zm26-16h12v5H9z"/>',
 ruins:'<path fill="#635283" d="M-20 0v-44h8v-6h24v6h8V0H8v-32H4v-4h-9v4h-4V0z"/><path fill="currentColor" d="M-20-41h11v4h-11zm28 0h12v4H8zm-10-7h4v7h-4z"/>',
 frost:'<path fill="#4fabc2" d="M-20 0v-24h7v-13h7v-18h10v22h7v10h9V0z"/><path fill="#c8f7ef" d="M-20-18v-6h7v-13h7v-18H4v17H0v7h-9v6h-5v7z"/>',
 city:'<path fill="#242446" d="M-17 0v-46h8v-8h7v-8h2v8h8v8h6V0z"/><path fill="currentColor" d="M-17-46h31v4h-31zm3 10h5v4h-5zm10 0h5v4h-5zm10 0h5v4H6zM-17-23h31v3h-31zm0 6h31v3h-31z"/>',
 keep:'<path fill="#41233b" d="M-18 0v-37h-4v-11h6v6h6v-6h7v6h6v-6h7v6h6v-6h6v11h-4V0z"/><path fill="currentColor" d="M-12-30h5v10h-5zm18 0h5v10H6zM-18-6h36v4h-36z"/>'
};

export function remixScenery(seed,theme,mixed){
 const [sky,haze,floor,deck,frame,trim]=theme.palette.map(v=>'#'+v);
 let n=37;
 for(const c of String(seed))n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;
 const landmark=stamps[theme.kind]||stamps.pine;
 const ridge=(base,step,roughness)=>Array.from({length:40},(_,i)=>{
  n=(Math.imul(n,1664525)+1013904223)>>>0;
  return 'H'+i*step+'V'+(base+(n>>>25)%roughness);
 }).join('');
 const peaks=ridge(51,12,38),shore=ridge(78,13,26);
 const pads=mixed?[[365,76,39],[305,86,24],[247,106,38],[190,95,26],[126,123,46],[26,137,68]]:[[357,73,49],[285,85,45],[210,99,43],[130,116,46],[18,136,71]];
 return `<svg class="rxScene" viewBox="0 0 420 162" aria-hidden="true" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">
 <defs>
 <linearGradient id="rxSky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".73" stop-color="${haze}"/></linearGradient>
 <g id="rxStamp" color="${trim}">${landmark}</g>
 </defs>
 <rect width="420" height="162" fill="url(#rxSky)"/>
 <path fill="#ffedbc" d="M261 27h43v43h-43z"/>
 <path fill="#fff4d3" opacity=".56" d="M33 34h26v-8h12v-8h31v7h21v5h15v6H33zM171 53h21v-7h14v-5h17v8h23v5h-75zm143-32h26v-8h15V7h18v6h26v5h21v6H314z"/>
 <path fill="${frame}" opacity=".35" d="M0 123${peaks}V123Z"/>
 <path fill="${floor}" opacity=".72" d="M0 127${shore}V127Z"/>
 <path fill="${floor}" d="M0 112h420v50H0z"/>
 <path fill="${haze}" opacity=".5" d="M104 130h24v3h-24zm62 10h37v3h-37zm98-21h37v2h-37zm27 17h19v2h-19zm6 8h42v3h-42z"/>
 <g opacity=".85"><use href="#rxStamp" transform="translate(92 104) scale(1.36)"/><use href="#rxStamp" transform="translate(159 95) scale(.8)"/><use href="#rxStamp" transform="translate(347 73) scale(.89)"/></g>
 ${pads.map(([x,y,w],i)=>`<g transform="translate(${x} ${y})"><path fill="${frame}" d="M0 0h${w}v98H0z"/><path fill="${deck}" d="M0 0l15-9h${w}l-15 9z"/><path fill="${trim}" d="M0 0h${w}v4H0z"/><path fill="#131c33" opacity=".65" d="M${w} 0l15-9v98l-15 9z"/><path fill="#0e2029" opacity=".24" d="M0 6h${w}v4H0zm0 21h${w}v2H0z"/>${i===0?`<path fill="#282535" d="M17-2v-34h3v34z"/><path class="rxFlag" fill="${trim}" d="M20-36h21v13H20z"/>`:''}</g>`).join('')}
 <path class="rxDust" fill="#fffbd8" d="M145 37h3v3h-3zm78 35h3v3h-3zm62 21h3v3h-3zm34-62h3v3h-3zm-126-6h3v3h-3z"/>
 </svg>`;
}

const styles=`<style>
.remixHome .rxHero{position:relative;isolation:isolate;overflow:hidden;border-radius:7px;box-shadow:0 4px #0a1616;background:#0c242a}
.remixHome .rxLandscape{position:absolute;inset:0 0 0 38%;z-index:-1}
.remixHome .rxLandscape:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0c242a,transparent 33%)}
.remixHome .rxScene{width:100%;height:100%;display:block}
.remixHome .rxBrief{width:44%;padding:clamp(20px,2vw,32px) 0 0 clamp(22px,3vw,48px)}
.remixHome .rxBrief small{color:#aeffd2;font:700 13px monospace;letter-spacing:.07em}
.remixHome .rxBrief h2{font:950 clamp(33px,4vw,60px)/1.03 system-ui;letter-spacing:-.04em;margin:10px 0;text-shadow:0 4px #0c2127}
.remixHome .rxBrief p{margin:0 0 7px;line-height:1.4;font-size:15px;color:#effbf4}
.remixHome .rxBrief .rxRoute{display:block;color:#b8d5cb;font:14px/1.4 system-ui;letter-spacing:0}
.remixHome .rxPlay{display:flex;gap:10px;flex-wrap:wrap;padding:13px 22px 24px clamp(22px,3vw,48px)}
.remixHome .rxPlay button:not(.pri){background:#102d30de;border:1px solid #a2bdb5}
.remixHome .rxPlay button:not(.pri):hover{background:#245054}
.remixHome .rxSettings{display:grid;grid-template-columns:minmax(154px,1fr) minmax(150px,1fr) minmax(145px,1.1fr) auto auto;align-items:end;gap:12px;margin:22px 0 16px}
.remixHome .rxSettings label{margin:0;color:#bad2c9;font-size:14px;font-weight:650}
.remixHome .rxSettings :is(select,input){margin:5px 0 0;box-sizing:border-box;width:100%;background:#1f3632;color:var(--tx);border:1px solid #49655b;border-radius:4px;padding:7px 12px;font:600 16px system-ui}
.remixHome .rxSettings :is(button,select,input){height:42px}
.remixHome #rxs{font:700 16px monospace;letter-spacing:.05em}
.remixHome #rxn{color:var(--mint);border-color:#679980}
.remixHome #rxRecord{overflow-wrap:anywhere;color:var(--dim);font:13px/1.5 monospace;padding-bottom:14px}
.remixHome .rxOptions{display:grid;grid-template-columns:2.4fr 1fr;gap:30px;padding:16px 0;border-top:1px solid var(--rule)}
.remixHome .rxOptions fieldset{padding:0;margin:0;border:0;min-width:0}
.remixHome .rxOptions legend{font-size:18px;font-weight:700;margin-bottom:8px;padding:0}
.remixHome .rxOptions fieldset>div{display:grid;grid-template-columns:repeat(3,1fr);column-gap:14px}
.remixHome .rxOptions label{display:flex;gap:8px;cursor:pointer;line-height:1.25;font-size:14px;margin:6px 0}
.remixHome .rxOptions input{flex:none;width:16px;height:16px;margin:1px 0;accent-color:var(--ac)}
.remixHome .rxOptions small{display:block;margin-top:3px;color:var(--dim);font-size:12px}
.remixHome .rxOptions label:hover b,.remixHome .rxOptions input:checked+span b{color:var(--ac)}
.remixHome .rxWarning{color:#ffbc71;margin:0 0 12px}
@media(prefers-reduced-motion:no-preference){
 .rxHero:not(.still) .rxDust{animation:rxDrift 5s ease-in-out infinite alternate}
 @keyframes rxDrift{to{transform:translate(10px,-14px);opacity:.25}}
}
@media(max-width:940px){
 .remixHome .rxBrief{width:50%}
 .remixHome .rxOptions{grid-template-columns:2fr 1fr;gap:18px}
 .remixHome .rxOptions fieldset>div{grid-template-columns:repeat(2,1fr)}
 .remixHome .rxSettings{grid-template-columns:repeat(3,1fr)}
}
@media(max-width:680px){
 .remixHome .rxBrief{width:auto;padding:174px 16px 0}
 .remixHome .rxLandscape{inset:0 0 auto;height:160px}
 .remixHome .rxLandscape:after{display:none}
 .remixHome .rxSettings{grid-template-columns:1fr 1fr}
 .remixHome .rxSettings label:nth-child(3){grid-column:1/-1}
 .remixHome .rxOptions{grid-template-columns:1fr}
 .remixHome .rxPlay{padding:12px 16px 22px}
}
</style>`;

function safe(text){
 return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
export function remixHome({RX,mixed,RANKS,MODIFIER_IDS,MODIFIERS,id,best,preview}){
 const option=(key,label,desc,enabled)=>`<label><input type="checkbox" data-k="${key}" ${enabled?'checked':''}><span><b>${label}</b><small>${desc}</small></span></label>`;
 return `${styles}
 <section class="rxHero" aria-label="Remix preview">
 <div id="rxPreview">${preview}</div>
 <div class="rxPlay"><button class="pri" id="rxp">Generate &amp; play</button><button id="rxFav">Favorite seed</button></div>
 <button id="seaMotion" aria-label="Pause scenery" title="Pause scenery"></button>
 </section>
 <div class="rxSettings">
 <label>Style<select id="rxstyle"><option value="classic">Classic</option><option value="mixed" ${mixed?'selected':''}>Mixed</option></select></label>
 <label>Difficulty<select id="rxd">${RANKS.map(d=>`<option ${RX.difficulty===d?'selected':''}>${d}</option>`).join('')}</select></label>
 <label>Seed<input id="rxs" value="${safe(RX.seed)}" maxlength="24" spellcheck="false"></label>
 <button id="rxn">New seed</button><button id="copyRoute">Copy link</button>
 </div>
 <div id="rxRecord">Course id <code>${safe(id)}</code> · Best ${best} · Same seed and settings, same course</div>
 ${!mixed&&['Insane','Nightmare'].includes(RX.difficulty)?'<p class="rxWarning">Very tight jumps and few checkpoints.</p>':''}
 <div class="rxOptions">
 <fieldset><legend>Rule modifiers</legend><div>${MODIFIER_IDS.map(k=>option('m:'+k,MODIFIERS[k].label,MODIFIERS[k].desc,RX.mods[k])).join('')}</div></fieldset>
 <fieldset><legend>Generation</legend>
 ${option('o:mirror','Mirror sections','Flip sections left or right.',RX.mirror)}
 ${option('o:slabs','Slabs','Include half-block landings.',RX.slabs)}
 ${option('o:jitter','Per-step variation','Vary gaps, widths and sideways offsets.',RX.jitter)}
 </fieldset></div>
 <div class="shortcuts"><button id="rxRuns">My runs</button><button id="rxChallenge">Weekly modifier</button><button id="se">Settings</button><button id="co">Controls</button></div>`;
}
