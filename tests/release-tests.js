import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {build,graph} from '../scripts/build-release.js';

const root=build();
const read=file=>readFileSync(new URL(file,root),'utf8');
const assets=JSON.parse(read('scripts/assets.json'));
for(const name of ['index.html','editor.html','launch.css','icon.svg','src/editor-model.js','src/mcc28-map.js','scripts/mixed-worker.js','src/mixed.js','src/remix.js','src/obstacle-courses.js']){
  assert.ok(assets.includes(name),name);
  assert.ok(read(name).length);
}
for(const name of ['multiplayer/server.js','multiplayer/rooms.js','multiplayer/dev.js','multiplayer/package.json','tests','docs','tools','parkour-lab.rar','neo-update.patch','src/dev-courses.js','src/technique-labs.js','src/view-motion.js']){
  assert.ok(!existsSync(new URL(name,root)),name);
}
for(const name of ['lobby.js','lobby.css','view.js','client.js','course.js','prediction.js','preview.js','protocol.js','remotes.js','simulation.js']){
  assert.ok(assets.includes('multiplayer/'+name),name);
}
assert.ok(!read('src/game-state.js').includes('dev-courses.js'));
for(const module of ['game','menus','input','results','world-renderer','render-loop','run-hud','ghost-race'])assert.ok(assets.includes('src/'+module+'.js'),module);
assert.ok(!assets.includes('scripts/boards.js'));
assert.ok(read('scripts/boards.js').length);
assert.ok(!assets.includes('scripts/verify-run.js'));
assert.ok(read('scripts/verify-run.js').length);
assert.ok(assets.includes('src/verified-run.js'));
assert.ok(assets.includes('src/ghost-link.js'));
// Exercise the phone handoff without sending anything or loading gameplay.
const mobile=read('mobile.html').split('<script type="module">')[1].split('</script>')[0];
const initMobile=new Function('document','navigator','location','matchMedia',mobile);
for(const suffix of ['?room=ABCDEF','?seed=pier&rank=Advanced','#ghost=1.example']){
  const location=new URL('https://example.org/game/mobile.html'+suffix);
  const elements={},doc={getElementById:id=>elements[id]??={},querySelector:()=>({}),addEventListener(){}};
  let shared,copied;
  const nav={share:({url})=>{shared=url},clipboard:{writeText:url=>{copied=url}}};
  initMobile(doc,nav,location,()=>({matches:true}));
  assert.equal(elements.clip.src,undefined);
  await elements.send.onclick();
  await elements.copy.onclick();
  assert.equal(shared,'https://example.org/game/'+suffix);
  assert.equal(copied,shared);
  assert.equal(new URL(elements.email.href).searchParams.get('body'),shared);
}
console.log('Release contents and mobile handoff passed');
const cold=graph(['index.html'],true);
assert.ok(!cold.has('src/ghost-link.js'));
for(const name of ['mobile.html','dockside.jpg','dockside.mp4','landing.html','landing/share.jpg','landing/trials.jpg','landing/remix.jpg','landing/campaign.jpg']){
  assert.ok(!cold.has(name));
  assert.ok(assets.includes(name));
}
assert.ok(![...cold.keys()].some(file=>file.startsWith('multiplayer/')));
console.log('Initial local bytes',Array.from(cold.values()).reduce((n,s)=>n+Buffer.byteLength(s),0));
for(const file of ['mcc28-map','mcc28','remix','mixed','patterns','obstacle-courses','obstacle-scenery']){
  assert.ok(!cold.has('src/'+file+'.js'),file+' loaded at startup');
}
const {server}=await import(new URL('scripts/serve.js',root));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
  const get=(file,headers)=>fetch('http://127.0.0.1:'+server.address().port+'/'+file,{headers});
  for(const name of ['multiplayer/server.js','multiplayer/rooms.js','multiplayer/package.json','scripts/assets.json','scripts/boards.js','scripts/verify-run.js','.parkour-scores.json.verified','package.json','tests/release-tests.js','.parkour-scores.json']){
    assert.equal((await get(name)).status,404,name);
  }
  for(const encoding of ['br','gzip','identity']){
    const reply=await get('src/mcc28-map.js',{'Accept-Encoding':encoding});
    assert.equal(reply.headers.get('content-encoding')||'identity',encoding);
    assert.equal(await reply.text(),read('src/mcc28-map.js'));
    const tag=reply.headers.get('etag');
    assert.ok(tag);
    assert.equal((await get('src/mcc28-map.js',{'If-None-Match':tag})).status,304);
  }
  const range=await get('dockside.mp4',{Range:'bytes=0-1'});
  assert.equal(range.status,206);
  assert.equal(range.headers.get('content-type'),'video/mp4');
  assert.equal((await range.arrayBuffer()).byteLength,2);
  assert.equal((await get('dockside.mp4',{Range:'bytes=99999999-'})).status,416);
  assert.equal((await get('dockside.jpg')).headers.get('content-type'),'image/jpeg');
  assert.equal((await get('scripts/clip.js')).status,404);
  for(const name of assets){
    const response=await get(name);
    assert.equal(response.status,200,name);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync(new URL(name,root)));
  }
  console.log('Deferred modes and release HTTP passed');
}finally{server.close()}

// Exercise the actual menu imports with a dismissed panel and a second visit.
const html=read('src/game-state.js')+'\n'+read('src/menus.js');
const section=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const init=section('let createBuilder,BUILD;','// Four new routes').replace(/import\('([^']+)'\)/g,(_,path)=>"import('"+new URL(path,new URL('src/',root)).href+"')");
const loader=section('const pendingModes=','function menu(');
const moduleCode=init+'\n'+loader+'\nexport {requestMode,pendingModes,trials,trialRun,practiceRows,generateRemix,compileMixed,themeForSeed,createBuilder,OBSTACLE_COURSES,obstacleThemes};';
const body='const ov={set innerHTML(v){this.firstElementChild={isConnected:true,querySelector:()=>({})}}},TABS=[["trials"],["remix"],["obstacles"]]; export {ov};\n'+moduleCode;
const modes=await import('data:text/javascript;base64,'+Buffer.from(body).toString('base64'));
for(const tab of ['trials','remix','obstacles']){
  let visits=0;
  const show=()=>visits++;
  assert.equal(modes.requestMode(tab,show),true);
  modes.ov.firstElementChild.isConnected=false;
  const first=modes.pendingModes.get(tab);
  assert.equal(modes.requestMode(tab,show),true);
  assert.equal(first,modes.pendingModes.get(tab));
  await first;
  assert.equal(visits,1);
  assert.equal(modes.requestMode(tab,show),false);
}
assert.ok(modes.trials.length&&modes.practiceRows.length&&modes.OBSTACLE_COURSES.length&&modes.obstacleThemes);
for(const name of ['trialRun','generateRemix','compileMixed','themeForSeed','createBuilder'])assert.equal(typeof modes[name],'function',name);
console.log('Mode imports, cancellation and reuse passed');
