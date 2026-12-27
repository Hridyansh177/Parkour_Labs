// Resolve preferences to the same input flags consumed by solo and server ticks.
// null permits the engine's existing double-tap window. Walk clears that window.
export function createSprintControl(settings){
 let latched=false, cancelUntilRelease=false;
 return {
  reset(){latched=false;cancelUntilRelease=false},
  releaseForward(){cancelUntilRelease=false},
  press(forward){
   if(settings.holdSprint)return;
   latched=!latched;
   cancelUntilRelease=!latched&&forward;
   return latched;
  },
  button(down){
   if(settings.holdSprint?down:latched)return 'sprintKey';
   return settings.doubleTapSprint&&!cancelUntilRelease?null:'walk';
  }
 };
}

// Earlier versions saved the complete key map even when only one key changed.
export function migrateSprintKey(keys,settings){
 if(settings.sprintBindingUpdated)return false;
 settings.sprintBindingUpdated=true;
 if(keys.sprint!=='ControlLeft')return false;
 const free=['KeyF','KeyX','KeyZ'].find(code=>!Object.values(keys).includes(code));
 if(!free)return false;
 keys.sprint=free;
 return true;
}
