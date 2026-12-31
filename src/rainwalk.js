// Easy ending. Each broken gutter curves out around the mouth of a
// rain collector and back to a dry landing before the next turn.
export function buildRainwalk({box,pad,arch,arrow,light}){
  const rim='oxidized_copper',lip='cut_copper',white='quartz_block',green='lime_wool';
  pad(9,29,638,9,5,white);
  arch(10,29,640,true,green);
  box(10,35.5,640,.8,1.5,.8,white);
  arrow(16,29,640,1,1,green);

  // The central downpipe blocks a straight jump. The flared catch basin
  // sits high above the route and pours behind the outside lip.
  function collector(x,y,side,reach){
    box(x,y+5,640,4,17,3,rim);
    box(x,y+6,640,5,1,4,lip);
    box(x,y+7,640,6,1,5,rim);
    box(x,y+7.2,640,5,.2,4,'water',false);
    box(x,y+6,640+side*2.5,2,1,1,white);
    box(x,y+6,640+side*3.1,1.8,18,.2,'water',false);
    for(const s of [-1,1]){
      box(x+s*2.5,y+5.5,640+side*2.5,.5,.5,.5,light,false);
    }
    // Lower brackets stop beneath the catch, clear of the jump gaps.
    box(x,y-1,640+side*reach,2,2,1,lip);
    box(x,y-3,640+side*(reach+2)/2,1,1,reach-1,rim);
  }
  function ledge(x,y,z){
    pad(x,y,z,2,2,rim);
    box(x+.5,y-1,z+.5,2,.4,2,lip);
    box(x+.5,y-1.4,z+.5,1,10,1,rim);
  }
  // First bank drops, second reverses and rises, third swings wider.
  for(const [x,side,reach,inY,lipY,outY,landY] of [
    [24,1,4,28,28,29,30],
    [39,-1,4,30,31,30,30],
    [54,1,5,31,31,32,32]
  ]){
    collector(x,lipY,side,reach);
    ledge(x-4,inY,side>0?642:637);
    pad(x-1,lipY,640+side*reach-(side<0?1:0),3,2,white);
    arrow(x,lipY,640+side*reach,1,-side,green);
    ledge(x+3,outY,side>0?642:637);
    if(x<54){
      pad(x+7,landY,639,2,3,white);
      box(x+7.5,landY-1,640,1.5,13,2,rim);
      arrow(x+8,landY,640,1,-side,green);
    }
  }
  pad(61,32,638,7,5,white);
  arrow(62,32,640,1,0,green);
  arch(65,32,640,true,green);
  box(65,35.4,640,.25,3.4,3,'nether_portal',false);
  for(const side of [-1,1]){
    box(65,36,640+side*3,1,1,1,light);
    box(65,35,640+side*3,.6,14,.6,'water',false);
  }
}
