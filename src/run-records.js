// Store references only. Course geometry and replay buffers never enter the profile.
export function notebook(profile){
 const data=profile.book;
 const list=(items,max)=>Array.isArray(items)?items.filter(x=>typeof x==='string'&&x.length<=400).slice(0,max):[];
 return profile.book={perfect:Number.isSafeInteger(data?.perfect)&&data.perfect>=0?data.perfect:0,stars:list(data?.stars,60),recent:list(data?.recent,12),
  week:data?.week===week()?week():null,times:Array.isArray(data?.times)?data.times.slice(0,3).map(t=>Number.isFinite(t)&&t>0?t:null):[]};
}
export const week=()=>Math.floor((Date.now()/86400000-4)/7);
export const weeklyCourses=main=>[0,1,2].map(i=>main[(week()+i)%main.length]);
export function recordCup(book,main,c,time){
 const leg=weeklyCourses(main).indexOf(c);
 if(leg<0)return;
 if(book.week!==week()){book.week=week();book.times=[]}
 book.times[leg]=Math.min(book.times[leg]||Infinity,time);
}
export function courseKey(c){
 let hash=2166136261;
 const layout=JSON.stringify(c.sections);
 for(let i=0;i<layout.length;i++)hash=Math.imul(hash^layout.charCodeAt(i),16777619);
 return c.id+'@'+(hash>>>0);
}
