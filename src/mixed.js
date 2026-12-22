// Mixed constructs ordinary course objects once, before play.
import {RANKS,MODIFIER_IDS,MODIFIERS,remixId,routeReachable} from './remix.js';
import {normalizeCourse,validateCourse,buildCourse} from './course-builder.js';

function hash(text){
  let h=2166136261;
  for(const c of text)h=Math.imul(h^c.codePointAt(0),16777619);
  return h>>>0;
}
export function mixedId(seed,difficulty,mods={},opts={}){
  const fullVersion=difficulty==='Insane'||difficulty==='Nightmare'?'mixed10':difficulty==='Master'?'mixed9':'mixed8';
  const version=opts.fullRun?fullVersion:opts.randomObstacles?(difficulty==='Nightmare'?'mixed5':'mixed6'):'mixed3';
  return remixId(seed,difficulty,mods,opts)+'-'+version+'-'+hash(difficulty+'|'+seed).toString(36);
}

// Keep the route order stable when a jump needs a new variant on validation.
export function mixedLayout(seed,difficulty){
  // Hash the section last so changing a single seed digit reshuffles the order.
  const score=key=>hash(difficulty+'|'+seed+'|'+key);
  const split=score('posts')%100<50,bypass=score('stairs')%100<55;
  const order=[split?'perch':'stride',score('height')%100<50?'drop':'climb',
    'bend','ice','weave','tunnel','pins'];
  order.sort((a,b)=>score(a)-score(b));
  return {order,split,bypass,deck:score('ladder')%order.length};
}

// Each row describes a sequence of landings. Values are relative to the previous
// landing: lateral steps, elevation changes, quarter turns, or the side of a post.
const patterns={
  stride:[[0,1,0,-1],[1,-1,-1,1],[1,1,-1,-1],[0,-1,1,1],[-1,0,1,-1]],
  climb:[[1,1,-1,1],[1,-1,1,1],[-1,1,1,0],[1,0,-1,1],[0,1,1,1]],
  drop:[[-1,1,-1,1],[1,-1,-1,1],[1,0,-1,1],[0,-1,1,-1],[-1,-1,1,1]],
  bend:[[0,1,0,-1],[0,-1,1,0],[0,1,-1,0],[0,-1,0,1],[0,0,1,-1]],
  ice:[[1,0,-1,0],[0,1,1,-1],[-1,1,0,1],[1,-1,1,0],[-1,-1,1,1]],
  weave:[[1,-1,1,-1],[1,1,-1,1],[-1,1,1,-1],[-1,-1,1,1],[1,-1,-1,1]],
  tunnel:[[1,1,0,1],[0,1,1,0],[1,0,1,1],[1,0,1,0],[0,1,0,1]],
  perch:[[1,0,-1],[-1,1,-1],[0,-1,-1],[1,1,0],[-1,0,1]],
  pins:[[1,0,-1,1,-1],[0,-1,1,0,1],[-1,1,1,0,-1],[1,-1,0,1,1],[1,1,0,-1,-1]],
  beams:[[1,-1,1,-1],[-1,1,1,-1],[1,0,-1,1],[0,1,-1,-1]],
  banks:[[0,1,-1,0],[1,-1,0,1],[-1,0,1,-1],[1,1,-1,-1]]
};

// Full runs only. Keep the old pool intact for short routes.
const extras={
  spring:[[1,0,-1,1],[-1,1,0,1],[0,-1,1,0]],
  shutters:[[1,0,-1,1],[-1,0,1,0],[0,0,1,-1]],
  dogleg:[[0,1,0,0],[0,-1,0,0],[0,1,1,0],[0,-1,-1,0]],
  brakes:[[1,1,-1,0],[-1,0,1,1],[0,-1,1,-1]]
};

// Cheap enough for the menu. Retries only change the jumps, never the preview.
export function obstacleLayout(seed,difficulty,fullRun=false){
  const score=key=>hash('v4|'+difficulty+'|'+seed+'|'+key);
  const beginner=difficulty==='Beginner';
  const pool=Object.keys(patterns).filter(k=>!beginner||!['perch','pins','weave'].includes(k));
  if(fullRun){
    pool.push('dogleg','brakes');
    if(!beginner)pool.push('spring','shutters');
    // Shuffle independently of variant selection and validation retries.
    let state=score('shuffle');
    for(let i=pool.length-1;i>0;i--){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const j=Math.floor(state/4294967296*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
  }else pool.sort((a,b)=>score(a)-score(b));
  const order=pool.slice(0,7);
  const climb=score('access')%4;
  const deck=climb<2?-1:score('deck')%order.length;
  return {order,deck,hatch:!beginner&&climb===3,bypass:deck>=0&&(beginner||score('stairs')%100<55),split:true};
}

// Four transitions per run. The two checkpoint landings stay wide at every rank.
function transition(rank,index,side,corner,sprint){
  const sign=index%2?-side:side,up=index%2===0;
  const pad={heading:'N',role:'normal'};
  if(rank===0)return {...pad,width:3.5,length:3.5,gap:1.25};
  if(rank===1)return {...pad,width:2.5,length:3,shift:sign*1.25,gap:1.5};
  if(rank===2)return {...pad,width:2,length:2,rise:up?1:-1,gap:up?(sprint?1.75:1):(sprint?2.25:1.5)};
  if(rank===4)return {...pad,width:1.25,length:1.5,shift:sign*(sprint?1.75:1),
    rise:up?1:0,gap:up?(sprint?2:1):(sprint?2.75:1.5)};
  const insane=rank===5;
  if(corner)return {...pad,heading:side>0?'E':'W',width:insane?1:1.75,length:insane?1:2,
    gap:sprint?(insane?2.75:1.75):1.35};
  return {...pad,width:insane?1:1.75,length:insane?1:2,rise:up?1:0,shift:sign,
    gap:up?(sprint?(insane?2.5:1.75):1.25):(sprint?(insane?3.375:2.25):(insane?2:1.5))};
}

// Each row is a sequence of linked moves. Shuffle whole sequences, keeping
// takeoffs and their intended landings together. A seed always gets every row.
const chains=[
  [],
  ['s','r','s','d','s','r','d'],
  ['us','fd','su','rf','us','df','su'],
  ['uhs','fwd','rsf','uws','fhd','swu','dsf'],
  // Master links a rise and a long flat jump in four sections. Keep a recovery move after each pair.
  ['ufshd','fuwds','flbru','shufd','uwsfd','fzaWd','sufhd'],
  ['ushfWd','flburs','uwdfhs','zafuwd','flburd','uhcfwd','fwdsuh'],
  ['ushfWduf','flburfsu','uwdfhsuf','zafuwdfh','flbufwdu','uhcfwduf','fwdsuhfs']
];

function addChain(steps,sequence,rank,k,side,sprint){
  const narrow=[3,2,1.75,1.5,1.25,1,1][rank];
  for(const [i,move] of [...sequence].entries()){
    const sign=i%2?-side:side;
    const p={gap:sprint?2:1.25,width:narrow,length:narrow};
    if(!i)p.heading='N';
    switch(move){
      // The timing tests measure these jumps with the game's own tick function.
      case 'u':case 'f':{
        const up=move==='u';
        p.id='timing-'+k+'-'+i;p.width=p.length=1;p.rise=up?1:0;
        p.gap=up?(sprint?2.75:1.5):(sprint?3.75:2.25);
        p.shift=up&&!sprint?0:sign;
        break;
      }
      case 's':p.shift=sign*(sprint?1.5+rank*.15:1.25);break;
      case 'r':p.rise=1;p.gap=sprint?1.875:1;p.shift=sign;break;
      case 'd':p.rise=-1;p.shift=sign*(sprint?1.75:1);break;
      case 'h':
        p.width=2;p.length=5;p.shift=sign*.5;
        p.obstacles=[{kind:'ceiling',anchor:'platform',width:2,length:2,clearance:2}];
        break;
      case 'w':case 'W':
        p.width=2.5;p.length=2;p.shift=sign;p.gap=move==='W'?(sprint?2.5:2):p.gap;
        p.obstacles=[{kind:'wall',anchor:'gap',width:1,length:move==='W'?2:1,height:5,topAbove:2,lateral:sign}];
        break;
      case 'z':
        p.surface='slime';p.rise=-2;p.width=p.length=3;
        break;
      case 'a':
        p.rise=1;p.gap=sprint?2:1;p.width=3;p.length=4;
        break;
      case 'c':
        p.id='catch-'+k;p.width=3/16;p.length=1;p.shift=sign;
        p.gap=sprint?2.75:1.5;
        break;
      case 'l':case 'b':
        p.turn=(move==='l')===(side>0)?'right':'left';
        p.width=p.length=rank===4?1.5:1.25;
        break;
    }
    steps.push(p);
  }
}

export function generateMixed({seed='0',difficulty='Intermediate',mods={},mirror=true,slabs=true,jitter=true,randomObstacles=false,fullRun=false}={}){
  const rank=RANKS.indexOf(difficulty),sprint=!mods.noSprint;
  if(rank<0)throw new RangeError('Unknown Mixed difficulty');
  const id=mixedId(seed,difficulty,mods,{mirror,slabs,jitter,randomObstacles,fullRun});
  const sequences=chains[rank].slice();
  if(fullRun)for(let i=sequences.length-1;i>0;i--){
    const j=hash(seed+'|chain'+i)%(i+1);
    [sequences[i],sequences[j]]=[sequences[j],sequences[i]];
  }
  if(fullRun&&rank>=5){
    // Keep both corner chains in the run, but start with a clear approach.
    // Select from the original order so the same seed gets distinct starts across ranks.
    const openings=chains[rank].filter(row=>!row.startsWith('flb'));
    const slot=(hash('opening|'+seed)+(rank===6?2:0))%openings.length;
    const first=sequences.indexOf(openings[slot]);
    [sequences[0],sequences[first]]=[sequences[first],sequences[0]];
  }
  const plan=randomObstacles?obstacleLayout(seed,difficulty,fullRun):mixedLayout(seed,difficulty);
  const nightmare=randomObstacles&&difficulty==='Nightmare';
  const graded=randomObstacles&&!nightmare;
  // A low ceiling can block sideways takeoff. Choose corners on clear exits only.
  const corners=graded&&(rank===3||rank===5)?[1,3,4,6]
    .filter(k=>plan.order[k-1]!=='tunnel')
    .sort((a,b)=>hash(seed+'|turn'+a)-hash(seed+'|turn'+b)).slice(0,2):[];
  const mult=MODIFIER_IDS.reduce((v,k)=>mods[k]?v*MODIFIERS[k].medalMult:v,1);
  for(let attempt=0;attempt<6;attempt++){
    let state=hash(seed+'|'+difficulty+'|'+attempt);
    const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    const steps=[],sources=[];
    const width=[3,2.5,2,1.75,1.5,1.25,1][rank];
    const reach=sprint?[1.4,1.6,1.8,2,2.1,2.2,2.3][rank]:1.35;
    const offset=[.75,1,1.25,1.5,1.75,2,2.25][rank]*(sprint?1:.65);
    let link=0;
    for(const [k,kind] of plan.order.entries()){
      const corner=corners.includes(k);
      if(k&&(!fullRun||rank>0||k===2||k===5)){
        const cp=fullRun&&rank>=3?k%2===0:k===2||k===5;
        if(graded&&!cp){
          const direction=mirror&&hash(seed+'|side'+k)%2?-1:1;
          steps.push(transition(rank,link++,direction,corner,sprint));
        }else if(nightmare&&!cp){
          // Two rising jumps and two diagonal catches between sections.
          const up=(k===1||k===4)===(hash(seed+'|rise')%2===0);
          steps.push({heading:'N',role:'normal',width:1,length:1,rise:up?1:0,
            shift:up&&!sprint?0:mirror&&rng()<.5?-1:1,
            gap:up?(sprint?2.75:1.5):(sprint?3.75:2.25)});
        }else steps.push({heading:'N',gap:1.5,width:cp?4:3,length:cp?4:3,role:cp?'checkpoint':'normal'});
      }
      const rows=patterns[kind]??extras[kind];
      const variant=Math.floor(rng()*rows.length),side=mirror&&rng()<.5?-1:1;
      if(fullRun&&rank>0&&!(rank===1&&k===plan.deck))addChain(steps,sequences[k],rank,k,side,sprint);
      sources.push(kind+'-'+variant);
      for(const [i,n] of rows[variant].entries()){
        if(plan.split&&kind==='pins'&&i===3)break;
        const shift=side*n,variation=jitter?(Math.floor(rng()*3)-1)*.125:0;
        const p={gap:reach+variation,width,length:Math.max(1.5,width)};
        if(fullRun&&!rank&&!i)p.heading='N';
        if(kind==='stride')p.shift=shift*offset;
        if(kind==='beams'){
          p.width=Math.max(1,width-.75);p.length=3;p.shift=shift*offset;
        }
        if(kind==='banks'){
          p.width=i%2?Math.max(1,width-.5):3;
          p.length=i%2?3:Math.max(1,width-.5);
          p.shift=shift*offset*.8;
        }
        if(kind==='drop'){
          p.rise=i%2?-1:1;p.shift=shift*offset*.65;
          p.gap=i%2?reach+.25:sprint?1.5:1;
        }
        if(kind==='climb'){
          const half=slabs&&i%2===0;
          p.rise=n*(half?.5:1);
          if(half)p.height=.5;
          if(n>0)p.gap=sprint?1.5:1;
        }
        if(kind==='bend'){
          if(shift)p.turn=shift>0?'right':'left';
          p.width=p.length=Math.max(2,width);
        }
        if(kind==='ice'){
          if(i<3)p.surface='ice';
          p.width=Math.max(2,width);p.length=2.5;p.shift=shift*offset;
        }
        if(kind==='weave'){
          p.width=rank<2?4:3;p.length=2.5;p.shift=shift;p.gap=sprint?2:1.5;
          p.obstacles=[{kind:'wall',anchor:'gap',lateral:shift,length:1,width:1,height:6,topAbove:2}];
        }
        if(kind==='tunnel'){
          p.width=rank<3?4:3;p.length=n?5:3;p.gap=sprint?1.8:1.25;
          if(n)p.obstacles=[{kind:'ceiling',anchor:'platform',clearance:rank<2?2.5:2,length:2,width:p.width}];
        }
        if(kind==='pins'||kind==='perch'){
          p.width=p.length=Math.max(1,width-.5);p.shift=shift*offset;
          if(i===1||i===3){
            const fence=plan.split?kind==='perch':(i===1)===(variant%2===0);
            p.id=fence?'mixed-fence':'mixed-pot';
            p.width=p.length=fence?.25:.375;
            // With slabs off the targets sit on full-height stems.
            if(slabs)p.height=fence?1.5:.375;
          }
          // Aim the natural jump arc at the post, accounting for both footprints.
          if(i>0){
            p.shift*=.55;
            const travel=(sprint?4:2.5)+variation;
            p.gap=Math.sqrt(travel**2-p.shift**2)-(steps.at(-1).length+p.length)/2;
          }
          else if(!n){p.rise=slabs?.5:1;p.gap=sprint?1.5:1}
        }
        if(graded){
          if(corner&&i===0)p.heading='N';
          if(kind==='tunnel'){
            if(rank===0&&n)p.obstacles[0].clearance=3.25;
            if(rank>=3){
              p.width=[3,2.75,2.25][rank-3];
              p.shift=side*(i%2?-1:1)*[.25,.5,.625][rank-3];
              if(n)p.obstacles[0].width=p.width;
            }
          }else if(kind==='weave'){
            p.width=[4,4,3.5,3,2.875,2.75][rank];
            if(rank>=4)p.length=2.25;
          }else if(kind==='ice'){
            p.width=[3.5,3,2.5,2.25,2,1.75][rank];
            if(rank>=4)p.length=2.25;
          }else if(kind!=='pins'&&kind!=='perch'){
            if(rank===0){
              p.width=Math.max(p.width,3);p.length=Math.max(p.length,3);
              if(slabs&&p.rise)p.rise=Math.sign(p.rise)*.5;
            }
            if(rank===1&&kind==='climb')p.shift=side*(i%2?-1:1)*.75;
            if(rank===2&&kind==='stride')p.rise=i%2?-1:1;
            if(rank>=3){
              if(kind==='bend')p.width=p.length=[1.875,1.625,1.375][rank-3];
              if(kind==='beams')p.length=[2.75,2.5,2.25][rank-3];
              if(['stride','climb','drop'].includes(kind))p.length=[1.75,1.5,1.25][rank-3];
              if(p.rise>0)p.gap=sprint?[1.75,2,2.25][rank-3]:1.125;
              else if(!p.turn)p.gap=(sprint?[2.125,2.5,2.875][rank-3]:[1.375,1.5,1.625][rank-3])+variation;
            }
          }
        }
        if(nightmare){
          if(kind==='weave'){
            p.width=2.5;p.length=2;
          }else if(kind==='tunnel'){
            p.width=2;p.shift=side*(i%2?-.75:.75);
            if(n)p.obstacles[0].width=p.width;
          }else if(kind==='ice'){
            p.width=1.5;p.length=2;
          }else if(kind!=='pins'&&kind!=='perch'){
            // Preserve short gaps on sharp turns, where the player has to redirect.
            if(kind==='bend')p.width=p.length=1.25;
            if(kind==='beams')p.length=2;
            if(kind==='stride'||kind==='climb'||kind==='drop')p.length=1;
            if(p.rise>0)p.gap=sprint?2.5:1.25;
            else if(!p.turn)p.gap=(sprint?3.125:1.75)+variation;
          }
        }
        if(fullRun){
          // Reduce run-up space in the original sections as well as in the new chains.
          if(!p.obstacles&&!p.id&&kind!=='pins'&&kind!=='perch'){
            if(rank===0){p.width=Math.min(p.width,2.75);p.length=Math.min(p.length,2.75)}
            else if(kind!=='ice'){
              p.width=Math.min(p.width,[3,2,1.5,1.375,1.25,1,1][rank]);
              p.length=Math.min(p.length,[3,2.5,2,1.75,1.5,1.25,1][rank]);
              if(!p.turn&&!p.rise)p.gap=Math.max(p.gap,sprint?[1.5,2,2.5,2.625,2.75,3,3.125][rank]:1.5);
            }
          }
        }
        if(kind==='spring'){
          p.shift=shift*offset*.6;
          if(i===1){p.surface='slime';p.rise=-2;p.width=p.length=3}
          if(i===2){p.rise=1;p.gap=sprint?2:1;p.width=2.5;p.length=3}
        }
        if(kind==='dogleg'){
          p.heading=shift>0?'E':shift<0?'W':'N';
          p.width=p.length=Math.max(1.5,width);
          p.gap=reach+variation;
        }
        if(kind==='brakes'){
          if(i%2===0){p.surface='ice';p.length=3;p.width=Math.max(1.75,width)}
          else {p.shift=shift*offset;p.gap=reach;p.rise=i===1?1:-1}
          if(p.rise>0)p.gap=sprint?1.5:1;
        }
        if(kind==='shutters'){
          p.shift=shift*offset*.65;
          if(i===1){
            // Reach the near hinge from the previous landing, even without sprint.
            // The route probe samples support 0.2 below the top. Only the runtime uses the thin plate.
            // A sprint from Nightmare's one-block pad overshoots the shorter approach.
            p.id='swing-proxy';p.width=p.length=1;p.gap=nightmare&&sprint?2.25:1.5;
          }
          if(i===2)p.gap=sprint?2:1.25;
        }
        steps.push(p);
      }
      if(k===plan.deck){
        // Keep the ladder one block ahead. The side stairs reach the same deck
        // through three ordinary jumps so the engine checks both approaches.
        steps.push({gap:1.5,width:3,length:3});
        if(plan.bypass){
          steps.push({id:'mixed-stair-1',heading:side>0?'E':'W',gap:1,rise:1,width:3,length:2},
            {id:'mixed-stair-2',heading:'N',gap:1,rise:1,width:2,length:3});
        }
        steps.push({id:'mixed-deck',heading:plan.bypass?(side>0?'W':'E'):'N',
          gap:1,rise:plan.bypass?1:3,width:3,length:3,
          obstacles:[{kind:'wall',anchor:'platform',topAbove:-1,height:2,width:3,length:3}]});
        if(fullRun&&rank>=4){
          const heading=plan.bypass?steps.at(-1).heading:side>0?'E':'W';
          steps.push({id:'side-deck',heading,gap:1,rise:3,width:3,length:3,
            obstacles:[{kind:'wall',anchor:'platform',topAbove:-1,height:2,width:3,length:3}]});
        }
      }
    }
    steps.push({heading:'N',gap:1.5,width:5,length:5,role:'finish'});
    const medals=[3.2,2.3,1.65].map(t=>Math.round((t*steps.length+(plan.deck<0?0:3))*mult));
    const course=normalizeCourse({id,name:'Mixed '+difficulty+' #'+seed,difficulty,category:'course',
      estimate:Math.ceil(medals[0]/60)+' min',medals,requires:[],techniques:[],
      description:'Mixed · '+difficulty,sections:[{id:'main',steps}]});
    // Each bend restores north before the next section.
    const solids=plan.deck>=0||plan.order.includes('shutters')||fullRun&&rank>=5?buildCourse(course).solids:[];
    const section=course.sections[0];
    if(plan.deck>=0){
      const deck=solids.find(p=>p.id==='mixed-deck');
      const cell={x:deck.x,y:deck.y,z:deck.z+deck.d/2+.5,width:1,depth:1};
      course.sections[0].volumes=[{...cell,id:'mixed-ladder',kind:'ladder',facing:'S',height:3}];
      if(plan.hatch!==false)course.sections[0].interactives=[{...cell,id:'mixed-hatch',kind:'trapdoor',hinge:'N',half:'top',state:'closed'}];
      const side=solids.find(p=>p.id==='side-deck');
      if(side) section.volumes.push({...cell,id:'side-ladder',y:side.y,z:side.z,
        x:side.x+(side.heading==='E'?-2:2),kind:'ladder',facing:side.heading==='E'?'W':'E',height:3});
    }
    // Validate the closed landing, then let the player fold it down in play.
    const swing=solids.find(p=>p.id==='swing-proxy');
    if(swing)(section.interactives??=[]).push({kind:'trapdoor',id:'swing-landing',x:swing.x,y:swing.y,z:swing.z,
      hinge:'S',half:'top',state:'open'});
    // Validate the upright plate as a landing. The runtime replaces it with the
    // movable hatch at precisely the same coordinates.
    for(const p of solids)if(p.id?.startsWith('catch-')){
      (section.interactives??=[]).push({kind:'trapdoor',id:'plate-'+p.id,x:p.x+13/32,y:p.y,z:p.z,
        hinge:'W',half:'top',state:'open'});
    }
    const errors=validateCourse(course);
    if(errors.length)throw new Error(errors[0]);
    if(routeReachable(course,{sprint,firstFailure:true}).ok)return {course,sources,attempt};
  }
  throw new Error('No reachable Mixed route found. Try another seed.');
}

export function compileMixed(course){
  const compiled=buildCourse(course);
  compiled.solids=compiled.solids.filter(p=>p.id!=='swing-proxy'&&!p.id?.startsWith('catch-'));
  return compiled;
}
