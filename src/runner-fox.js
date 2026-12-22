// Spirit fox. The stepped tail follows the torso and curls clear of both heels.
export function fox(box,torso,head,legs,arms){
 box(head,0,.219,0,.45,.418,.418,'body');
 for(const side of [-1,1]){
  // Narrow black tips keep the ears distinct against bright skies.
  box(head,side*.147,.474,.016,.126,.092,.115,'body');
  box(head,side*.169,.553,.016,.082,.066,.115,'ink');
  box(head,side*.147,.109,-.226,.156,.126,.034,'light');
  box(head,side*.114,.204,-.229,.105,.064,.04,'ink');
 }
 box(head,0,.106,-.251,.138,.12,.084,'bright');
 box(head,0,.15,-.307,.069,.043,.028,'ink');

 box(torso,0,.231,0,.416,.442,.275,'shade');
 box(torso,0,.507,0,.444,.11,.282,'body');
 box(torso,0,.605,0,.478,.086,.331,'accent');
 for(let i=0;i<2;i++){
  box(arms[i],0,-.125,0,.183,.41,.231,i?'right':'left');
  box(arms[i],0,-.425,0,.19,.19,.245,'ink');
  box(legs[i],0,-.22,0,.206,.44,.231,'shade');
  box(legs[i],0,-.477,0,.215,.074,.25,'accent');
  box(legs[i],0,-.597,-.024,.219,.166,.298,'ink');
 }

 // Build up from the belt, then sweep to one side with a pale brush tip.
 box(torso,-.045,.117,.206,.144,.144,.137,'shade');
 box(torso,-.059,.152,.361,.204,.204,.173,'body');
 box(torso,.016,.237,.552,.251,.254,.209,'body');
 box(torso,.11,.43,.564,.194,.132,.175,'bright');
 box(torso,.152,.541,.569,.11,.09,.102,'bright');
}
