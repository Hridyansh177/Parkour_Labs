// The harbour is a fixed illustration. Only the gulls and glints move.
const trees = [[469,110,.56],[481,105,.82],[493,104,.65],[505,97,.9],[516,94,.61],[566,91,.57],[577,97,1.1],[591,96,.74],[604,104,1.42],[621,96,1.05],[637,98,1.6]];
const planks = (x,y,n,width) => Array.from({length:n},(_,i)=>{
 const a=x+i*5,b=y+i*2;
 return '<path fill="'+['#f1af59','#f8c471','#eeb663'][i%3]+'" d="M'+a+' '+b+'l'+width+' -'+width*.38+' 5 2 -'+width+' '+width*.38+'z"/>';
}).join('');
export const harbourArt = `<svg class="harbour" viewBox="0 0 640 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
<defs>
 <linearGradient id="harbourSky" x2="0" y2="1">
  <stop stop-color="#3586ae"/><stop offset=".32" stop-color="#77c9cc"/><stop offset=".58" stop-color="#fce1a0"/><stop offset=".7" stop-color="#ffad72"/>
 </linearGradient>
 <linearGradient id="harbourSea" x2="0" y2="1">
  <stop stop-color="#4ecac4"/><stop offset="1" stop-color="#135169"/>
 </linearGradient>
 <radialGradient id="halo"><stop stop-color="#fff2ab"/><stop offset="1" stop-color="#ffcd81" stop-opacity="0"/></radialGradient>
 <g id="fir">
  <path fill="#493747" d="M-2 0v-19h5V0z"/>
  <path fill="#113c47" d="M-11-4v-4h3v-5h3v-3h-4v-4h3v-4h3v-2h-3v-4h3v-5h2v-5h3v5h2v5h3v5H4v3h3v5h3v4H6v3h4v4h3v4H3v-2z"/>
  <path fill="#237367" d="M-11-6v-3h3v-5h4v-3h-5v-3h3v-4h3v-3h-3v-3h3v-5h2v-5h2v10h2v3H0v6h3v3H0v7h3v3h-9v2z"/>
  <path fill="#8cb85d" d="M-11-7v-3h3v-4h4v3h-2v4zM-9-18v-3h3v-3h3v4h-2v2zM-6-28v-3h3v-5h2v7h-2v1z"/>
 </g>
 <g id="post">
  <path fill="#463244" d="M0 0h8v38H0z"/><path fill="#9c5b3a" d="M0 0h4v36H0z"/><path fill="#ffc472" d="M0 0h8v3H0z"/>
  <path fill="#ffe8ae" d="M-1 6h10v3H-1zm0 4h10v2H-1z"/><path fill="#a66651" d="M4 6h5v3H4zm0 4h5v2H4z"/>
 </g>
 <g id="bird"><path fill="#244059" d="M0 0h4v2h3v2h2V2h3V0h4v2h-3v2h-2v2H5V4H3V2H0z"/></g>
</defs>
<rect width="640" height="180" fill="url(#harbourSky)"/>
<circle cx="408" cy="84" r="100" fill="url(#halo)"/>
<path fill="#fff6bf" d="M384 49h49v49h-49z"/>
<path fill="#fffcda" d="M388 53h41v41h-41z"/>
<g fill="#fff5d2">
 <path d="M172 22h48V10h21V0h47v9h19v8h21v5h36v5H172zM324 35h48v3h-48zM412 23h14v-5h17V9h28v6h17v6h10v5h-86zM562 40h18v-8h21v-7h29V13h10v31h-78z"/>
 <path d="M269 65h36v-9h21v-9h26v7h13v7h23v4h20v3H269zm187-3h13v-6h20v-7h12v7h23v9h-68z"/>
</g>
<path fill="#ffca91" d="M208 27h134v4H208zm221-1h58v3h-58zm156 18h55v4h-55zM315 68h63v3h-63zm127 8h54v3h-54z"/>
<path fill="#91a7a3" d="M182 111V45h64v19h15v9h34v-5h12v-7h16v7h11v9h12v11h18v6h20v-8h16v8h15v5h28V88h12V76h18V65h18v9h12v6h30v-8h47V61h19V48h24V37h17v74z"/>
<path fill="#537f86" d="M190 117V64h56v12h27v13h19v-6h15v-8h14v12h11v7h26v6h15v6h15v5h43v-8h24v-7h13V86h22V74h12v-6h9v8h10v6h61v-9h15V61h22V49h14v-5h7v73z"/>
<path fill="#336471" d="M178 119V70h88v17h29v14h28v-5h13v5h9v5h12v5h11v6h77v-6h10v-6h17v-9h35v-4h70V79h45V67h18v52z"/>
<path fill="url(#harbourSea)" d="M0 117h640v63H0z"/>
<path fill="#ffdf8f" d="M370 117h92v2h-92zm19 4h56v2h-56zm7 6h33v2h-33zm-17 6h40v2h-40zm26 4h30v2h-30zm-18 7h42v2h-42zm21 7h16v2h-16z"/>
<path fill="#adf0dc" d="M280 120h58v2h-58zm48 7h33v2h-33zm12 11h34v2h-34zm92-6h38v2h-38zm11 17h42v2h-42zm-89 13h29v2h-29zm50 8h61v2h-61zm169-26h67v3h-67z"/>
<g class="glints" fill="#fff7b8"><path d="M342 122h15v2h-15zm22 10h25v2h-25zm62 8h26v2h-26zm33 4h19v2h-19zm-91 6h26v2h-26zm13 8h20v3h-20zm36 4h17v2h-17zm172-22h25v2h-25z"/></g>
<g class="gulls"><use href="#bird" transform="translate(352 42) scale(.6)"/><use href="#bird" transform="translate(371 32) scale(.9)"/><use href="#bird" transform="translate(392 38) scale(.5)"/></g>
<!-- Headland and keeper's tower. -->
<path fill="#244154" d="M449 119h12v-12h20v-6h15v-6h20v-7h42v6h21v-2h42v11h19v27H475v-3h-26z"/>
<path fill="#547776" d="M461 117v-10h20v-5h21v6h-8v5h-15v4zm40-8V95h15v-6h12v9h-7v11h-6v4h-8v-4zm40-10h25v10h-13v9h-12zm44 29v-11h16v-12h21v11h-12v12z"/>
<path fill="#74a852" d="M466 110v-5h22v-4h16v-7h13v-6h41v5h31v5h51v7h-59v-4h-33v-5h-28v4h-9v6h-19v4z"/>
<path fill="#dbd75c" d="M469 105h19v-4h16v-7h12v-6h31v4h-26v6h-12v6h-18v3h-22z"/>
${trees.map(([x,y,s])=>'<use href="#fir" transform="translate('+x+' '+y+') scale('+s+')"/>').join('')}
<g transform="translate(540 88)">
 <path fill="#313347" d="M-15 1v-5h3v-21h2v-29h-3v-4h3v-12h4v-4h4v-4h4v4h5v4h4v12h3v4h-3v29h2v20h3v6z"/>
 <path fill="#fff5cf" d="M-10-4v-22h2v-28H9v28h2v22z"/>
 <path fill="#df5034" d="M-10-6v-13h21v13zm2-28v-12H9v12z"/>
 <path fill="#85405a" opacity=".55" d="M1-54h8v28h2v22H1z"/>
 <path fill="#23354b" d="M-5-4v-8h5v8zm1-23v-6h3v6zm0-20v-5h3v5z"/>
 <path fill="#ff9e42" d="M-8-60v-8H8v8z"/><path fill="#ffffbc" d="M-6-60v-8h6v8zm8-1v-7h3v7z"/>
 <path fill="#eb5741" d="M-12-69v-3h5v-3h5v-2h5v2h4v3h5v3z"/>
 <path fill="#ffbd5a" d="M-12-69v-3h5v-3h5v3h-2v3zM-13-58H2v2h-15z"/>
</g>
<!-- A moored boat, gantry and stacked crates. -->
<g transform="translate(312 95)">
 <path fill="#24334b" d="M-26 17h65v7h-5v6h-55v-5h-5zM5-44h4v61H5zM-14-34h38v3h-38z"/>
 <path fill="#faad53" d="M9-43h18v7H9z"/>
 <path fill="#fff1b6" d="M-13-29H4V10h-23V-3h3v-13h3zm24 0h10v11h3v14h3V9H11z"/>
 <path fill="#cf4d32" d="M-17-12H4v8h-21zm28 0h14v8H11zM-25 18h63v4h-63z"/>
</g>
<path fill="#103449" d="M444 180v-17l65-25 131 4v38z"/>
<path fill="#6d3e35" d="M455 158l60-24 125 5v28l-112 13h-25l-48-14z"/>
${planks(455,156,16,61)}
<path fill="#2b2936" d="M519 139v-14l56-22 65 19v12l-70 25z"/>
${planks(519,125,12,56)}
<use href="#post" x="527" y="110"/><use href="#post" x="616" y="128"/>
<path fill="#533739" d="M558 98l27-9 25 9v26l-26 10-26-10z"/>
<path fill="#ffbc5e" d="M558 98l26-10 26 10-26 10z"/>
<path fill="#c76638" d="M560 101l22 8v22l-22-8z"/>
<path fill="#ffcf71" d="M561 105l19 22v-6l-19-22zm26 6 21-8v5l-21 8z"/>
<use href="#post" x="451" y="146"/><use href="#post" x="521" y="163"/>
<path fill="#153349" d="M174 125h139l58 31v24H174z"/>
${planks(217,142,24,66)}
<use href="#post" x="279" y="102"/><use href="#post" x="335" y="131"/>
<path fill="#225063" d="M372 143l28-11 30 11v11l-30 12-28-12z"/>
<path fill="#e16e3b" d="M372 143l28 11v10l-28-11z"/><path fill="#a64a37" d="M400 154l30-11v10l-30 11z"/>
<path fill="#ffce63" d="M372 143l28-11 30 11-30 12z"/>
<path fill="#fff3af" d="M379 143l21-8 22 8-22 9z"/>
<!-- Suspended over the crate jump, lit from behind. -->
<g transform="translate(412 87) rotate(10)">
 <g transform="translate(-2 7) rotate(56)">
  <path fill="#182338" d="M-5 0h10v21H-5z"/><path fill="#324666" d="M-5 0h3v17h-3z"/>
  <path fill="#111f33" d="M-5 16h12v2h2v5H-5z"/>
  <path fill="#fbf0cc" d="M-5 20h14v2H-5z"/><path fill="#e89947" d="M-5 16h6v4h-6z"/>
 </g>
 <g transform="translate(6 -7) rotate(-115)">
  <path fill="#f4a746" d="M-4 0h8v12h-8z"/><path fill="#814337" d="M-4 0h3v11h-3z"/>
  <path fill="#a96043" d="M-4 12h8v7h-8z"/><path fill="#ffc67d" d="M0 12h4v6H0z"/>
  <path fill="#26384b" d="M-4 10h8v3h-8z"/>
 </g>
 <g transform="translate(3 6) rotate(-64)">
  <path fill="#344868" d="M-5 0H5v21H-5z"/>
  <path fill="#1b2c44" d="M-5 0h5v18h-5z"/><path fill="#496587" d="M3 0h2v16H3z"/>
  <path fill="#152237" d="M-5 16H8v-3h2v9H-5z"/>
  <path fill="#f8e7c9" d="M-5 20h15v3H-5z"/><path fill="#eb8738" d="M-5 16h7v4h-7z"/>
 </g>
 <path fill="#c86729" d="M-8-11H7v20H-8z"/><path fill="#ffbe3e" d="M-1-11h8V8h-8z"/>
 <path fill="#382d37" d="M-8 6H7v4H-8z"/>
 <path fill="#ffdc71" d="M-2-4h3v9h-3z"/>
 <path fill="#148783" d="M-4-9h-11v3h-9v-2h-6v5h5v2h12v-3h9z"/>
 <path fill="#6fe1c9" d="M-14-7h-10v2h10z"/>
 <g transform="translate(-5 -6) rotate(68)">
  <path fill="#9b4831" d="M-4 0h8v13h-8z"/><path fill="#f5962e" d="M0 0h4v12H0z"/>
  <path fill="#fdc751" d="M3 0h2v12H3z"/>
  <path fill="#243046" d="M-4 11h9v3h-9z"/>
  <path fill="#b86543" d="M-4 14h9v7h-9z"/><path fill="#ffbc72" d="M0 14h5v7H0z"/>
 </g>
 <path fill="#104e57" d="M-8-12H9v6H-8z"/><path fill="#40d9cb" d="M-1-12H9v5H-1z"/>
 <path fill="#743828" d="M-8-27h20v16H-8z"/><path fill="#f79b5e" d="M-1-26h13v15H-1z"/>
 <path fill="#ffd18a" d="M10-24h2v12h-2zM0-13h10v2H0z"/>
 <path fill="#392637" d="M-10-28h4v-3h15v2h5v7H7v-2H4v5H0v5h-4v3h-6z"/>
 <path fill="#6b3640" d="M-8-28H7v3H-8z"/><path fill="#aa5038" d="M-6-31H8v2H-6z"/>
 <path fill="#223248" d="M7-20h3v4H7z"/><path fill="#cd7045" d="M-4-19h4v4h-4z"/>
</g>
</svg>`;

// 16-unit silhouettes stay legible on low-resolution laptop displays.
const glyphs={
 play:'M4 2h2v1h2v2h3v2h2v2h-2v2H8v2H6v1H4z',
 clock:'M5 1h6v1h2v2h2v8h-2v2h-2v1H5v-1H3v-2H1V4h2V2h2zM5 4H3v8h2v1h6v-1h2V4h-2V3H5zM7 4h2v4h3v2H7z',
 trophy:'M3 1h10v2h3v5h-2v2h-3v1H9v2h3v2H4v-2h3v-2H5v-1H2V8H0V3h3zM2 5v3h2V5zm10 0v3h2V5z',
 star:'M7 0h2v3h2v2h5v2h-2v2h-2v3h1v3h-2v-1H9v-1H7v1H5v1H3v-3h1V9H2V7H0V5h5V3h2z',
 calendar:'M3 0h2v2h6V0h2v2h2v13H1V2h2zM3 6v7h10V6zM5 8h2v2H5zm4 0h2v2H9z',
 profile:'M5 1h6v1h1v5h-1v1H5V7H4V2h1zM4 10h8v1h2v1h1v3H1v-3h1v-1h2z',
 gear:'M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2zM6 5v1H5v4h1v1h4v-1h1V6h-1V5z',
 map:'M0 3h2V2h3v1h2v1h3V3h2V2h4v11h-2v1h-4v1H8v-1H6v-1H4v1H2v1H0zM2 5v7h2V4H3v1zm5 1v6h2V6zm5-1v7h2V4h-1v1z',
 flag:'M2 1h2v1h10v7H4v6H2z',
 check:'M1 7h2v2h2v2h1V9h2V7h2V5h2V3h3v3h-2v2h-2v2H9v2H7v2H4v-2H2v-2H1z'
};
export function glyph(name){
 return '<svg class="pixel" aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><path fill="currentColor" fill-rule="evenodd" d="'+glyphs[name]+'"/></svg>';
}
export const logo=`<svg width="42" height="40" viewBox="0 0 42 40" aria-hidden="true">
 <path fill="#2c8269" d="M0 26l11-5 10 5v8l-10 5-11-5zM11 16l11-5 10 5v8l-10 5-11-5zM22 6l10-5 10 5v8l-10 5-10-5z"/>
 <path fill="#91e7a0" d="M0 26l11-5 10 5-10 5zM11 16l11-5 10 5-10 5z"/>
 <path fill="#ffcf5a" d="M22 6l10-5 10 5-10 5z"/>
 <path fill="#55bb82" d="M0 26l11 5v8L0 34zm11-10 11 5v8l-11-5z"/>
 <path fill="#e98d3d" d="M22 6l10 5v8l-10-5z"/><path fill="#ab6329" d="M32 11l10-5v8l-10 5z"/>
</svg>`;
