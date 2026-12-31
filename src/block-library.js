import {skinFor} from './block-skins.js';
import {appendLadder,appendTrapdoor} from './block-models.js';
import {appendBlockProp} from './block-props.js';
import {ladderPanelBox} from './mechanics.js';

const dirt=skinFor('dirt');
// Static, world-aligned ripples share the existing glass and glow batches.
const liquids={water:[0x339cda,0x38a7e8,0x43b5ed,0x53c7ee],lava:[0xf35a1e,0xff7220,0xff8f23,0xffb62d]};

// The map already supplies baked shapes for fences, stairs, walls and gates.
export function appendMapBlock(groups,p,skin){
 const {x,y,z,w,th:h,d,name:n}=p;
 const {color:c,tile:slot}=skin;
 if(n==='ladder')return appendLadder(groups[0],x,y-h/2,z,w,h,d);
 if(n.endsWith('_trapdoor'))return appendTrapdoor(groups[0],x,y-h/2,z,w,h,d,n,c,h===1);
 if(n==='flower_pot')return appendBlockProp(groups[0],p);
 if(n==='grass_block'){
  groups[0].push([x,y-.61,z,w,.78,d,dirt.color,dirt.tile],[x,y-.11,z,w,.22,d,c,slot]);
  return;
 }
 const group=/glass|water|cobweb/.test(n)?1:/portal|lantern|lava|fire/.test(n)?2:0;
 const height=/_fence$|_wall$/.test(n)&&h===1.5?1:h;
 const band=liquids[n];
 const tint=band?band[(Math.floor(x*.5)+Math.floor(z)*3+Math.floor(y*.5))&3]:c;
 groups[group].push([x,y-h+height/2,z,w,height,d,tint,slot]);
}

function transform(matrix,[x,y,z,w,h,d]){
 return matrix.makeScale(w,h,d).setPosition(x,y,z);
}

// Trials decodes 8-bit X and 16-bit Z coordinates. Leave one padding bit
// per axis so checking a neighbour cannot wrap onto a different row.
const strideZ=512,strideY=strideZ*131072;
function unitKey([x,y,z,w,h,d]){
 if(w!==1||h!==1||d!==1||!Number.isInteger(x-.5)||!Number.isInteger(y-.5)||!Number.isInteger(z-.5))return null;
 return x+z*strideZ+y*strideY;
}

// Operate only on the temporary opaque render list, after expanding props.
// Other tiles may stream out, so only neighbours in this same batch count.
export function trimTrialInterior(boxes){
 const cells=new Set();
 for(const box of boxes){
  const key=unitKey(box);
  if(key!==null)cells.add(key);
 }
 let kept=0;
 for(const box of boxes){
  const k=unitKey(box);
  if(k!==null&&cells.has(k-1)&&cells.has(k+1)&&cells.has(k-strideZ)&&cells.has(k+strideZ)
    &&cells.has(k-strideY)&&cells.has(k+strideY))continue;
  boxes[kept++]=box;
 }
 boxes.length=kept;
}

// Shared by streamed Trials tiles and the course-wide mechanism batch.
// A hinge can move after construction, so include both poses in the bounds.
export function blockBatch(THREE,boxes,material,textured=true,extraBounds=[]){
 const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,boxes.length);
 mesh.matrixAutoUpdate=false;
 const matrix=new THREE.Matrix4(),color=new THREE.Color();
 const bounds=new THREE.Box3(),corner=new THREE.Vector3();
 const cells=textured?new Uint8Array(boxes.length*2):null;
 function include([x,y,z,w,h,d]){
  bounds.expandByPoint(corner.set(x-w/2,y-h/2,z-d/2));
  bounds.expandByPoint(corner.set(x+w/2,y+h/2,z+d/2));
 }
 boxes.forEach((box,i)=>{
  const slot=box[7];
  if(cells){cells[i*2]=slot%4;cells[i*2+1]=3-(slot>>2)}
  include(box);
  mesh.setMatrixAt(i,transform(matrix,box));
  mesh.setColorAt(i,color.setHex(box[6]));
 });
 extraBounds.forEach(include);
 if(cells)mesh.geometry.setAttribute('skinCell',new THREE.InstancedBufferAttribute(cells,2));
 mesh.geometry.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
 mesh.frustumCulled=true;
 return mesh;
}

function boards(box,vertical){
 const out=[];
 appendTrapdoor(out,box.x,box.y-box.th/2,box.z,box.w,box.th,box.d,'oak_trapdoor',undefined,vertical);
 return out;
}

export function courseModels(THREE,plats,rt,material){
 const boxes=[],other=[],doors=new Map();
 // Do not remove props from the route, collision world or checkpoint list.
 const terrain=plats.filter(p=>!appendBlockProp(boxes,p));
 for(const l of rt.ladders){
  const q=ladderPanelBox(l);
  appendLadder(boxes,q.cx,q.cy,q.cz,q.sx,q.sy,q.sz);
 }
 for(const td of rt.trapdoors){
  const open=boards(td.openBox,true),closed=boards(td.closedBox,false);
  doors.set(td,{offset:boxes.length,open,closed});
  boxes.push(...(td.open?open:closed));
  other.push(...(td.open?closed:open));
 }
 if(!boxes.length)return {terrain,mesh:null};
 const mesh=blockBatch(THREE,boxes,material(),true,other);
 if(doors.size){
  const matrix=new THREE.Matrix4();
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rt.onTrapdoor=td=>{
   const entry=doors.get(td),next=td.open?entry.open:entry.closed;
   for(let i=0;i<next.length;i++)mesh.setMatrixAt(entry.offset+i,transform(matrix,next[i]));
   mesh.instanceMatrix.needsUpdate=true;
  };
 }
 return {terrain,mesh};
}
