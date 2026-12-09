# Time and seeds

How turns map to days, and how a seed makes a run repeatable.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Time:** each turn is one time slot: **Dawn, Noon, Dusk, Dark** (the ids stay `morning`, `afternoon`, `evening`, `night`; only the words shown, `SLOT_LABEL` in `src/ui/labels.ts`, changed).
  Four turns make a day. `GameState.turnsElapsed` is the only stored value;
  day and slot are derived with `getClock()` (`src/sim/time.ts`).
  **The UI never shows turns:** durations are shown in hours (1 turn = 6
  hours, `HOURS_PER_TURN`), as days from 24 hours, via `duration()` in
  `src/ui/format.ts`. Data and sim code keep counting in turns.
- **Seeds (roguelike runs):** every new game has a public seed (e.g.
  `K7M2-QX9D`, or any text the player types). The same seed always gives
  the same run. See `src/sim/seed.ts`. It's shown in the header's cog menu
  (`GameMenu`, right of the clock; a **What's new** item opens the changelog
  (`ChangelogDialog`, from `CHANGELOG.md`); the game's version, "ZSS v0.2.1", is at the bottom), below New game and the Auto-Rest
  checkbox (see survival.md); clicking it copies it. Below the seed,
  **Export logs** downloads a report of the run (`src/sim/report.ts`,
  `buildRunReport`): a JSON file `zss-<seed>-day<n>.json` with the seed, game version
  (`gameVersion`), save version (and `upgradedFrom`, the save version the run was carried over from, if it was), export time, the log and the **run journal** as dated lines, and the whole
  game state (as in a save), so a player's run can be sent in and reviewed.
  **Saves** (`src/persistence/db.ts`, IndexedDB): one `autosave` slot, written
  after every action. A `autosave-backup` slot gets a copy of the previous
  readable autosave at most every 10 minutes (never an unreadable one). An
  autosave from an older save version is upgraded on load (see
  [save-migrations.md](save-migrations.md)): the original is kept in
  `autosave-pre-migration`, the upgrade is saved at once, and `SaveNotice` says
  the run was carried over if new runs now start differently. If the autosave
  can't be read (too old to upgrade, a failed schema, a newer build), its raw
  text is kept in `autosave-unreadable` (never deleted by the game), the backup
  is loaded if there is one, and `SaveNotice` tells the player and offers the
  kept file to download. Nothing is lost silently.
  **Run journal** (`GameState.journal`, `src/sim/journal.ts`; written by
  `src/store/journal.ts`): what the player did, one plain sentence per action
  ("Ann works on the Garden", "Ends the turn: Ann → Scavenge at Old Mill"),
  with the turn and, when the game refused it, the reason. The store wraps each
  player action after it runs (`journalActions`); an action that changed nothing
  and gave no reason isn't recorded. Mission orders, rests and horde tactics are
  written into the end-turn entry, when they take effect. Cosmetic actions
  (colour tags, pictures) and opening panels aren't recorded. Only the last
  `JOURNAL_LIMIT` (3000) entries are kept; the log keeps 100. `SAVE_VERSION` 79.
  New game (`NewGameDialog`, controlled by the menu) asks for a seed, then
  asks to confirm abandoning the current run (skipped once the run is over).
  The clock shows an emoji beside each time slot (`SLOT_EMOJI` in
  `src/ui/labels.ts`).
