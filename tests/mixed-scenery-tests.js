import assert from 'node:assert/strict';
import {remixScenery} from '../src/remix-menu.js';
import {introCourse} from '../src/intro-course.js';
import {browserSource} from './browser-source.js';
import {runInNewContext} from 'node:vm';
import {obstacleLayout} from '../src/mixed.js';
import {RANKS} from '../src/remix.js';
import {classicThemes,mixedThemes,mixedScenery} from '../src/mixed-scenery.js';
import {themeForSeed} from '../src/mixed-scenery.js';

const picks=Array.from({length:128},(_,i)=>themeForSeed(String(i)));
assert.deepEqual(new Set(picks),new Set(Object.values(mixedThemes)));
assert.equal(themeForSeed(31),picks[31]);
assert.equal(themeForSeed('parkour-lab'),themeForSeed('parkour-lab'));
assert.ok(new Set(picks.slice(0,10)).size>=4);

const blocks=[
  {kind:'platform',t:'start',x:0,y:0,z:0,w:6,d:6},
  {kind:'platform',t:'cp',x:15,y:3,z:-84,w:4,d:4},
  {kind:'platform',t:'finish',x:-8,y:9,z:-182,w:5,d:5}
];
const before=JSON.stringify(blocks);
assert.equal(new Set(RANKS.map(rank=>mixedThemes[rank].name)).size,7);
for(const difficulty of RANKS){
  const theme=mixedThemes[difficulty];
  for(const seed of ['31','32','parkour-lab'])assert.equal(themeForSeed(seed,difficulty),theme);
  const make=(seed,detail=false)=>mixedScenery(theme,blocks,seed,detail);
  const scene=make('31'),full=make('31',true);
  assert.deepEqual(scene,make('31'));
  assert.notDeepEqual(scene,make('32'));
  assert.ok(scene.length<400&&full.length>scene.length&&full.length<1100);
  assert.ok(scene.some(b=>b.tag==='finish'&&b.lit));
  for(const b of full){
    assert.ok([b.x,b.y,b.z,b.w,b.h,b.d].every(Number.isFinite));
    assert.ok(b.w>0&&b.h>0&&b.d>0);
    assert.match(b.color,/^[a-f0-9]{6}$/i);
    if(b.tag==='landscape')assert.ok(b.x+b.w/2<-11||b.x-b.w/2>17||b.z+b.d/2<-185||b.z-b.d/2>3);
  }
}
assert.equal(JSON.stringify(blocks),before);
console.log('7 Mixed landscapes passed at both detail levels');

// Exercise the menu and course metadata without Three.js or a generator search.
const html=browserSource('world-renderer','menus');
const section=(a,b)=>html.slice(html.indexOf('function '+a+'('),html.indexOf('function '+b+'('));
const ui={introCourse,remixScenery,classicThemes,themeForSeed,mixedScenery,REMIX:[],trials:[],MAIN:[],start(){},generateRemix:()=>({course:{}})};
runInNewContext(section('landscapeFor','tileTexture')+section('remixPlay','remixMenu'),ui);
for(const difficulty of RANKS){
  ui.RX={style:'classic',difficulty,seed:'31',mods:{}};
  ui.remixPlay(false);
  const course=ui.REMIX[0],theme=classicThemes[difficulty];
  for(const other of Object.values(mixedThemes)){
    assert.notEqual(theme.name,other.name);
    assert.notEqual(theme.kind,other.kind);
    assert.notDeepEqual(theme.palette,other.palette);
  }
  for(const detailed of [false,true]){
    const make=seed=>mixedScenery(theme,blocks,seed,detailed);
    const scene=make('31'),landmarks=scene.filter(b=>b.tag==='landscape');
    assert.deepEqual(scene,make('31'));
    assert.notDeepEqual(landmarks,make('32').filter(b=>b.tag==='landscape'));
    assert.ok(scene.length<=mixedScenery(mixedThemes[difficulty],blocks,'31',detailed).length,difficulty);
    assert.ok(landmarks.length>0);
    for(const b of landmarks){
      assert.ok([b.x,b.y,b.z,b.w,b.h,b.d].every(Number.isFinite));
      assert.ok(b.w>0&&b.h>0&&b.d>0);
      assert.match(b.color,/^[a-f0-9]{6}$/i);
      assert.ok(b.x+b.w/2<-11||b.x-b.w/2>17||b.z+b.d/2<-185||b.z-b.d/2>3);
    }
  }
  assert.equal(ui.landscapeFor(course),theme.palette);
  assert.ok(!course.remix.mixed&&!course.remix.fullRun);
  const preview=ui.remixPreview('31',difficulty,false);
  assert.ok(preview.includes(theme.name)&&preview.includes('CLASSIC')&&preview.includes('<svg'));
  ui.obstacleLayout=obstacleLayout;
  const mixed=ui.remixPreview('31',difficulty,true);
  assert.ok(mixed.includes(mixedThemes[difficulty].name)&&mixed.includes('MIXED')&&!mixed.includes('undefined'));
  delete ui.obstacleLayout;
}
assert.equal(new Set(Object.values(classicThemes).map(t=>t.kind)).size,7);
assert.equal(JSON.stringify(blocks),before);
console.log('7 Classic themes and previews passed');
