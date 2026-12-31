// Cloudcatcher • Hanging Canal. The aqueduct runs north out of the orchard.
// Coordinates are block centres with walking height on the top face.
export function buildCanal({box,pad,post,arch,arrow,climbables,stone,main,bonus,light,animated}){
  const copper='cut_copper',patina='oxidized_copper',iron='iron_block',basalt='blackstone';
  // These ladders face the approaching runner on the west side of a pier.
  function rungs(x,z,low,high){
    for(let y=low+1;y<=high;y++){
      box(x+.5-3/32,y,z,3/16,1,1,'ladder');
      climbables.push({x,y,z,w:1,d:1,th:1,facing:'W'});
    }
  }
  function pier(x,y,z){
    box(x,y-1,z,2,2,2,patina);
    box(x,y-3,z,1.4,17,1.4,stone);
  }
  function gate(z,y){
    pad(-2,y,z-8,5,11,patina);
    arch(0,y,z-6,false,main);
    pier(0,y,z);
  }
  function dock(x,y){
    pad(x-8,y,210,11,5,copper);
    arch(x-6,y,212,true,bonus);
    pier(x,y,212);
  }
  arrow(0,12,214,0,1,light);arrow(2,12,212,1,0,bonus);
  for(const s of [-1,1]){
    pad(s,12,216,1,3,main);pad(4,12,212+s,3,1,bonus);
  }
  pad(0,12,216,1,3,iron);pad(4,12,212,3,1,iron);
  gate(227,12);dock(15,12);

  // Split Current. Jump out along the curved lip of the overflow.
  pad(2,12,232,1,2,copper);
  pad(-1,12,235,1,1,iron);pad(-4,13,237,1,2,copper);pad(-2,12,241,1,1,iron);
  arrow(2,12,233,-1,0,light);
  box(0,11,239,1,.3,19,'water',false);
  box(0,10.85,248,1,17,.6,'water',false);
  box(-4,12,237.5,1,10,2,patina);
  box(-2,11,241,1,9,1,patina);
  box(-2,10,238,4,.5,1,copper);
  arrow(-2,12,241,1,0,light);
  // A horseshoe of corbels runs around the end of the spillway.
  pad(1,12,242,1,1,iron);pad(4,13,242,1,1,copper);
  pad(5,14,245,1,1,iron);pad(3,13,247,1,1,main);
  box(2,18,245,3,15,2,patina);
  box(2,19,245,3.2,1,2.2,copper);
  box(4,17,245,.25,1,.5,light,false);
  for(const [x,y,z] of [[1,12,242],[4,13,242],[5,14,245],[3,13,247]])post(x,y-1,z,9,basalt);
  gate(257,13);

  // Outside Bend. Each moving pad traces a one-block square. Each plate
  // loses a different corner. Read the new edge before transferring.
  box(-2,20,267,3,24,8,stone);
  box(-2,21,267,3.2,1,8.2,copper);
  for(const z of [264,267,270])box(-.43,18,z,.16,3,.45,light);
  for(const [x,z,missing] of [[0,262,2],[1,266,1],[3,270,2]]){
    animated('52',34,[[0,0],[1,0],[1,1],[0,1]].map(([dx,dz])=>
      [[0,0],[1,0],[0,1],[1,1]].filter((_,i)=>i!==missing).map(([i,j])=>[x+dx+i,13,z+dz+j,'pink_wool'])));
  }
  pad(4,13,274,2,2,patina);pad(6,13,275,2,1,iron);
  arrow(5,13,275,1,0,light);
  for(const z of [274,275,276]){
    post(8,15,z,14,copper);rungs(7,z,13,15);
  }
  pad(7,15,278,1,1,iron);pad(4,15,279,1,1,main);
  arrow(7,15,278,-1,0,main);
  gate(287,15);

  // Suspended Trough. Broken stair lips lead into two low sprint jumps.
  // The beams end flush with each takeoff, leaving the landing unobstructed.
  pad(1,13,292,1,2,copper);
  // Climb across three wall brackets before rejoining the covered trough.
  box(0,20,296,2,15,3,basalt);
  pad(-2,14,294,1,1,patina);pad(-4,15,296,1,1,iron);
  pad(-3,16,299,1,1,copper);
  box(-2.5,14,296,3,1,1,patina);
  arrow(-3,16,299,1,0,light);
  pad(-1,16,301,1,4,patina);pad(0,16,306,1,4,patina);
  for(const z of [304,309]){
    for(const x of [-2,1])box(x,20,z,1,12,1,basalt);
    box(-.5,19.5,z,2,1.1,1,copper);
    arrow(z===304?-1:0,16,z-1,0,1,light);
  }
  pad(-1,16,311,1,2,iron);
  pad(-3,17,313,7,9,patina);
  arch(0,17,314,false,main);pier(0,17,318);
  pad(-1,17,322,3,1,light);

  // Rivet Row. The static caps divide the three independently timed spans.
  for(const x of [20,26,32]){
    animated('41',21,[211,213].map(z=>[0,1,2].map(i=>[x+i,12,z,bonus])));
  }
  for(const x of [24,30]){
    pad(x,12,212,1,1,iron);post(x,11,212,14,basalt);
    for(const z of [210,214])post(x,17,z,18,patina);
    box(x,18,212,1,1,5,copper);
  }
  // The end of the moving rail feeds into a fixed wrap.
  post(36,17,212,16,basalt);
  pad(36,12,210,1,1,bonus);
  pad(36,12,214,1,1,bonus);
  dock(45,12);

  // Sight Glass. A slit above the single-block wrap shows the catch.
  // The first ladder ends against a tall pane. Traverse to the right one.
  pad(49,12,212,4,1,iron);
  post(53,14,212,14,copper);post(53,18,212,2,copper);
  box(53,16,212,1,2,1,'glass');
  pad(54,12,212,3,1,iron);arrow(51,12,212,0,-1,bonus);
  pad(58,12,211,2,1,copper);
  post(60,18,211,15,'glass');post(60,15,212,15,patina);
  rungs(59,211,12,14);rungs(59,212,12,15);
  // Leave the upper ladder onto a second outside corner.
  pad(61,15,212,2,1,bonus);arrow(62,15,212,0,1,light);
  post(63,20,212,20,copper);box(63,19,210,1,17,3,'glass');
  pad(64,15,212,1,1,iron);pad(66,14,210,1,1,copper);
  dock(76,14);

  // Bellmouth. A running drop lands in the green basin. The catch is
  // offset far enough to require a rebound before climbing the outlet.
  arrow(77,14,212,1,0,bonus);
  pad(81,6,212,4,3,'slime_block');
  box(82.5,5,213,4,1,3,patina);
  box(83,4,212.5,3,10,2,stone);
  pad(86,9,217,2,1,bonus);
  pad(90,10,217,1,1,copper);
  pad(93,11,215,2,1,iron);
  for(const z of [215,216]){
    post(95,14,z,17,copper);rungs(94,z,11,14);
  }
  pad(96,14,215,2,1,patina);post(98,18,215,20,basalt);
  box(98,15,213,1,3/16,1,'iron_trapdoor');
  pad(101,15,210,5,5,copper);arch(103,15,212,true,bonus);
  box(103,18.4,212,.25,3.4,3,'nether_portal',false);

  // Suspension bents and spillways. Large distant shapes stay in the
  // existing static batches. No particles, independent meshes or clocks.
  for(const z of [233,254,282,298]){
    for(const s of [-1,1]){
      const x=11*s;
      box(x,23,z,1.5,29,2,stone);
      box(x,24,z,2,1,2.4,copper);
      box(x,25,z,.8,1,.8,'lantern');
      box(6*s,22.2,z,.25,14.2,.25,'chain');
    }
    box(0,23,z,20.5,.8,1,patina);
    box(0,8,z,20.5,.6,1,copper,false);
  }
  for(const x of [15,42,73,103]){
    for(const z of [204,223]){
      box(x,20,z,2,25,2,stone);
      box(x,21,z,2.25,1,2.25,patina);
      box(x,23,z,.8,2,.8,'lantern');
    }
    box(x,22,213.5,1,1,17,copper);
  }
  for(const z of [226,251,276,301,326])box(0,-5,z,14,.5,25,'water',false);
  for(const x of [18,40,62,84,106])box(x,-5,212,22,.5,17,'water',false);
}
