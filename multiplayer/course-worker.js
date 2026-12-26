import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { resolveCourse } from './course.js';

// Keep CPU-heavy validation off the authoritative tick thread. A single
// generator bounds concurrency and keeps the Remix route probe cache warm.
if (!isMainThread) {
  parentPort.on('message', ({ id, rules, round }) => {
    try {
      parentPort.postMessage({ id, result: resolveCourse(rules, round) });
    } catch (error) {
      parentPort.postMessage({ id, error: error.message });
    }
  });
}

let worker, nextId = 0;
const jobs = new Map();
function generator() {
  if (worker) return worker;
  const w = new Worker(new URL(import.meta.url));
  w.on('message', ({ id, result, error }) => {
    const job = jobs.get(id);
    if (!job) return;
    jobs.delete(id);
    if (!jobs.size) w.unref();
    if (error) job.reject(new Error(error));
    else job.resolve(result);
  });
  function stop(error) {
    if (worker !== w) return;
    worker = null;
    for (const job of jobs.values()) job.reject(error);
    jobs.clear();
  }
  w.on('error', stop);
  w.on('exit', () => stop(new Error('Course generator stopped')));
  worker = w;
  return worker;
}

export async function resolveCourseAsync(rules, round = 1) {
  if (rules.mode !== 'mixed' && rules.mode !== 'classic') return resolveCourse(rules, round);
  if (jobs.size >= 32) throw new Error('Course generator busy');
  const w = generator(), id = ++nextId;
  return new Promise((resolve, reject) => {
    w.postMessage({ id, rules, round });
    jobs.set(id, { resolve, reject });
    w.ref();
  });
}
