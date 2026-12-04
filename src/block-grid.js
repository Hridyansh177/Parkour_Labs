// Block-grid authoring layer for the training library. Pure data -> data (no DOM, no physics).
//
// It does NOT add a schema or any mechanic: it only turns INTEGER block coordinates into the project's existing
// explicit `platforms` / `statics` / `decor` records (see course-builder.js), so every solid edge lies on a block boundary.
//
// Frames: a frame is {ox, oz, h} - a world-space origin and a heading (N|E|S|W). Local coordinates are
//   f  = forward distance from the origin to a box's NEAR edge (blocks, along the heading)
//   l  = lateral offset of a box's LEFT edge from the origin (blocks, + = to the pilot's right)
//   fl = length along the heading, wl = width across it
//   y  = top level of a platform (integer; the start platform is at y 0). Walls / ceilings take y0 (underside) .. y1 (top).
// Heading N = -Z (the direction every course runs), E = +X, S = +Z, W = -X.
//
// `route` = platforms in play order. `gate:true` marks a platform whose jump carries the course's technique (a Neo,
// head-hitter, ...); the course tests use gates to detect route bypasses.

const AXES={N:{f:[0,-1],r:[1,0]},E:{f:[1,0],r:[0,1]},S:{f:[0,1],r:[-1,0]},W:{f:[-1,0],r:[0,-1]}};

// world-space [x0,x1,z0,z1] of a local box
export function worldBox(fr,f,l,fl,wl){
  const A=AXES[fr.h],c=[
    [fr.ox+A.f[0]*f+A.r[0]*l, fr.oz+A.f[1]*f+A.r[1]*l],
    [fr.ox+A.f[0]*(f+fl)+A.r[0]*(l+wl), fr.oz+A.f[1]*(f+fl)+A.r[1]*(l+wl)]];
  return [Math.min(c[0][0],c[1][0]),Math.max(c[0][0],c[1][0]),Math.min(c[0][1],c[1][1]),Math.max(c[0][1],c[1][1])];
}

export function layout({startBox}){
  const out={route:[],statics:[],decor:[],gates:[],n:{p:0,w:0,c:0}};
  let fr={ox:0,oz:0,h:'N'},cursor=0;
  const L={
    out,
    // set the current frame; the cursor (far edge of the previous platform, in this frame) restarts at `cursor`
    frame(ox,oz,h='N',cur=0){fr={ox,oz,h};cursor=cur;return L},
    // platform with its near edge `gap` blocks beyond the cursor (previous platform's far edge)
    next({gap,l,fl,wl,y=0,role='normal',id,gate=false,surface}){
      const f=cursor+gap;return L.plat({f,l,fl,wl,y,role,id,gate,surface});
    },
    plat({f,l,fl,wl,y=0,role='normal',id,gate=false,surface}){
      const [x0,x1,z0,z1]=worldBox(fr,f,l,fl,wl),pid=id||`p${++out.n.p}`;
      out.route.push({id:pid,x:(x0+x1)/2,y,z:(z0+z1)/2,width:x1-x0,depth:z1-z0,height:1,role,...(surface?{surface}:{})});
      if(gate)out.gates.push(pid);cursor=f+fl;return L;
    },
    // solid wall: y0 = underside, y1 = top (both integer block levels)
    wall({f,l,fl,wl,y0,y1,id}){return L.solid('wall',{f,l,fl,wl,y0,y1,id})},
    ceil({f,l,fl,wl,y0,y1,id}){return L.solid('ceiling',{f,l,fl,wl,y0,y1,id})},
    solid(kind,{f,l,fl,wl,y0,y1,id}){
      const [x0,x1,z0,z1]=worldBox(fr,f,l,fl,wl),n=kind==='wall'?++out.n.w:++out.n.c;
      out.statics.push({kind,id:id||`${kind==='wall'?'w':'c'}${n}`,x:(x0+x1)/2,y:y1,z:(z0+z1)/2,width:x1-x0,depth:z1-z0,height:y1-y0});
      return L;
    },
    sign(opts){out.decor.push({kind:'sign',...opts});return L},
    at(){return {...fr,cursor}}
  };
  return L;
}

// Assemble a playable course definition in the project's schema from a layout.
//   start: {x0,z0,w,d} integer block box of the start platform (y 0)
export function libraryCourse({id,name,tier,difficulty,estimate,medals,requires,description,techniques,training,start,notes,build}){
  const L=layout({});build(L);
  const s={x:start.x0+start.w/2,y:0,z:start.z0+start.d/2,width:start.w,depth:start.d,heading:'N'};
  return {
    id,name,difficulty,category:'skill',estimate,medals,requires,description,
    start:s,
    sections:[
      ...(L.out.statics.length?[{id:'obstacles',order:-1,statics:L.out.statics}]:[]),
      {id:'route',order:0,platforms:L.out.route,decor:L.out.decor}
    ],
    library:{tier,techniques,training,notes:notes||[],gates:[...L.out.gates]}
  };
}
