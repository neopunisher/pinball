// One of the hands of crew.js: makes surfaces beside the page.
import '../core/sums.js'; // the same sums as on the page, to the last digit
import { JOBS } from './grain.js';

globalThis.onmessage = ({ data: [job, spec] }) => {
  const made = JOBS[job](spec);
  globalThis.postMessage(made, made.map((p) => p.buffer)); // handed over, not copied
};
globalThis.postMessage(null); // here I am
