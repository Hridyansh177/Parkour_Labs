// Cloudcatcher medium ending. Follow the canvas ridges to three broken
// collector rings, then climb the sunlit rebound bowls to the crown.
export function buildSunFunnel({box,pad,post,arch,arrow,climbables,main,light}){
  const canvas='white_wool',rim='cut_copper',gold='yellow_wool',mast='dark_oak_planks';
  const jade='oxidized_copper',stone='quartz_block';
  function shelf(x,y,z,material){
    pad(x,y,z,1,1,material);
    box(x,y-1,z,.6,9,.6,jade);
  }
  function dock(y,z,start){
    pad(-2,y,start,5,z+3-start,stone);
    box(0,y-1,z,4,1,4,jade);
    box(0,y-2,z,2,15,2,mast);
    arch(0,y,z-4,false,main);
  }
  dock(29,655,649);
  for(const x of [-.6,.6])box(x,35.25,651,.55,1.25,.8,canvas);

  // Canvas Sails. The raised seam runs across the route. Approach each
  // roof from the opposite side and cut past the mast to the far eave.
  for(const [z,y,s,reach] of [[659,29,-1,4],[671,30,1,5],[683,31,-1,4]]){
    const stripe=s<0?jade:rim;
    post(0,y+9,z+3,19,mast);
    box(-s*1.5,y+9,z+3,2,.8,.25,stripe);
    for(const side of [-1,1]){
      box(side*(reach+2)/2,y+6,z+3,reach+1,.4,.5,mast);
      box(side*(reach+1),y+5.6,z+3,.14,4.6,.14,'chain');
      box(side*(reach+1),y+1,z+3,.8,1,.8,rim);
    }
    pad(Math.min(s,s*2),y,z,2,2,canvas);
    arrow(s*2,y,z+1,s,0,gold);
    pad(s*reach-Math.max(0,s),y+1,z+3,2,2,canvas);
    pad(s*2,y+2,z+5,1,2,stripe);
    pad(-1,y+2,z+6,3,1,canvas);
    arrow(0,y+2,z+6,-s,0,main);
    pad(-s*3,y+1,z+8,1,2,stripe);
    // The arched spars sit underneath the sail, below the running line.
    box(0,y-1,z+6,7,.5,.5,mast);
    box(0,y+1,z+6,.6,2,.5,mast);
    for(const x of [-3,3])box(x,y-1.5,z+6,.25,5,.25,rim);
  }
  dock(32,700,693);

  // Brass Ring. The outside of each ring has split away. Catch a ladder
  // one block below its lip, climb the broken rim and jump back inside.
  for(const [z,y,s,r] of [[705,32,1,4],[717,33,-1,5],[729,34,1,5]]){
    shelf(s*2,y,z,rim);
    pad(s*r,y,z+2,1,2,gold);
    arrow(s*r,y,z+3,s,0,light);
    box(0,y+5,z+4,3,15,4,jade);
    box(0,y+6,z+4,3.5,1,4.5,rim);
    box(0,y+3,z+1.9,1,1,.2,light,false);
    const x=s*(r+1),cz=z+6;
    shelf(x,y-1,cz,jade);
    post(s*r,y+2,cz,13,rim);
    for(let top=y;top<=y+2;top++){
      box(x-s*13/32,top,cz,3/16,1,1,'ladder');
      climbables.push({x,y:top,z:cz,w:1,d:1,th:1,facing:s>0?'E':'W'});
    }
    arrow(s*r,y+2,cz,-s,0,light);
    shelf(s*2,y+1,z+8,rim);
    if(z!==729)shelf(-s,y+1,z+9,gold);
    // A lower ring connects both broken ends well below the catches.
    for(const side of [-1,1]){
      box(side*r,y-4,z+4,1,1,6,rim,false);
      box(0,y-4,z+4+side*3.5,2*r-1,1,1,rim,false);
    }
    box(s*r,y-1,z+2.5,.6,3,.6,mast);
  }
  dock(35,745,738);

  // Sun Funnel. Three six-block drops feed mirrored stairs. Each rebound
  // exits through an open, tall aperture and lands two blocks above slime.
  for(const [z,y,s] of [[748,35,1],[761,36,-1],[774,37,1]]){
    pad(-1,y,z,3,1,main);
    arrow(0,y,z,0,1,light);
    pad(-1,y-6,z+2,3,5,'slime_block');
    box(0,y-7,z+4,3,2,5,jade);
    box(0,y-9,z+4,2,7,3,mast);
    for(const side of [-1,1]){
      post(2*side,y+2,z+6,11,rim);
      box(2*side,y+3,z+6,1,1,1,light);
      box(side*2,y-6,z+3.5,1,2,4,jade);
    }
    box(0,y+3,z+6,3,1,1,gold);
    box(0,y+4,z+6,1,1,1,light);
    pad(Math.min(0,2*s),y-4,z+7,3,1,stone);
    arrow(s,y-4,z+7,s,0,main);
    shelf(4*s,y-3,z+7,rim);
    shelf(6*s,y-2,z+9,gold);
    shelf(4*s,y-1,z+11,rim);
    shelf(2*s,y,z+12,gold);
    if(z===774)shelf(0,y+1,z+12,rim);
  }
  pad(-2,39,787,5,6,stone);
  box(0,38,790,4,1,5,rim);
  arch(0,39,790,false,gold);
  box(0,42.4,790,3,3.4,.25,'nether_portal',false);
}
