// Orbital pilot. The visor faces -Z, the twin thrusters face the chase camera.
export function orbit(box,torso,head,legs,arms){
 // Recess the visor between the helmet lip and chin guard.
 box(head,0,.405,0,.456,.12,.46,'light');
 box(head,0,.24,.05,.44,.21,.34,'body');
 box(head,0,.24,-.17,.44,.21,.10,'ink');
 box(head,-.114,.289,-.224,.122,.033,.008,'bright');
 box(head,0,.075,-.012,.388,.12,.402,'shade');
 box(head,0,.24,.228,.22,.064,.016,'accent');

 box(torso,0,.365,0,.434,.55,.28,'body');
 box(torso,0,.05,0,.452,.08,.296,'ink');
 // A narrow power cell separates the two stepped engine pods.
 box(torso,0,.37,.194,.112,.29,.108,'bright');
 for(let i=0;i<2;i++){
  const side=i?1:-1,tint=i?'right':'left';
  box(head,side*.25,.236,.024,.06,.174,.18,'accent');

  box(arms[i],0,-.054,0,.204,.268,.254,tint);
  box(arms[i],0,-.275,0,.166,.174,.20,'shade');
  box(arms[i],0,-.441,0,.188,.158,.228,'light');

  box(legs[i],0,-.21,0,.192,.42,.218,'shade');
  box(legs[i],0,-.512,0,.212,.184,.248,tint);
  box(legs[i],0,-.642,-.031,.22,.076,.318,'accent');

  const x=side*.138;
  box(torso,x,.411,.224,.152,.36,.168,'ink');
  box(torso,x,.365,.318,.086,.202,.02,'accent');
  box(torso,x,.189,.224,.112,.084,.124,'bright');
 }
}
