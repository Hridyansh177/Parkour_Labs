// Rooftop messenger. The long scarf end hangs opposite the satchel.
export function courier(box,torso,head,legs,arms){
 // Boot soles, high tops, trousers and split jacket sleeves.
 for(let i=0;i<2;i++){
  box(legs[i],0,-.248,0,.204,.496,.228,'shade');
  box(legs[i],0,-.565,-.022,.214,.138,.28,i?'right':'left');
  box(legs[i],0,-.657,-.022,.218,.046,.286,'bright');
  box(arms[i],0,-.101,0,.186,.362,.248,'body');
  box(arms[i],0,-.326,0,.19,.088,.25,'light');
  box(arms[i],0,-.445,0,.158,.15,.216,'ink');
 }
 box(torso,0,.055,0,.46,.1,.29,'shade');
 box(torso,0,.334,0,.448,.458,.28,'body');
 box(torso,0,.609,0,.484,.092,.358,'accent');

 // A recessed mask between the cheeks of the hood.
 box(head,0,.408,-.012,.478,.112,.492,'body');
 box(head,0,.177,.054,.47,.35,.354,'body');
 box(head,0,.174,-.157,.334,.312,.068,'ink');
 for(const side of [-1,1]){
  box(head,side*.201,.177,-.18,.068,.35,.114,'light');
  box(head,side*.078,.216,-.198,.048,.068,.014,'bright');
 }

 // The bag sits low on one hip with a stepped strap to the other shoulder.
 box(torso,-.095,.483,.154,.074,.16,.028,'ink');
 box(torso,-.021,.391,.154,.074,.126,.028,'ink');
 box(torso,.091,.194,.209,.342,.268,.138,'ink');
 box(torso,.091,.298,.294,.342,.116,.032,'light');
 box(torso,.091,.241,.323,.072,.074,.026,'bright');
 box(torso,-.163,.451,.211,.114,.316,.064,'accent');
 box(torso,-.19,.239,.211,.114,.108,.064,'accent');
}
