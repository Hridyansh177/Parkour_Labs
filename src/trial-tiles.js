// Shared spatial queries and timed platform outlines for Trials maps.
export function composite(){
  return {
    tiles:[],
    query(bb){
      const out=[];
      for(const t of this.tiles)t.world.query(bb,out);
      return out;
    },
    columnPieces(x,z){
      const out=[];
      for(const t of this.tiles)out.push(...t.world.columnPieces(x,z));
      return out;
    },
    raycast(o,d,max){
      let best=null;
      for(const t of this.tiles){
        const hit=t.world.raycast(o,d,best?best.t:max);
        if(hit)best=hit;
      }
      return best;
    }
  };
}
export function outlines(f,index){
  const current=f.tiles[index].blocks,next=f.tiles[(index+1)%f.tiles.length].blocks;
  const lines=[];
  function edges(from,to,type){
    if(f.id==='e2h'){
      // Vertical stripes mark the actual closing lanes, including the empty phase.
      for(const p of from)if(p.name!=='barrier')lines.push({x:p.x,y:p.y-.5,z:p.z,w:.16,h:.82,d:.16,type});
      return;
    }
    const key=(x,y,z)=>x+','+y+','+z;
    const cells=new Set(from.map(p=>key(p.x,p.y,p.z)));
    const other=new Set(to.map(p=>key(p.x,p.y,p.z)));
    for(const p of from){
      if(other.has(key(p.x,p.y,p.z))||cells.has(key(p.x,p.y+1,p.z)))continue;
      // Short dashes outline future pads. Continuous edges trace departing pads.
      const w=Math.max(.25,p.w),d=Math.max(.25,p.d),scale=type==='next'?.53:1;
      for(const sign of [-1,1]){
        if(!cells.has(key(p.x+sign,p.y,p.z)))lines.push({x:p.x+sign*(w/2-.04),y:p.y+.02,z:p.z,w:.07,h:.035,d:d*scale,type});
        if(!cells.has(key(p.x,p.y,p.z+sign)))lines.push({x:p.x,y:p.y+.02,z:p.z+sign*(d/2-.04),w:w*scale,h:.035,d:.07,type});
      }
    }
  }
  edges(current,next,'leaving');edges(next,current,'next');
  return lines;
}
