// Parkour Warrior 28 v2.0.0. Keep the world in its original Java coordinates.
import {courseData} from './mcc28-map.js';
import {BoxWorld} from './box-world.js';
import {trialMotion} from './trials.js';
export {courseData};
const {markers,names,portals}=courseData;
const ends=['e','m','h'];
const levels=['Easy','Medium','Hard'];
const angles={0:-2,90:-1};
export function checkpoint(id,from){
  const [x,y,z,yaw]=markers[id];
  let turn=angles[yaw];
  // Before the first branch checkpoint, retry facing the path just attempted.
  if(from&&(String(id)==='101'||(id!=null&&Number(id)<100&&Number(id)%20===0))){
    const dx=from.x-x,dz=from.z-z;
    if(Math.abs(dx)>Math.max(3,Math.abs(dz))&&(dx<0||String(id)==='101'))turn=Math.sign(dx);
  }
  return {x,y,z,turn};
}
export const courses=Array.from({length:13},(_,i)=>({
  id:'mcc28-'+i,name:i<10?'Zone '+(1+Math.floor(i/2)):levels[i-10],theme:'quay',medals:[900,600,300]
}));
export const practiceRows=courses.map((course,leg)=>{
  const ending=leg>=10,bonus=leg%2===1;
  const ids=[1,2,3].map(i=>ending?'e'+i+ends[leg-10]:String(leg*10+(bonus?-10:10)+i)).filter(id=>names[id]);
  return {label:course.name+(ending?' ending':bonus?' · Bonus':' · Main'),ids};
});
function atMarker(p,id){
  const c=markers[id];
  return (p.x-c[0])**2+(p.y-c[1])**2+(p.z-c[2])**2<=36;
}
function inPortal(p,id){
  const q=portals[id];
  return Math.abs(p.x-q.x)<=q.w/2&&Math.abs(p.z-q.z)<=q.d/2&&p.y>=q.y&&p.y<q.y+q.h;
}
export function createPractice(id){
  const cp=String(id),leg=practiceRows.findIndex(row=>row.ids.includes(cp));
  if(leg<0)throw new RangeError('Unknown Trials challenge');
  const ids=practiceRows[leg].ids,next=ids[ids.indexOf(cp)+1];
  // The last main stage ends at a junction. Bonus routes and endings use portals.
  const target=next??(leg<10&&leg%2===0?leg*10+20:null);
  const portal=leg>=10?ends[leg-10]:(leg-1)*10;
  return {practice:true,cp,leg,next,phase:'practice',move(p){
    if(target!==null?atMarker(p,target):inPortal(p,portal))this.phase='done';
  }};
}
export function createRace(){
  const earned=new Set(),saved={};
  function award(key,medal){
    if(earned.has(key))return;
    earned.add(key);r.medals[medal]++;r.points+=medal||1;
  }
  function finish(mult){r.phase='done';r.score=r.points*mult;r.multiplier=mult}
  function enter(id,phase,leg){r.cp=String(id);r.phase=phase;r.leg=leg}
  function fork(i){enter(i,'fork',i/10)}
  const r={cp:'null',phase:'start',leg:0,remaining:900,points:0,medals:[0,0,0,0],
    // Prediction rollback must preserve already-paid bonuses and saved ending progress.
    snapshot(){
      const {cp,phase,leg,remaining,points,medals,score,multiplier}=r;
      return {cp,phase,leg,remaining,points,medals:[...medals],earned:[...earned],saved:{...saved},
        ...(phase==='done'?{score,multiplier}:{})};
    },
    restore(s){
      earned.clear();for(const key of s.earned)earned.add(key);
      for(const key of Object.keys(saved))delete saved[key];
      Object.assign(saved,s.saved);
      for(const key of ['cp','phase','leg','remaining','points','score','multiplier'])r[key]=s[key];
      r.medals=[...s.medals];
    },
    advance(dt){
      if(r.phase==='done')return;
      r.remaining=Math.max(0,r.remaining-dt);
      if(!r.remaining)finish(1);
    },
    leave(){
      if(r.phase==='bonus')fork((r.leg-1)*10);
      if(r.phase==='ending'){saved[r.leg]=r.cp;enter(101,'pick',8)}
    },
    // Like the datapack, checkpoint detection is a six-block sphere,
    // including airborne approaches. Only adjacent progress can pay out.
    move(p){
      const near=id=>atMarker(p,id),portal=id=>inPortal(p,id);
      const n=Number(r.cp),base=Math.floor(n/20)*20;
      if(r.phase==='start'){
        if(near(0))fork(0);
      }else if(r.phase==='fork'){
        if(near(n+1))enter(n+1,'bonus',r.leg+1);
        else if(near(n+11))enter(n+11,'main',r.leg);
      }else if(r.phase==='main'){
        const next=n===base+13?base+20:n+1;
        if(near(next)){
          award(n,0);
          if(next===100)enter(100,'approach',8);
          else if(next%20===0)fork(next);
          else enter(next,'main',r.leg);
        }else if(n===base+11&&near(base))fork(base);
      }else if(r.phase==='bonus'){
        if(n===base+3&&portal(base)){
          award(n,3);fork(base);return true;
        }
        if(n<base+3&&near(n+1)){award(n,n-base);enter(n+1,'bonus',r.leg)}
        else if(near(base))fork(base);
      }else if(r.phase==='approach'){
        if(near(101))enter(101,'pick',8);
      }else if(r.phase==='pick'){
        for(const [i,key] of ends.entries())if(near('e1'+key)){
          enter(saved[10+i]||'e1'+key,'ending',10+i);
          return r.cp!=='e1'+key;
        }
      }else if(r.phase==='ending'){
        const k=ends[r.leg-10],stage=Number(r.cp[1]);
        if(near(101))r.leave();
        else if(k!=='e'&&stage<3){
          if(near('e'+(stage+1)+k))r.cp='e'+(stage+1)+k;
        }else if(portal(k))finish([1.25,1.5,2][r.leg-10]);
      }
      return false;
    }
  };
  return r;
}

const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const states=courseData.keys.map((key,i)=>{
  const [name,s]=key.split('|');
  return {name,props:Object.fromEntries(s.split(',').map(p=>p.split('='))),shape:courseData.shapes[courseData.palette[i]]};
});
function unpack(data,put){
  for(let i=0;i<data.length;i+=8){
    let a=0,b=0;
    for(let j=0;j<4;j++){
      a=a*64+alpha.indexOf(data[i+j]);b=b*64+alpha.indexOf(data[i+4+j]);
    }
    put((a>>16)-180,((a>>8)&255)-64,((a&255)*256+(b>>16))-128,b&65535);
  }
}
const surfaces={slime_block:'slime',packed_ice:'ice',ice:'ice',blue_ice:'blue-ice',soul_sand:'soul',honey_block:'honey'};
function makeTile(key){
  return {key,world:null,solids:[],blocks:[],climbs:[],effects:[],honey:[]};
}
function addBlock(tile,x,y,z,id){
  const {name,props,shape}=states[id];
  const put=(a,b,c,d,e,f,solid=true)=>{
    const box={x:x+(a+d)/2,y:y+e,z:z+(c+f)/2,w:d-a,th:e-b,d:f-c,t:surfaces[name]||'n',name,id};
    if(solid)tile.solids.push(box);
    if(name!=='barrier')tile.blocks.push(box);
    if(name==='honey_block')tile.honey.push(box);
    return box;
  };
  if(name==='ladder'||name==='vine')tile.climbs.push({x:x+.5,y:y+1,z:z+.5,w:1,d:1,th:1,facing:props.facing?.[0].toUpperCase()});
  if(name==='water'||name==='cobweb'){
    const f=put(0,0,0,1,1,1,false);
    tile.effects.push({...f,type:name==='water'?'pool':'web'});
  }else if(name==='nether_portal'){
    if(props.axis==='x')put(0,0,.4,1,1,.6,false);
    else put(.4,0,0,.6,1,1,false);
  }else if(name==='bamboo'){
    const seed=BigInt(Math.imul(x,3129871))^(BigInt(z)*116129781n);
    const h=(seed*seed*42317861n+seed*11n)>>16n;
    const off=v=>.25+.5*Math.fround(Number(v&15n)/15);
    const u=off(h),v=off(h>>8n);
    put(u-3/32,0,v-3/32,u+3/32,1,v+3/32);
  }else if(shape.length){
    for(const b of shape)put(...b);
  }else if(/grass|roots|tulip|wheat|lilac|vine|torch|fire|seagrass/.test(name)){
    put(.1,0,.48,.9,.72,.52,false);put(.48,0,.1,.52,.72,.9,false);
  }else if(name==='rail'||name.endsWith('pressure_plate'))put(0,0,0,1,.04,1,false);
}

// Each 16x16 tile has an immutable collision index. Switching a template
// selects the same frame for physics and drawing without rebuilding either.
function composite(){
  return {
    tiles:[],
    query(bb){
      const out=[];
      for(const t of this.tiles)t.world.query(bb,out);
      return out;
    },
    columnPieces(x,z){
      const out=[];
      for(const t of this.tiles)out.push(...t.world.columnPieces(x,z));
      return out;
    },
    raycast(o,d,max){
      let best=null;
      for(const t of this.tiles){
        const hit=t.world.raycast(o,d,best?best.t:max);
        if(hit)best=hit;
      }
      return best;
    }
  };
}
// Visual cues share the collision frames. Cache outlines by phase, never add them to a tile.
const rhythmIds={'b1-2':'2','b3-1':'41','m3-2':'52','b4-2':'62','b5-1':'81','hb6-2':'e2h'};
const runsWest=id=>id==='2'||id==='41'||id==='62'||id==='81';
const wavePhase=(row,index)=>(row+index+10)%18;
const waveIndex=beat=>Math.floor(beat/3)%18;
const frameIndex=(f,beat)=>Math.floor((beat+f.phase)/f.period)%f.tiles.length;
function outlines(f,index){
  const current=f.tiles[index].blocks,next=f.tiles[(index+1)%f.tiles.length].blocks;
  const lines=[];
  function edges(from,to,type){
    if(f.id==='e2h'){
      // Vertical stripes mark the actual closing lanes, including the empty phase.
      for(const p of from)if(p.name!=='barrier')lines.push({x:p.x,y:p.y-.5,z:p.z,w:.16,h:.82,d:.16,type});
      return;
    }
    const key=(x,y,z)=>x+','+y+','+z;
    const cells=new Set(from.map(p=>key(p.x,p.y,p.z)));
    const other=new Set(to.map(p=>key(p.x,p.y,p.z)));
    for(const p of from){
      if(other.has(key(p.x,p.y,p.z))||cells.has(key(p.x,p.y+1,p.z)))continue;
      // Short dashes outline future pads. Continuous edges trace departing pads.
      const w=Math.max(.25,p.w),d=Math.max(.25,p.d),scale=type==='next'?.53:1;
      for(const sign of [-1,1]){
        if(!cells.has(key(p.x+sign,p.y,p.z)))lines.push({x:p.x+sign*(w/2-.04),y:p.y+.02,z:p.z,w:.07,h:.035,d:d*scale,type});
        if(!cells.has(key(p.x,p.y,p.z+sign)))lines.push({x:p.x,y:p.y+.02,z:p.z+sign*(d/2-.04),w:w*scale,h:.035,d:.07,type});
      }
    }
  }
  edges(current,next,'leaving');edges(next,current,'next');
  return lines;
}
function bridgeLines(index,count){
  const lines=[];
  for(let i=0;i<count;i++){
    const v=wavePhase(i,index);
    if(v>=14||v===4)lines.push({x:-8.5,y:1.025,z:764.5+i,w:v===4?1.2:2.94,h:.04,d:.12,type:v===4?'next':'leaving'});
  }
  return lines;
}
function bridgeSignal(beat,p,rows,cache){
  if(p.z>809)return null;
  const index=waveIndex(beat),row=Math.max(0,Math.min(rows.length-1,Math.floor(p.z)-764));
  const phase=wavePhase(row,index),solid=phase>=5;
  const ticks=(solid?18-phase:5-phase)*3-beat%3;
  const lines=cache[index]??=bridgeLines(index,rows.length);
  return {action:solid?'Drops':'Returns',period:solid?39:15,ticks,lines,key:'91/'+index};
}
function rhythm(dynamic,rows,id,p,beat,cache){
  if(id==='91')return bridgeSignal(beat,p,rows,cache);
  const across=runsWest(id);
  const distance=across?-p.x:p.z;
  for(const f of dynamic){
    if(f.id!==id||distance>f.end+.3)continue;
    const index=frameIndex(f,beat),ticks=f.period-(beat+f.phase)%f.period;
    const action=id==='e2h'?(f.tiles[index].blocks.length?'Opens':'Closes'):
      id==='62'?'Rotates':id==='52'?'Shifts':'Swaps';
    const lines=f.outlines[index]??=outlines(f,index);
    return {action,period:f.period,ticks,lines,key:f.tiles[index].key};
  }
  return null;
}
function animations(){
  return courseData.anim.map(([tag,frames],i)=>{
    const tiles=frames.map((data,j)=>{
      const tile=makeTile('anim'+i+'-'+j);
      unpack(data,(...args)=>addBlock(tile,...args));
      return tile;
    });
    const p=tiles[0].blocks[0];
    const period=tag==='b1-2'?41:tag.startsWith('m3')||tag==='b4-2'?34:21;
    const id=rhythmIds[tag.slice(0,4)]??rhythmIds[tag];
    const across=runsWest(id);
    const end=Math.max(...tiles.flatMap(t=>t.blocks.map(b=>across?-b.x+b.w/2:b.z+b.d/2)));
    return {tiles,period,x:p.x,z:p.z,phase:i*7,id,end,outlines:[]};
  });
}
export function createCourse(sharedTiles){
  const world=composite(),env={climbables:[]};
  const rt={world,env,devices:[],tick(){},prompt(){return null},interact(){return {ok:false}}};
  // Racers in one server round reuse decoded geometry. Keep each runner's
  // active collision window, frame indices and rhythm clock independent.
  const cache=new Map(),dynamic=sharedTiles?.get('animations')??animations(),rows=[],waveLines=[];
  sharedTiles?.set('animations',dynamic);
  // A small shared cache prevents rebuilding the same landing and spawn
  // indexes for every racer on repeated falls. No global or solo retention.
  const indexes=sharedTiles&&(sharedTiles.get('indexes')??new Map());
  sharedTiles?.set('indexes',indexes);
  function collisionIndex(t){
    if(!indexes)return BoxWorld.fromSolids(t.solids);
    const index=indexes.get(t.key)??BoxWorld.fromSolids(t.solids);
    indexes.delete(t.key);
    indexes.set(t.key,index);
    if(indexes.size>24)indexes.delete(indexes.keys().next().value);
    return index;
  }
  for(let z=764;z<=808;z++){
    const line=makeTile('wave'+z);
    for(let x=-10;x<=-8;x++)addBlock(line,x,0,z,courseData.keys.indexOf(x===-9?'polished_granite|':'granite|'));
    rows.push(line);
  }
  function tile(i,j){
    const key=i+','+j;
    if(!courseData.tiles[key])return null;
    if(!cache.has(key)){
      if(sharedTiles?.has(key)){
        const t={...sharedTiles.get(key)};
        cache.set(key,t);
        return t;
      }
      const t=makeTile(key);
      unpack(courseData.tiles[key],(x,y,z,id)=>{
        if(y===0&&x>=-10&&x<=-8&&z>=764&&z<=808)return;
        // Final Tower has paired vertical panels. The lower panel over each
        // previous landing caps jump height at 0.2. Keep every upper tread.
        if((x===-44||x===-42)&&z>=1015&&z<=1018&&y>=11&&y<=26&&states[id].name==='iron_trapdoor'){
          const corner=x===-44?(z<1017?0:1):(z<1017?3:2);
          if((y-11)%4===corner)return;
        }
        addBlock(t,x,y,z,id);
      });
      cache.set(key,t);
      sharedTiles?.set(key,{...t});
    }
    return cache.get(key);
  }
  let last='',nearby=[],visible=[],frames=[],motion;
  const map={rt,beat:0,detail:false,bridge:rows,draw:[],
  rhythm(id,p){return rhythm(dynamic,rows,String(id),p,map.beat,waveLines)},
  near(p){
    const radius=map.detail?4:2;
    const a=Math.floor(p.x/16),b=Math.floor(p.z/16),key=a+','+b+','+radius;
    let changed=key!==last;
    if(changed){
      last=key;nearby=[];visible=[];frames=[];
      for(let i=a-radius;i<=a+radius;i++)for(let j=b-radius;j<=b+radius;j++){
        const t=tile(i,j);if(!t)continue;
        visible.push(t);
        if(Math.abs(i-a)<=1&&Math.abs(j-b)<=1)nearby.push(t);
      }
      env.climbables=nearby.flatMap(t=>t.climbs);
      env.honey=nearby.flatMap(t=>t.honey);
      motion=trialMotion({effects:nearby.flatMap(t=>t.effects)},rt);
      for(const anim of dynamic)if(Math.abs(anim.x-a*16)<96&&Math.abs(anim.z-b*16)<96)frames.push({...anim,index:-1});
      if(Math.abs(a+1)<=4&&b>=43&&b<=54)frames.push({wave:true,index:-1});
    }
    for(const f of frames){
      const index=f.wave?waveIndex(map.beat):frameIndex(f,map.beat);
      if(f.index!==index){changed=true;f.index=index}
    }
    if(changed){
      const extra=[];
      for(const f of frames){
        if(f.wave){
          for(let i=0;i<rows.length;i++)if(wavePhase(i,f.index)>=5)extra.push(rows[i]);
        }else extra.push(f.tiles[f.index]);
      }
      // Keep collision local even at the moving bridge. Distant scenery
      // never needs a BoxWorld, and old indexes can be reclaimed.
      const next=nearby.concat(extra.filter(t=>{
        const first=t.blocks[0];
        return first&&Math.abs(first.x-a*16)<52&&Math.abs(first.z-b*16)<48;
      }));
      for(const t of world.tiles)if(!next.includes(t)&&cache.has(t.key))t.world=null;
      for(const t of next)t.world??=collisionIndex(t);
      world.tiles=next;map.draw=visible.concat(extra);
      if(map.onDraw)map.onDraw(map.draw);
    }
  },motion:{step(s,input,n){
    return motion.step(s,input,n);
  }}};
  return map;
}
