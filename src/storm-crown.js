// The highest collector follows the negative X axis, out into the storm.
export function buildStormCrown({box,pad,post,arch,arrow,climbables,light,animated}){
  const iron='iron_block',core='blackstone',copper='cut_copper';
  const amber='orange_wool',red='red_wool',signal='yellow_wool';
  function cap(x,y,z,skin=iron){
    post(x,y,z,1,skin);
    box(x,y-1,z,.7,12,.7,core);
    box(x,y-1,z,.88,.5,.88,copper,false);
  }
  // The support ends below the catch so missing a pin cannot land on a wider base.
  function pin(x,y,z,lantern){
    if(lantern){
      box(x,y,z,4/16,2/16,4/16,iron);
      box(x,y-2/16,z,6/16,7/16,6/16,'lantern');
    }else box(x,y,z,.5,9/16,.5,copper);
    box(x,y-9/16,z,.25,12,.25,core);
  }
  function dock(x,y){
    pad(x-2,y,638,x===-15?9:10,5,iron);
    arch(x+5,y,640,true,red);
    arrow(x,y,640,-1,0,signal);
    box(x,y-1,640,3,1,4,copper);
    box(x,y-2,640,2,17,2,core);
  }
  dock(-15,29);
  for(const z of [639,640,641])box(-10,35,z,.45,1,.45,'white_wool');

  // Expose the same ladder face first from a perch, then in flight.
  function conductor(x,y,z,dir,perch){
    if(perch){
      cap(x,y,z,amber);
      arrow(x,y,z,0,dir,light);
    }
    post(x,y+3,z+dir,16,copper);
    const height=perch?3:4;
    box(x,y+3,z+dir*13/32,1,height,3/16,'ladder');
    climbables.push({x,y:y+3,z,w:1,d:1,th:height,facing:dir>0?'N':'S'});
    arrow(x,y+3,z+dir,-1,0,signal);
    // Light the sides of the target without adding a foothold underneath it.
    if(!perch)for(const side of [-1,1])
      box(x+side*.51,y+3,z+dir,.02,height,.22,light,false);
  }
  for(const [x,y,z,dir,first,second] of [
    [-26,29,638, 1,638,637],
    [-34,30,643,-1,642,644],
    [-43,31,637, 1,640,638]
  ]){
    if(x===-26)cap(x+6,y,first);
    else pin(x+6,y+1,first,false);
    pin(x+3,y+1,second,true);
    conductor(x,y,z,dir,x===-26);
    // Forked lightning mast on the distant side of the conductor.
    const outer=z-dir*4;
    box(x,y-4,z-dir*2,1,1,4,core);
    post(x,y+6,outer,19,core);
    post(x,y+7,outer,1,copper);
    box(x,y+10,outer,.25,3,.25,light);
  }
  // Transfer diagonally from the third crest and turn back out over the lamp.
  conductor(-45,32,641,1,false);
  pin(-48,33,643,true);cap(-51,34,641);
  dock(-60,33);

  // Storm Shutters. There is no floor in the path of a closing shutter.
  // A permanent steel catch after each opening gives room to wait.
  function shutter(x,y,z,delay){
    const closed=[];
    for(const side of [-1,1]){
      post(x,y+5,z+side*2,16,core);
      post(x,y+6,z+side*2,1,signal);
    }
    box(x,y+5,z,3/4,1,3,copper);
    box(x,y+6,z,.5,1,.5,light);
    for(let i=-1;i<=1;i++)for(let h=1;h<=4;h++){
      closed.push([x,y+h,z+i,h===2?amber:red]);
    }
    // The next window follows the runner. Keep the existing 21-tick open time.
    animated('e2h',21,[closed,[]],(42-delay)%42);
  }
  function lip(x,y,z,length){
    const mid=x+(length-1)/2;
    // The second bank trades a full runway for a half-width balance beam.
    const width=y===33?1:.5;
    for(let i=0;i<length;i++)box(x+i,y,z,1,3/16,width,'iron_trapdoor');
    box(mid,y-3/16,z,length,1,width*.75,copper);
    box(mid,y-19/16,z,.5,13,width*.75,core);
    if(width===1)arrow(x,y,z,-1,0,signal);
    else box(x,y+.012,z,.55,.012,.16,signal,false);
  }
  lip(-66,33,638,2);shutter(-68,33,638,0);
  lip(-72,33,637,3);shutter(-74,33,638,18);
  lip(-78,33,638,3);cap(-80,34,640,amber);
  lip(-83,35,642,2);shutter(-85,35,642,0);
  lip(-88,35,643,2);shutter(-90,35,642,14);
  lip(-93,35,641,2);shutter(-95,35,641,28);
  cap(-97,35,640);
  dock(-105,36);

  // Eye of the Storm. One clockwise lap, starting below the last corner.
  // World coordinates use the top of each collision shape as its Y.
  pad(-111,36,640,2,1,copper);
  arrow(-111,36,640,-1,1,signal);
  cap(-113,37,642);
  pin(-115,37,644,false);
  const cx=-124,cz=640;
  box(cx,53,cz,11,36,11,core);
  box(cx,54,cz,11,1,11,copper);
  // First face runs west. Rotate the tangent and outward normal together.
  // Each corner is a breather, never a new respawn point.
  const faces=[[-1,0],[0,-1],[1,0],[0,1]];
  for(const [i,[dx,dz]] of faces.entries()){
    const nx=dz,nz=-dx;
    const base=37+4*i;
    function part(u,out,y,len,h,depth,skin,solid=true){
      box(cx+dx*u+nx*out,y,cz+dz*u+nz*out,
        dx?len:depth,h,dx?depth:len,skin,solid);
    }
    const x=cx-6*dx+6*nx,z=cz-6*dz+6*nz;
    box(x,base,z,1.6,.5,1.6,iron);
    box(x,base-.5,z,.8,1,.8,copper);
    arrow(x,base,z,dx,dz,signal);
    // Recessed-looking copper winding below the climbing line, batched with the shell.
    for(const u of [-4,0,4]){
      part(u,5.52,base-2,1.5,base-22,.04,copper,false);
      part(u,5.55,base-2,.75,.3,.02,light,false);
    }
    // A lit stud sits below each catch, clear of the player's feet.
    for(let j=1;j<=3;j++){
      const u=3*j-6,y=base+j+(i===3?1:0);
      const offset=i===0?0:.25;
      if(i===3&&j===1){
        // Climb the outside of the raised brush, then step onto its cap.
        part(u,6,y,1,4,1,copper);
        part(u,6+19/32,y,1,3,3/16,'ladder');
        climbables.push({x:cx+7,y,z:cz+u,w:1,d:1,th:3,facing:'E'});
      }else{
        const bar=(i===2&&j!==2)||(i===3&&j===2);
        const depth=bar?2/16:3/16;
        // A connected bar lies along the face. The iron hatches stand upright.
        if(offset)part(u,5.5+offset/2,y-1,.5,.25,offset,copper);
        part(u,5.5+offset+depth/2,y,bar?1+depth:1,1,depth,bar?'iron_bars':'iron_trapdoor');
      }
      if(i!==3||j!==1)part(u,5.54+offset,y-1.12,.42,.18,.08,light,false);
    }
    // Outside turns. A fin occupies the direct line but leaves the landing visible.
    // Give the first wrap a broad takeoff. Increase projection on the return.
    const fins=[[],[-1.5,1.5],[-4.5,1.5],[1.5]][i];
    for(const u of fins){
      const y=base+u/3+2;
      const reach=i===1?.875:.9375;
      part(u,5.5+reach/2,y+2.5,.375,5,reach,copper);
      part(u,5.51+reach,y+1,.375,.25,.02,amber,false);
    }
  }
  box(-118,54,646,1.6,.5,1.6,iron);
  arrow(-118,54,646,-1,-1,signal);
  // Leave the corner open but stop a direct jump from the last rim to the portal.
  box(-119,56.5,641,1,2.5,7,core);
  box(-119,56.75,641,1,.25,7,copper);
  box(-119,55.25,644.51,.75,.25,.02,light,false);
  arrow(-120,54,643,-1,-1,light);
  arch(cx,54,cz,true,red);
  box(cx,57.4,cz,.25,3.4,3,'nether_portal',false);
  for(const z of [636,644]){
    post(cx,60,z,6,core);
    post(cx,61,z,1,copper);
    box(cx,64,z,.25,3,.25,light);
  }
}
