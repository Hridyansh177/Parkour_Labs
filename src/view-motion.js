// Presentation only. Input angles, collision and the physics eye stay untouched.
const clamp=x=>Math.max(0,Math.min(1,x));
const follow=(from,to,rate,dt)=>to+(from-to)*Math.exp(-rate*dt);

export function createViewMotion(){
  const view={
    reset(){
      this.eye=1.62;
      this.zoom=this.sprint=this.stride=this.phase=this.lift=this.dip=this.force=0;
      this.age=1;this.duration=this.depth=0;
    },
    land(speed,bounced){
      this.force=clamp((Math.abs(speed)-.2)/.72);
      this.age=0;
      this.duration=bounced?.125:.16+.105*this.force;
      this.depth=bounced?.015:.012+.083*this.force;
    },
    step(dt,player,speed,settings,reduced){
      const swim=player.pose==='swim',crouch=player.pose==='crouch';
      const eye=swim?.4:crouch?1.27:1.62;
      // Get under low ceilings immediately, then ease back up on exit.
      this.eye=swim||reduced?eye:follow(this.eye,eye,eye<this.eye?24:15,dt);
      if(reduced){
        this.zoom=this.sprint=this.stride=this.lift=this.dip=0;
        this.age=1;
        return;
      }
      const running=player.sprint&&!player.ladder&&!swim&&!crouch;
      const drive=running?clamp((speed-1.5)/4.5):0;
      this.sprint=follow(this.sprint,drive,drive>this.sprint?13:8,dt);
      this.zoom=settings.fovk?6*this.sprint:0;
      const grounded=player.ground&&!player.ladder&&!swim;
      const pace=grounded?Math.min(speed,8):0;
      this.stride=follow(this.stride,clamp(pace/5)*(crouch?.35:1),18,dt);
      this.phase+=dt*pace*Math.PI/1.85;
      const lift=player.ground||player.ladder||swim?0:Math.max(-1,Math.min(1,player.vy*2.8));
      this.lift=follow(this.lift,lift,16,dt);
      // Fast compression and a longer, smooth recovery without a second bounce.
      this.age+=dt;
      this.dip=0;
      if(settings.shake!==false&&!swim&&this.age<this.duration){
        const u=this.age/this.duration;
        this.dip=this.depth*(256/27)*u*(1-u)**3;
      }
    }
  };
  view.reset();
  return view;
}
