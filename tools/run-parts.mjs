// Runs the same script once per part, a few at a time, and prints each part's output when it is done.
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';

/** jobs: [{ name, args }]. Returns [{ name, text, code, sec }] in the order they were given. */
export async function runParts(jobs, { print = true } = {}) {
  const queue = jobs.map((job, i) => ({ ...job, i }));
  const done = [];
  const work = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const t = Date.now();
      const { text, code } = await new Promise((ok) => {
        const p = spawn(process.execPath, job.args);
        let out = '';
        p.stdout.on('data', (d) => { out += d; });
        p.stderr.on('data', (d) => { out += d; });
        p.on('close', (c) => ok({ text: out.trimEnd(), code: c }));
      });
      const sec = (Date.now() - t) / 1000;
      done[job.i] = { name: job.name, text, code, sec };
      if (print) console.log(`\n${job.name}  (${sec.toFixed(1)} s)\n${text}`);
    }
  };
  const lanes = Math.max(2, Math.min(5, Math.floor(cpus().length / 3))); // leave the computer usable
  await Promise.all(Array.from({ length: lanes }, work));
  return done;
}
