// Technique vocabulary for course tags and drill metadata. Pure data: no physics, no DOM.
//
// This is the *naming* layer, not the detection layer. Phase 3 adds per-technique detection on top
// of the physics events; the ids here are stable so course files and saves keep working.
//
// status:
//   ready       – the engine can already validate it (SOURCE-verified movement, tests exist)
//   unproven    – mechanism present but no course fixture and/or no GAME evidence yet
//   blocked     – the engine model is currently non-vanilla (an assist) or the definition is open
export const TECHNIQUE_FAMILIES=Object.freeze(['jump','neo','corner','head-hitter','ladder','momentum','combo']);

export const TECHNIQUES=Object.freeze([
  {id:'basic',       name:'Basic jump',        family:'jump',        difficulty:1, requires:[],                 needs:[],          status:'ready',
   note:'Flat or one-block-up jump from a standing start.'},
  {id:'sprint',      name:'Sprint jump',       family:'jump',        difficulty:1, requires:['basic'],          needs:[],          status:'ready',
   note:'Sprint jump including the 1.8.9 +0.2 takeoff boost.'},
  {id:'diagonal',    name:'Diagonal jump',     family:'jump',        difficulty:1, requires:['basic'],          needs:[],          status:'ready',
   note:'Diagonal input is normalised; diagonal ground speed is ~2% higher than straight.'},
  {id:'jump-3',      name:'3-block jump',      family:'jump',        difficulty:2, requires:['sprint'],         needs:[],          status:'ready',
   note:'Clear a 3-block gap with a sprint jump.'},
  {id:'jump-4',      name:'4-block jump',      family:'jump',        difficulty:4, requires:['jump-3'],         needs:[],          status:'ready',
   note:'Clear a 4-block gap. Only the late-jump tick clears it; the run-up phase must be tuned.'},
  {id:'quad',        name:'Quad jump',         family:'jump',        difficulty:4, requires:['jump-4'],         needs:[],          status:'unproven',
   note:'4-block jump under a constrained run-up. The exact definition must be pinned down before content.'},
  {id:'neo-1',       name:'1-block neo',       family:'neo',         difficulty:2, requires:['diagonal'],       needs:[],          status:'unproven',
   note:'Round a 1-block-wide obstruction using airborne per-axis collision.'},
  {id:'neo-2',       name:'2-block neo',       family:'neo',         difficulty:3, requires:['neo-1'],          needs:[],          status:'unproven',
   note:'Round a 2-block-wide obstruction.'},
  {id:'corner',      name:'Corner jump',       family:'corner',      difficulty:3, requires:['diagonal'],       needs:[],          status:'unproven',
   note:'Use an inside or outside corner to redirect horizontal motion.'},
  {id:'head-hitter', name:'Head-hitter',       family:'head-hitter', difficulty:2, requires:['basic'],          needs:['ceiling'], status:'ready',
   note:'2-high ceiling: the head hit cancels vertical motion (0.2 rise, 3 ticks total).'},
  {id:'ladder',      name:'Ladder jump',       family:'ladder',      difficulty:3, requires:['basic'],          needs:['ladder'],  status:'blocked',
   note:'Climb and leave the ladder. The current jump-off adds a non-vanilla sideways push.'},
  {id:'momentum',    name:'Momentum chain',    family:'momentum',    difficulty:3, requires:['sprint'],         needs:[],          status:'ready',
   note:'Chained jumps that preserve or build speed on stone, ice or slime.'},
  {id:'combo',       name:'Advanced combination',family:'combo',     difficulty:5, requires:['neo-1','corner','head-hitter'], needs:[], status:'unproven',
   note:'Two or more techniques in one sequence.'},
]);

export const TECHNIQUE_IDS=Object.freeze(TECHNIQUES.map(t=>t.id));
export const isTechnique=id=>TECHNIQUE_IDS.includes(id);
export const techniqueById=id=>TECHNIQUES.find(t=>t.id===id)||null;
