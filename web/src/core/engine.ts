import type { Any } from './types';

const g = globalThis as Any;

export const M: Any = g.MODEL;
export const E: Any = g.createEngine(M, g.CAMPUS_MAP);
export const J: Any = g.createJobs(M, E);

// In the single file the worker cannot load its neighbours by name, so it gets the same scripts as one text.
const workerUrl = (): string => {
  const worker = document.querySelector('script[data-calc-worker]');
  if (!worker) return './calc/worker.js';
  const parts = [...document.querySelectorAll('script[data-calc]')].map(s => s.textContent);
  return URL.createObjectURL(new Blob([[...parts, 'globalThis.importScripts = () => {};', worker.textContent].join('\n;\n')], { type: 'text/javascript' }));
};
export const Pool: Any = g.createPool(J, workerUrl());

/** Counts the choices made so far. An answer that belongs to an older choice is thrown away. */
let job = 0;
export const newJob = (): number => { Pool.fresh('', 'check'); return ++job; };
export const isCurrent = (n: number): boolean => n === job;
export const currentJob = (): number => job;

export type Check = [name: string, args: Any[], show: (z: Any) => void];
/** Several checks at once. Each is shown only after those before it, so nothing moves above the lines you are reading. */
export const checks = (list: Check[], still: () => boolean): Promise<void> => {
  let before: Promise<void> = Promise.resolve();
  for (const [name, args, show] of list) {
    const z = Pool.run(name, args, 'check');
    before = Promise.all([z, before]).then(([answer]) => { if (still()) show(answer); });
  }
  return before;
};
