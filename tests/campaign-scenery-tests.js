import assert from 'node:assert/strict';
import {MAIN_ROUTES,buildCourse} from '../src/courses.js';
import {routeDetails,routeSkins} from '../src/final-routes.js';

const scenes={
 'quay-v2':'harbour',beacon:'beacon',spring:'spring',delta:'delta',tunnel:'tunnel',
 bell:'bell',duct:'vent',corner:'window-walk',wire:'crane',spillway:'spillway',
 pinch:'needle',vault:'vault',freight:'freight',skate:'slalom',relay:'relay',
 drift:'drift',thaw:'breakwater',spire:'clockwork',switchback:'switchback',summit:'summit'
};
const epsilon=1e-5;

// An overlap is harmless when another solid completely hides it. Partition
// the shared rectangle at the edges of boxes just in front of the faces.
function exposed(boxes,a,b,axis,side){
 const plane=a[side][axis];
 if(Math.abs(plane-b[side][axis])>epsilon)return false;
 const u=(axis+1)%3,v=(axis+2)%3;
 const left=Math.max(a.lo[u],b.lo[u]),right=Math.min(a.hi[u],b.hi[u]);
 const bottom=Math.max(a.lo[v],b.lo[v]),top=Math.min(a.hi[v],b.hi[v]);
 if(right-left<epsilon||top-bottom<epsilon)return false;
 const front=plane+(side==='lo'?-1:1)*epsilon*2;
 const cover=boxes.filter(t=>t.lo[axis]<front&&t.hi[axis]>front&&
  t.lo[u]<right&&t.hi[u]>left&&t.lo[v]<top&&t.hi[v]>bottom);
 const cuts=(d,min,max)=>[min,...cover.flatMap(t=>[t.lo[d],t.hi[d]])
  .filter(n=>n>min&&n<max).sort((x,y)=>x-y),max];
 const xs=cuts(u,left,right),ys=cuts(v,bottom,top);
 for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
  if(xs[i]-xs[i-1]<epsilon||ys[j]-ys[j-1]<epsilon)continue;
  const x=(xs[i]+xs[i-1])/2,y=(ys[j]+ys[j-1])/2;
  if(!cover.some(t=>t.lo[u]<x&&t.hi[u]>x&&t.lo[v]<y&&t.hi[v]>y))return true;
 }
 return false;
}

const conflicts=[];
for(const c of MAIN_ROUTES){
 const key=c.id.replace(/^route-(city-)?/,'');
 const module=await import('../src/'+scenes[key]+'.js');
 const draw=Object.entries(module).find(([name])=>name.endsWith('Scene'))[1];
 const {solids}=buildCourse(c);
 for(const detail of [false,true]){
  const boxes=[];
  function box(x,y,z,w,h,d,color,lit=false){
   boxes.push({lo:[x-w/2,y,z-d/2],hi:[x+w/2,y+h,z+d/2],material:color+(lit?'*':'')});
  }
  if(routeSkins[c.id])routeDetails(c.id,solids,box);
  draw(box,detail,solids);
  const count=boxes.length;
  for(const p of solids)box(p.x,p.y-(p.th||1),p.z,p.w,p.th||1,p.d,p.id);
  const floor=boxes.find(t=>t.hi[0]-t.lo[0]>80&&t.hi[2]-t.lo[2]>80);
  for(let j=0;j<count;j++)for(let k=j+1;k<boxes.length;k++){
   const a=boxes[j],b=boxes[k];
   if(a.material===b.material)continue;
   for(const side of ['lo','hi'])for(let axis=0;axis<3;axis++){
    // The underside of the scenery floor is outside the playable area.
    if(axis===1&&side==='lo'&&floor&&a.lo[1]<=floor.hi[1])continue;
    if(exposed(boxes,a,b,axis,side))
     conflicts.push([c.name,detail,side+'xyz'[axis],a,b]);
   }
  }
 }
}
assert.deepEqual(conflicts,[]);
console.log('Campaign scenery has no exposed coplanar color conflicts at either detail setting');
