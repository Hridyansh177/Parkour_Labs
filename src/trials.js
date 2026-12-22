import {tick,sweep,PROFILE,movementInput,sprintInput,bodyBox,noCollision} from './physics.js';
import {trapdoorBoxes} from './mechanics.js';
import {buildCourse,normalizeCourse} from './course-builder.js';

// Coordinates are relative to the
// previous landing: lateral offset, forward edge gap, rise, width, depth.
const pad=(x,g=2,y=0,w=2,d=2,feature='')=>({x,g,y,w,d,feature});
const ring=(x,w=2)=>pad(x,1.5,0,w,2,'ring');
const rail=(x,side)=>pad(x,1.5,0,1,3,side);
const rung=(x,h=3,w=2)=>pad(x,2,h,w,2,'ladder');
const ice=(x,d=4,w=2)=>pad(x,1.5,0,w,d,'ice');
const drop=(x,h=5,w=3)=>pad(x,2,-h,w,w,'slime');
const pin=(x,g=2,y=0)=>pad(x,g,y,1,1);
// gap is measured from the block cell. Posts and rims have less usable top.
const narrow=(feature,x,g=1.5,d=1,y=0)=>pad(x,g,y,1,d,feature);
const widths={bars:2,pane:2,fence:4,wall:8,head:8,pot:6,bamboo:3,stairs:16,carpet:16,lantern:6};
// Keep the first stair above Y=1. At that boundary a 0.6 step can
// round just below the tread and clip the player's feet into the riser.
const steps=(x,rise=0)=>[narrow('carpet',x,1.5,1,rise),narrow('stairs',0,0,1,1),pad(0,0,0,2,2)];

// VERIFY the coordinate hash and float rounding against a 1.18.1 client.
// Mth.getSeed(x, 0, z) and BlockBehaviour's XZ offset. Sample the
// world cell after rotating the branch. All stalk segments share the offset.
function offsetBamboo(p){
  p.cellX=p.x;p.cellZ=p.z;
  const seed=BigInt(Math.imul(Math.floor(p.x),3129871))^(BigInt(Math.floor(p.z))*116129781n);
  const hash=BigInt.asIntN(64,seed*seed*42317861n+seed*11n)>>16n;
  const offset=n=>(Math.fround(Number(n&15n)/15)-.5)*.5;
  p.x+=offset(hash);p.z+=offset(hash>>8n);
}
function precisionBoxes(p,kind){
  const piece=(w,d,th,y=p.y,run)=>({...p,w,d,th,y,precision:kind,run});
  // The lower slab and the uphill half-step meet at the same height.
  if(kind==='stairs')return [piece(1,1,.5,p.y-.5,'lower'),
    {...piece(1,.5,.5,p.y,'upper'),z:p.z-.25}];
  if(kind==='carpet')return [piece(1,1,1,p.y,'support'),piece(1,1,1/16,p.y+1/16,'rug')];
  if(kind==='lantern')return [piece(6/16,6/16,7/16,p.y-2/16,'body'),piece(4/16,4/16,2/16,p.y,'cap')];
  if(kind==='head'||kind==='pot'||kind==='bamboo'){
    const w=widths[kind]/16;
    return [piece(w,w,kind==='bamboo'?1:w)];
  }
  if(kind.endsWith('Iron')){
    const half=kind==='bottomIron'?'bottom':'top';
    const boxes=trapdoorBoxes({...p,half,hinge:'W',th:3/16,y:p.y-(half==='bottom'?13/16:0)});
    return [{...(kind==='openIron'?boxes.open:boxes.closed),precision:kind}];
  }
  // Java 1.18.1 collision shapes in sixteenths. Fence and wall collision
  // extends half a block above the visible post. A line ends at its end posts.
  const w=widths[kind]/16,high=kind==='wall'||kind==='fence',h=high?1.5:1,y=p.y+h-1;
  if(p.d===1)return [piece(w,w,h,y)];
  if(kind!=='wall')return [piece(w,p.d-1+w,h,y,'span')];
  // A straight low wall has two posts and a narrower, uninterrupted arm.
  return [piece(6/16,p.d-1-w,h,y,'span'),...[-1,1].map(s=>({
    ...piece(w,w,h,y,'post'),z:p.z+s*(p.d-1)/2
  }))];
}
const side=(x,y=0)=>pad(x,0,y,1.5,1.5,'cross');
const stage=(name,hint,...line)=>({name,hint,line});
// Wide run-ups leave space to aim. Barriers flank the single-block passage.
const passage=(feature,x=0)=>pad(x,1.5,0,3,feature==='crawl'?10:7,feature);
const extension=x=>pad(x,2,4,1,2,'extension');
const field=(type,x=0)=>({
  soul:pad(x,1.5,0,3,3,type),web:pad(x,1.5,0,4,5,type),
  pool:pad(x,1,0,3,8,type),scaffold:pad(x,1,3,2,2,type),
  pulse:pad(x,1.5,0,2,2,type),delayed:pad(x,1.5,0,2,2,type),hatch:pad(x,1.5,0,1,1,type)
})[type];
const bridge=()=>pad(0,2,0,1,1,'bridge');
function leg(name,theme,...stages){
  let x=0,y=0,z=0,depth=6;
  const platforms=[],statics=[],volumes=[],decor=[],precision={},effects={},fixtures=[];
  const wall=(x,y,z,width,height)=>statics.push({kind:'wall',x,y,z,width,height,depth:1});
  for(const [i,s] of stages.entries()){
    for(const p of [...s.line,pad(0,2,0,5,5,'end')]){
      const f=p.feature;
      const prev={x,y,z};
      x+=p.x;y+=p.y;
      if(f!=='cross')z-=depth/2+p.g+p.d/2;
      depth=p.d;
      const role=f==='end'?(i===stages.length-1?'finish':'checkpoint'):'normal';
      const surface=f==='ice'||f==='slime'?f:'stone';
      if(f!=='bridge')platforms.push({x,y,z,width:p.w,depth:p.d,surface,role,height:f==='ladder'||f==='extension'?p.y+2:1});
      if(f==='gate'||f==='crawl'){
        const tunnel=f==='crawl';
        for(const sign of [-1,1])statics.push({kind:'wall',x:x+sign,y:y+4,z,width:1,height:4,depth:tunnel?4:1});
        if(tunnel){
          statics.push({kind:'ceiling',x,y:y+4,z:z-.5,width:1,height:3,depth:3});
          fixtures.push({type:f,x,y:y+1+3/16,z:z+1.5,open:true,half:'bottom'});
        }else fixtures.push({type:f,x,y:y+1,z,open:false});
      }
      if(f==='bridge')fixtures.push({type:f,x,y,z,open:true,half:'top'});
      if(f==='extension'){
        const front=z+p.d/2+.5;
        volumes.push({id:'rung'+volumes.length,kind:'ladder',facing:'S',x,y:y-1,z:front,width:1,depth:1,height:p.y+1});
        fixtures.push({type:f,x,y,z:front,open:false,half:'top'});
      }
      if(['soul','web','pool','scaffold','pulse','delayed','hatch'].includes(f)){
        const id='field-'+platforms.length;
        platforms.at(-1).id=id;effects[id]=f;
      }
      if(widths[f]||f.endsWith('Iron')){
        const id='precision-'+platforms.length;
        platforms.at(-1).id=id;precision[id]=f;
      }
      if(f==='ladder')volumes.push({id:'rung'+volumes.length,kind:'ladder',facing:'S',
        x,y,z:z+p.d/2+.5,width:p.w,depth:1,height:p.y+2});
      if(f==='ring'){
        for(const sign of [-1,1])wall(x+sign*(p.w/2+.5),y+5,z,1,6);
        wall(x,y+5,z,p.w,1);
      }
      if(f==='left'||f==='right')wall(x+(f==='left'?-1:1),y+5,z,1,7);
      if(f==='cross'){
        const dir=Math.sign(p.x);
        decor.push({kind:'arrow',from:{...prev,y:y-p.y+.1},to:{x:prev.x+dir,y:y-p.y+.1,z},color:'#ffcc64'});
      }
    }
  }
  return normalizeCourse({id:'trials-'+theme+'-'+stages[0].name.toLowerCase().replaceAll(' ','-'),
    name,theme,stages,precision,effects,fixtures,difficulty:'Trials',estimate:'15 min',medals:[900,600,300],
    sections:[{id:'path',platforms,volumes,statics,decor}]});
}

export const trials=[
  leg('Harbor','quay',
    stage('Dockside','Open the gate between the hoops',pad(0,1,0,4,3),ring(1,3),passage('gate',-1),ring(-1,3),pad(2,2,.5)),
    stage('Moorings','Strafe onto the fence line',pad(1),side(3.5),narrow('fence',1,1,3),pad(-1,1.5),side(-3.5),...steps(0,.5)),
    stage('Breakwater','Look down and close the hatch to cross',rail(-1,'right'),narrow('wall',0,1,3),pad(-1,1.5,0,3,3),bridge(),pad(0),ring(2),pad(1),narrow('wall',1))),
  leg('Harbor','quay',
    stage('Port Lights','Skirt the cobweb then follow the lantern',ring(-2),passage('gate',1),field('web'),ring(2),narrow('lantern',-1),...steps(-1)),
    stage('Buoy Line','Turn from the carved heads onto the fence',narrow('fence',1),narrow('head',-1),side(-3.5),narrow('fence',-1),narrow('head',1),side(3.5)),
    stage('Needle Eye','Watch the timed iron hatch',ring(1,1),narrow('openIron',1),ring(-1,1),field('hatch',-1),narrow('openIron',1),ring(1,1))),
  leg('Foundry','vault',
    stage('Hoist','Look up and open the hatch to keep climbing',pad(1),extension(-1),pad(2),side(3.5),rung(0,4),pad(-1)),
    stage('Kiln Walk','Cross the iron grates and bars',rail(1,'left'),narrow('topIron',1),narrow('bars',1,1,3),pad(-1,1.5),rail(-1,'left'),narrow('topIron',1)),
    stage('Crane Arms','Hold jump inside the scaffold, then turn to the lamp',rung(-1,4),side(-3.5),pad(1),field('scaffold',1),side(3.5),narrow('lantern',-1))),
  leg('Foundry','vault',
    stage('Cinder Steps','Drop to the lower hatch then climb',narrow('bottomIron',-1),rung(1,3,1),pad(2),narrow('bars',0,1,3),narrow('openIron',-1,1)),
    stage('Piston Row','Open the hatch above the ladder',rung(2),side(-3.5),extension(-1),side(3.5),rung(1,4,1)),
    stage('Rivet Run','Ride the beat across the iron hatches',rail(-2,'right'),narrow('bars',-1,1),rung(1,4,1),side(3.5),field('hatch',1),field('hatch',-1),rung(-1,3,1),pin(-2))),
  leg('Aqueduct','spillway',
    stage('Sluice','Press against the hatch and close it to crawl',passage('crawl'),drop(0,5,4),pad(0,1,2,4,3),ring(1,3),pad(-2)),
    stage('Overflow','Cross the pots before the drop',narrow('pot',1),narrow('pot',-1),pad(1,1.5,1),drop(-1),pad(-1,1,2,3,3),side(-4),rung(0,3),pad(1)),
    stage('Spill Gates','Use the bubble lane to surface before the bounce',drop(1),pad(1,1,2,3,3),field('pool',-1),pad(0,0,0,3,4),drop(-1,4),pad(1,1,2,3,3),rung(0,4))),
  leg('Aqueduct','spillway',
    stage('Spray','Line up the bamboo before the bounce',narrow('pot',-1),narrow('bamboo',1,1),narrow('bamboo',-1,1),pad(0,1.5),drop(1),pad(1,1.5,2),ring(-1),narrow('pane',-1,1,3)),
    stage('Eddy','Crawl, swim up and bounce',rung(1),passage('crawl'),field('pool'),pad(0,0,0,3,4),drop(1),pad(-2,1,2),side(-3.5),drop(-1),pad(2,1,2)),
    stage('Cascade','Keep moving across three rebounds',rung(-1,4),drop(1),drop(-1,1),drop(1,1),pad(-1,1,1.5),pin(1))),
  leg('Glacier','drift',
    stage('Skating Lane','Brake on soul sand and use the stone run-up',ice(0,6,3),field('soul',1),pad(0,0,0,3,3),side(4),ice(-1),pad(-1,2.5)),
    stage('Floe Shift','Brake before the glass seam',ice(2),ice(-1),pad(-2),narrow('pane',0,1,3),ice(1,5),ring(1,3)),
    stage('Hairpin','Brake on the carpet before turning',ice(-2,5),narrow('carpet',1,2),side(3.5),ice(1),pad(-1),side(-3.5),narrow('carpet',0))),
  leg('Glacier','drift',
    stage('Thin Ice','Center on the glass post',ice(1,4,1),pad(-1,2.5),ice(-1,4,1),narrow('pane',1,1),ring(1)),
    stage('Crosswind','Dodge the web and correct the drift',ice(-1),field('web',-1),pad(0,0),side(3.5),ice(1,3,1),pin(-1),side(-3.5)),
    stage('Black Ice','Set the angle on stone',pin(2),ice(-1,4,1),ring(-1,1),ice(1,3,1),pin(1,2.5),pin(-1),ring(-1,1))),
  leg('Observatory','relay',
    stage('Orbit','Climb the scaffold then cross on green',rail(1,'left'),side(3.5),field('scaffold',-1),field('pulse'),field('pulse'),rail(-1,'right'),side(-3.5),rung(1)),
    stage('Star Chart','Run up the steps then aim for the head',narrow('wall',-1),...steps(1),side(3.5,.5),narrow('head',1),rung(-1),ring(-1)),
    stage('Telescope','Align before the final climb',rung(2,4),rail(-1,'right'),pin(-1),ring(1),rung(1,4,1),side(-3.5),pin(-1))),
  leg('Observatory','relay',
    stage('Moonwalk','Follow the lights down to the pots',rung(-1),narrow('lantern',1,1.5,1,-1),rail(1,'left'),side(3.5),narrow('pot',-1),rung(-1)),
    stage('Satellite','Close the bridge hatch before the climb',pad(1),bridge(),pad(0),rung(-1,4,1),side(-3.5),ring(-1,1),pin(1,2,.5),rung(1,3,1)),
    stage('Eclipse','Follow the staggered platforms',ice(1,4,1),pad(-1),field('pulse'),field('delayed',1),field('pulse',-1),rung(-1,4,1),side(3.5),drop(1),pad(-1,1.5,2),pin(-1,2.5))),
  leg('Easy','summit',
    stage('Sunrise','Follow the rising gates',pad(0,1,.5,4),ring(1,3),pad(-2,1.5,.5,3),ring(-1,3),pad(2,2,.5,3),ring(1,3))),
  leg('Medium','summit',
    stage('Ridgeline','Turn onto the upright hatch',rail(-1,'right'),pad(-1),side(3.5),narrow('openIron',1),pad(-1,1,1),rail(-1,'left')),
    stage('Bell Rope','Open the hatch above the ladder',extension(1),side(-3.5),pin(-1),rung(1,4,1),ring(1),rail(-1,'right')),
    stage('Updraft','Climb the scaffold and set up the rebound',ring(1),field('scaffold',-1),pad(0),drop(-1),pad(1,1.5,2),rung(1,3),pin(-1))),
  leg('Hard','spire',
    stage('Knife Edge','Brake before the staggered bamboo',ice(2,4,1),pin(-1,2.5),side(-3.5),ice(-1,4,1),ring(1,1),narrow('bamboo',1,1.5),narrow('bamboo',-1,1.5,1,.5)),
    stage('Spindle','Catch the hatch rim then the bar',rail(1,'left'),narrow('openIron',1),rung(-1,4,1),side(-3.5),narrow('bars',-1),rail(1,'right'),rung(-1,4,1)),
    stage('Zenith','Time the platforms then chain two rebounds',field('pulse',-1),field('delayed',1),field('hatch'),ring(1,1),drop(1),drop(-1,1),pad(1,1.5,2),side(3.5),pin(-1,2.5),rung(-1,4,1)))
];

export const endings=[1.25,1.5,2];
export function trialRun(){
  const saved=[0,0,0];
  function enter(leg,phase){r.leg=leg;r.phase=phase;r.step=saved[leg-10]??0}
  function next(){if(r.leg>=8)r.phase='pick';else enter(r.leg-r.leg%2+2,'main')}
  function finish(multiplier){
    r.score=r.points*multiplier;r.multiplier=multiplier;r.phase='done';
  }
  const r={phase:'main',leg:0,step:0,remaining:900,points:0,medals:[0,0,0,0],
    advance(seconds){
      if(r.phase==='done')return;
      r.remaining=Math.max(0,r.remaining-seconds);
      if(!r.remaining)finish(1);
    },
    forkLeg:null,
    land(index){
      if(index!==r.step||!['main','bonus','ending'].includes(r.phase))return;
      r.forkLeg=null;
      if(r.phase!=='ending'){
        const medal=r.phase==='main'?0:index+1;
        r.medals[medal]++;r.points+=medal||1;
      }
      if(++r.step<trials[r.leg].stages.length)return;
      if(r.phase==='main')r.phase='fork';
      else if(r.phase==='bonus')next();
      else finish(endings[r.leg-10]);
    },
    choose(n){
      if(r.phase==='fork'){
        r.forkLeg=r.leg;
        if(n===1)next();
        if(n===2)enter(r.leg+1,'bonus');
      }else if(r.phase==='pick'&&[1,2,3].includes(n))enter(9+n,'ending');
    },
    leave(){
      r.forkLeg=null;
      if(r.phase==='bonus')next();
      else if(r.phase==='ending'){saved[r.leg-10]=r.step;r.phase='pick'}
    }
  };
  return r;
}


// Mark effects after rotating each leg so contact and rendering use one box.
function addEffect(map,p,type){
  const f={x:p.x,y:p.y,z:p.z,w:p.w,d:p.d,leg:p.leg,turn:p.turn,type};
  map.effects.push(f);
  if(type==='soul'){
    p.th=14/16;p.y-=2/16;f.y=p.y;p.soul=true;
  }else if(type==='web'){
    f.x+=p.turn?0:.5;f.z+=p.turn?.5:0;f.w=f.d=1;f.y+=2;f.th=2;
  }else if(type==='pool'){
    f.y-=1/9;f.th=2-1/9;p.y-=2;
    // The main aqueduct has a central strip of soul-sand bubble columns.
    // Its side lanes and the bonus pool use ordinary still water.
    f.bubbles=p.leg===4;
    for(const sign of [-1,1])map.solids.push({...p,x:p.x+(p.turn?0:sign*2),z:p.z+(p.turn?sign*2:0),
      w:p.turn?p.w:1,d:p.turn?1:p.d,y:p.y+2,th:3,kind:'wall'});
  }else if(type==='scaffold'){
    f.th=3;p.y-=f.th;
    f.solid={...p,y:f.y,th:2/16,t:'n'};
  }else{
    f.delay=type==='delayed'?14:0;
    if(type==='delayed')f.type='pulse';
    f.state='solid';
    if(type==='hatch'){
      const b=trapdoorBoxes({...p,th:3/16,half:'top',hinge:p.turn===1?'E':p.turn===-1?'W':'N'});
      f.open=b.open;Object.assign(p,b.closed);
    }
    f.solid=p;p.timed=true;
  }
}

// Fixed course rhythm, in 20 Hz simulation ticks. Fixed iron panels still
// collide on their vertical rim while open. Only update on state transitions.
export function trialMotion(map,rt){
  const moving=map.effects.filter(f=>f.state),scaffolds=map.effects.filter(f=>f.type==='scaffold');
  const sand=map.effects.filter(f=>f.type==='soul');
  const media=map.effects.filter(f=>f.type==='pool'||f.type==='web');
  const {world,env}=rt;
  function update(n){
    for(const f of moving){
      const t=(n+80-f.delay)%80,state=t<40?'solid':t<52?'warning':'off';
      f.changeIn=state==='off'?80-t:52-t;
      if(f.state===state)continue;
      if(state==='off'){
        world.remove(f.solid);if(f.open)world.add(f.open);
      }else if(f.state==='off'){
        if(f.open)world.remove(f.open);world.add(f.solid);
      }
      f.state=state;
      if(map.onBeat)map.onBeat(f);
    }
  }
  function step(s,input,n){
    update(n);
    let climb=null;
    for(const f of scaffolds){
      const above=s.y>=f.y-1e-6&&!input.sneak;
      if(above!==!!f.support){
        if(above)world.add(f.solid);else world.remove(f.solid);
        f.support=above;
      }
      if(!above&&s.y>=f.y-f.th&&s.y<f.y&&Math.abs(s.x-f.x)<f.w/2&&Math.abs(s.z-f.z)<f.d/2)climb=f;
    }
    const height=s.pose==='swim'?PROFILE.swimH:s.pose==='crouch'?PROFILE.crouchH:PROFILE.h;
    s.medium=climb?'scaffold':'';
    for(const f of media){
      if(Math.abs(s.x-f.x)>=(f.w+PROFILE.w)/2-.001||Math.abs(s.z-f.z)>=(f.d+PROFILE.w)/2-.001||
        s.y>=f.y-.001||s.y+height<=f.y-f.th+.001)continue;
      s.medium=f.type;
      if(f.type==='web')return tick(s,input,world,PROFILE,{...env,web:true});
      return fieldMove(s,input,world,f,media);
    }
    // Descending through scaffolding must not engage the ladder sneak brake.
    const ev=tick(s,climb&&input.sneak?{...input,sneak:false}:input,world,PROFILE,
      climb?{climbables:[climb]}:env);
    // A fall can enter the column during an air tick, before fluid travel
    // begins. Apply the surface impulse with that tick's vertical drag.
    for(const f of media)if(f.bubbles&&overBubbles(s,f)){
      const vy=s.vy/Math.fround(PROFILE.vdrag)+PROFILE.grav;
      s.vy=(bubbleVelocity(s,f,vy)-PROFILE.grav)*Math.fround(PROFILE.vdrag);
    }
    // Speed factor samples the block beneath the feet even on takeoff.
    if(sand.some(f=>s.y>=f.y&&s.y<f.y+.625&&Math.abs(s.x-f.x)<f.w/2&&Math.abs(s.z-f.z)<f.d/2)){s.medium='soul';s.vx*=Math.fround(.4);s.vz*=Math.fround(.4)}
    return ev;
  }
  return {step};
}

function overBubbles(s,f){
  return Math.abs(s.x-f.x)<.5+PROFILE.w/2&&Math.abs(s.z-f.z)<f.d/2+PROFILE.w/2&&s.y<f.y+1/9&&s.y>=f.y-f.th;
}
function bubbleVelocity(s,f,v){
  if(s.y<f.y-8/9)v=Math.min(.7,v+.06);
  return Math.min(1.8,v+.1);
}

// LivingEntity.travel in still water. Check the entire exit box for fluid and solid cells.
const swimBody={...PROFILE,h:PROFILE.swimH};
function fieldMove(s,input,world,f,media){
  const F=Math.fround,oldY=s.y,underwater=s.y+(s.pose==='swim'?.4:1.62)<f.y;
  sprintInput(s,input,false,underwater);
  const {x,z,cos:a,sin:b}=movementInput(input),acc=F(.02);
  const clean=v=>Math.abs(v)<PROFILE.thr?0:v;
  const dx=clean(s.vx)+(x*acc*a+z*acc*b),dz=clean(s.vz)+(z*acc*a-x*acc*b);
  let dy=clean(s.vy);
  if(input.jump)dy+=F(.04);
  if(input.sneak)dy-=F(.04);
  const swimming=s.sprint&&(s.pose==='swim'||underwater);
  s.pose=swimming?'swim':'stand';
  if(swimming){
    const look=Math.sin(input.pitch||0);
    if(look<=0||input.jump||s.y+.9<f.y)dy+=(look-dy)*(look<-.2?.085:.06);
  }
  const r=sweep(world,s.x,s.y,s.z,dx,dy,dz,swimming?swimBody:PROFILE);
  const drag=F(s.sprint?.9:.8);
  s.x=r.x;s.y=r.y;s.z=r.z;s.lastHit=Math.abs(r.dx-dx)>=F(1e-5)||Math.abs(r.dz-dz)>=F(1e-5);
  s.lastMinor=false;s.ground=dy<0&&r.dy!==dy;s.on=null;s.ladder=null;s.fallDistance=0;
  s.vx=r.dx===dx?dx*drag:0;s.vz=r.dz===dz?dz*drag:0;
  let vertical=r.dy===dy?dy:0;
  if(f.bubbles&&overBubbles(s,f))vertical=bubbleVelocity(s,f,vertical);
  s.vy=vertical*F(.8);
  if(!s.sprint)s.vy-=PROFILE.grav/16;
  if(s.lastHit){
    const box=bodyBox(s.x+s.vx,oldY+s.vy+F(.6),s.z+s.vz,PROFILE,s.pose);
    if(noCollision(world,box)&&!media.some(q=>q.type==='pool'&&box.maxY>q.y-q.th&&box.minY<q.y&&
      box.maxX>q.x-q.w/2&&box.minX<q.x+q.w/2&&box.maxZ>q.z-q.d/2&&box.minZ<q.z+q.d/2))s.vy=F(.3);
  }
  s.jcd=0;
  return {jumped:false,landed:false,landSpeed:0,bounced:false,fell:s.y<PROFILE.voidY};
}

// Lay out the main spine north. Rotate entire branches, including ladder faces
// and turn arrows, so all routes share one collision grid and world space.
export function trialMap(){
  const map={trial:true,effects:[],solids:[],volumes:[],interactives:[],decor:[],legs:[],labels:[]};
  function place(i,origin,turn=0){
    const c=buildCourse(trials[i]);
    function point(p){
      return {x:origin.x+(turn?-turn*p.z:p.x),y:origin.y+p.y,z:origin.z+(turn?turn*p.x:p.z)};
    }
    function box(p){
      Object.assign(p,point(p),{leg:i,turn});
      if(turn)[p.w,p.d]=[p.d,p.w];
      if(p.facing&&turn)p.facing=turn===1?'W':'E';
    }
    for(const f of trials[i].fixtures){
      map.interactives.push({...f,...point(f),id:'device-'+map.interactives.length,turn,leg:i,
        kind:f.type==='gate'?'gate':'trapdoor',hinge:turn===1?'E':turn===-1?'W':'N',w:1,d:1,th:3/16,enabled:true});
    }
    const kinds=trials[i].precision;
    c.solids=c.solids.flatMap(p=>kinds[p.id]?precisionBoxes(p,kinds[p.id]):[p]);
    for(const p of c.solids){
      box(p);
      const type=trials[i].effects[p.id];
      if(type)addEffect(map,p,type);
      if(p.precision==='bamboo')offsetBamboo(p);
    }
    c.volumes.forEach(box);
    for(const a of c.decor)map.decor.push({...a,from:point(a.from),to:point(a.to)});
    map.solids.push(...c.solids);map.volumes.push(...c.volumes);
    const goals=[...c.checkpoints,c.finish];
    goals.forEach((p,j)=>p.goal=j);
    map.legs.push({start:c.start,goals});
    return c.finish;
  }
  let origin={x:0,y:0,z:0};
  for(let i=0;i<10;i+=2){
    const end=place(i,origin);
    place(i+1,{x:end.x+7.5,y:end.y,z:end.z},1);
    const next=i===8?'FINALS':trials[i+2].name.toUpperCase();
    map.labels.push({x:end.x,y:end.y+4,z:end.z-7.5,text:next,color:'#8af5d0'},
      {x:end.x+7.5,y:end.y+4,z:end.z,text:'BONUS  +6',color:'#ffcb65'});
    origin={x:end.x,y:end.y,z:end.z-7.5};
  }
  // Long approach keeps the last bonus separate from the rightmost ending.
  const hub=map.hub={...origin,z:origin.z-6,w:6,d:18,t:'cp',kind:'platform',turn:0,leg:8};
  map.solids.push(hub);
  for(const turn of [-1,0,1]){
    const i=11+turn,x=hub.x+turn*8,z=hub.z-(turn?6:14);
    place(i,{x,y:hub.y,z},turn);
    map.labels.push({x,y:hub.y+4,z,text:trials[i].name.toUpperCase()+' x'+endings[i-10],color:['#8af5d0','#ffcb65','#ff897f'][i-10]});
  }
  return map;
}

export function trialSpawn(r,map){
  if(r.phase==='pick')return map.hub;
  const leg=map.legs[r.leg];
  return r.step?leg.goals[r.step-1]:leg.start;
}

// Only a gold return or resuming a previously cleared ending checkpoint
// moves the player. Normal landings preserve camera, velocity and jump timing.
export function trialContact(r,map,p){
  // A player can jump back to change lanes until the first medal commits the route.
  if(r.forkLeg!==null&&p===map.legs[r.forkLeg].goals[2]){
    r.leg=r.forkLeg;r.phase='fork';r.step=3;r.forkLeg=null;
  }else if(r.phase==='fork'){
    if(p===map.legs[r.leg+1].start)r.choose(2);
    else if(p===(r.leg===8?map.hub:map.legs[r.leg+2].start))r.choose(1);
  }else if(r.phase==='pick'){
    if(p.role==='start'&&p.leg>=10){
      r.choose(p.leg-9);
      if(r.step)return trialSpawn(r,map);
    }
  }else if(r.phase==='ending'&&p===map.hub){
    r.leave();
  }else if(p.leg===r.leg&&p.goal===r.step){
    const gold=r.phase==='bonus'&&r.step===2;
    r.land(p.goal);
    if(gold)return trialSpawn(r,map);
  }
  return null;
}
