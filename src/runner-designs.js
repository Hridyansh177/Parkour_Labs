import {courier} from './runner-courier.js';
import {fox} from './runner-fox.js';
import {orbit} from './runner-orbit.js';

function classic(box,torso,head,legs,arms){
 box(torso,0,.325,0,.46,.64,.29,'body');
 box(head,0,.235,0,.452,.452,.452,'helmet');
 for(let i=0;i<2;i++){
  box(legs[i],0,-.34,0,.212,.68,.25,i?'right':'pants');
  box(arms[i],0,-.22,0,.18,.60,.235,i?'helmet':'left');
 }
 for(let i=0;i<3;i++)box(torso,(1-i)*.082,.28+i*.035,.151,.061,.07+i*.07,.01,'bright');
}

// Both the animated rig and the menu portrait read the same box definitions.
const models=new Map();
for(const [id,build] of Object.entries({courier,orbit,fox,classic})){
 const parts=[];
 build((bone,x,y,z,w,h,d,tint)=>parts.push({bone,x,y,z,w,h,d,tint}),0,1,[2,3],[4,5]);
 models.set(id,parts);
}
export const runnerParts=id=>models.get(id)||models.get('courier');
export const runnerCapacity=Math.max(...Array.from(models.values(),p=>p.length))+1;
export const anchors=[[0,0,0],[0,.885,0],[-.117,0,0],[.117,0,0],[-.333,.56,0],[.333,.56,0]];

function mix(a,b,t){
 let out=0;
 for(const shift of [0,8,16])out|=Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;
 return out;
}
export function runnerColors(id,base,p){
 id=id??'courier';
 const body=p?.[0]??base,classic=id==='classic';
 const light=p?.[1]??mix(body,0xfff5e3,.53),bright=p?.[3]??0xfff6d9;
 const accent=p?.[2]??({orbit:0x69ecff,fox:0xffca50,courier:0xffcb38}[id]??0xffcb38);
 const shade=mix(body,0x142039,.62);
 return {body,light,bright,accent,shade,ink:mix(body,0x0c1425,.88),helmet:p?.[1]??body,pants:p?.[2]??body,
  left:p?.[4]??p?.[2]??(classic?body:light),right:p?.[5]??p?.[2]??(classic?body:light)};
}
const hex=n=>'#'+n.toString(16).padStart(6,'0');

// Orthographic portrait. Only built when a menu selection changes.
export function portrait(id,base,p,back=false,pose=''){
 const colors=runnerColors(id,base,p),sign=back?1:-1;
 const boxes=runnerParts(id).map(({bone,x,y,z,w,h,d,tint})=>{
  const [dx,dy,dz]=anchors[bone];
  if(bone===5||bone===4&&pose==='triumph'){
   if(pose==='pump'||pose==='triumph'){y=-y;z-=.055}
   if(pose==='salute'){[y,z,h,d]=[-z+.1,y-.12,d,h]}
  }
  const cx=sign*(x+dx),cy=y+dy-(bone===1 ? .235 : 0),cz=sign*(z+dz);
  return {x:cx-w/2,y:cy-h/2,z:cz-d/2,w,h,d,color:colors[tint],depth:cx*.42+cy*.18+cz};
 });
 const point=(x,y,z)=>(32+36*(x*.916-z*.4)).toFixed(2)+','+(53-36*(y*.984-x*.072-z*.165)).toFixed(2);
 const face=(points,c)=>'<polygon fill="'+hex(c)+'" points="'+points.join(' ')+'"/>';
 return boxes.sort((a,b)=>a.depth-b.depth).map(({x,y,z,w,h,d,color})=>{
  const X=x+w,Y=y+h,Z=z+d,corner=point(X,Y,Z);
  return face([point(x,y,Z),point(X,y,Z),corner,point(x,Y,Z)],color)+
   face([point(X,y,Z),point(X,y,z),point(X,Y,z),corner],mix(color,0x09132a,.32))+
   face([point(x,Y,z),point(X,Y,z),corner,point(x,Y,Z)],mix(color,0xffffff,.24));
 }).join('');
}
