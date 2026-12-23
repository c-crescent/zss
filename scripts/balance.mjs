// Balance harness runner: plays many seeded runs with a bot, in parallel
// worker threads, and prints the survival report (see docs/balance.md).
//
//   npm run balance -- [--seeds 300] [--start 0] [--prefix BAL] [--bot balanced]
//                      [--max-days 70] [--package scout] [--json out.json [--runs]]
//                      [--threads 2] [--config '{"skip":["trade"]}'] [--give '{"clinic":1}']
//                      [--supply '{"gasCan":10}'] [--all]
//
// --bot is a style in src/sim/harness/styles.ts. --config overrides its BotConfig
// (its `skip` adds to the style's own), --give starts every run with those facilities and
// --supply with those items in storage. --all makes a style use every system it would leave out.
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
  const { seeds, bot, maxDays, pkg, config, give, supply, all } = workerData;
  const { harness, close } = await loadHarness();
  const style = harness.STYLES[bot];
  if (!style) throw new Error(`No style "${bot}": ${harness.STYLE_IDS.join(', ')}`);
  // --config's `skip` adds to what the style already leaves out.
  const skip = [...(all ? [] : (style.skip ?? [])), ...(config.skip ?? [])];
  const results = seeds.map((seed) =>
    harness.playStyle(
      seed,
      { ...style, ...config, skip },
      { maxTurns: maxDays * 4, package: pkg, give, supply },
    ),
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
  const config = JSON.parse(args.config ?? '{}');
  const give = JSON.parse(args.give ?? '{}');
  const supply = JSON.parse(args.supply ?? '{}');
  const all = args.all !== undefined;
  const pkg = args.package; // undefined: the first package offered for each seed
  const seeds = Array.from({ length: count }, (_, i) => `${prefix}-${start + i}`);

  // --threads leaves cores free for other work (default: all of them).
  const threads = Number(args.threads ?? os.availableParallelism());
  const workers = Math.max(1, Math.min(threads, count));
  const chunks = Array.from({ length: workers }, (_, w) =>
    seeds.filter((_, i) => i % workers === w),
  );
  const began = Date.now();
  const parts = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { seeds: chunk, bot, maxDays, pkg, config, give, supply, all },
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
