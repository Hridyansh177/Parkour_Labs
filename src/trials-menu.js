import { glyph } from './menu-scene.js';

// A single menu illustration. All repeated stones reuse one of two tile shapes.
function stones(points, bonus = false) {
 return points.map(([x,y,s=1]) =>
  `<use href="#${bonus?'bonusStone':'mainStone'}" transform="translate(${x} ${y}) scale(${s})"/>`
 ).join('');
}

const crossing = `<svg class="trialSky" viewBox="0 0 640 180" preserveAspectRatio="xMaxYMid meet" aria-hidden="true" focusable="false" shape-rendering="crispEdges">
<defs>
 <linearGradient id="trialDusk" x2="0" y2="1">
  <stop stop-color="#383577"/><stop offset=".43" stop-color="#a078bd"/>
  <stop offset=".78" stop-color="#ffb58b"/><stop offset="1" stop-color="#ffc88a"/>
 </linearGradient>
 <g id="mainStone">
  <path fill="#263045" d="M-12 0 0 5 12 0v8L0 13l-12-5z"/>
  <path fill="#477478" d="M-12 0 0 5v8l-12-5z"/>
  <path fill="#86eaca" d="M-12 0 0-5 12 0 0 5z"/>
  <path fill="#e6ffc2" d="M-12 0 0-5v2l-10 4z"/>
 </g>
 <g id="bonusStone">
  <path fill="#70385e" d="M-12 0 0 5 12 0v8L0 13l-12-5z"/>
  <path fill="#d7653b" d="M-12 0 0 5v8l-12-5z"/>
  <path fill="#ffbf52" d="M-12 0 0-5 12 0 0 5z"/>
  <path fill="#fff7ab" d="M-12 0 0-5v2l-10 4z"/>
 </g>
 <g id="trialSpire">
  <path fill="#343258" d="M-14 1v-52h-3v-9h6v4h3v-4h6v4h4v-4h6v4h3v-4h6v9h-3V1z"/>
  <path fill="#776994" d="M-14 0v-51h-3v-9h6v4h3v-4h6v4h2V0z"/>
  <path fill="#c7989d" d="M-14-48h3V0h-3zm-3-12h6v3h-6zm9 0h6v3h-6z"/>
  <path fill="#252349" d="M-8-42h5v12h-5zm0 21h5v12h-5z"/>
  <path fill="#ffc96d" d="M-8-40h3v9h-3zm13 0h3v8H5z"/>
  <path fill="#443053" d="M-2-56v-29h2v29z"/>
  <path fill="#f97453" d="M0-84h14v3h10v9H12v-3H0z"/>
  <path fill="#ffca55" d="M0-84h12v2H0z"/>
 </g>
 <path id="trialSpark" fill="#fff8c1" d="M-1-3h2v2h2v2H1v2h-2V1h-2v-2h2z"/>
</defs>
<rect width="640" height="180" fill="url(#trialDusk)"/>
<path fill="#ffd6a0" d="M356 21h27v4h6v6h4v26h-4v6h-6v4h-27v-4h-6v-6h-4V31h4v-6h6z"/>
<path fill="#fff3be" d="M356 25h27v5h6v26h-6v5h-27v-5h-6V30h6z"/>
<path fill="#ffe1be" d="M265 35h22v-7h28v6h12v7h23v3h-85zm91 20h45v-5h27v4h20v4h-92zm156-29h13v-5h16v-4h25v6h14v6h-68zm68 30h14v-5h17v-8h29v17h-60z" opacity=".7"/>
<path fill="#775c92" d="M181 153V61h38v17h15v10h43V73h14V60h15v-7h19v11h14v14h20v9h29v14h51V84h19V68h18v16h29v14h18v-8h27v8h40V79h18V65h18V55h14v98z"/>
<path fill="#574878" d="M220 180V76h43v19h26v11h38V95h23v16h23v14h66v-10h61V93h9V76h19v-8h15v13h14v17h19v13h17v-8h15V90h32v90z"/>
<path fill="#b88fae" d="M147 133h171v8h34v5h60v-4h37v-6h132v-6h59v50H147z"/>
<path fill="#f9c6ac" d="M289 174h27v-15h30v-6h88v7h67v-8h54v8h55v-8h30v28H289z"/>
<path fill="#ffe6c5" d="M359 180v-7h28v-6h38v5h25v4h43v4zm213-9h35v-5h33v14h-68z"/>
<!-- A citadel and two differently coloured paths to the portal. -->
<use href="#trialSpire" transform="translate(448 84) scale(.69)"/>
<use href="#trialSpire" transform="translate(408 88) scale(.51)"/>
<path fill="#433557" d="M403 73h48v17h-48z"/>
<path fill="#997d94" d="M403 73h39v4h-39zm7 7h5v8h-5zm11 0h5v8h-5z"/>
${stones([[427,86,1.95],[447,101,.8],[464,110,.95],[487,114,1.38]])}
${stones([[506,105,.91],[522,96,.82],[541,88,.92],[568,81,1.75]],true)}
<g transform="translate(568 79)">
 <path fill="#271f40" d="M-19 4v-41h38V4z"/>
 <path fill="#72508a" d="M-19-37h38v4h-34V4h-4z"/>
 <path fill="#bf6eff" d="M-12-30h24V1h-24z"/>
 <path fill="#662d9c" d="M-9-27H9v25H-9z"/>
 <path fill="#a74de7" d="M-9-26H8v4H-5v14h9v5H-9zm10 9h8v6H1z"/>
 <path fill="#ffdd89" d="M-20-38h6v6h-6zm34 0h6v6h-6zm-34 34h6v6h-6zm34 0h6v6h-6z"/>
</g>
${stones([[290,169,3.5],[331,147,1.5],[366,137,1.33],[400,133,1.1],[429,142,1.25],[461,131,1.1],[512,129,1.13],[546,136,1.3],[580,128,1.4],[618,113,2.5]])}
<use href="#trialSpire" transform="translate(620 110) scale(1.07)"/>
<g class="trialStars">
 <use href="#trialSpark" x="558" y="32"/><use href="#trialSpark" x="596" y="69"/>
 <use href="#trialSpark" x="539" y="52"/><use href="#trialSpark" x="499" y="24"/>
 <use href="#trialSpark" x="321" y="18"/><use href="#trialSpark" x="418" y="22"/>
</g>
</svg>`;

const styles = `<style>
.trialsHome .trialScene{position:relative;isolation:isolate;overflow:hidden;background:linear-gradient(#383577,#a078bd 43%,#ffb58b 78%,#ffc88a);border-radius:7px;box-shadow:0 4px #0a1616}
.trialsHome .trialSky,.trialsHome .trialScene:after{position:absolute;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none}
.trialsHome .trialScene:after{content:"";z-index:-1;background:linear-gradient(90deg,#111634fe,#201b40e8 29%,#211d496b 46%,transparent 59%)}
.trialsHome #feature{min-height:clamp(270px,26.44vw,360px)}
.trialsHome .trialScene .brief{width:44%}
.trialsHome .trialScene .courseMeta{color:#ffdead}
.trialsHome .trialScene #practiceTrials{background:#2e234bdc;color:white;border:1px solid #ffede291}
.trialsHome .trialScene #practiceTrials:hover{background:#534272}
.trialsHome .trialInfo{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4%;padding:clamp(18px,3vh,30px) 0}
.trialsHome .trialInfo h3{display:flex;align-items:center;gap:9px;margin:0 0 10px;font-size:18px}
.trialsHome .trialInfo h3 svg{color:var(--mint)}
.trialsHome .trialInfo p{font-size:14px;line-height:1.55;color:#c2d9ce;margin:0 0 10px}
.trialsHome .junctions{display:grid;grid-template-columns:auto 1fr;gap:5px 13px;font-size:14px}
.trialsHome .junctions b{font:700 13px monospace;color:var(--mint);line-height:1.5}
.trialsHome .trialMap summary{color:var(--mint);cursor:pointer;font-size:14px;font-weight:650}
.trialsHome .trialMap svg{width:100%;max-height:180px;background:#93d3c6;margin-top:9px;border-radius:4px}
.trialsHome .bonuses{display:flex;gap:12px;margin:0 0 12px;font-size:14px}
.trialsHome .bonuses strong{color:#ffcf69}
.trialsHome .trialCredit{font-size:12px;color:#a9bdbb;margin-left:12px}
@media(prefers-reduced-motion:no-preference){
 .trialsHome .trialScene:not(.still) .trialStars{animation:trialTwinkle 3.5s ease-in-out infinite alternate}
 @keyframes trialTwinkle{to{opacity:.42}}
}
@media(max-width:970px){
 .trialsHome .trialScene .brief{width:50%}
 .trialsHome .trialInfo{grid-template-columns:1fr 1fr;gap:18px}
 .trialsHome .trialInfo article:last-child{grid-column:1/-1}
 .trialsHome .trialSky{width:120%;left:-20%}
}
@media(max-width:680px){
 .trialsHome .trialSky{width:610px;height:172px;left:auto;right:0}
 .trialsHome .trialScene:after{display:none}
 .trialsHome .trialScene .brief{width:100%;background:#251f3d}
 .trialsHome .trialInfo{grid-template-columns:1fr}
 .trialsHome #feature{padding-top:172px;min-height:0}
 .trialsHome .trialCredit{margin:6px 0;width:100%}
}
</style>`;

export function trialsHome({best,courseData,leave,preview,still}){
 const stages=[11,31,51,71,91].map((id,i)=>
  `<b>0${i+1}</b><span>${courseData.names[id]}</span>`).join('');
 return `${styles}<section class="trialScene${still?' still':''}">
 ${crossing}
 <div id="feature"><div class="brief">
  <div class="courseMeta">${glyph('clock')} 15:00 <i></i> Best ${best??'—'} / 90</div>
  <h2>Parkour Trials</h2>
  <p>Race through five stages in 15 minutes. Take the bonus paths for medals and finish before time runs out.</p>
  <div class="launchCourse"><button class="pri" id="runTrials">${glyph('play')} Start trials</button>
   <button id="practiceTrials">${glyph('flag')} Practice</button></div>
 </div></div><button id="seaMotion" title="Pause scenery" aria-label="Pause scenery"></button></section>
 <section class="trialInfo">
  <article><h3>${glyph('flag')} Five stages</h3><div class="junctions">${stages}</div></article>
  <article><h3>${glyph('star')} Bonus paths</h3>
   <p>Earn Stone on the main path. Turn right for Bronze, Silver and Gold. Bank Gold at the purple portal and return to the main route.</p>
   <details class="trialMap"><summary>View route map</summary>${preview}<p>Orange paths mark the five bonus routes.</p></details>
  </article>
  <article><h3>${glyph('trophy')} Choose an ending</h3>
   <div class="bonuses"><span>Easy <strong>×1.25</strong></span><span>Medium <strong>×1.5</strong></span><span>Hard <strong>×2</strong></span></div>
   <p>Press <kbd>${leave}</kbd> to leave a bonus path or switch endings. At zero, you keep your points and lose the multiplier.</p>
  </article>
 </section>
 <small class="trialCredit">Map by <a style="color:inherit" href="https://github.com/LightedTechnology/Parkour-Warrior-28" target="_blank" rel="noopener noreferrer">Lighted Technology</a> &middot; v2.0.0</small>`;
}
