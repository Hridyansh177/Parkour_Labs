// Render-only scenery. Palette order matches Campaign's sky, haze, floor, deck, frame and trim.
export const mixedThemes={
  Beginner:{name:'Pine Valley',kind:'pine',palette:['49add7','fff2bb','438e76','efd299','664938','9ddd66','boards']},
  Intermediate:{name:'Sunset Harbour',kind:'port',palette:['528bd1','ffbc88','276584','f5c183','57404a','ec5942','boards']},
  Advanced:{name:'Redrock Pass',kind:'mesa',palette:['3e9db9','ffdfaa','ab563e','ffd192','8d4131','30ced0','stone']},
  Expert:{name:'Moonlit Ruins',kind:'ruins',palette:['35347c','f2b6c6','493b67','e8c9dc','564676','77ffde','brick']},
  Master:{name:'Glacier Sound',kind:'frost',palette:['154671','99e2d4','205573','fff0ca','426792','68f5ee','stone']},
  Insane:{name:'Neon Heights',kind:'city',palette:['221d55','dc76a0','242341','c7bdec','393661','ff528d','grate']},
  Nightmare:{name:'Ember Keep',kind:'keep',palette:['23182c','ef683f','bf3825','f6b972','482e42','ffac36','brick']}
};

export const classicThemes={
  Beginner:{name:'Blossom Brook',kind:'blossom',palette:['71d5ef','ffeadf','52adad','ffe2bb','784651','ff85aa','boards']},
  Intermediate:{name:'Balloon Rally',kind:'balloon',palette:['3986ce','ffe9a7','97ccdf','fff4d5','414479','ff6447','boards']},
  Advanced:{name:'Golden Mills',kind:'mill',palette:['55acc8','ffdc81','d79137','ffe1a0','704338','b23f32','brick']},
  Expert:{name:'Lantern Court',kind:'pagoda',palette:['733d72','ffa76e','452849','ffcc96','342448','ff5637','boards']},
  Master:{name:'Spore Hollow',kind:'spore',palette:['102f49','61c4af','123942','b5f6cd','35335d','b98aff','stone']},
  Insane:{name:'Orbital Station',kind:'orbit',palette:['090e30','607dcc','162253','e1f1ff','333c66','ffbf35','grate']},
  Nightmare:{name:'The Watchers',kind:'watcher',palette:['100d1b','a62a52','260c24','f1ced2','27172f','ff284e','stone']}
};

const themes=Object.values(mixedThemes);
export function themeForSeed(seed,difficulty){
  if(difficulty!==undefined)return mixedThemes[difficulty];
  let h=2166136261;
  for(const c of String(seed))h=Math.imul(h^c.codePointAt(0),16777619);
  return themes[((h^(h>>>16))>>>0)%themes.length];
}

export function mixedScenery(theme,solids,seed,detailed){
  const {kind,palette:[,haze,floor,deck,frame,accent]}=theme;
  const boxes=[],dark='252639',white='fff2da';
  let state=17;
  for(const c of String(seed))state=Math.imul(state^c.charCodeAt(0),16777619);
  const rnd=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const left=Math.min(...solids.map(p=>p.x-p.w/2)),right=Math.max(...solids.map(p=>p.x+p.w/2));
  const north=Math.min(...solids.map(p=>p.z-p.d/2)),south=Math.max(...solids.map(p=>p.z+p.d/2));
  const base=Math.min(...solids.map(p=>p.y))-9;
  let tag='basin';
  const box=(x,y,z,w,h,d,color,lit=false)=>boxes.push({x,y,z,w,h,d,color,lit,tag});
  const cx=(left+right)/2,cz=(north+south)/2;
  box(cx,base-2,cz,right-left+160,2,south-north+160,floor);
  for(let i=0;i<32;i++)box(left-15+rnd()*(right-left+30),base,south-rnd()*(south-north),1+rnd()*4,.025,.18,
    kind==='keep'?accent:haze,kind==='keep');

  // Anchor the broad pads without turning small precision targets into apparent full blocks.
  for(const p of solids){
    if(p.kind!=='platform'||p.w<1||p.d<1)continue;
    const y=p.y-(p.th||1),w=Math.min(2,p.w*.62),d=Math.min(2,p.d*.62);
    tag='support';
    if(p.w>=2||p.d>=2)box(p.x,base,p.z,w,y-base,d,frame);
    box(p.x,y-.22,p.z,p.w*.92,.22,p.d*.92,accent);
    if(p.t!=='cp'&&p.t!=='finish')continue;
    tag=p.t;
    const end=p.t==='finish',color=end?'ffcf42':'4bffff',z=p.z-p.d/2;
    for(const side of [-1,1]){
      const x=p.x+side*(p.w/2+.45);
      box(x,base,z,.42,p.y-base+(end?4:2),.42,frame);
      box(x,p.y+.2,z,.46,end?3.8:1.8,.46,color,true);
      box(x,p.y+(end?4:2),z,.68,.35,.68,white,true);
    }
    if(end){
      box(p.x,p.y+4.35,z,p.w+1.8,.22,.7,color,true);
      for(let i=0;i<12;i++)for(let j=0;j<2;j++)
        box(p.x+(i-5.5)*.5,p.y+4.57+j*.5,z,.5,.5,.45,(i+j)%2?dark:white);
    }
  }

  tag='landscape';
  function landmark(x,z,h){
    const y=base+h;
    if(kind==='blossom'){
      box(x,base,z,8,h,8,'65965a');box(x,y,z,1,4,1,frame);
      box(x,y+3,z,8,2,6,accent);box(x-1,y+5,z,5,2,5,'ffc4d2');
      box(x+3,y+2,z+1,3,2,3,'fa9abe');
    }else if(kind==='balloon'){
      const cloth=rnd()<.5?accent:'ffc136';
      box(x,y-4,z,2,1.5,2,frame);
      for(const s of [-1,1])box(x+s*.8,y-2.5,z,.14,2.5,.14,frame);
      box(x,y,z,4,2,4,cloth);box(x,y+2,z,7,2,7,white);
      box(x,y+4,z,7,3,7,cloth);box(x,y+7,z,4,1,4,cloth);
    }else if(kind==='mill'){
      box(x,base,z,4,h,4,deck);box(x,y,z,5,1,5,accent);box(x,y+1,z,3,1,3,accent);
      box(x,y-2,z-2.7,9.6,1,.4,white);
      box(x,y-2,z-2.7,1,9.6,.4,white);
      box(x,y-2,z-3,1.3,1.3,.5,frame);
    }else if(kind==='pagoda'){
      box(x,base,z,5,h,5,accent);
      for(let i=0;i<3;i++){
        box(x,y+i*2,z,10-i*2,.7,10-i*2,frame);
        box(x,y+i*2+.7,z,5-i*2,1.3,5-i*2,'ffd268',true);
      }
      box(x,y+6,z,.3,2,.3,accent);
    }else if(kind==='spore'){
      box(x,base,z,2,h,2,'598a92');box(x,y,z,8,.6,8,'71ffce',true);
      box(x,y+.6,z,9,2,9,accent);box(x,y+2.6,z,6,2,6,'7853c3');
      for(const s of [-1,1])box(x+s*2,y+1,z-4.5,1,1,.2,white,true);
    }else if(kind==='orbit'){
      box(x,y,z,3,3,3,deck);box(x,y+1,z,12,.4,.4,accent);
      for(const s of [-1,1])box(x+s*4.5,y-.6,z,4.5,4,.6,'4454bc');
      box(x,y+3,z,.25,2,.25,frame);box(x,y+5,z,.7,.7,.7,accent,true);
      box(x,y+.6,z-1.5,1.6,1.6,.4,'70e9ff',true);
    }else if(kind==='watcher'){
      box(x,base,z,3,h,3,frame);
      for(const s of [-1,1])box(x+s*2.6,y-4,z,1.5,7,2,frame);
      box(x,y,z,5,1.6,2,accent,true);box(x,y-.8,z,2.5,3.2,2.1,accent,true);
      box(x,y-.5,z,.7,2.6,2.3,'100b19');
    }else if(kind==='pine'||kind==='frost'||kind==='mesa'){
      const cap=kind==='pine'?'83bd54':kind==='mesa'?'e58350':'e1f9ff';
      box(x,base,z,10,h,10,frame);
      box(x,y-.55,z,10.5,.9,10.5,cap);
      if(kind==='pine'){
        box(x,y,z,.8,4,.8,frame);
        for(let i=0;i<3;i++)box(x,y+2+i*1.6,z,5-i*1.5,2,5-i*1.5,i===1?'328360':'185549');
      }else if(kind==='mesa'){
        box(x,y-3,z,10.2,.65,10.2,deck);
        box(x,y,z,6,3,6,'bb5e3d');box(x,y+3,z,6.2,.5,6.2,cap);
      }else for(let i=-1;i<=1;i++){
        const height=i===0?8:4;
        box(x+i*1.6,y,z,1.45,height,1.5,'6cbded');
        box(x+i*1.6,y+height,z,1,.8,1,accent,true);
      }
    }else if(kind==='port'){
      box(x,base,z,6,1.5,4,frame);
      box(x,base+1,z,.35,h,.35,dark);
      for(let i=0;i<4;i++)box(x+1.6-i*.4,base+2+i*h*.19,z,3.2-i*.8,h*.19,.3,i===1?accent:white);
      box(x+1,y,z,2,.8,.25,accent);
    }else if(kind==='ruins'){
      for(const s of [-1,1]){
        box(x+s*3,base,z,1.7,h,2,frame);
        box(x+s*3,y-1,z,2.5,.8,2.5,deck);
      }
      box(x,y,z,9,1,2,frame);box(x,y-2,z,.25,2,.25,dark);
      box(x,y-3,z,1,1,1,accent,true);
    }else{
      box(x,base,z,7,h,7,frame);box(x,y,z,7.4,.5,7.4,dark);
      if(kind==='keep'){
        for(let i=-1;i<=1;i++)box(x+2.6*i,y+.5,z,1.5,1.5,7,dark);
        box(x,y-5,z,7.1,.4,7.1,accent,true);
        box(x,y-9,z,7.12,.3,7.12,'ff602a',true);
      }else{
        box(x+1,y,z,3,2,3,dark);box(x,y+2,z,.18,4,.18,frame);
        box(x,y+6,z,.45,.45,.45,accent,true);
        for(let i=0;i<4;i++)box(x,y-1-i*1.7,z,7.1,.42,7.1,i===0?accent:'66e0e6',true);
      }
    }
  }
  // Classic uses fewer, more widely spaced silhouettes with an open horizon.
  const classic=Object.values(classicThemes).some(t=>t.kind===kind);
  // Follow the whole route, including runs longer than the Campaign backdrops.
  for(const side of [-1,1]){
    const edge=side<0?left:right;
    for(let z=north-5;z<south+10;z+=classic?24:18){
      const x=edge+side*(12+rnd()*6),h=8+Math.floor(rnd()*13);
      landmark(x,z,h);
      if(!classic)box(x+side*17,base,z,16,h+9,17,frame);
    }
  }
  for(let x=left-8;x<=right+10;x+=classic?16:13)landmark(x,north-18,12+rnd()*9);
  if(detailed){
    for(const side of [-1,1])for(let z=north-12;z<south+12;z+=classic?18:11)
      landmark((side<0?left:right)+side*(25+rnd()*10),z,20+rnd()*18);
  }
  return boxes;
}
