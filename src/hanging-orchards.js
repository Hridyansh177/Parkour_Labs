// The mill roof opens onto two suspended gardens. Walkable tops use the
// shared course grid. Distant terraces and hanging fruit are render-only.
export function buildOrchards({box,pad,post,arch,arrow,climbables,wood,dark,log,stone,main,bonus,light}){
  const pale='birch_planks',leaf='oak_leaves',fruit='orange_wool',roof='oxidized_copper';
  function tree(x,y,z,color){
    post(x,y+5,z,11);
    box(x,y+7,z,3,2,3,leaf,false);
    box(x,y+8,z,2,1,2,'lime_wool',false);
    for(const sign of [-1,1])box(x+sign,y+5,z+sign,.65,.7,.65,color,false);
  }
  function trellis(x,y,z){
    for(const side of [-1,1]){
      post(x+2*side,y+4,z,9);
      box(x+2*side,y+4.8,z,1,.8,1.5,leaf);
    }
    box(x,y+4.5,z,3,.5,1,dark);
    box(x,y+5.5,z,3,1,1.5,leaf);
    box(x,y+4,z,.6,.65,.6,fruit,false);
  }
  // Each first marker is six blocks past the first catch on its lane.
  pad(0,6,110,1,4,pale);pad(-7,6,106,4,1,pale);
  for(const s of [-1,1]){
    pad(s,6,110,1,4,main);pad(-7,6,106+s,4,1,bonus);
  }
  arrow(0,6,108,0,1,main);arrow(-2,6,106,-1,0,bonus);
  pad(-2,6,115,5,9,wood);arch(0,6,116,false,main);
  pad(-17,6,104,9,5,wood);arch(-10,6,106,true,bonus);

  // The orchard folds back on itself around a double row of fruit trees.
  // Enter high, drop between the roots and exit across the upper boughs.
  pad(1,7,125,2,3,pale);trellis(2,7,127);
  arrow(2,7,126,0,1,main);
  pad(2,5,129,2,2,dark);arrow(2,5,130,-1,0,light);
  for(const x of [-1,2]){
    tree(x,6,133,fruit);
    box(x,7,133,2,1,1,log);
  }
  pad(-1,6,130,1,1,wood);pad(-4,6,131,1,2,wood);
  pad(-5,7,135,2,3,pale);trellis(-4,7,135);
  arrow(-4,7,137,1,0,main);
  box(-1,8,137,1,1,2,log);
  box(2,8,137,1,1,2,log);
  for(const x of [-1,2])box(x,7,135.5,.6,.6,4,dark);
  pad(4,9,139,1,1,main);pad(1,8,141,1,1,main);
  pad(-2,8,144,5,10,pale);arch(0,8,146,false,main);

  // Irrigation Locks. Chase the channel left, cross its narrow open slot
  // sideways and turn onto a shelf of fixed horizontal hatch panels.
  pad(2,8,156,1,4,stone);pad(1,8,159,1,1,stone);arrow(2,8,159,-1,0,light);
  pad(-3,8,159,3,2,stone);pad(0,8,159,1,1,main);
  for(const z of [157,161])box(0,12,z,1,8,3,stone);
  box(0,12,159,1,1,1,roof);
  box(0,10,158.5+3/32,1,1,3/16,'oak_trapdoor');
  box(0,9,158.5+3/32,1,1,3/16,'oak_trapdoor');
  // The two open hatches are at different heights on opposite banks.
  for(const [x,y,z] of [[-4,9,162],[-2,10,165]]){
    box(x,y,z,1,3/16,1,'oak_trapdoor');
    post(x-1,y,z,8,stone);
  }
  pad(-3,9,167,2,2,main);arrow(-2,9,168,1,0,light);
  // Two valve handles project from opposite sides of the end wall.
  box(-2,14,171,4,13,1,stone);
  box(1,9,168,1,3/16,1,'oak_trapdoor');
  box(2,9,171,1,3/16,1,'oak_trapdoor');
  post(1,14,171,13,roof);
  box(2,13,171,.5,.5,.5,'lantern',false);
  pad(-2,9,174,5,10,pale);arch(0,9,176,false,main);

  // Spill Basket. A wall separates the takeoff from the exit until the
  // runner is inside the basket. A five-block drop feeds a two-block rise.
  pad(-3,10,185,2,2,wood);pad(-5,11,188,3,3,main);
  arrow(-4,11,190,0,1,light);
  box(-1,16,190,1,14,9,stone);
  box(-6,13,194,1,11,7,dark);box(-3.5,13,198,4,11,1,dark);
  box(-3.5,16,190,4,2.75,1,roof);
  pad(-5,6,192,3,5,'slime_block');
  arrow(-4,6,196,1,0,light);
  pad(-1,8,196,3,1,main);arrow(1,8,196,1,0,light);
  pad(4,9,197,1,2,stone);pad(4,10,201,1,1,stone);pad(1,11,202,1,1,stone);
  box(2.5,15,199,2,13,1,roof);
  box(2.5,16,199,3,1,1,leaf);
  pad(-3,12,204,7,12,stone);arch(0,12,206,false,main);

  // Fruit Crates. Circle the outside of the cage, then cut back inside.
  pad(-20,7,104,1,2,'barrel');
  pad(-23,8,103,1,1,'barrel');pad(-26,8,103,1,1,'barrel');
  tree(-23,7,105,'red_wool');tree(-26,7,105,fruit);
  box(-24.5,10,105,2,6,1,dark);
  pad(-28,9,105,1,1,pale);arrow(-28,9,105,0,1,bonus);
  pad(-28,9,108,1,1,'barrel');pad(-31,8,110,1,1,'barrel');
  tree(-31,7,108,fruit);tree(-34,7,108,'red_wool');
  box(-32.5,10,108,2,6,1,dark);
  pad(-34,9,110,1,1,pale);pad(-36,8,107,1,1,bonus);
  pad(-47,8,104,10,5,wood);arch(-40,8,106,true,bonus);

  // Glasshouse Eaves. Jump between projecting window sills.
  box(-58,13,102,19,10,1,'glass');
  box(-58,14,102,19,1,4,roof);
  for(const x of [-49,-54,-62,-67])post(x,13,103,11,dark);
  // The sills alternate inside and outside the greenhouse frame.
  pad(-51,8,106,2,1,pale);pad(-54,9,104,1,1,stone);
  pad(-57,10,106,1,1,roof);pad(-59,9,104,1,1,dark);
  arrow(-59,9,104,0,1,bonus);
  box(-61,13,104,1,10,3,'glass');
  box(-60,9,107,1,3/16,1,'oak_trapdoor');
  box(-63,9,107,1,3/16,1,'oak_trapdoor');
  pad(-65,10,105,1,1,pale);
  box(-66,14,105,1,10,1,roof);
  pad(-67,10,107,1,1,bonus);
  pad(-78,9,104,10,5,wood);arch(-70,9,106,true,bonus);

  // Graft Line. Round the glass wall onto a low catch on its far side.
  // Climb toward -Z, step onto the backing wall and turn toward the arch.
  pad(-83,9,107,3,1,pale);arrow(-83,9,107,0,1,bonus);
  box(-84,14,105,1,11,5,'glass');
  pad(-87,8,108,3,1,bonus);
  for(const x of [-87,-86]){
    post(x,11,107,9,log);
    for(let y=9;y<=11;y++){
      box(x,y,107.5+3/32,1,1,3/16,'ladder');
      climbables.push({x,y,z:108,w:1,d:1,th:1,facing:'S'});
    }
  }
  arrow(-87,11,107,-1,0,bonus);
  pad(-90,10,105,1,1,dark);
  box(-92,15,106,3,14,1,'glass');
  box(-92,11,103,1,3/16,1,'oak_trapdoor');
  post(-95,11,105,10);post(-96,12,108,11);
  pad(-99,11,107,1,1,bonus);
  pad(-105,10,104,5,5,pale);arch(-103,10,106,true,bonus);
  box(-103,13.4,106,.25,3.4,3,'nether_portal',false);

  // Hung baskets and shelf brackets share the existing opaque batch.
  for(const [x,z,h] of [[-23,103,8],[-26,103,8],[-31,110,8],[-34,110,9]]){
    const sign=z<106?1:-1;
    box(x,h-1,z+sign,.5,.5,2.5,dark);
    box(x,h+4,z+sign,.16,4,.16,'chain');
  }
  for(const [x,z,h] of [[-28,105,9],[-28,108,9],[-36,107,8]]){
    box(x,h-1,z,.6,9,.6,log);
  }
  for(const x of [-60,-63])box(x,8.81,105.5,.4,.4,3.5,roof);
  // Repeated suspended planters and hanging fruit silhouette the two lanes.
  function planter(x,y,z,color){
    box(x,y,z,6,2,6,dark,false);
    box(x,y+.5,z,6,.5,6,'moss_block',false);
    box(x,y-2,z,4,2,4,stone,false);
    tree(x,y,z,color);
  }
  for(let i=0;i<6;i++){
    planter(12,4+i,118+i*15,i%2?fruit:'red_wool');
    planter(-13,4+i,125+i*15,i%2?'red_wool':fruit);
  }
  for(let i=0;i<5;i++){
    planter(-23-17*i,5+i,98,fruit);
    planter(-32-17*i,5+i,119,'red_wool');
  }
}
