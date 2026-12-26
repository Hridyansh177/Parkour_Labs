import {items, equipped} from './cosmetics.js';
import {catalog} from './rewards.js';
import {maxPrestige, levelInfo, validProgress} from './progression.js';
import {portrait} from './runner-designs.js';

const cosmetics = new Map(items.map(item=>[item.id,item]));
const awards = new Map(catalog.map(item=>[item.id,item]));
const looks = ['model','body','trail','aura','pose'];
const colors = [0xe8523b,0x239b98,0xd88924,0x8854d9,0xd34283];
const bounded = (n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max?n:min;

// This is a display preference. It never proves an unlock or grants XP.
// Only catalog keys and bounded integers may cross the room boundary.
export function safeIdentity(raw) {
  const clean = {
    level:bounded(raw?.level,1,100), prestige:bounded(raw?.prestige,0,maxPrestige),
    color:bounded(raw?.color ?? colors[0],0,0xffffff),
    title:awards.get(raw?.title)?.title ? raw.title : '', badges:[]
  };
  for (const slot of looks) clean[slot] = cosmetics.get(raw?.[slot])?.slot===slot ? raw[slot] : '';
  if (Array.isArray(raw?.badges)) {
    for (const id of raw.badges.slice(0,3)) {
      if (awards.has(id) && !clean.badges.includes(id)) clean.badges.push(id);
    }
  }
  return clean;
}

export function readIdentity() {
  try {
    const p=JSON.parse(localStorage.getItem('pl_prog')||'{}');
    const settings=JSON.parse(localStorage.getItem('pl_set')||'{}');
    if(!validProgress(p.progress))return safeIdentity();
    const {level,prestige}=levelInfo(p.progress);
    const r=p.rewards;
    const raw={level,prestige,color:settings.runnerColor??colors[settings.outfit],
      title:r?.earned.includes(r.title)?r.title:'',
      badges:r?.showcase?.filter(id=>r.earned.includes(id))};
    for(const slot of looks)raw[slot]=equipped(p,slot)?.id;
    return safeIdentity(raw);
  } catch { return safeIdentity(); }
}

export function identityDetails(raw) {
  const look=safeIdentity(raw);
  return {
    rank:(look.prestige?'P'+look.prestige+' · ':'')+'Lv. '+look.level,
    title:awards.get(look.title)?.title||'',
    badges:look.badges.map(id=>awards.get(id).name)
  };
}

export function identityPortrait(raw, victory=false) {
  const look=safeIdentity(raw);
  return '<svg class="mpPortrait" viewBox="0 0 64 80" aria-hidden="true">'+
    portrait(look.model||'courier',look.color,cosmetics.get(look.body)?.colors,false,victory?look.pose:'')+'</svg>';
}
