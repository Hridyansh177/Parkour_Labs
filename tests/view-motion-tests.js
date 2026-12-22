import assert from 'node:assert/strict';
import {createViewMotion} from '../src/view-motion.js';

const run=Object.freeze({ground:true,pose:'stand',sprint:true,vy:0});
const air={...run,ground:false,vy:.32};
const settings={shake:true,fovk:true};
const view=createViewMotion();
const frame=(dt,state=run,speed=5.6,prefs=settings,reduce=false)=>view.step(dt,state,speed,prefs,reduce);
frame(.016,run,0);
assert.equal(view.zoom,0);
frame(.016);
assert.ok(view.zoom>0&&view.zoom<2);
for(let i=0;i<60;i++)frame(1/60);
assert.ok(view.zoom>4&&view.zoom<=6);
const fast=view.zoom;
frame(.016,air,7);
assert.ok(view.zoom>=fast&&view.zoom<=6);
frame(.016,{...run,sprint:false});
assert.ok(view.zoom>0&&view.zoom<fast);
frame(.016,run,5,{...settings,fovk:false});
assert.equal(view.zoom,0);
view.reset();
frame(.05,air);
assert.ok(view.lift>0);
frame(.15,{...air,vy:-.6});
assert.ok(view.lift<0);
function impact(speed,bounce=false){
  view.reset();view.land(speed,bounce);frame(.055,run,0);
  return view.dip;
}
const soft=impact(-.32),heavy=impact(-1);
assert.ok(soft>0&&soft<heavy&&heavy<=.1);
assert.ok(impact(-1,true)<heavy);
frame(.4);
assert.equal(view.dip,0);
impact(-1);frame(.01,run,5,{...settings,shake:false});
assert.equal(view.dip,0);
impact(-1);frame(.01,air,6,settings,true);
assert.deepEqual([view.zoom,view.dip,view.lift,view.stride],[0,0,0,0]);
frame(.016,{...run,pose:'swim'});
assert.equal(view.eye,.4);
view.reset();
assert.deepEqual([view.eye,view.zoom,view.dip,view.stride],[1.62,0,0,0]);
function sample(hz){
  view.reset();view.land(-.8,false);
  for(let i=0;i<hz/10;i++)frame(1/hz);
  return [view.zoom,view.dip,view.stride,view.phase];
}
const low=sample(30),high=sample(120);
assert.ok(low.every((v,i)=>Math.abs(v-high[i])<1e-8));
console.log('View motion checks passed');
