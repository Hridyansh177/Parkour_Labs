import {portrait} from '../src/runner-designs.js';
import assert from 'node:assert/strict';
import {browserSource} from './browser-source.js';
import {runInNewContext} from 'node:vm';
import {items,available,choose,equipped,validCosmetics,makeTrail,trailLimit} from '../src/cosmetics.js';
import {createProgress,levelFloor,prestige} from '../src/progression.js';
import {catalog,initRewards} from '../src/rewards.js';
import {backup,restore} from '../src/launch.js';

const p={best:{},done:{},attempts:0,falls:0};
p.progress=createProgress(p);
initRewards(p,[],[],0,[]);
assert.ok(validCosmetics(p));
assert.deepEqual(restore(backup({pl_prog:p})).pl_prog,p);
assert.equal(new Set(items.map(i=>i.id)).size,items.length);
const trails=items.filter(i=>i.slot==='trail');
assert.deepEqual(trails.map(i=>i.level),[5,10,20,30,40,50,75,100]);
assert.equal(items.filter(i=>i.slot==='body').length,7);
for(const item of items){
 if(item.slot==='model'){
  assert.ok(choose(p,'model',item.id));
  assert.equal(equipped(restore(backup({pl_prog:p})).pl_prog,'model').id,item.id);
  assert.ok(choose(p,'model',''));continue;
 }
 assert.equal(available(p,item),false);
 assert.equal(choose(p,item.slot,item.id),false);
 if(item.badge)assert.ok(catalog.some(a=>a.id===item.badge));
}
for(const item of trails){
 p.progress.xp=levelFloor(item.level)-1;
 assert.equal(available(p,item),false);
 p.progress.xp++;
 assert.ok(choose(p,item.slot,item.id));
 assert.equal(equipped(p,'trail'),item);
}
assert.equal(choose(p,'body','stardust'),false);
assert.equal(choose(p,'trail','fake'),false);
assert.ok(prestige(p.progress));
assert.equal(equipped(p,'trail').id,'stardust');
assert.equal(choose(p,'body','prismatic'),false);
p.rewards.earned.push('perfect');
assert.equal(choose(p,'body','prismatic'),true);
const save={pl_prog:p,pl_set:{runnerColor:0,runnerTransparency:73,outfit:2}};
assert.deepEqual(restore(backup(save)),save);
for(const bad of [{body:'stardust'},{trail:'<script>'},{unknown:'dust'},[],null]){
 assert.throws(()=>restore(backup({pl_prog:{...p,cosmetics:bad}})));
}
assert.ok(choose(p,'body',''));
assert.ok(!equipped(p,'body'));
assert.equal(equipped(p,'trail').id,'stardust');
console.log('Cosmetic unlocks, prestige, slots and save round trip passed');

assert.ok(trailLimit<=16);
for(const item of trails){
 const path=makeTrail();
 const points=path.points,first=points[0];
 assert.equal(points.length,trailLimit);
 path.sample(0,0,0,0,item);
 for(let i=1;i<=500;i++)path.sample(i*50,i*.3,0,0,item);
 assert.equal(path.points,points);
 assert.equal(points[0],first);
 assert.ok(path.count>0&&path.count<=trailLimit);
 path.sample(25100,200,0,0,item);
 assert.equal(path.count,0,'no line across a warp');
 path.sample(25200,201,0,0,item);
 assert.ok(path.count);
 path.sample(27000,201,0,0,item);
 assert.equal(path.count,0,'stationary trails fade out');
 path.clear();
 assert.equal(path.count,0);
}
console.log('Bounded trail storage and warp resets passed');

const html=browserSource('world-renderer','menus','render-loop');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
let allocated=0,low=false;
const ctx={makeTrail,trailLimit,lowGraphics:()=>low,reducedMotion:{matches:false},geo:{},
 scene:{add(){allocated++}},THREE:{MeshBasicMaterial:class{},InstancedMesh:class{
  constructor(g,m,n){assert.equal(n,trailLimit);this.instanceMatrix={setUsage(){}}}
  setMatrixAt(i){assert.ok(i<trailLimit)}
  setColorAt(){this.instanceColor={}}
 },Color:class{setHex(){return this}},Matrix4:class{makeScale(){return this}setPosition(){return this}}}};
runInNewContext(part('function createTrailView()', 'const trailView='),ctx);
const view=ctx.createTrailView(),pos={x:0,y:0,z:0};
view.select(null);view.draw(0,pos,true);
low=true;view.select(trails[0]);view.draw(40,pos,true);
low=false;view.select(trails[0]);ctx.reducedMotion.matches=true;view.draw(80,pos,true);
ctx.reducedMotion.matches=false;view.draw(120,pos,false);
assert.equal(allocated,0);
for(let n=0;n<600;n++){pos.x=n*.2;view.draw(160+n*50,pos,true)}
assert.equal(allocated,1);
assert.ok(view.mesh.visible&&view.mesh.count>0);
view.clear();
assert.ok(!view.mesh.visible);
view.select(trails[7]);view.draw(40000,pos,true);pos.x++;view.draw(40060,pos,true);
assert.equal(allocated,1);
view.draw(40120,pos,false);
assert.ok(!view.mesh.visible);
assert.ok(html.includes("section==='cosmetics'"));
assert.ok(!part('function frame(now)',"addEventListener('pagehide'").includes('equipped('));
console.log('Trail rendering budget, disabled states and mesh reuse passed');

import {awardFinish} from '../src/rewards.js';
const beginner={best:{},done:{},falls:0,attempts:1};
beginner.progress=createProgress(beginner);
initRewards(beginner,[],[],0,[]);
const xp={before:1,amount:100};
beginner.progress.xp=100;
awardFinish(beginner,{mode:'campaign',clean:true},xp,[],[]);
assert.ok(xp.newLooks.includes('Dot')&&xp.newLooks.includes('Ring'));
const again={before:2,amount:10};
awardFinish(beginner,{mode:'campaign',clean:true},again,[],[]);
assert.deepEqual(again.newLooks,[]);
console.log('New cosmetic announcements only on the original unlock passed');

import {slots} from '../src/cosmetics.js';
const list={children:[],replaceChildren(){this.children=[]},append(el){this.children.push(el)},querySelector(){return {focus(){}}}};
const controls={slotPick:{value:'trail'},gearList:list,gearView:{},wear:{},turnRunner:{}};
let saves=0;
const sim={portrait,slots,items,choose,available,equipped,rewardCatalog:catalog,PR:beginner,S:{runnerColor:0,runnerTransparency:65},runner:{},
 styles:[['Ember',0xe8523b,0xffffff]],lowGraphics:()=>false,reducedMotion:{matches:false},
 findUI:id=>controls[id],applyOutfit(){},localStorage:{setItem(){saves++}},toast(){},
 ov:{querySelector:()=>({style:{}})},document:{createElement:()=>({dataset:{},setAttribute(){}})}};
runInNewContext(part('function wardrobe()', 'const styles=['),sim);
sim.bindWardrobe();
list.children[1].onclick();
assert.ok(controls.gearView.innerHTML.includes('Locked'));
controls.wear.onclick();
assert.equal(saves,0);
controls.slotPick.value='aim';controls.slotPick.onchange();
list.children[1].onclick();controls.wear.onclick();
assert.equal(beginner.cosmetics.aim,'dot');
assert.equal(saves,1);
sim.localStorage.setItem=()=>{throw Error('full')};
list.children[0].onclick();controls.wear.onclick();
assert.equal(beginner.cosmetics.aim,'dot');
for(const item of items)assert.ok(!/undefined|NaN/.test(sim.gearPreview(item.slot,item)));
sim.localStorage.setItem=()=>{saves++};
controls.slotPick.value='model';controls.slotPick.onchange();
for(const [i,id] of ['orbit','fox','classic',''].entries()){
 list.children[id?i+1:0].onclick();
 const icon={};
 controls.gearView.querySelector=()=>icon;
 controls.turnRunner.onclick();
 assert.ok(icon.outerHTML.includes('<polygon'));
 controls.wear.onclick();
 assert.equal(beginner.cosmetics?.model||'',id);
 assert.equal(beginner.cosmetics.aim,'dot');
}
console.log('Preview, lock, equip and storage rollback passed');
