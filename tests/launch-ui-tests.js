import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const page=readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const item of ['dailyRun','copyRoute','profileBook','downloadSave','importSave','showBoard','recordRun(PR','readRoute(location.search)','icon.svg','launch.css']){
 assert.ok(page.includes(item),item);
}
const frame=page.slice(page.indexOf('function frame(now)'),page.indexOf("document.addEventListener('visibilitychange'"));
for(const item of ['fetch(','localStorage','recordRun(','routeQuery(','JSON.stringify'])assert.ok(!frame.includes(item),item);
for(const item of ['function watchReplay','function practicePoint','function tutorial','function videoSettings','function quickRetry','landingMarker','requestFullscreen','fpsMeter','setBridgeAssist','applyOutfit'])assert.ok(page.includes(item),item);
assert.ok(page.indexOf('if(G.manual)return')<page.indexOf('const ghostResult=saveGhost()')&&page.includes('if(G.manual)return'));
// Exercise the actual playback branch without a WebGL renderer.
const pose={position:{set(x,y,z){Object.assign(this,{x,y,z})}},material:{},scale:{},rotation:{},instanceMatrix:{}};
const playback=new Function('ghostBody','ghostPart','replay','viewer','ghostStride','TICK',
 page.slice(page.indexOf('function ghostFrame('),page.indexOf('function respawn('))+';ghostFrame(false,0,null)');
const replay={frames:[0,0,0,0,1.8, 1,0,0,0,1.8, 80,0,0,0,-1.8]};
playback(pose,()=>{},replay,{time:.025},5,.05);
assert.equal(pose.position.x,.5);
playback(pose,()=>{},replay,{time:.075},5,.05);
assert.equal(pose.position.x,1,'never interpolate across respawns');
playback(pose,()=>{},replay,{time:.1},5,.05);
assert.equal(pose.position.x,80,'show final recorded position');
assert.ok(page.includes('data-celebrate'),'PB only celebration');
const practice=new Function('G','PS','UI','toast','B','kn','builder','replay','ghostKey',
 page.slice(page.indexOf('function practicePoint()'),page.indexOf('function practiceDone()'))+';practicePoint();return {replay,ghostKey}');
const g={},hud={split:{}},state={ground:true,on:{kind:'platform'},x:2,y:4,z:6};
const saved=practice(g,state,hud,()=>{},{},String,null,{},'course');
assert.equal(g.manual.z,6);
assert.equal(saved.ghostKey,'');
assert.equal(saved.replay,null);
assert.match(hud.split.textContent,/Unranked/);
console.log('Launch UI and gameplay loop checks passed');
