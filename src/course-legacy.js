// Adapter for the ORIGINAL positional course format:
//   { id, name, diff, est, medals, steps: [[gap, dy, xOffset, width, type, optionalWall], ...] }
//   type: 'n' | 'ice' | 'slime' | 'cp' | 'finish';  optionalWall = [xOffset, depth, width, thickness]
// fromLegacy() converts such a course into the named-property schema documented in course-builder.js.
// It is pure data -> data and has no dependency on the builder, so the old format keeps working
// (build() in course-builder.js applies it automatically) without the new code knowing the tuple layout.

export const isLegacyCourse=c=>!!c&&typeof c==='object'&&Array.isArray(c.steps)&&!Array.isArray(c.sections);

export function fromLegacy(c){
  const steps=c.steps.map(([gap,dy,xOffset,width,type,wall],i)=>{
    const s={gap};
    if(dy)s.rise=dy;
    if(xOffset)s.shift=xOffset;
    s.width=width;
    if(type==='ice'||type==='slime')s.surface=type;
    else if(type==='cp')s.role='checkpoint';
    else if(type==='finish')s.role='finish';
    else if(type!=='n')throw new Error(`legacy course "${c.id}" step ${i+1}: unknown type "${type}"`);
    // The legacy wall always sat mid-gap, its top 2 above the higher neighbouring platform.
    if(wall)s.obstacles=[{kind:'wall',anchor:'gap',lateral:wall[0],length:wall[1],width:wall[2],height:wall[3],topAbove:2}];
    return s;
  });
  return {id:c.id,name:c.name,difficulty:c.diff,category:'course',estimate:c.est,medals:c.medals,requires:[],
    sections:[{id:'main',steps}]};
}
