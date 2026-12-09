# Save migrations

**Status: built** (since 0.8.0-beta). Part of the game design notes indexed in
[CLAUDE.md](../CLAUDE.md), which holds the architecture and coding rules.

When `SAVE_VERSION` (`src/sim/save.ts`) goes up, an autosave from an older
build is upgraded step by step to the current version and the run carries on,
instead of being thrown away for a fresh run. Saves from save version 89
(every build since 0.7.3-beta) onward are upgraded.

## Bumping `SAVE_VERSION`

Every commit that raises `SAVE_VERSION` adds `MIGRATIONS[old version]` in
`src/sim/migrations.ts` in the same commit. The coverage test in
`src/sim/migrations.test.ts` fails if a version has no step.

- **Only what a new run starts with changed** (starting packages, names,
  location tables): add `newRunsOnly('<what changed>')`. Nothing else is
  needed.
- **The save's format changed** (`GameState` or a schema in it):
  1. add `{ kind: 'format', note: '<what changed>', migrate }`, written as in
     [Writing a format step](#writing-a-format-step);
  2. test it on a tiny hand-written input that shows exactly what it changes;
  3. after the change, run `npm run save-sample` and commit the new
     `src/sim/fixtures/saves/v<N>.json` (the tests require it);
  4. if a field was added, check the tests that compare whole loaded states
     (`save.test.ts`, `db.test.ts`): an upgraded run's `upgradedFrom` is set.

## Migration table (`src/sim/migrations.ts`)

- `Migration`: either `{ kind: 'format', note, migrate(data: unknown): unknown }`
  or `{ kind: 'newRuns', note }`. A `newRuns` step has no `migrate`, so it
  can't change the data (the type rules it out). It only tells the loader that
  the run started under older rules for new runs.
- `MIGRATIONS[n]` upgrades a save from version `n` to `n + 1`.
- `runMigrations(data, from, to, steps = MIGRATIONS)` runs the steps from
  `from` to `to` and returns `{ data, olderStart }`. It throws on a missing
  step, and turns a step that throws into "Could not upgrade save from version
  N: ..." (the original error is its `cause`), so the kept save and any bug
  report say which step failed. Tests pass their own `steps`.
- `MIN_SUPPORTED_VERSION` (89): older saves are rejected, and a new run starts.
- `sampleVersionNeeded(SAVE_VERSION)`: the newest version that needs a sample
  save, meaning the newest one reached by a `format` step, or
  `MIN_SUPPORTED_VERSION`.

### Writing a format step

- Steps work on raw JSON and **must not import** the current schemas, types
  or `src/content` values. Those keep changing, while an old step has to keep
  doing what it did when it was written. Any default or id map a step needs is
  written into it as a fixed value.
- Steps receive freshly parsed JSON that nothing else holds, so they may change
  it in place; they return the upgraded data.
- Helpers for raw objects without `any`: `asRecord(value, what)` (throws
  naming `what`), `addField` (only if missing), `renameField` and
  `removeField`. Write `eachHuman`, `eachStack` or `renameItemId` when the
  first step needs them, against the save's shape at that time.
- Like the rest of the sim, a step is deterministic: no `Math.random`, no
  clock. A step that needs randomness (rare: for example, a new random
  attribute for existing survivors) gets its own stream,
  `createRng(deriveSeed(seed, STREAMS.migration + '/' + version))`. Add the
  `migration` entry to `STREAMS` the first time. Steps never move `state.rng`
  (the `turns` stream).

| Change                                     | Step                                                                                         |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Only new runs change                       | `newRunsOnly`                                                                                |
| New field                                  | `addField` with a neutral value (`null`, `[]`, `0`, "not yet happened")                      |
| Renamed field                              | `renameField`                                                                                |
| Removed field                              | `removeField`. The schema would drop it anyway; deleting it makes the step say what changed. |
| New enum value / new content id            | A no-op `format` step                                                                        |
| Renamed content id (item, trait, unique)   | A fixed id map                                                                               |
| Removed content id                         | Map it to its nearest replacement, or drop the stack; never leave an unknown id              |
| New per-entity state that can't be rebuilt | The value that never punishes the player (no infection, full durability, "not yet")          |
| New random stream (`STREAMS`)              | `newRunsOnly`: streams come from the seed                                                    |
| Can't be migrated                          | Raise `MIN_SUPPORTED_VERSION` and say so in the changelog. Rare, and a conscious choice.     |

A migrated run doesn't play like a fresh run of the same seed: its world was
generated under the old rules. That's expected. Seeds are for new runs, and
the balance harness never loads saves.

## Loading (`src/sim/save.ts`)

- `loadSave(json)` reads the save file, runs `runMigrations` up to
  `SAVE_VERSION`, validates the result with `GameStateSchema`, and fills in
  `upgradedFrom` (see [Run reports](#run-reports)). It returns
  `{ state, from, olderStart }`: `from` is the save's version before
  upgrading, and `olderStart` is true if any `newRuns` step ran.
  `deserialize(json)` is `loadSave(json).state`.
- It throws for a save from a newer build, one older than
  `MIN_SUPPORTED_VERSION` ("too old to upgrade"), and anything
  `runMigrations` or the schema rejects.
- `readSaveVersion(json)` reads a save's version without loading it (null if
  the text isn't a save); persistence uses it to tell "too old" from "broken".

## Persistence (`src/persistence/db.ts`)

`loadAutosaveWithRecovery` loads the autosave with `loadSave`. If it was from
an older version:

1. the original row is copied to `autosave-pre-migration`
   (`PRE_MIGRATION_SLOT`: one slot, overwritten by the next upgrade, never
   deleted by the game), so a faulty step can be fixed and run again on the
   original;
2. the upgraded game is saved to `autosave` at once, so the upgrade runs only
   once. The previous autosave may roll into `autosave-backup`, as on any
   save; an older backup upgrades the same way when it loads.

If either write fails, the upgraded game still loads, and the next autosave
writes it. A storage failure is never taken for an unreadable save.

The notice (`LoadNotice`) it returns:

| Notice       | When                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------- |
| `upgraded`   | The autosave was upgraded through a `newRuns` step. A format-only upgrade says nothing.           |
| `backup`     | The autosave couldn't be loaded, and the backup (upgraded if older) was loaded instead.           |
| `tooOld`     | The autosave is older than `MIN_SUPPORTED_VERSION`, and there was no usable backup.               |
| `unreadable` | The autosave couldn't be loaded for any other reason (broken, newer build), and no usable backup. |

Whenever the autosave couldn't be loaded, its raw text is kept in
`autosave-unreadable`, as before.

## What the player sees (`SaveNotice`)

A banner above the board, dismissed with **Dismiss**:

- `upgraded` (accent border): "Your run was carried over from an older
  version of the game. New runs may start a little differently." Nothing to
  download. It shows once per upgrade, for every `newRuns` upgrade, for
  players and in development alike. In development, it's what tells you
  why your own autosave doesn't show a change to new runs.
- `backup`, `tooOld`, `unreadable` (warning border): what happened, that the
  save was kept ("The unreadable save has been kept", or "The old save" for
  `tooOld`), and **Download it** for the kept save.

## Sample saves (`src/sim/fixtures/saves/v<N>.json`)

- There's a committed sample for `MIN_SUPPORTED_VERSION` and for every version
  reached by a `format` step. A `newRuns` step leaves the data as it was, so
  the sample before it still stands for it. Each sample is the real output of
  `serialize` from the build of that version, so steps are tested against
  what players really have.
- `npm run save-sample` (`scripts/save-sample.mjs`) writes the one for the
  current version. `findSampleGame` (`src/sim/harness/sample.ts`) plays seeds
  `SAMPLE-0`, `SAMPLE-1`, ... with the Balanced bot until a turn from day 8 to
  day 30 has every one of `SAMPLE_FEATURES`: a mission under way, an infected
  survivor, weather, a construction job and a caravan. The bot never crafts,
  so a Workshop job isn't asked for. The search takes about 30 s. If no
  sample is needed, the script says so and writes nothing; `--out <file>`
  writes one anyway.
- Samples are pretty-printed (one space per level), so diffs are readable,
  and listed in `.prettierignore`. About 40 kB each.
- `v89.json` comes from the 0.7.6-beta build: day 20 of seed `SAMPLE-147`.

## Tests

- `src/sim/migrations.test.ts`:
  - every version from `MIN_SUPPORTED_VERSION` to `SAVE_VERSION - 1` has a
    step, and none lies outside that range;
  - a sample exists for `sampleVersionNeeded`, and none for a version that
    doesn't need one (raising the minimum means deleting old samples);
  - every sample loads from the version in its name, remembers it in
    `upgradedFrom`, has every sample feature, upgrades the same way twice, and
    plays 20 turns that still save and load;
  - each `format` step does what it says on a tiny input;
  - `runMigrations` on a test table: order, `newRuns` steps passing data
    through, `olderStart`, a failing step named (with its `cause`), and a
    missing step.

  It also covers `sampleVersionNeeded` and the helpers.

- `src/sim/save.test.ts`: upgrading, `upgradedFrom`, too old, newer, a broken
  save, `readSaveVersion`.
- `src/persistence/db.test.ts`: an old autosave upgrades, keeps its
  original, is saved at the current version, and the next load is quiet; a
  format-only upgrade (from 93) says nothing; an old backup upgrades; too old
  with and without a backup.
- `src/sim/report.test.ts`: the report carries `upgradedFrom`.
- `src/ui/components/SaveNotice.test.tsx`: each notice's text, and the
  download button only where a save was kept.
- `e2e/saves.spec.ts`: the oldest sample, put in IndexedDB as the autosave,
  loads after a reload with its day and seed, and the banner says it was
  carried over.

## Supported versions

The game deploys on every push to `main`, so testers can hold any version. The
tagged builds were:

| Build                    | `SAVE_VERSION` |
| ------------------------ | -------------- |
| 0.7.0-beta               | 87             |
| 0.7.3-beta to 0.7.6-beta | 89             |
| 0.7.7-beta               | 93             |
| 0.8.0-beta               | 94             |

From 89 to 93 there was no schema change (90 to 93 only re-tuned the
starting packages), so steps 89 to 92 are `newRunsOnly`. 93 to 94 is the
first `format` step (`upgradedFrom`, see [Run reports](#run-reports)): an
example of a small one, with its test in `migrations.test.ts`. 87 gave scheduled
raids a type (`ScheduledEvent.raiders`), which a step would have to roll for
raids already on the way, so 0.7.0 is left out.

## Run reports

A run keeps `GameState.upgradedFrom`: the oldest save version it was loaded
from and upgraded, or `null` for a run never upgraded. `newGame` sets `null`,
and the first format step (93 to 94) adds it as `null` to older saves. After
the steps, `loadSave` sets it to `from` if the save was older and the field is
still `null`, so a run upgraded twice keeps the older version. It has to live
in the run: the upgraded autosave is written back at the current version, so
nothing else remembers it. `buildRunReport` (`src/sim/report.ts`, report
version 2) writes it as `upgradedFrom` next to `saveVersion`, so a tester's bug
report says the run was carried over and from where.

## Handoff

The work was done over several sessions, possibly by different agents. This
section records where it stands and why things are the way they are. Keep it
current.

- **Branch:** `claude/save-migrations` (slices 1 to 5, released as
  0.8.0-beta once merged into `main`). All planned work is done; later changes
  start from `main` on a new branch.
- **Before trusting this doc**, check that every `SAVE_VERSION` bump since the
  last entry under [Decisions](#decisions) has a step:
  `git log -p -S "SAVE_VERSION =" -- src/sim/save.ts`.
- **Tests to run** for a change here: `npx vitest run src/sim/save
src/sim/migrations src/persistence src/ui/components/SaveNotice`. Don't run
  the full suite or e2e unless the developer asks.

### Progress

- [x] Plan written and revised; the rule started at save version 93.
- [x] Slice 1: migration table, `loadSave`, steps 89 to 92, coverage tests.
- [x] Slice 2: sample saves (`npm run save-sample`, `v89.json` from
      0.7.6-beta) and their tests; `playTurns` in the harness.
- [x] Slice 3: persistence (pre-migration slot, re-save, `upgraded` and
      `tooOld` notices) and `readSaveVersion`.
- [x] Slice 4: `SaveNotice` texts for every notice, the e2e check
      (`e2e/saves.spec.ts`, written, left for the developer to run; the same
      flow was checked by hand on the dev server), the changelog, and
      0.8.0-beta.
- [x] Slice 5: `GameState.upgradedFrom` (save version 94, the first `format`
      step, and the `v94.json` sample), filled in by `loadSave`, written into
      run reports (report version 2).
- [x] Review: `runMigrations` moved out of `loadSave`, `Migration` made a
      union, the `tooOld` banner text fixed, and the e2e test finds the
      sample saves from its own file.

### Decisions

- **2026-12-09, oldest supported version is 89.** Checked from git:
  `v0.7.3-beta` to `v0.7.6-beta` shipped save version 89, and `v0.7.7-beta`
  shipped 93. Commits 90 to 93 changed only starting packages, with no schema
  diff (`git diff 4f62701 HEAD -- src/sim | grep "z\."` was empty).
- **2026-12-09, no game version in the save file.** Each step says whether it
  is `format` or `newRuns` instead. The sim never reads the app version (the
  UI passes it in for reports), and the step kind already tells the loader
  whether new runs start differently.
- **2026-12-09, the `upgraded` banner shows for every `newRuns` upgrade**
  (the developer's answer), for players and in development alike, once per
  upgrade.
- **2026-12-09, no patch releases until 0.8.0-beta** (the developer's
  answer). Slices 1 to 4 ship together.
- **2026-12-09, sample saves only for format changes**, so the repository
  doesn't gain a file with most bumps. `npm run save-sample` refuses when none
  is needed.
- **2026-12-09, only the generic helpers.** `eachHuman`, `eachStack` and
  `renameItemId` wait for the first step that needs them: they encode where
  survivors and stacks sit in the save, which is better written against the
  shape at that time.
- **2026-12-09 (review), the step loop lives in `migrations.ts`
  (`runMigrations`), not in `loadSave`.** It used to be in `loadSave`, which
  took a test-only step table as a second argument in its public API. Now
  `migrations.ts` owns running the steps and `save.ts` owns the file format
  and the schema. (Replaces an earlier decision to give `loadSave` that
  argument.)
- **2026-12-09 (review), a `newRuns` step has no `migrate`.** `Migration` is
  a union, so a step that claims to change only new runs can't change the
  data. If it could, `sampleVersionNeeded` would skip the sample for a real
  format change.
- **2026-12-09 (review), each notice's text says what was kept**: "The old
  save has been kept" for `tooOld`, not "The unreadable save".
- **2026-12-09, the sample is found, not fixed.** A fixed seed would stop
  having every sample feature as soon as the harness or generation changed.
- **2026-12-09, `v89.json` is real 0.7.6-beta data.** It was written with the
  `v0.7.6-beta` tag in a temporary worktree, by a one-off script that ran the
  same search (seed `SAMPLE-147`, turn 77, 44 kB). A current-build sample
  relabelled as 89 would only test the loop.
- **2026-12-09, `playRun` runs on `playTurns`.** A 40-seed balance run gave
  the same output before and after.
- **2026-12-09, `tooOld` only when no backup loads.** A good backup wins, with
  the `backup` notice, as for any other unreadable save.
- **2026-12-09, storage failures don't count as unreadable saves.** The
  pre-migration copy and the re-save run outside the `try` around `loadSave`.
- **2026-12-09, a backup from an older version is upgraded but not
  re-saved**, and gets the `backup` notice, not `upgraded`: losing progress
  matters more to the player. The store's next autosave writes the current
  version.
- **2026-12-09 (slice 5), the format-only `db.test.ts` case loads a save
  from 93**, whose step only adds `upgradedFrom`. Its expected notice follows
  `loadSave`'s `olderStart`, so a later `newRuns` bump (which a save from 93
  would pass through) doesn't break it; today it checks the quiet case.
- **2026-12-09 (slice 5), `upgradedFrom` is set by `loadSave`, not by a
  step.** A step can't know where the upgrade started, and every upgrade, from
  any version, should record it.
- **2026-12-09 (slice 5), `reportVersion` 2**, as its comment asks when the
  report's shape changes.
- **2026-12-09, the `upgraded` banner uses the accent border**, the others
  the warning border: nothing went wrong, so it shouldn't look like a warning.
  It keeps `role="alert"` like the others, so it is announced on load.

### Open questions

None right now.
