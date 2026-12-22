export const RANKS=['Beginner','Intermediate','Advanced','Expert','Master','Insane','Nightmare'];
export const MODIFIERS={
  noSprint:      {label:'No sprint',       desc:'The sprint key is disabled. Courses are built from walk-jumpable gaps only.',       medalMult:1.5},
  noSneak:       {label:'No sneak',        desc:'The sneak key is disabled (no edge-guard saves).',                                  medalMult:1.05},
  timeAttack:    {label:'Time attack',     desc:'Finish under the Silver time or the run restarts.',                                  medalMult:1},
  threeLives:    {label:'Three lives',     desc:'Three falls and the run is over.',                                                   medalMult:1},
  noCheckpoints: {label:'No checkpoints',  desc:'Every fall sends you back to the start.',                                            medalMult:1.15},
  oneLife:       {label:'One life',        desc:'The first fall ends the run.',                                                       medalMult:1.2},
  goldOrBust:    {label:'Gold or bust',    desc:'The time limit is the Gold time.',                                                   medalMult:1}
};
export const MODIFIER_IDS=Object.keys(MODIFIERS);
export const randomSeed=()=>String(Math.floor(Math.random()*900000)+100000);

// What a run must enforce for the chosen modifiers. Pure, so the game and the tests share one definition.
export function runRules(mods={},course=null){
  const limits=[mods.timeAttack&&course?course.medals[1]:Infinity,mods.goldOrBust&&course?course.medals[2]:Infinity];
  return{
    sprintAllowed:!mods.noSprint,
    sneakAllowed:!mods.noSneak,
    checkpointsActive:!mods.noCheckpoints,
    lives:mods.oneLife?1:mods.threeLives?3:Infinity,
    timeLimit:Math.min(...limits)}}
