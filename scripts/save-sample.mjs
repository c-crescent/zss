// Writes the sample save for the current SAVE_VERSION (docs/save-migrations.md):
// a mid-game Balanced bot game, serialized by this build, that the save tests
// upgrade and play on every later version.
//
//   npm run save-sample            writes src/sim/fixtures/saves/v<SAVE_VERSION>.json
//   npm run save-sample -- --out <file>   writes it elsewhere (to look at it)
//
// Run it in the commit that bumps SAVE_VERSION for a format change, after the
// change. A bump where only new runs change needs no sample: the script says so.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const out = outIndex >= 0 ? args[outIndex + 1] : null;

const server = await createServer({
  logLevel: 'silent',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
});
try {
  const sim = await server.ssrLoadModule('/src/sim/index.ts');
  const harness = await server.ssrLoadModule('/src/sim/harness/index.ts');
  const needed = sim.sampleVersionNeeded(sim.SAVE_VERSION);
  if (!out && needed !== sim.SAVE_VERSION) {
    console.log(
      `Save version ${sim.SAVE_VERSION} needs no sample: the steps since ${needed} only change new runs, ` +
        `so the v${needed} sample stands for it. (Use --out to write one anyway.)`,
    );
  } else {
    const game = harness.findSampleGame();
    // Pretty-printed so a diff between samples is readable; the save itself is
    // the same data serialize() writes.
    const text = JSON.stringify(JSON.parse(sim.serialize(game)), null, 1) + '\n';
    const file = out ?? `src/sim/fixtures/saves/v${sim.SAVE_VERSION}.json`;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    const day = Math.floor(game.turnsElapsed / sim.TURNS_PER_DAY) + 1;
    console.log(
      `Wrote ${file}: seed ${game.seed}, day ${day} (turn ${game.turnsElapsed}), ${Math.round(text.length / 1024)} kB.`,
    );
  }
} finally {
  await server.close();
}
