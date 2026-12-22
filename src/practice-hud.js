// Practice overlay helpers: F3-style coordinates, F3 yaw and a "Last Timing" readout.
// Pure functions only (no DOM, no physics changes). The overlay is display-only.
//
// Yaw: the engine's yaw 0 faces -Z, Minecraft F3 yaw 0 faces +Z (unchanged in 1.18.1). forward = (-sin, -cos) here and
// (-sin, +cos) in the real game, so F3 yaw = 180 - engine yaw (normalised to [-180, 180)).
// Timing: inputs are sampled once per 50 ms tick, like the real client. Names and definitions follow the
// captions of the supplied fundamentals video:
//   Jam        = movement key and Jump pressed on the same tick
//   HH n       = movement key pressed n ticks (n x 50 ms) before Jump ("headhitter")
//   Pessi -n   = Jump first, movement key n ticks later; Max Pessi is -1 tick
//   FMM n      = sprint pressed n ticks after a Jam / HH jump made without sprint; Max FMM is 1 tick
//   BW prefix  = the same timing with the Back key instead of Forward (BWJam, BWHH n)
// "Unshift Tap" is shown in the video but its exact definition was not confirmed, so it is not implemented.
// Real milliseconds are not measured; the readout shows ticks x 50 ms.

const norm=v=>((v%360)+540)%360-180;

export const f3Yaw=yawRad=>norm(180-yawRad*180/Math.PI);

// Which axis the camera is closest to, as the F3 "Facing" readout shows it.
export const facingAxis=yawRad=>Math.abs(Math.sin(yawRad))>Math.abs(Math.cos(yawRad))?'X':'Z';

// Neo lab lines are 1 wide and centred on 0, so their block edges sit at ±0.5. Shifting the
// across-line axis by 0.5 puts block edges on whole numbers, the way the tutorial's world does,
// so a real "X ends in .863 / .137" instruction can be matched directly.
export const gridShift=lab=>lab&&lab.neo
  ?{x:lab.neo.axis==='Z'?.5:0,z:lab.neo.axis==='X'?.5:0}
  :{x:0,z:0};

export function createTimingTracker(){
  let n=0,mAt=null,jPrev=false,sPrev=false,last='-',pessi=null,fmm=null;
  const ms=d=>`${d*50}ms`;
  return {
    // Call once per physics tick with the inputs about to be applied. `ground` is the state before the
    // tick; a jump only counts when it can actually leave the ground.
    step({forward=false,back=false,sprint=false,jump=false,ground=false,queued=false}={}){
      n++;
      const move=forward||back,pre=forward?'':'BW';
      if(move){if(mAt===null)mAt=n}else mAt=null;
      const sEdge=sprint&&!sPrev;sPrev=sprint;
      const edge=(jump&&!jPrev)||queued;jPrev=jump;
      // Movement key pressed after a jump with no movement key: Pessi (-n ticks, Max Pessi at -1).
      if(pessi){
        const d=n-pessi.at;
        if(d>12)pessi=null;
        else if(move&&mAt===n){last=d===1?`${pre}Max Pessi (${ms(1)})`:`${pre}Pessi -${d} Ticks (${ms(d)})`;pessi=null}
      }
      // Sprint pressed after a Jam / HH jump made without sprint: FMM (Max FMM at 1 tick).
      if(fmm){
        const d=n-fmm.at;
        if(d>8)fmm=null;
        else if(sEdge){last=d===1?`Max FMM (${ms(1)})`:`FMM ${d} Ticks (${ms(d)})`;fmm=null}
      }
      if(edge&&ground){
        pessi=null;fmm=null;
        if(!move){last='Jump (no forward)';pessi={at:n}}
        else{
          const d=n-mAt;
          last=d===0?`${pre}Jam`:d<=8?`${pre}HH ${d} Tick${d>1?'s':''} (${ms(d)})`:`${forward?'Forward':'Back'} held (no timing)`;
          if(!sprint)fmm={at:n};
        }
      }
      return last;
    },
    get last(){return last},
    reset(){n=0;mAt=null;jPrev=false;sPrev=false;last='-';pessi=null;fmm=null}
  };
}

export function overlayLines({x,y,z,yawRad,timing='-',shift={x:0,z:0}}){
  const f=f3Yaw(yawRad);
  const lines=[
    `X: ${(x+shift.x).toFixed(5)}`,
    `Y: ${y.toFixed(5)}`,
    `Z: ${(z+shift.z).toFixed(5)}`,
    `F: ${f.toFixed(3)}° → ${facingAxis(yawRad)}`,
    `Last Timing: ${timing}`
  ];
  if(shift.x||shift.z)lines.push('(block edges on whole numbers)');
  return lines;
}

// Keystroke display (all modes): W on top, A S D below, then Sneak / Sprint / Space, like the tutorial footage.
// `down` is a predicate on key codes, `B` the active key bindings. Returns rows of {label, on, wide}.
export function keyRows(down,B){
  const k=(label,code,wide=false)=>({label,on:!!down(code),wide});
  return [
    [k('W',B.f)],
    [k('A',B.l),k('S',B.b),k('D',B.r)],
    [k('Sneak',B.sneak,true),k('Sprint',B.sprint,true)],
    [k('Space',B.jump,true)]
  ];
}

// Keep cumulative times from one completed PB. A shortcut can skip a checkpoint,
// so compare course numbers rather than the order in which pads were touched.
export function createSplits(best,saved){
  const baseline=saved?.time===best?saved?.times:null;
  const rows=[],times={};
  const difference=(time,ref)=>Number.isFinite(ref)?Math.round((time-ref)*100)/100:null;
  return {
    rows,
    mark(number,time){
      times[number]=time;
      const row={number,time,delta:difference(time,baseline?.[number])};
      rows.push(row);
      return row;
    },
    finish(time){
      const pb=best===undefined||time<best;
      // Old saves have only a finish time. A tie can supply the missing splits.
      const record=pb||(!baseline&&time===best)?{time,times}:null;
      return {pb,record,delta:difference(time,best)};
    }
  };
}
