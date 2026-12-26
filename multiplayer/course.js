import { MAIN_ROUTES, buildCourse } from '../src/courses.js';
import { generateClassic } from '../src/remix.js';
import { generateMixed, compileMixed } from '../src/mixed.js';
import { classicThemes, themeForSeed } from '../src/mixed-scenery.js';
import { courses, courseData } from '../src/mcc28.js';

// Compatibility check for accidental route differences. The server alone
// simulates results and never trusts a client's checksum or course geometry.
function checksum(value) {
  const text = JSON.stringify(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

let trialDigest;
export function resolveCourse(rules, round = 1) {
  if (!Number.isInteger(round) || round < 1 || round > 5) throw new RangeError('Invalid round');
  const { mode, difficulty, courseId } = rules;
  if (mode === 'trials') {
    trialDigest ??= checksum(courseData);
    return { course: courses[0], digest: trialDigest };
  }
  let course;
  if (mode === 'campaign') {
    const start = MAIN_ROUTES.findIndex(c => c.id === courseId);
    if (start < 0) throw new RangeError('Unknown course');
    course = MAIN_ROUTES[(start + round - 1) % MAIN_ROUTES.length];
  } else if (mode === 'classic' || mode === 'mixed') {
    const seed = round === 1 ? rules.seed : rules.seed + '-' + round;
    const options = { seed, difficulty, mods: {}, mirror: true, slabs: true, jitter: true };
    if (mode === 'mixed') {
      Object.assign(options, { randomObstacles: true, fullRun: true });
      course = generateMixed(options).course;
      course.remix = { ...options, mixed: true, theme: themeForSeed(seed, difficulty) };
    } else {
      course = generateClassic(options).course;
      course.remix = { ...options, theme: classicThemes[difficulty] };
    }
  } else throw new RangeError('Unknown mode');
  const { solids, volumes, interactives } = course.remix?.mixed ? compileMixed(course) : buildCourse(course);
  return { course, digest: checksum([course.id, course.boundary, course.shortcut, course.finishStep,
    solids, volumes, interactives]) };
}
