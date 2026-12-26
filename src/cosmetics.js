import {levelInfo} from './progression.js';

export const slots={model:'Runner',body:'Color palette',trail:'Trail',aura:'Aura',pose:'Victory pose',kit:'Sleeve & wool',aim:'Crosshair',finish:'Celebration',frame:'Medal frame'};
export const items=[];
function add(slot,id,name,gate,colors,motion){
 items.push({slot,id,name,colors,motion,...(typeof gate==='number'?{level:gate}:{badge:gate})});
}
// Courier is the default. Every silhouette is usable at level one.
add('model','orbit','Orbit',1);
add('model','fox','Fox',1);
add('model','classic','Classic',1);
// Runner colors are applied to the existing torso, head, limbs and back mark.
add('body','frost','Frost',3,[0x449ed9,0xddffff,0x8aeafa,0xffffff]);
add('body','ember','Ember',8,[0xb53126,0xffb049,0xf86428,0xfff3af]);
add('body','amethyst','Amethyst',15,[0x6940b5,0xe6b4ff,0xb582f3,0xfce2ff]);
add('body','void','Void','terror',[0x251e42,0x9167ee,0x5234aa,0xbffaff]);
add('body','solar','Solar','goldRoutes',[0xffb327,0xfff2bc,0xdd6922,0xfffada]);
add('body','aurora','Aurora','collector',[0x176c8b,0x99ffd4,0x37dcb4,0xeeceff]);
add('body','prismatic','Prismatic','perfect',[0x41dfd4,0xffdb63,0xc182ff,0xffffff,0xff7fa4,0x66aaff]);

// Life (ms), vertical drift, lateral spread and initial cube size.
add('trail','dust','Dust',5,[0xd5b082,0xfce6bd],[350,.09,.10,.075]);
add('trail','snow','Snow',10,[0xffffff,0xa4ddff],[550,-.18,.18,.066]);
add('trail','sparks','Sparks',20,[0xff9239,0xffed76],[300,.46,.20,.065]);
add('trail','cherry','Cherry Blossom',30,[0xff92bc,0xffdbeb],[600,-.12,.23,.085]);
add('trail','ender','Ender',40,[0x8c5dea,0xf688ff],[480,.37,.21,.088]);
add('trail','flame','Flame',50,[0xff5529,0xff9324,0xffde51],[395,.53,.10,.12]);
add('trail','cosmic','Cosmic',75,[0x689dff,0xf29aff,0x76fff4],[600,.24,.25,.09]);
add('trail','stardust','Stardust',100,[0xffc83d,0xfff4c1,0xffffff],[640,.42,.27,.105]);

add('aura','fireflies','Fireflies','regular',[0x97f6b0,0xffda60]);
add('aura','satellites','Satellites','seeds10',[0x7fdfff,0xcbb2ff]);
add('aura','crown','Crown lights','allGold',[0xffcd3b,0xfff1c6]);
add('pose','pump','Fist pump','first');
add('pose','salute','Salute','fiveClean');
add('pose','triumph','Both hands up','ending');

add('kit','moss','Moss & mint',4,[0x386a4a,0xa2fbd5]);
add('kit','cobalt','Cobalt & ice','bridge',[0x345cca,0xaff2ff]);
add('kit','rose','Rose & plum','architect',[0x9e3c71,0xffb8d2]);
add('kit','onyx','Onyx & gold','bridgeGod',[0x38364a,0xffd268]);
add('aim','dot','Dot',2);
add('aim','ring','Ring','clean');
add('aim','split','Split cross','expert');
add('finish','confetti','Confetti',6);
add('finish','comet','Comets','gold10');
add('finish','bloom','Starburst','summit');
add('frame','bronze','Bronze',5);
add('frame','jade','Jade','campaign');
add('frame','royal','Royal','unbreakable');

const byId=new Map(items.map(i=>[i.id,i]));
export function available(p,item){
 if(!item)return false;
 return item.badge?!!p.rewards?.earned.includes(item.badge):
  !!p.progress&&(p.progress.prestige>0||levelInfo(p.progress).level>=item.level);
}
export function equipped(p,slot){
 const item=byId.get(p.cosmetics?.[slot]);
 return item?.slot===slot&&available(p,item)?item:null;
}
export function choose(p,slot,id){
 if(!Object.hasOwn(slots,slot))return false;
 const item=byId.get(id);
 if(id!==''&&(item?.slot!==slot||!available(p,item)))return false;
 const next={...p.cosmetics};
 if(id)next[slot]=id;else delete next[slot];
 p.cosmetics=next;return true;
}
export function validCosmetics(p){
 const c=p.cosmetics;
 return c===undefined||!!c&&typeof c==='object'&&!Array.isArray(c)&&
  Object.keys(c).every(slot=>Object.hasOwn(slots,slot)&&!!equipped(p,slot));
}

export const trailLimit=16;
// Shared aura sampler. Callers supply their existing cube batch and own all rendering.
export function drawAura(item,ms,p,height,put){
 const crown=item.id==='crown',orbit=item.id==='satellites';
 const r=crown?.29:orbit?.57:.47;
 for(let i=0;i<6;i++){
  const angle=ms*(orbit?.002:.001)+i*Math.PI/3;
  const y=crown?height+.1+.03*Math.cos(i*Math.PI):
   height*(.55+(orbit?.23*Math.sin(angle):.34*Math.cos(angle*2+.001*ms)));
  put(p.x+r*Math.cos(angle),p.y+y,p.z+r*Math.sin(angle),crown?.075:.054,item.colors[i%2]);
 }
}
export function makeTrail(){
 const points=Array.from({length:trailLimit},()=>({born:-Infinity,x:0,y:0,z:0,color:0}));
 let next=0,last=-Infinity,px=0,py=0,pz=0;
 return {points,count:0,
  clear(){
   for(const point of points)point.born=-Infinity;
   this.count=next=0;last=-Infinity;
  },
  sample(now,x,y,z,item){
   const [life,,spread]=item.motion;
   const dist=(x-px)**2+(y-py)**2+(z-pz)**2;
   if(last===-Infinity||dist>9||now-last>life){
    this.clear();px=x;py=y;pz=z;last=now;return;
   }
   if(now-last>=40&&dist>=.04){
    const p=points[next];
    p.born=now;p.x=px+spread*Math.sin(next*2.4);p.y=py+.22;p.z=pz+spread*Math.cos(next*2.4);
    p.color=item.colors[next%item.colors.length];
    next=(next+1)%trailLimit;px=x;py=y;pz=z;last=now;
   }
   this.count=0;
   for(const point of points)if(now-point.born<life)this.count++;
  }
 };
}
