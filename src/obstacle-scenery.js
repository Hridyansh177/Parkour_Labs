// Sky, fog, basin, landing, masonry, trim, tile. Nothing here enters BoxWorld.
export const obstacleThemes={
  'obs-1':{name:'Oak Hollow',palette:['549feb','d7f2ff','3497cf','88c84e','936037','ffe38b','turf']},
  'obs-2':{name:'Sunstone Canyon',palette:['56a8da','ffe3ad','c6703e','ffe19d','b76b39','4adebe','sand']},
  'obs-3':{name:'Frostfall',palette:['537cb4','f3cecf','346887','eeffff','667794','77ebff','snow']},
  'obs-4':{name:'Basalt Forge',palette:['260f29','ce4b2e','ee521b','aa7a82','552f43','ffb022','basalt']},
  'obs-5':{name:'Coral Estuary',palette:['237b96','ffdaab','167b85','ffbc76','945641','ff8976','sand']},
  'obs-6':{name:'Aurora Ridge',palette:['202654','9ce8de','243d66','c8faf0','5f638b','a6ffdc','snow']},
  'obs-7':{name:'Amethyst Citadel',palette:['251339','c47eac','482365','e0acff','563768','efadff','basalt']}
};

export function obstacleScenery(course,detailed){
  const b=course.buildBounds,[,,water,cap,rock,light,kind]=obstacleThemes[course.id].palette;
  const boxes=[],floor=b.y0-13,hot=kind==='basalt',ice=kind==='snow';
  const put=(x,y,z,w,h,d,color,lit=false,stream=false)=>boxes.push({x,y,z,w,h,d,color,lit,stream});
  let seed=Number(course.id.slice(-1));
  const roll=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)};
  put(0,floor-1,-15,144,1,160,water,hot);
  const crystal=course.id==='obs-7';
  const glints=crystal?['a86cff','ea94fa','b389ef','ffddff']:hot?['ff9220','ffbd31','ce361b','ffde57']:['71c9e0','98dfe9','459bc0','acebfa'];
  for(let i=0;i<20;i++){
    const x=roll(26)-13,z=6-roll(56),width=1+roll(4);
    put(x,floor,z,width,.06,hot?.52:.23,glints[i%4],hot);
    if(detailed)put(x+.5,floor,z+.56,width*.55,.045,.15,glints[(i+1)%4],hot);
  }

  function landmark(x,y,z){
    if(course.id==='obs-5'){
      // Branching coral fans on the outside terraces.
      put(x,y,z,1,5,1,'d85364');
      for(const sign of [-1,1]){
        put(x+sign,y+1,z,2,1,1,'e96f63');
        put(x+sign*2,y+1,z,1,sign>0?2:3,1,light);
      }
    }else if(kind==='turf'||ice){
      put(x,y,z,1,5,1,'654334');
      for(let i=0;i<3;i++){
        const size=ice?5-2*i:5-(i===2?2:0);
        put(x,y+2+i*(ice?2:1),z,size,ice?2:1,size,ice?'23565b':i===0?'397837':'61a440');
        if(ice)put(x,y+4+i*2,z,size,.3,size,cap);
      }
    }else if(kind==='sand'){
      put(x,y,z,1,4,1,'417b3d');
      put(x-1,y+1,z,1,2,1,'589348');put(x+1,y+2,z,1,2,1,'589348');
    }else{
      for(let i=-1;i<=1;i++){
        const h=3+roll(6);
        put(x+i,y,z,1,h,1,crystal?['9555bc','8156aa','aa79d6'][i+1]:'352339');
        put(x+i,y+h,z,1,.25,1,light,true);
      }
    }
  }
  // Chunky terraces frame the course without dangling below a placeable edge.
  const east=course.id==='obs-1';
  // Turn the checkered arch with the final span at Brook Bend.
  const gate=(x,y,z,w,h,d,color,lit=false)=>east?
    put(b.x1+9-z,y,-11+x,d,h,w,color,lit):put(x,y,b.z0-9+z,w,h,d,color,lit);
  for(const side of [-1,1]){
    for(let z=4;z>b.z0-6;z-=10){
      if(east&&side===1&&Math.abs(z+11)<10)continue;
      const x=side*((side===1?b.x1:-b.x0)+8+roll(3)),y=roll(10)-6;
      put(x,floor,z,10,y-floor,10,rock);
      put(x,y,z,10,1,10,cap);
      put(x+side*6,floor,z,9,y-floor+7,10,rock);
      put(x+side*6,y+7,z,9,1,10,cap);
      if(roll(3)||z===4)landmark(x,y+1,z);
      if(detailed){
        landmark(x+side*6,y+8,z-1);
        for(let i=0;i<4;i++)put(x-side*5,floor+roll(y-floor-1),z+roll(8)-4,.2,1,1,light,hot);
        put(x+side*14,floor,z,10,23+roll(10),10,rock);
      }
    }
    // Waterfalls and lava streams flank the exit beyond the build boundary.
    const z=b.z0-9,x=side*9;
    put(x,floor,z,9,8-floor,9,rock);
    put(x,8,z,9,1,9,cap);
    put(x,floor,z+5,2,9-floor,1,crystal?'b278ff':hot?'ff8023':'47b5eb',true,!crystal);
    if(detailed){
      // Two narrow vertical streaks and a broken line of foam at the base.
      put(x-.57,floor,z+5.54,.24,8.5-floor,.08,glints[1],true);
      put(x+.48,floor,z+5.54,.33,5-floor,.08,glints[0],true);
      for(let i=-1;i<=1;i++)put(x+i,floor,z+5.9,1,i?.42:.66,1.4,glints[i+2],true);
    }
    landmark(x,9,z);
    gate(side*4,floor,0,2,5-floor,2,rock);
    gate(side*4,5,0,2,1,2,light,true);
  }
  if(course.id==='obs-6'){
    // A stepped ribbon of northern lights, behind the finish and build volume.
    for(let i=-6;i<=6;i++){
      const y=16+Math.round(3*Math.sin(i*.7));
      put(4*i,y,b.z0-20,4,2,1,'62e1c6',true);
      put(4*i,y+2,b.z0-20,4,1,1,'ad99ed',true);
    }
  }
  gate(0,6,0,12,1,3,rock);
  for(let i=0;i<8;i++)for(let j=0;j<2;j++)
    gate(i-3.5,6+j,2,1,1,1,(i+j)%2?'252332':'fff5dd');
  return boxes;
}
