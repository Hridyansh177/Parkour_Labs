// Camera preference in blocks. Never extend past the existing wall probe.
export const zoom=(distance,delta)=>Math.min(4,Math.max(2,distance+.25*Math.sign(delta)));
export function followDistance(previous,clearance,dt,reduced){
 if(reduced||clearance<=previous)return clearance;
 return clearance-(clearance-previous)*Math.exp(-10*dt);
}
// Keep the eye ray exact when using blocks. On open courses lift the camera
// behind the runner and taper the lift out near vertical pitch.
export const followPitch=(pitch,aiming)=>aiming?pitch:pitch-.32*Math.cos(pitch);

export function createRunnerMotion(){
 const pose={};
 let phase=0,stride=0,air=0,impact=0,fall=0;
 return {
  reset(){phase=stride=air=impact=fall=0},
  sample(s,speed,pitch,dt,reduced){
   const low=s.pose==='crouch',crawl=s.pose==='swim',climb=s.ladder&&!crawl;
   const rate=1-Math.exp(-16*dt);
   const travel=climb?Math.abs(s.vy)*20:speed;
   const moving=s.ground||climb||crawl;
   stride+=((moving?Math.min(1,travel/5):0)-stride)*rate;
   if(moving)phase=(phase+travel*dt*(climb?4:1.75))%(Math.PI*2);
   air+=((moving?0:1)-air)*rate;
   if(s.ground&&fall<-.15)impact=Math.min(.085,-fall*.12);
   fall=s.ground?0:s.vy;
   impact*=Math.exp(-13*dt);
   const swing=Math.sin(phase)*stride*(reduced?.38:1);
   const leg=crawl?swing*.16:swing*(low?.28:.77)+air*.49;
   const reach=climb?2.4:crawl?1.58:0;
   const arm=crawl?swing*.19:swing*(climb?1.3:.72)+air*.55;
   pose.height=crawl?.6:low?1.5:1.8;
   pose.body=crawl?-Math.PI/2:low?-.66:-.13*stride;
   pose.head=crawl?-.20:Math.max(-.86,Math.min(.68,pitch));
   pose.hip=crawl?.30:pose.height-.47-.65*Math.cos(pose.body)-(reduced?0:impact);
   pose.depth=crawl?.2:low?.22:0;
   const bend=crawl?-Math.PI/2:low?.7:0;
   pose.leftLeg=bend+leg;pose.rightLeg=bend-leg;
   pose.leftArm=reach-arm;pose.rightArm=reach+arm;
   return pose;
  }
 };
}
