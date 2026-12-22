// BoxWorld: source solids clipped into a grid of unit cells, like Minecraft's VoxelShape.
// Cells exist so physics can look at a few boxes near a query instead of scanning the world.
// Clipping only uses Math.min/Math.max against integer cell edges (spec 7.2): every piece edge is
// bit-identical to a source edge or an integer, so splitting can never shift a collision result.
import {bounds} from './physics.js';

const CLIP_LIMIT=4096; // above this a source is scanned linearly instead of copied (huge ground planes)
const colKey=(ix,iz)=>`${ix},${iz}`;
const strict=(a,b)=>a.maxX>b.minX&&a.minX<b.maxX&&a.maxY>b.minY&&a.minY<b.maxY&&a.maxZ>b.minZ&&a.minZ<b.maxZ;

// Ray vs box slab test (Amanatides-Woo entry test). Returns the entry distance and the outward
// normal of the face entered. A ray starting inside a box has no entered face, so it is not a hit.
function rayBox(ox,oy,oz,dx,dy,dz,b){
  let tmin=-Infinity,tmax=Infinity,axis=-1,sign=0;
  const o=[ox,oy,oz],d=[dx,dy,dz],lo=[b.minX,b.minY,b.minZ],hi=[b.maxX,b.maxY,b.maxZ];
  for(let i=0;i<3;i++){
    if(d[i]===0){if(o[i]<lo[i]||o[i]>hi[i])return null;continue}
    let t1=(lo[i]-o[i])/d[i],t2=(hi[i]-o[i])/d[i],s=-1;
    if(t1>t2){const t=t1;t1=t2;t2=t;s=1}
    if(t1>tmin){tmin=t1;axis=i;sign=s}
    if(t2<tmax)tmax=t2;
    if(tmin>tmax)return null;
  }
  if(tmax<0||tmin<0||axis<0)return null;
  const face=[0,0,0];face[axis]=sign;
  return{t:tmin,face};
}

export class BoxWorld{
  constructor(){
    this.cells=new Map();      // "ix,iz" -> Map(iy -> Piece[])
    this.oversized=[];         // sources spanning too many cells, scanned on every query
    this.bySolid=new Map();    // source -> { seq, keys:[ix,iy,iz,...], oversized }
    this.order=[];             // live sources in seq order
    this.nextSeq=0;
  }

  static fromSolids(solids){const w=new BoxWorld();for(const s of solids)w.add(s);return w}

  add(solid){
    const seq=this.nextSeq++,rec={seq,keys:[],oversized:false};
    this.bySolid.set(solid,rec);
    this.order.push(solid);
    const[minX,maxX,minY,maxY,minZ,maxZ]=bounds(solid);
    const ix0=Math.floor(minX),ix1=Math.ceil(maxX)-1;
    const iy0=Math.floor(minY),iy1=Math.ceil(maxY)-1;
    const iz0=Math.floor(minZ),iz1=Math.ceil(maxZ)-1;
    if((ix1-ix0+1)*(iy1-iy0+1)*(iz1-iz0+1)>CLIP_LIMIT){
      this.oversized.push({minX,maxX,minY,maxY,minZ,maxZ,src:solid,seq});
      rec.oversized=true;
      return;
    }
    for(let ix=ix0;ix<=ix1;ix++)for(let iz=iz0;iz<=iz1;iz++){
      const ck=colKey(ix,iz);
      let col=this.cells.get(ck);
      if(!col){col=new Map();this.cells.set(ck,col)}
      for(let iy=iy0;iy<=iy1;iy++){
        let arr=col.get(iy);
        if(!arr){arr=[];col.set(iy,arr)}
        arr.push({minX:Math.max(minX,ix),maxX:Math.min(maxX,ix+1),minY:Math.max(minY,iy),maxY:Math.min(maxY,iy+1),
                  minZ:Math.max(minZ,iz),maxZ:Math.min(maxZ,iz+1),src:solid,seq});
        rec.keys.push(ix,iy,iz);
      }
    }
  }

  remove(solid){
    const rec=this.bySolid.get(solid);
    if(!rec)return false;
    if(rec.oversized){
      const i=this.oversized.findIndex(p=>p.src===solid);
      if(i>=0)this.oversized.splice(i,1);
    }else{
      for(let i=0;i<rec.keys.length;i+=3){
        const ix=rec.keys[i],iy=rec.keys[i+1],iz=rec.keys[i+2],ck=colKey(ix,iz);
        const col=this.cells.get(ck);
        if(!col)continue;
        const arr=col.get(iy);
        if(!arr)continue;
        const j=arr.findIndex(p=>p.src===solid);
        if(j>=0)arr.splice(j,1);
        if(!arr.length)col.delete(iy);
        if(!col.size)this.cells.delete(ck);
      }
    }
    this.bySolid.delete(solid);
    const i=this.order.indexOf(solid);
    if(i>=0)this.order.splice(i,1);
    return true;
  }

  has(solid){return this.bySolid.has(solid)}
  solids(){return this.order.slice()}
  get size(){return this.order.length}

  // Strict overlap, like Entity.intersects. The cell range includes cells touching bb's faces by a
  // hair so a piece overlapping by less than the epsilon is still visited; the filter then enforces
  // the strict rule, so touching alone is never a hit.
  query(bb,out=[]){
    const ix0=Math.floor(bb.minX-1e-9),ix1=Math.floor(bb.maxX+1e-9);
    const iy0=Math.floor(bb.minY-1e-9),iy1=Math.floor(bb.maxY+1e-9);
    const iz0=Math.floor(bb.minZ-1e-9),iz1=Math.floor(bb.maxZ+1e-9);
    for(let ix=ix0;ix<=ix1;ix++)for(let iz=iz0;iz<=iz1;iz++){
      const col=this.cells.get(colKey(ix,iz));
      if(!col)continue;
      for(let iy=iy0;iy<=iy1;iy++){
        const arr=col.get(iy);
        if(!arr)continue;
        for(const p of arr)if(strict(p,bb))out.push(p);
      }
    }
    for(const p of this.oversized)if(strict(p,bb))out.push(p);
    return out;
  }

  // Pieces whose x/z half-open range contains (x,z). The point belongs to the cell on its
  // positive side, so a single column is enough; a piece clipped to a cell never leaves it.
  columnPieces(x,z){
    const out=[],col=this.cells.get(colKey(Math.floor(x),Math.floor(z)));
    if(col)for(const arr of col.values())for(const p of arr)
      if(x>=p.minX&&x<p.maxX&&z>=p.minZ&&z<p.maxZ)out.push(p);
    for(const p of this.oversized)
      if(x>=p.minX&&x<p.maxX&&z>=p.minZ&&z<p.maxZ)out.push(p);
    return out;
  }

  cellPieces(ix,iy,iz){
    const col=this.cells.get(colKey(ix,iz));
    return(col&&col.get(iy))||[];
  }

  // No piece of any source overlaps this cell. Stored pieces all overlap their cell, so the cell
  // being occupied is enough; oversized sources are not clipped and must be tested directly.
  isCellFree(ix,iy,iz){
    const col=this.cells.get(colKey(ix,iz));
    if(col&&col.get(iy)&&col.get(iy).length)return false;
    for(const p of this.oversized)
      if(p.maxX>ix&&p.minX<ix+1&&p.maxY>iy&&p.minY<iy+1&&p.maxZ>iz&&p.minZ<iz+1)return false;
    return true;
  }

  // BlockGetter.traverseBlocks for building. The shape clip uses the original
  // segment; only the grid walk extends the endpoints to settle boundary ties.
  clipBlocks(origin,dir,reach){
    const [x,y,z]=origin;
    const dx=x+dir[0]*reach-x,dy=y+dir[1]*reach-y,dz=z+dir[2]*reach-z;
    if(dx*dx+dy*dy+dz*dz<1e-7)return null;
    const ax=x-dx*1e-7,ay=y-dy*1e-7,az=z-dz*1e-7;
    let i=Math.floor(ax),j=Math.floor(ay),k=Math.floor(az);
    const vx=x+dx+dx*1e-7-ax,vy=y+dy+dy*1e-7-ay,vz=z+dz+dz*1e-7-az;
    const sx=Math.sign(vx),sy=Math.sign(vy),sz=Math.sign(vz);
    const tx=vx?sx/vx:Infinity,ty=vy?sy/vy:Infinity,tz=vz?sz/vz:Infinity;
    let u=vx?tx*(dx>0?1-(ax-i):ax-i):Infinity;
    let v=vy?ty*(dy>0?1-(ay-j):ay-j):Infinity;
    let w=vz?tz*(dz>0?1-(az-k):az-k):Infinity;
    let piece=null,t=1,axis=0,inside=false;
    const consider=p=>{
      const x0=Math.max(i,p.minX),x1=Math.min(i+1,p.maxX);
      const y0=Math.max(j,p.minY),y1=Math.min(j+1,p.maxY);
      const z0=Math.max(k,p.minZ),z1=Math.min(k+1,p.maxZ);
      if(x0>=x1||y0>=y1||z0>=z1)return;
      // VoxelShape.clip checks just inside the ray before testing face planes.
      const X=x+dx*.001,Y=y+dy*.001,Z=z+dz*.001;
      if(X>=x0&&X<x1&&Y>=y0&&Y<y1&&Z>=z0&&Z<z1){
        t=.001;piece=p;inside=true;
        axis=Math.abs(dy)>=Math.max(Math.abs(dx),Math.abs(dz))?1:Math.abs(dz)>=Math.abs(dx)?2:0;
        return;
      }
      // AABB.clipPoint uses strict t bounds and a small margin on the other axes.
      const e=1e-7;
      if(Math.abs(dx)>e){
        const a=((dx>0?x0:x1)-x)/dx;
        if(a>0&&a<t&&y+dy*a>y0-e&&y+dy*a<y1+e&&z+dz*a>z0-e&&z+dz*a<z1+e){piece=p;t=a;axis=0}
      }
      if(Math.abs(dy)>e){
        const a=((dy>0?y0:y1)-y)/dy;
        if(a>0&&a<t&&x+dx*a>x0-e&&x+dx*a<x1+e&&z+dz*a>z0-e&&z+dz*a<z1+e){piece=p;t=a;axis=1}
      }
      if(Math.abs(dz)>e){
        const a=((dz>0?z0:z1)-z)/dz;
        if(a>0&&a<t&&x+dx*a>x0-e&&x+dx*a<x1+e&&y+dy*a>y0-e&&y+dy*a<y1+e){piece=p;t=a;axis=2}
      }
    };
    for(;;){
      const parts=this.cells.get(colKey(i,k))?.get(j);
      if(parts)for(const p of parts)consider(p);
      for(const p of this.oversized)consider(p);
      if(piece){
        const face=[0,0,0];face[axis]=-(axis===0?sx:axis===1?sy:sz);
        return {piece,src:piece.src,t:t*reach,point:[x+dx*t,y+dy*t,z+dz*t],face,cell:[i,j,k],inside};
      }
      if(!(u<=1||v<=1||w<=1))return null;
      if(u<v&&u<w){i+=sx;u+=tx}
      else if(v<w){j+=sy;v+=ty}
      else{k+=sz;w+=tz}
    }
  }

  // Nearest piece along a unit ray: grid DDA (Amanatides-Woo) over cells, then the slab test against
  // the pieces in each visited cell; oversized sources are tested once up front.
  raycast(origin,dir,maxDist){
    const[ox,oy,oz]=origin,[dx,dy,dz]=dir;
    let best=null;
    const consider=(p,h,cell)=>{
      if(!h||h.t>maxDist)return;
      if(best&&(h.t>best.t||(h.t===best.t&&p.seq>=best.piece.seq)))return;
      best={piece:p,src:p.src,t:h.t,face:h.face,point:[ox+dx*h.t,oy+dy*h.t,oz+dz*h.t],cell};
    };
    for(const p of this.oversized){
      const h=rayBox(ox,oy,oz,dx,dy,dz,p);
      if(!h||h.t>maxDist)continue;
      // No single cell holds an oversized piece, so report the cell just inside it along the ray.
      const e=1e-9,cell=[Math.floor(ox+dx*(h.t+e)),Math.floor(oy+dy*(h.t+e)),Math.floor(oz+dz*(h.t+e))];
      consider(p,h,cell);
    }
    let ix=Math.floor(ox),iy=Math.floor(oy),iz=Math.floor(oz);
    const sx=dx>0?1:dx<0?-1:0,sy=dy>0?1:dy<0?-1:0,sz=dz>0?1:dz<0?-1:0;
    const tdx=sx?Math.abs(1/dx):Infinity,tdy=sy?Math.abs(1/dy):Infinity,tdz=sz?Math.abs(1/dz):Infinity;
    let tmx=sx===0?Infinity:(sx>0?(ix+1-ox)/dx:(ix-ox)/dx);
    let tmy=sy===0?Infinity:(sy>0?(iy+1-oy)/dy:(iy-oy)/dy);
    let tmz=sz===0?Infinity:(sz>0?(iz+1-oz)/dz:(iz-oz)/dz);
    let t=0;
    while(t<=maxDist){
      const col=this.cells.get(colKey(ix,iz));
      const arr=col&&col.get(iy);
      if(arr)for(const p of arr)consider(p,rayBox(ox,oy,oz,dx,dy,dz,p),[ix,iy,iz]);
      let axis;
      if(tmx<=tmy&&tmx<=tmz)axis=0;else if(tmy<=tmz)axis=1;else axis=2;
      t=axis===0?tmx:axis===1?tmy:tmz;
      if(t>maxDist)break;
      if(axis===0){ix+=sx;tmx+=tdx}
      else if(axis===1){iy+=sy;tmy+=tdy}
      else{iz+=sz;tmz+=tdz}
    }
    return best;
  }
}
