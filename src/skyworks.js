// The upper pump hall. Coordinates are block centres and surface heights.
export function buildSkyworks({box,pad,post,arch,arrow,climbables,main,bonus,light,wave,animated}){
  const rust='cut_copper',teal='oxidized_copper',steel='iron_block',coal='blackstone',brass='orange_wool';
  function shaft(x,y,z,w=1,d=1){
    box(x,y-1,z,w*.8,12,d*.8,coal);
    box(x,y-2,z,w*.88,.5,d*.88,rust,false);
  }
  function head(x,y,z,w,d,metal){
    pad(x,y,z,w,d,metal);
    shaft(x+(w-1)/2,y,z+(d-1)/2,w,d);
  }
  function dock(x,y,z,side,finish=false){
    if(side)head(x-7,y,z-2,10,5,steel);
    else head(x-2,y,z-7,5,10,steel);
    const color=finish?'lime_wool':side?bonus:main;
    arch(x-(side?5:0),y,z-(side?0:5),side,color);
    if(!finish)arrow(x,y,z,side?1:0,side?0:1,color);
  }
  // A ladder faces the landing, with a solid backing to step onto.
  function ladder(x,z,y,top,dir){
    post(x,top,z+dir,13,rust);
    for(let level=y+1;level<=top;level++){
      box(x,level,z+dir*13/32,1,1,3/16,'ladder');
      climbables.push({x,y:level,z,w:1,th:1,d:1,facing:dir===1?'N':'S'});
    }
  }
  arrow(0,22,470,0,1,main);arrow(2,22,468,1,0,bonus);
  for(const i of [-1,0,1]){
    pad(i,22,472,1,3,i?main:steel);
    pad(4,22,468+i,3,1,i?bonus:steel);
  }
  dock(0,22,483,false);dock(15,22,468,true);

  // Pipe Organ. Three banks drift left, right, then back into the centre.
  // Empty rows preserve the wave phase through the fixed brass refuges.
  const rows=Array.from({length:27},()=>[]);
  for(const [x,y,start,end] of [[-2,23,493,498],[2,24,506,510],[-2,25,515,519]]){
    for(let z=start;z<=end;z++)rows[z-493]=[x,x+1].map(a=>[a,y,z,main]);
    for(const side of [-1,1]){
      const a=x+.5+side*3;
      for(let i=0;i<3;i++){
        const h=y+3+2*i;
        box(a,h,start+i*2,1.25,17,1.25,teal);
        box(a,h+1,start+i*2,1.5,1,1.5,rust);
        box(a,h+1.15,start+i*2,.8,.15,.8,light);
      }
    }
  }
  head(0,23,488,2,1,rust);head(-2,23,491,2,2,steel);
  head(-1,23,500,1,2,rust);head(2,24,502,1,1,brass);
  head(2,24,505,2,1,steel);head(1,24,512,1,1,rust);
  head(-2,25,514,2,1,steel);
  wave(rows);
  dock(0,24,528,false);

  // Filter Press. Run under each piston upright. A short jump from the
  // end of its marked lip clears one block of air. Alternate the exits.
  function press(x,y,z,exit){
    head(x,y,z-2,2,3,teal);
    for(const i of [-1,2])post(x+i,y+6,z,16,coal);
    box(x+.5,y+6,z,2,1,1,rust);
    box(x+.5,y+5,z,.75,1.5,.75,steel);
    box(x+.5,y+3.5,z,2,1,1,brass);
    arrow(x+exit,y,z-1,0,1,light);
    head(x+exit,y,z+2,1,z===551?1:2,steel);
  }
  press(-2,24,535,1);
  press(1,25,543,0);
  press(-2,25,551,1);
  head(1,25,556,2,3,main);
  arrow(2,25,558,1,0,light);
  head(5,24,558,1,2,steel);ladder(5,559,24,27,1);
  head(3,27,562,1,1,teal);head(0,26,564,2,1,rust);
  dock(0,26,573,false);

  // Twin Intake. Each pair of curved pipes folds back to the central
  // splitter. The second pair discharges into recessed rebound bowls.
  for(const s of [-1,1]){
    const color=s===1?rust:teal;
    head(3*s,26,578,1,2,color);
    head(5*s,27,581,1,1,color);
    head(3*s,27,583,1,1,color);
    head(3*s,28,588,1,2,color);
    arrow(3*s,28,589,0,1,light);
    head(3*s-1,21,591,3,5,'slime_block');
    head(3*s-1,24,597,3,2,color);
    arrow(3*s,24,598,-s,0,light);
    head(3*s,26,603,1,1,color);
    head(5*s,27,605,1,1,color);
    head(3*s,28,608,1,1,color);
    // Discharge pipes along the outer walls frame the takeoff.
    box(s*5,30,592,1,20,8,coal);
    box(s*5,31,592,1,1,8,color);
    box(s*3,32,589,3,1,1,steel);
  }
  for(const z of [581,605])box(0,32,z,3,15,2,coal);
  box(0,33,593,3,20,9,steel);
  head(-1,27,585,3,1,steel);
  head(-1,25,600,3,1,steel);
  head(0,29,610,1,1,main);
  dock(0,29,618,false);

  // Drain Teeth. The moving lips share one clock. Each fixed spindle
  // provides a safe place to plan the next lateral jump.
  const teeth=[[],[]];
  for(const [i,x] of [20,29,38,47].entries()){
    const y=[22,21,22,23][i],offset=i%2?-1:1;
    for(const [index,side] of [offset,-offset].entries()){
      for(let j=0;j<3;j++)teeth[index].push([x+j,y,468+side,index===i%2?rust:coal]);
    }
    for(const side of [-1,1]){
      post(x+1,y+3,468+side*3,13,coal);
      post(x+1,y+4,468+side*3,1,brass);
    }
    if(i<3){
      head(x+5,y,468,2,1,steel);
      arrow(x+6,y,468,1,0,bonus);
    }
  }
  animated('81',21,teeth);
  dock(60,23,468,true);

  // Gauge Glass. Three mirrored sight tubes. Climb the brass side,
  // turn onto the hatch, then drop toward the next instrument.
  for(const [x,low,high,dir] of [[65,23,26,1],[76,24,27,-1],[87,24,27,1]]){
    head(x,low,468-dir,2,1,steel);
    arrow(x+1,low,468-dir,0,dir,bonus);
    ladder(x+1,468,low,high,dir);
    post(x+1,low,468,12,teal);
    box(x,high+2,468+dir,1,12,1,'glass');
    box(x,high+1,468+dir,.4,9,.4,light,false);
    post(x,high+3,468+dir,1,rust);
    for(const i of [2,3])box(x+i,high,468+dir,1,3/16,1,'iron_trapdoor');
    head(x+6,high-1,468+dir*2,1,1,bonus);
    head(x+8,x===87?25:24,468,1,1,teal);
  }
  dock(105,25,468,true);

  // Pressure Lock. The striped side of each spindle stays open.
  // First wrap left, then right, then land one lane out on the last.
  for(const [x,y,s] of [[113,25,-1],[124,26,1],[135,27,-1]]){
    head(x-3,y,468,3,1,steel);
    arrow(x-2,y,468,0,s,bonus);
    post(x,y+5,468,15,coal);
    box(x,y+5,468-s*2,1,14,3,rust);
    box(x,y+6,468,1,1,7,steel);
    box(x,y+3,468+s*.51,.82,.45,.02,bonus,false);
    const z=x===135?468+s:468;
    head(x+1,y,z,2,1,bonus);
    head(x+5,y,468+2*s,1,1,teal);
    if(x!==135)head(x+7,y+1,468,1,1,rust);
  }
  head(143,27,468,3,1,steel);
  arrow(145,27,468,1,0,bonus);
  for(const z of [467,469])post(145,31,z,15,coal);
  head(147,27,466,6,5,rust);arch(150,27,468,true,bonus);
  box(150,30.4,468,.25,3.4,3,'nether_portal',false);
}
