// Technique vocabulary for course tags and drill metadata. Pure data: no physics, no DOM.
//
// This is the *naming* layer, not the detection layer. Phase 3 adds per-technique detection on top
// of the physics events; the ids here are stable so course files and saves keep working.
//
// status:
//   ready       – the engine can already validate it (SOURCE-verified movement, tests exist)
//   unproven    – mechanism present but no course fixture and/or no GAME evidence yet
//   blocked     – the engine model is currently non-vanilla (an assist) or the definition is open
export const TECHNIQUE_FAMILIES=Object.freeze(['jump','neo','corner','head-hitter','ladder','momentum','combo','recovery']);

export const TECHNIQUES=Object.freeze([
  {id:'basic',       name:'Basic jump',        family:'jump',        difficulty:1, requires:[],                 needs:[],          status:'ready',
   note:'Flat or one-block-up jump from a standing start.'},
  {id:'sprint',      name:'Sprint jump',       family:'jump',        difficulty:1, requires:['basic'],          needs:[],          status:'ready',
   note:'Sprint jump including the 1.18.1 +0.2 takeoff boost along the yaw.'},
  {id:'diagonal',    name:'Diagonal jump',     family:'jump',        difficulty:1, requires:['basic'],          needs:[],          status:'ready',
   note:'Diagonal input is normalised; diagonal ground speed is ~2% higher than straight.'},
  {id:'jump-3',      name:'3-block jump',      family:'jump',        difficulty:2, requires:['sprint'],         needs:[],          status:'ready',
   note:'Clear a 3-block gap with a sprint jump.'},
  {id:'jump-4',      name:'4-block jump',      family:'jump',        difficulty:4, requires:['jump-3'],         needs:[],          status:'ready',
   note:'Clear a 4-block gap. Only the late-jump tick clears it; the run-up phase must be tuned.'},
  {id:'jump-5-2',    name:'5-2 jump',          family:'jump',        difficulty:4, requires:['jump-3'],         needs:[],          status:'unproven',
   note:'Clear a 5-block gap by descending 2 blocks; the extra airtime supplies the distance.'},
  {id:'quad',        name:'Quad jump',         family:'jump',        difficulty:4, requires:['jump-4'],         needs:[],          status:'unproven',
   note:'4-block jump under a constrained run-up. The exact definition must be pinned down before content.'},
  {id:'neo-1',       name:'1-block neo',       family:'neo',         difficulty:2, requires:['diagonal'],       needs:[],          status:'unproven',
   note:'Round a wall 1 block long, 1 wide across the line and 2 tall (1b neo), on either the Z or X facing. The lab uses the real layout: a 1-wide line, a 1-wide landing and a run-up of about 1.5 blocks, which this engine clears from the tutorial offset and angle. Real-game reference (tutorial video): go right up to the corner, face slightly outward, no HH timing needed for the Z single, face back inward after jumping, no A or D while jumping. The lab clears from a short run-in in this engine; a standing start at the wall is not cleared, so it stays unproven.'},
  {id:'neo-2',       name:'2-block neo',       family:'neo',         difficulty:3, requires:['neo-1'],          needs:[],          status:'unproven',
   note:'A 2-block-long wall (2b neo). The edge setup is mandatory: a centred jump runs out of airtime before the far corner.'},
  {id:'neo-3',       name:'3-block neo',       family:'neo',         difficulty:4, requires:['neo-2'],          needs:[],          status:'unproven',
   note:'A 3-block-long wall (3b neo), the edge of the 1.18.1 jump envelope. The lab mastery uses a 2-wide landing tray because a same-level 1-wide triple has no tested margin in the current engine.'},
  {id:'corner',      name:'Corner jump',       family:'corner',      difficulty:3, requires:['diagonal'],       needs:[],          status:'unproven',
   note:'Use an inside or outside corner to redirect horizontal motion.'},
  {id:'head-hitter', name:'Head-hitter',       family:'head-hitter', difficulty:2, requires:['basic'],          needs:['ceiling'], status:'ready',
   note:'2-high ceiling: the head hit cancels vertical motion (0.2 rise, 3 ticks total).'},
  {id:'ladder',      name:'Ladder climb',      family:'ladder',      difficulty:2, requires:['basic'],          needs:['ladder'],  status:'unproven',
   note:'Vanilla 1.18.1 ladder: hold Forward or Jump to climb at 0.2/tick, release to slide, Sneak to hold. There is no jump-off.'},
  {id:'momentum',    name:'Momentum chain',    family:'momentum',    difficulty:3, requires:['sprint'],         needs:[],          status:'ready',
   note:'Chained jumps that preserve or build speed on stone, ice or slime.'},
  {id:'edge-control', name:'Edge control',     family:'recovery',    difficulty:1, requires:['basic'],          needs:[],          status:'ready',
   note:'Sneak edge guard, edge braking and landing near a ledge without slipping off.'},
  {id:'backwards-jump', name:'Backwards jump', family:'recovery',    difficulty:2, requires:['basic'],          needs:[],          status:'ready',
   note:'Leave a ledge backwards with Back + Jump. Sprint needs forward input, so this is a walk-speed move.'},
  {id:'combo',       name:'Advanced combination',family:'combo',     difficulty:5, requires:['neo-1','corner','head-hitter'], needs:[], status:'unproven',
   note:'Two or more techniques in one sequence.'},
]);

export const TECHNIQUE_IDS=Object.freeze(TECHNIQUES.map(t=>t.id));
export const isTechnique=id=>TECHNIQUE_IDS.includes(id);
export const techniqueById=id=>TECHNIQUES.find(t=>t.id===id)||null;
