// Development / training courses. NOT part of the campaign: index.html adds them to the menu only when the page is opened
// with ?dev (e.g. http://localhost:8080/?dev). The campaign list, progression and the 13 original courses are untouched.
// "Mechanics Lab" has one station per mechanic, written entirely in the course-data schema (see course-builder.js).
import {normalizeCourse} from './course-builder.js';

const MECHANICS_LAB={
  id:'mechanics-lab', name:'Mechanics Lab', difficulty:'Training', category:'skill', estimate:'3 min', medals:[300,200,120], requires:[],
  sections:[
    // 1) HEAD-HITTER: run and jump under a 2-high ceiling (jumps are capped at the underside), then a normal 3-gap
    {id:'headhitter', order:1, steps:[
      {gap:2, width:3, length:6, obstacles:[{kind:'ceiling', anchor:'platform', clearance:2, length:3, width:3}]},
      {gap:3, width:3, length:3}]},
    // 2) TRAPDOOR: a 5-block hole (too wide to jump) bridged by five standard 1x1 trapdoors (3/16 thick) that start OPEN, hinged on
    //    their far edge. Look at one and press the interact key to close it, step onto it, then close the next.
    {id:'trapdoor', order:2,
      steps:[{gap:5, width:3, length:3}],
      // low roof (underside 2 above the bridge): without it the standing hinge plates of the open trapdoors would be 1-high stepping
      // stones across the hole; under the roof you cannot climb onto them, so the trapdoors really have to be closed to cross.
      statics:[{kind:'ceiling', id:'lab-trapdoor-roof', x:0, y:3, z:-19.5, width:3, depth:5, height:1}],
      interactives:[0,1,2,3,4].map(i=>({kind:'trapdoor', id:`lab-trapdoor-${i+1}`, x:0, y:0, z:-17.5-i, hinge:'N', state:'open'}))},
    // 3) LADDER: climb the 8-high wall (face the wall, hold forward; Space jumps off), step onto the top. The top is a checkpoint.
    {id:'ladder', order:3,
      platforms:[
        {id:'ladder-base', x:0, y:0, z:-27, width:5, depth:4},
        {id:'ladder-top', x:0, y:8, z:-33, width:5, depth:4, role:'checkpoint'}],
      statics:[{kind:'block', id:'ladder-wall', x:0, y:8, z:-30, width:5, depth:2, height:8}],
      volumes:[{kind:'ladder', id:'lab-ladder', x:0, y:8, z:-28.5, width:1, depth:1, height:8, facing:'S'}]},
    // 4) WALL JUMP. The 10x10 runway is too far from the raised landing platform (+1.5 high, so no normal jump can reach it).
    //    Sprint at the purple wall, jump into it, and while airborne press Space again: you are thrown up and away from the wall
    //    (keeping your forward speed) onto the landing platform. Signs and arrows on the station say the same.
    {id:'walljump', order:4,
      platforms:[
        {id:'wj-runway', x:0, y:8, z:-43, width:10, depth:10},
        {id:'wj-landing', x:-2, y:9.5, z:-53.5, width:8, depth:6, role:'finish'}],
      statics:[{kind:'wall', id:'wj-wall', x:-6.7, y:13, z:-54, width:1, depth:12, height:5, surface:'wall-jump'}],
      decor:[
        {kind:'sign', id:'wj-sign-how', x:2, y:11.4, z:-45, width:6.4, height:3.4, facing:'S', title:'WALL JUMP',
          lines:['Jump towards the purple wall.','While airborne, press SPACE again.','Use the launch to reach the next platform.']},
        {kind:'sign', id:'wj-sign-wall', x:-6.1, y:10.6, z:-50.5, width:3.4, height:1.3, facing:'E', lines:['PURPLE = WALL-JUMP SURFACE','Press SPACE again while touching it']},
        {kind:'arrow', id:'wj-arrow-approach', from:{x:-1.5, y:9.4, z:-44.2}, to:{x:-4.6, y:9.4, z:-47.6}, color:'#ffffff'},
        {kind:'arrow', id:'wj-arrow-launch', from:{x:-5.6, y:10.3, z:-49.6}, to:{x:-2.4, y:11.6, z:-52.8}, color:'#ffd23f'}]}
  ]
};

export const DEV_COURSES=[MECHANICS_LAB].map(normalizeCourse);
