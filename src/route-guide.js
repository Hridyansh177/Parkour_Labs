// Landing numbers match the authored route. Compile once, outside the game loop.
const sections={
 'quay-v2':{0:'Hop across the boats to the cargo pier.',2:'Turn right for the pier or jump to the orange crate.',4:'Circle the cargo stacks to the ship.',8:'Cross the gangplank and cut left along the dock.',12:'Turn toward the harbour gate.'},
 beacon:{0:'Climb the ladder and turn right onto the balcony.',3:'Follow the balcony up to the lantern room.',6:'Cross the room and turn right at the exit.',8:'Drop to the lower pier, then follow the steps down.'},
 duct:{0:'Sneak into the vent and turn right.',2:'Stand up past the roof and jump from the stripes.',4:'Sneak through the second vent.',6:'Sprint along the exposed duct and jump right.',9:'Climb the rooftops and turn left at the fan.'},
 delta:{0:'Follow the stepping stones around the river bend.',5:'Walk to the end of the log and turn left.',7:'Jump toward the bank below the waterfall.',10:'Climb beside the falls, then turn right at the top.'},
 spillway:{0:'Link the first three ice posts and brake on stone.',4:'Turn right and drop down the second channel.',7:'Take the outer bend or jump straight to the orange post.',9:'Follow the outer wall back to the checkpoint.',13:'Cross the three ice posts to the far bank.',17:'Turn through the gate and jump late from the last post.'},
 spring:{0:'Run off the rim. Steer right for the narrow gold shelf.',2:'Jump diagonally to the second shaft.',3:'Run off and steer left. Release sneak to bounce.',5:'Jump up to the small step, then cut left to the exit.'},
 tunnel:{0:'Stay low under the beams. Jump from the yellow edge.',2:'Turn left and sprint through the tunnel.',4:'Jump after the last beam and climb onto the train.',6:'Pass left of the vent and jump to the taller car.',8:'Pass right of the vent. Jump down onto the last car.',9:'Clear the vent before turning right to the station.'},
 skate:{0:'Climb the first gate, then drop left around the flag.',4:'Climb right and jump down to the stone turn.',7:'Start on the left side of the first gate.',10:'Drop left around the next flag.',13:'Rise to the first gold stripe, then weave right and left.'},
 bell:{0:'Climb the outer steps or take the orange ledge.',2:'Follow the steps around the tower.',6:'Pass through the arch and climb the outside stairs.',10:'Climb around the far corner and jump diagonally onto the beam.'},
 corner:{0:'Keep right on the sill for the first window.',2:'Climb onto the roof and line up with the high sill.',4:'Aim left of the frame through the high window.',6:'Climb onto the roof. Swing around the chimney.',9:'Jump around the second chimney to the higher roof.'},
 vault:{0:'Sneak under the shutter, then close the floor panels.',2:'Zigzag across the gold stacks to the ladder.',6:'Cross the roof toward the second hatch.',8:'Close the panels to cross under the beam.',9:'Swing around the vent and jump to the long roof.',11:'Run under the beam before jumping to the exit.'},
 wire:{0:'Walk to the end of each beam, then climb the mast.',5:'Run along the arm and jump right around the winch.',7:'Jump the broken span to the long beam.',8:'Run off the tip onto the hanging load. No jump.',9:'Jump to the crate, then leap onto the thin rail.',11:'Turn right for the container stairs.'},
 freight:{0:'Sprint under the beam. Jump onto the next roof.',1:'Take the high roofs or cut left via the orange crate.',3:'Cross the roof beam and drop back to the tracks.',7:'Sprint under the signal. Jump up to the next roof.',9:'Steer right as you fall. Keep sneak released.',11:'Sneak through the boxcar, then jump to the platform.'},
 pinch:{0:'Jump straight through the first slit.',2:'Turn left. Aim right through the second slit.',5:'Aim for the thin end of each ledge on the zigzag.',8:'Sprint through the low arch without jumping.',9:'Drop to the low ledge, then turn left and climb.'},
 drift:{0:'Carve right, left, then right across the first posts.',5:'Climb onto the striped rocks and head for the beacon.',7:'Wrap right around the outside of the beacon.',11:'Land on rock and jump left to the upper ledge.',13:'Swing wide, drift down to the lit posts and brake on rock.',18:'Cross the last two posts and jump up to the station.'},
 relay:{0:'Climb the first ladder and turn right.',3:'Climb to the blue beacon and turn right.',5:'Drop onto slime. Steer right toward the blue lights.',7:'Cut right onto the narrow roof, then swing back to gold.',9:'Run off the roof. Bounce straight through the frame.',11:'Turn left onto the offset ledge and climb the transmitter.',14:'Pass right of the antenna and turn onto the finish roof.'},
 thaw:{0:'Drop across the striped posts to the sea wall.',4:'Aim through the right half of the arch, then climb.',7:'Stay outside the lighthouse wall. Jump around the corner.',10:'Climb the ledge and turn right around the second corner.',12:'Drop onto the striped posts leading to the lifeboat.'},
 spire:{0:'Climb the gear teeth around the clock face.',7:'Jump to the high step and cross inside the clock.',10:'Swing out to the right and double back on the weights.',15:'Follow the short hand to the brass hub.',17:'Turn onto the long hand and jump toward twelve.'},
 switchback:{0:'Climb to the fork below the ridge.',2:'Follow the outer ridge or cut right to the orange ledge.',4:'Round the peak and head back to the checkpoint.',8:'Cross the beam and turn right at the red flags.',12:'Reverse along the ridge. Stay low under the arch.',15:'Follow the flags and double back to the bridge.',18:'Launch late and aim left across the broken span.'},
 summit:{0:'Cut left then right on ice. Climb to the first flag.',6:'Cross the ridge above the slime.',8:'Drop onto slime and steer left toward the arch.',10:'Clear the arch and climb to the second flag.',14:'Follow the high beam and jump late for the ledge.',17:'Turn onto the last two ice posts. Launch toward the flag.'}
};

export function routeGuide(course){
 const key=course.id.replace(/^route-(city-)?/,'');
 const cues=Object.hasOwn(sections,key)&&sections[key];
 if(!cues)return null;
 const finish=course.finishStep||course.shortcut.finish;
 const hints=[];
 for(let i=0;i<finish;i++)hints.push(cues[i]??hints[i-1]);
 if(course.shortcut)hints.cut={
  'quay-v2':'Leap from the crate to the ship checkpoint.',
  spillway:'Jump straight from the post to the far bank.',
  bell:'Jump to the steps outside the arch.',
  freight:'Jump from the crate to the checkpoint roof.',
  switchback:'Jump to the rock below the checkpoint.'
 }[key];
 return hints;
}

// One indexed mesh for the whole course. Coordinates are local to each
// painted arrow, with a dark keyline for visibility against snow and ice.
export function routePaint(decor,wallCourse){
 const positions=[],colors=[],indices=[];
 for(const {kind,from:a,to:b,color} of decor){
  if(kind!=='arrow')continue;
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(!len)continue;
  const ux=dx/len,uz=dz/len,width=Math.min(.38,len*.32);
  const wall=wallCourse&&a.y-Math.floor(a.y)>.5;
  const ink=parseInt((color||'#fff6c2').slice(1),16);
  function layer(edge,tint){
   const start=positions.length/3;
   const h=width+edge,neck=len-width*1.2-edge;
   const v=(along,across)=>{
    positions.push(a.x+ux*along-(wall?0:uz*across),
     wall?a.y+across:Math.floor(a.y)+.046-edge*.32,
     a.z+uz*along+(wall?-edge*.17:ux*across));
    colors.push(tint);
   };
   const s=width*.33+edge;
   v(-edge,-s);v(neck,-s);v(neck,s);v(-edge,s);
   v(neck,-h);v(len+edge,0);v(neck,h);
   for(const i of [0,1,2,0,2,3,4,5,6])indices.push(start+i);
  }
  layer(.048,0x172536);
  layer(0,ink);
 }
 return {positions,colors,indices};
}

// The previous routes had different splits. Keep clears, clean runs and older archives.
export function archiveCampaignRoutes(save,courses){
 if(save.campaignVersion>=5)return;
 for(const {id} of courses){
  if(save.best[id]!==undefined)save.done[id]=true;
  for(const table of [save.best,save.splits]){
   if(table?.[id]===undefined)continue;
   table[id+'@pre5']=table[id];
   delete table[id];
  }
 }
 save.campaignVersion=5;
}
