// Balance harness runner: plays many seeded runs with a bot, in parallel
// worker threads, and prints the survival report (see docs/balance.md).
//
//   npm run balance -- [--seeds 300] [--start 0] [--prefix BAL] [--bot balanced]
//                      [--max-days 70] [--package scout] [--json out.json [--runs]]
//
// Seeds are `<prefix>-<n>` for n from --start, so the same arguments always
// replay the same runs. Use one prefix to tune and another to check.
import os from 'node:os';
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createServer } from 'vite';

/** Loads the harness through Vite, so TypeScript and the `@/` alias work. */
async function loadHarness() {
  const server = await createServer({
    logLevel: 'silent',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  const harness = await server.ssrLoadModule('/src/sim/harness/index.ts');
  return { harness, close: () => server.close() };
}

if (!isMainThread) {
  const { seeds, bot, maxDays, pkg } = workerData;
  const { harness, close } = await loadHarness();
  const bots = {
    risky: harness.riskyBot,
    balanced: harness.balancedBot,
    conservative: harness.conservativeBot,
  };
  const player = bots[bot];
  const results = seeds.map((seed) =>
    harness.playRun(seed, player, { maxTurns: maxDays * 4, package: pkg }),
  );
  await close();
  parentPort.postMessage(results);
} else {
  const args = Object.fromEntries(
    process.argv
      .slice(2)
      .map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? 'true'] : null))
      .filter(Boolean),
  );
  const count = Number(args.seeds ?? 300);
  const start = Number(args.start ?? 0);
  const prefix = args.prefix ?? 'BAL';
  const bot = args.bot ?? 'balanced';
  const maxDays = Number(args['max-days'] ?? 70);
  const pkg = args.package; // undefined: the first package offered for each seed
  const seeds = Array.from({ length: count }, (_, i) => `${prefix}-${start + i}`);

  const workers = Math.max(1, Math.min(os.availableParallelism(), count));
  const chunks = Array.from({ length: workers }, (_, w) =>
    seeds.filter((_, i) => i % workers === w),
  );
  const began = Date.now();
  const parts = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { seeds: chunk, bot, maxDays, pkg },
          });
          worker.once('message', resolve);
          worker.once('error', reject);
        }),
    ),
  );
  const results = parts
    .flat()
    .sort((a, b) => a.seed.localeCompare(b.seed, 'en', { numeric: true }));

  const { harness, close } = await loadHarness();
  const summary = harness.summarize(results);
  console.log(harness.formatSummary(summary));
  console.log(
    `\n${count} runs in ${((Date.now() - began) / 1000).toFixed(1)}s on ${workers} threads`,
  );
  // The summary only (the runs are reproducible from the arguments); --runs adds every run.
  if (args.json) {
    const out = args.runs ? { args, summary, results } : { args, summary };
    writeFileSync(args.json, JSON.stringify(out, null, 1));
  }
  await close();
}
