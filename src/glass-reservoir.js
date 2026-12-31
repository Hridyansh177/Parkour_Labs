/*
 * Glass Reservoir. Each leg repeats one construction with a different
 * approach, elevation or exit. Heights mark the walking surface.
 */
export function buildReservoir({box,pad,post,arch,arrow,climbables,main,bonus,light,animated}){
  const ice='packed_ice',white='quartz_block',slate='blackstone',teal='oxidized_copper';
  function buttress(x,y,z){
    box(x,y-1,z,2,1,2,teal);
    box(x,y-2,z,1.25,16,1.25,slate);
  }
  function tip(x,y,z){
    pad(x,y,z,1,1,ice);
    box(x,y-1,z,.55,6,.55,teal);
  }
  function gate(z,y){
    pad(-2,y,z-7,5,10,white);
    arch(0,y,z-5,false,main);
    buttress(0,y,z);
  }
  function dock(x,y){
    pad(x-2,y,316,10,5,white);
    arch(x+5,y,318,true,bonus);
    buttress(x,y,318);
  }
  // The white intake splits into a cyan overflow and a gold causeway.
  for(const side of [-1,1]){
    pad(side,17,323,1,2,main);
    pad(-7,17,318+side,4,1,bonus);
  }
  pad(0,17,323,1,2,white);pad(-7,17,318,4,1,white);
  arrow(0,17,320,0,1,main);arrow(-2,17,318,-1,0,bonus);
  gate(333,17);dock(-15,17);

  // First Frost. Three runs of three teeth, with a white braking pier
  // after each run. First turn right, bank left, then carry the rise.
  for(const [z,y,teeth,exit] of [
    [338,17,[-1,-2,-3],-3],
    [350,17,[-2,0,1],2],
    [362,18,[3,3,2],0]
  ]){
    for(let i=0;i<3;i++)tip(teeth[i],y,z+i*3);
    if(exit!==0){
      pad(exit-1,y,z+9,3,2,white);buttress(exit,y,z+9);
      arrow(exit,y,z+9,1,1,main);
    }
    // Ribs run below the ice. Their narrow rods are the only parts
    // reaching the route, so the cross members cannot catch a fall.
    box(teeth[1],y-7.5,z+3,4,1,9,teal,false);
  }
  gate(378,18);

  // Windbreak. Read the edge of each snow fin and swing around the
  // outside. The second and third fins shift the central return line.
  for(const [z,cx,side,entry,exit,midX,from,to] of [
    [383,0,1,2,2,0,18,19],
    [392,0,-1,-2,-3,-1,19,19],
    [401,-1,1,1,2,0,19,20],
    [410,0,-1,-2,-2,0,20,20]
  ]){
    box(cx,from+4,z+1.5,3,13,3,teal);
    box(cx,from+5,z+1.5,3,1,3,white);
    box(cx+side,from+3,z-.07,.65,.65,.14,light,false);
    tip(entry,from,z);
    pad(exit,to,z+3,1,1,white);
    box((cx+exit)/2,to-1,z+3,Math.abs(exit-cx)+.5,.5,.5,slate);
    if(z!==410){
      pad(midX,to,z+6,1,1,main);post(midX,to-1,z+6,12,slate);
    }
  }
  gate(423,20);

  // Thaw Line. Every sluice drops to a sill before a swift traverse
  // around the falling water. The last drop is two blocks deep.
  for(const [z,y,dir] of [[428,19,-1],[440,20,1],[452,20,-1]]){
    pad(-1,y,z,3,1,white);arrow(0,y,z,dir,0,main);
    box(0,y+5,z+3.5,3,15,4,slate);
    box(0,y+6,z+3.5,3,1,4,white);
    box(dir*1.55,y+5,z+3.5,.1,15,2,'water',false);
    tip(dir*3,y,z+2);tip(dir*4,y+1,z+5);
    pad(dir*2,y+2,z+7,1,1,main);post(dir*2,y+1,z+7,11,teal);
    if(z!==452)pad(0,y+2,z+9,1,1,white);
  }
  pad(-3,22,460,7,12,white);arch(0,22,462,false,main);
  buttress(0,22,468);

  // Skipping Stones. Four individual ice catches per bow, no dry
  // surface between them. The far bow opens up after a one-block climb.
  for(const [x,y,bow] of [
    [-20,17,[2,3,3,2]],
    [-32,17,[-1,-3,-3,-1]],
    [-44,18,[1,2,3,2]]
  ]){
    for(const [i,dx] of [0,2,5,7].entries())tip(x-dx,y,318+bow[i]);
    if(x!==-44){
      pad(x-10,y,318,1,1,bonus);post(x-10,y-1,318,10,slate);
    }
    box(x-3.5,y-8.5,318+bow[1],9,.75,3,teal,false);
  }
  dock(-60,18);

  // Icebreaker. Offset glass vanes turn around an empty centre. Every
  // orientation has an entry and exit within reach of its fixed brake.
  tip(-65,18,318);tip(-68,18,319);
  pad(-71,18,319,2,1,white);
  for(const [x,z] of [[-74,319],[-81,317],[-88,316],[-95,318]]){
    let arm=[[-1,0],[-1,1],[0,1],[1,1]];
    const frames=[];
    for(let i=0;i<4;i++){
      frames.push(arm.map(([dx,dz],j)=>[x+dx,18,z+dz,j===0||j===3?'light_blue_wool':'glass']));
      arm=arm.map(([dx,dz])=>[-dz,dx]);
    }
    animated('62',34,frames);
    box(x,16.5,z,1,13,1,slate,false);
    box(x,17,z,1,.5,1,light,false);
    if(x!==-95){
      const brake=x===-74?318:317;
      pad(x-4,18,brake,2,1,white);
      box(x-3.5,17,brake,1.5,12,.7,teal);
    }
  }
  dock(-105,19);

  // Spill Lip. Catch the downstream ladder from the side, crest the
  // weir, and change direction for the next pair of ice steps.
  for(const [x,y,side,z] of [[-110,19,1,318],[-122,20,-1,318],[-134,20,1,319]]){
    tip(x,y,z);tip(x-3,y,z+side);
    pad(x-6,y-1,z+side,1,1,bonus);
    post(x-6,y+2,z,15,teal);
    for(let top=y;top<=y+2;top++){
      box(x-6,top,z+side*(.5+3/32),1,1,3/16,'ladder');
      climbables.push({x:x-6,y:top,z:z+side,w:1,d:1,th:1,facing:side>0?'S':'N'});
    }
    arrow(x-6,y+2,z,-1,0,bonus);
    pad(x-9,y+1,z-side,1,1,white);
    box(x-6,y+1,z-side*1.5,1,14,2,slate);
    box(x-6,y+1,z-side*2.55,.7,13,.1,'water',false);
  }
  box(-146,20,318,1,3/16,1,'iron_trapdoor');
  pad(-152,20,316,5,5,white);arch(-150,20,318,true,bonus);
  box(-150,23.4,318,.25,3.4,3,'nether_portal',false);

  // Far reservoir retaining walls sit outside all takeoffs. Sunken
  // water is decorative, no extra per-tick media or transparent particles.
  for(let i=0;i<8;i++){
    const a=334+i*17,b=-16-i*17;
    for(const side of [-1,1]){
      const h=15+i%3*3;
      for(const [x,z] of [[side*13,a],[b,318+side*12]]){
        box(x,h,z,4,18,4,slate,false);
        box(x,h+1,z,4,1,4,white,false);
        box(x,h+2,z,2,1,2,'glass',false);
      }
    }
    if(i>0)box(0,1,a,22,.6,17,'water',false);
    box(b,1,318,17,.6,19,'water',false);
  }
}
