# Save migrations

**Status: being built.** The rule in [The rule from now on](#the-rule-from-now-on)
holds from save version 93. Slices 1 (the migration table and `loadSave`),
2 (sample saves and their tests) and 3 (persistence) are built; progress is tracked in [Handoff](#handoff). This is the design. Once it is fully built, rewrite this
doc to describe what the code does, as the other docs do. Part of the game
design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds the
architecture and coding rules.

When `SAVE_VERSION` (`src/sim/save.ts`) goes up, a tester's autosave from the
previous build should load and carry on, not be thrown away for a fresh run.

## Handoff

This work spans several sessions and may be picked up by a different agent
each time. **This section is the source of truth for where it stands.** Keep
it current: a session that leaves it out of date leaves the next one guessing.

### Picking it up

1. Read [CLAUDE.md](../CLAUDE.md), then this whole doc.
2. The work lives on the branch `claude/save-migrations`. Fetch and check it
   out (`git fetch origin claude/save-migrations`). If it has been merged into
   `main`, start the next slice from `main` on a new branch. If your session
   was given a different branch to develop on, use that one and record its
   name under [Progress](#progress).
3. Check the repository against this doc before trusting it. Has
   `SAVE_VERSION` moved since the last entry under
   [Decisions](#decisions)? Every bump since then needs a migration entry
   (see [The rule from now on](#the-rule-from-now-on)). Find them with
   `git log -p -S "SAVE_VERSION =" -- src/sim/save.ts`.
4. Take the first unticked slice under [Progress](#progress). Do one slice
   per session if you can, so each one ends in a clean commit.

### Finishing a slice (or stopping part-way)

- Run only the relevant tests (`npx vitest run src/sim/save src/sim/migrations`,
  `npx vitest run src/persistence`), as CLAUDE.md asks; don't run the full
  suite or e2e unless the developer asks.
- Tick the slice under [Progress](#progress), or write down exactly what is
  done and what's left in it.
- Add any decision you made, or any fact you checked, under
  [Decisions](#decisions), with the date and why, so the next session doesn't
  argue it again.
- Add new questions for the developer under [Open questions](#open-questions).
- Commit with the slice in the message (`Save migrations, slice 2: ...`) and
  push. Uncommitted work is lost when the session's container is reclaimed.

### Progress

- [x] Plan written and revised (this doc), the rule started, and CLAUDE.md
      and the comment on `SAVE_VERSION` point here. Branch
      `claude/save-migrations`.
- [x] Slice 1: migration table, `loadSave`, entries 89 to 92. Also the
      coverage tests (planned for slice 2), since they enforce the rule.
      Older saves already load in the game: `db.ts` calls `deserialize`, which
      now upgrades, and the next autosave writes the current version. What's
      missing is slice 3's pre-migration copy and the notices.
- [x] Slice 2: sample saves and tests. `npm run save-sample`
      (`scripts/save-sample.mjs`), `playTurns` and `findSampleGame` in the
      harness, `sampleVersionNeeded` in `migrations.ts`, the `v89.json` sample
      from 0.7.6-beta, and the sample tests in `src/sim/migrations.test.ts`.
      The persistence tests (`db.test.ts`) and the e2e check belong to slices
      3 and 4.
- [x] Slice 3: persistence. `PRE_MIGRATION_SLOT`, the re-save, and the
      `'upgraded'` and `'tooOld'` notices in `src/persistence/db.ts`;
      `readSaveVersion` in `src/sim/save.ts`; tests in `db.test.ts`. **Slice 4
      must handle the two new notices in `SaveNotice`**: for now it shows the
      "could not be read" text and the download button for them too.
- [ ] Slice 4: UI texts, e2e check, changelog, `0.8.0-beta`.
- [ ] Slice 5 (optional): `upgradedFrom` in run reports.

### Decisions

- **2026-12-09, oldest supported version is 89.** Checked from git:
  `v0.7.3-beta` to `v0.7.6-beta` shipped save version 89, and `v0.7.7-beta`
  shipped 93. Commits 90 to 93 changed only starting packages, with no schema
  diff (`git diff 4f62701 HEAD -- src/sim | grep "z\."` was empty). 87 to 88
  would need a random raid type for raids already on the way, so they're left
  out.
- **2026-12-09, no game version in the save file.** Each migration step says
  whether it is `format` or `newRuns` instead. The sim never reads the app
  version (it's passed in from the UI for reports), and the step kind already
  tells the loader whether new runs start differently now.
- **2026-12-09, sample saves only for format changes.** A sample is required
  for versions reached by a `format` step, not for every bump, so the
  repository doesn't gain a file with most commits.
- **2026-12-09, the rule starts before the code.** The existing loop in
  `deserialize` already runs `MIGRATIONS`, so every bump from 93 on adds an
  entry, even before slice 1 exists.
- **2026-12-09 (slice 1), only the generic helpers for now.** `asRecord`,
  `addField`, `renameField` and `removeField` are built and tested.
  `eachHuman`, `eachStack` and `renameItemId` wait for the first format step
  that needs them: they encode where survivors and stacks sit in the save,
  which is better written against the shape at that time. They must not
  import the current types (see [Design](#design)).
- **2026-12-09 (slice 1), `loadSave` takes the step table as an optional
  second argument**, used only by tests, to check failing, missing and
  `format` steps without changing the real table. A failing step's error
  names its version and keeps the original error as `cause`.

- **2026-12-09, the `'upgraded'` banner shows for every `newRuns` upgrade**
  (the developer's answer), for players and in development alike, once per
  upgrade.
- **2026-12-09, no patch releases until 0.8.0-beta** (the developer's answer).
  Slices 1 to 4 ship together as 0.8.0-beta; don't bump `version` in
  `package.json` before slice 4, and don't release slices 1 and 2 early.

- **2026-12-09 (slice 2), the sample is found, not fixed.** `findSampleGame`
  plays the Balanced bot over seeds `SAMPLE-0`, `SAMPLE-1`, ... and takes the
  first turn from day 8 to day 30 that has all of `SAMPLE_FEATURES`: a
  mission under way, an infected survivor, weather, a construction job and a
  caravan. A fixed seed would stop qualifying as soon as the harness or
  generation changed. The bot never runs a Workshop crafting job, so that
  isn't required. The search takes about 30 s.
- **2026-12-09 (slice 2), `v89.json` is real 0.7.6-beta data.** It was
  written with the `v0.7.6-beta` tag in a temporary worktree, by a one-off
  script that ran the same search (seed `SAMPLE-147`, turn 77, day 20, 44 kB).
- **2026-12-09 (slice 2), samples are pretty-printed JSON**, one space per
  level, so a diff between samples can be read. They're in `.prettierignore`,
  because Prettier would reflow them and they must stay as the script wrote
  them.
- **2026-12-09 (slice 2), `npm run save-sample` refuses when no sample is
  needed** (the last step was `newRuns`), so start-only bumps don't add
  files. `--out <file>` writes one anyway, for a look.
- **2026-12-09 (slice 2), `playRun` now uses `playTurns`.** A 40-seed balance
  run gave the same output before and after.

- **2026-12-09 (slice 3), `'tooOld'` only when no backup loads.** A good
  backup wins, with the `'backup'` notice, as for any other unreadable save.
  `'tooOld'` is told apart from `'unreadable'` with `readSaveVersion`, which
  reads the version without loading the save.
- **2026-12-09 (slice 3), storage failures don't count as unreadable saves.**
  The pre-migration copy and the re-save run outside the `try` around
  `loadSave`. If either fails, the upgraded game still loads, and the next
  autosave writes it.
- **2026-12-09 (slice 3), a backup from an older version is upgraded but not
  re-saved**, and gets the `'backup'` notice, not `'upgraded'`: losing
  progress matters more to the player. The store's next autosave writes the
  current version.
- **2026-12-09 (slice 3), no `db.test.ts` case for a format-only upgrade.**
  `loadAutosaveWithRecovery` can't be given a step table, and every real step
  is `newRuns` so far. Silence for a format-only upgrade rests on `olderStart`,
  which `save.test.ts` covers. Add a `db.test.ts` case when the first `format`
  step lands.

### Open questions

None right now. Add any here, with the slice they block.

## Goals

- **Testers keep their runs.** A save from any build since 0.7.3-beta loads in
  the current build.
- **Cheap for the developer.** A bump with no format change costs one line. A
  format change costs one small function and its test.
- **Hard to forget.** A bump without a migration, or without a sample save,
  fails the tests.
- **Never worse than today.** If a migration fails, the save is kept and the
  existing recovery runs (backup, notice, "Download it").
- **The sim stays pure.** Migrations are plain functions over JSON. They give
  the same result every time, read no clock, and don't use `Math.random`.

## What happens today

- `deserialize` already runs `MIGRATIONS[v]` for each version from the save's
  up to `SAVE_VERSION`, then validates with `GameStateSchema`. The table is
  empty, so every older save fails with "No migration from save version N".
- `loadAutosaveWithRecovery` (`src/persistence/db.ts`) keeps the failed text
  in `autosave-unreadable`, tries `autosave-backup` (usually the same old
  version, so it fails too), and the store starts a new run with the
  `SaveNotice` banner.
- Bumps happen for two different reasons, both listed in the comment on
  `SAVE_VERSION`:
  - **Format:** `GameState` changed shape.
  - **New runs:** only what a new run starts with changed (starting packages,
    names, location tables). The old save is still valid. It's rejected only so
    the developer's autosave doesn't hide the change.
- `z.object` drops fields it doesn't know about. So removing a field never
  breaks an old save; adding or renaming one does.

### Versions in the wild

The game deploys on every push to `main`, so testers can hold any version. The
tagged builds were:

| Build                    | `SAVE_VERSION` |
| ------------------------ | -------------- |
| 0.7.0-beta               | 87             |
| 0.7.3-beta to 0.7.6-beta | 89             |
| 0.7.7-beta               | 93             |

From 89 to 93 the git history shows no schema change: 90 to 93 only re-tuned
the starting packages. Saves from 89 to 92 pass `GameStateSchema` as they are.
So **the oldest version we upgrade is 89**, which covers every build since
0.7.3-beta at almost no cost. 88 added `baseAttacks`, an easy default. But 87
gave scheduled raids a type (`ScheduledEvent.raiders`), which a migration would
have to roll for raids already on the way. 0.7.0 is old enough to leave out.

## The rule from now on

Every commit that raises `SAVE_VERSION` also adds `MIGRATIONS[old]` in the
same commit:

- **New runs only:** the step changes nothing in the data (`newRunsOnly`).
- **Format change:** a function that turns the old JSON into the new one.

Add a `newRuns` entry with `newRunsOnly('<what changed>')`. Add a `format`
entry as `{ kind: 'format', note, migrate }`, plus its test. The coverage test
in `src/sim/migrations.test.ts` fails if a version has no step.

## Design

### Migration table (`src/sim/migrations.ts`)

```ts
export interface Migration {
  /** 'format': the data changes. 'newRuns': only new runs start differently; the data is untouched. */
  kind: 'format' | 'newRuns';
  /** What the step does, in a few words (for the developer; never shown to players). */
  note: string;
  migrate: (data: unknown) => unknown;
}

/** MIGRATIONS[n] upgrades a save from version n to n + 1. */
export const MIGRATIONS: Record<number, Migration> = { ... };

/** Saves older than this are not upgraded: they are rejected as before. */
export const MIN_SUPPORTED_VERSION = 89;
```

- Migrations take raw JSON (`unknown`). They **must not import** the current
  schemas, types or `src/content` values, because those keep changing and an
  old migration has to keep doing what it did when it was written. Any default
  or id map a migration needs is written into it as a fixed value.
- Small helpers in the same file read and change raw objects without `any`:
  `asRecord`, `addField(obj, key, value)` (only if missing),
  `renameField(obj, from, to)`, `removeField(obj, key)` (built). Still to come,
  with the first step that needs them: `eachHuman(state, fn)`,
  `eachStack(state, fn)` (base inventory, survivor inventories, caravan stock,
  location items), `renameItemId(state, map)`.
- A migration that needs randomness (rare: for example, giving a new random
  attribute to existing survivors) gets its own stream,
  `createRng(deriveSeed(seed, STREAMS.migration + '/' + version))`. Add one
  `migration` entry to `STREAMS` when that first happens. Migrations never
  move `state.rng` (the `turns` stream), so a migrated run's own randomness
  carries on unchanged.

### Loading (`src/sim/save.ts`)

```ts
export interface LoadedSave {
  state: GameState;
  /** The save's version before migrating (equal to SAVE_VERSION when nothing ran). */
  from: number;
  /** True if any step was 'newRuns': this run started under older rules for new runs. */
  olderStart: boolean;
}
export function loadSave(json: string): LoadedSave;
export function deserialize(json: string): GameState; // = loadSave(json).state, kept for current callers
```

- Below `MIN_SUPPORTED_VERSION`: throw `Save version N is too old to upgrade
(oldest is 89).`
- A missing table entry within the range is a bug the tests catch, but still
  throws the current "No migration" error as a backstop.
- A step that throws becomes `Could not upgrade save from version N: <reason>`,
  so the kept save and any bug report say which step failed.
- The schema check stays the last step and decides, as it does now.

### Persistence (`src/persistence/db.ts`, built in slice 3)

- `loadAutosaveWithRecovery` uses `loadSave`. When `from < SAVE_VERSION`:
  1. it copies the original row to a new `autosave-pre-migration` slot (one
     slot, overwritten by the next migration; never deleted by the game), so a
     faulty migration can be fixed and run again on the original;
  2. it saves the upgraded state to `autosave` right away, so the upgrade runs
     only once.
- It returns a new notice, `'upgraded'`, when `olderStart` is true. A pure
  format upgrade says nothing: the player just carries on.
- The backup slot can still hold an older version. It goes through the same
  `loadSave`, so it needs nothing special. `readable()` in `saveGame` already
  calls `deserialize`, so an old but upgradable autosave can still be rolled
  into the backup.
- On failure nothing changes from today: the raw text is kept in
  `autosave-unreadable`, then the backup, then the notice.

### Player-facing (`SaveNotice`, labels)

- `'upgraded'`: "Your run was carried over from an older version of the game.
  New runs may start a little differently." Dismiss only, with no download
  button. This also covers the developer's case: a generation change doesn't
  look broken, because the banner says the run started under older rules.
- `'unreadable'` gets a clearer message when the save was too old: "Your last
  save is from a version too old to carry over, so a new game was started."
  This needs `LoadNotice` to carry the reason: `'unreadable' | 'tooOld'`.
- Changelog (0.8.0-beta, **Saves** section): "Runs now carry over to new
  versions of the game. Saves from 0.7.3-beta onward are kept."

### Run reports

`buildRunReport` (`src/sim/report.ts`) already writes `saveVersion`. Add
`upgradedFrom`, so a tester's bug report shows the run went through a
migration. The store can't just remember it, because the upgraded autosave is
written back at the current version, so it has to live in the run:

- `GameState.upgradedFrom: number | null`: the oldest save version this run
  was loaded from; `null` for a run that was never upgraded. `newGame` sets
  `null`.
- Adding it is a format change, so its migration adds `upgradedFrom: null`.
- After the steps run, `loadSave` sets it: if `from < SAVE_VERSION` and it is
  still `null`, it becomes `from`. A run upgraded twice keeps the first, older
  version.

It's a small slice and comes last; drop it if bug reports never need it.

## Sample saves and tests

### Sample saves (`src/sim/fixtures/saves/v<N>.json`)

- A committed sample save for `MIN_SUPPORTED_VERSION` and for every version
  reached by a `format` step. A `newRuns` step leaves the data as it was, so
  the previous sample already covers it. Without this, the repository would
  gain a sample on almost every bump, mostly for start-only changes.
- Each sample is the real output of `serialize` from the build of that
  version, so migrations are tested against what players really have, not
  against hand-written guesses.
- Make it in the same commit as the bump, **after** the format change: the
  sample for version N has to be written by the build at N. The sample for the
  version before it is already in the repository from its own bump.
- `npm run save-sample` writes the one for the current version (built). It
  loads the harness through Vite, like `scripts/balance.mjs`, and
  `findSampleGame` (`src/sim/harness/sample.ts`) plays seeds `SAMPLE-0`,
  `SAMPLE-1`, ... with the Balanced bot until a turn from day 8 to day 30 has
  every one of `SAMPLE_FEATURES`. If no sample is needed, the script says so
  and writes nothing.
- A sample is mid-game: a mission under way, an infected survivor, weather, a
  construction job and a caravan (the bot never crafts, so a Workshop job
  isn't asked for). A test checks every sample with `missingSampleFeatures`,
  so a future harness change can't quietly make a sample too thin to test
  with. Bot games have no thumbnails, which keeps a sample at about 40 kB.
- 89 to 93 share one format (no schema change in that range), and 90 to 93
  are all `newRuns` steps. So the first sample, `v89.json`, should come from a
  real 0.7.6-beta save: check out the `v0.7.6-beta` tag in a temporary
  worktree and serialize a harness run there with a one-off script that isn't
  committed. That build has no `save-sample` script or state export. A
  current-build sample relabelled as 89 would only test the loop, not the
  data testers really have.

### Tests (`src/sim/save.test.ts`, `src/sim/migrations.test.ts`)

- **Coverage (built in slice 1):** every version from `MIN_SUPPORTED_VERSION` to
  `SAVE_VERSION - 1` has a migration, and none lies outside that range. This
  fails as soon as someone bumps without one.
- **Sample present (built):** a sample exists for the newest version that
  needs one (`sampleVersionNeeded`: the newest version reached by a `format`
  step, or `MIN_SUPPORTED_VERSION`). This forces `npm run save-sample` on each
  format change. A second test fails on a sample no version needs (below
  `MIN_SUPPORTED_VERSION`, or after a `newRuns` step), so raising the minimum
  means deleting the old samples.
- **Every sample upgrades (built):** each one loads with `loadSave` from the
  version in its name, has every sample feature, and plays 20 turns with
  `resolveTurn`, after which it still saves and loads. The samples are read
  with `import.meta.glob` and parsed once at module level.
- **Same result every time (built):** migrating the same sample twice gives
  the same result.
- **Each `format` migration** has a test on a tiny hand-written input that
  shows exactly what it changes.
- **Boundaries (built in slice 1, `save.test.ts`):** `MIN_SUPPORTED_VERSION - 1`
  is rejected as too old; a save from a newer version is rejected as before; a
  step that throws names its version. The old "rejects older saves that have
  no migration" test is gone.
- `src/persistence/db.test.ts`: an old-version autosave loads, the original
  lands in `autosave-pre-migration`, the autosave is rewritten at the current
  version, and a `newRuns` step gives the `'upgraded'` notice.
- One e2e check (written, left for the developer to run): seed IndexedDB with
  the oldest sample, reload, and the run is still there.

## Cases and how to migrate them

| Change                                     | Migration                                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Only new runs change                       | `newRunsOnly`                                                                                                   |
| New field                                  | `addField` with a neutral value (`null`, `[]`, `0`, "not yet happened")                                         |
| Renamed field                              | `renameField`                                                                                                   |
| Removed field                              | Delete it with `removeField`. The schema would drop it anyway, but deleting it makes the step say what changed. |
| New enum value / new content id            | No-op                                                                                                           |
| Renamed content id (item, trait, unique)   | `renameItemId` or a fixed id map                                                                                |
| Removed content id                         | Map it to its nearest replacement, or drop the stack; never leave an unknown id                                 |
| New per-entity state that can't be rebuilt | The value that never punishes the player (no infection, full durability, "not yet")                             |
| New random stream (`STREAMS`)              | Nothing: streams come from the seed                                                                             |
| Can't be migrated                          | Raise `MIN_SUPPORTED_VERSION` and say so in the changelog. This should be rare, and a conscious choice.         |

A migrated run doesn't play like a fresh run of the same seed (the world was
generated under the old rules). That's expected and fine: seeds are for new
runs, and the balance harness never loads saves.

## Slices

1. **Table and rule.** `src/sim/migrations.ts` with `Migration`,
   `MIN_SUPPORTED_VERSION = 89`, `newRunsOnly`, and entries 89, 90, 91 and 92.
   `loadSave`, with `deserialize` kept as a wrapper. Update the comment on
   `SAVE_VERSION`, the note in `state.ts`, and CLAUDE.md ("Change the shape of
   `GameState`" and "Versioning"). After this slice, testers on 0.7.3+ keep
   their runs.
2. **Sample saves and tests.** The `save-sample` script, the harness export,
   the `v89.json` sample (from 0.7.6-beta), and the tests above. From here on, forgetting a
   migration fails CI.
3. **Persistence.** The `autosave-pre-migration` slot, the immediate re-save,
   and the `'upgraded'`/`'tooOld'` notices with their `db.test.ts` cases.
4. **UI and release.** The `SaveNotice` texts, the e2e check, the changelog
   entry, and the bump to `0.8.0-beta`.
5. **Optional: `upgradedFrom` in run reports.** See [Run reports](#run-reports).

Slices 1 and 2 can ship together. 1 to 4 are a full feature; 5 can wait until
a bug report needs it.

## Docs to update

- [CLAUDE.md](../CLAUDE.md): "Change the shape of `GameState`" (each bump adds
  a migration and a sample save; "rejected" only below
  `MIN_SUPPORTED_VERSION`) and "Versioning" (drop "Before release ...
  simply rejected").
- The comment on `SAVE_VERSION` in `src/sim/save.ts` and the note in
  `src/sim/state.ts`.
- [ui-layout.md](ui-layout.md), if it describes `SaveNotice`.
- This doc: rewrite it to describe the built system once slice 4 is done.
