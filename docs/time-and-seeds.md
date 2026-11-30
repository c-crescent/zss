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
  (`GameMenu`, right of the clock), below New game and the Auto-Rest
  checkbox (see survival.md); clicking it copies it.
  New game (`NewGameDialog`, controlled by the menu) asks for a seed, then
  asks to confirm abandoning the current run (skipped once the run is over).
  The clock shows an emoji beside each time slot (`SLOT_EMOJI` in
  `src/ui/labels.ts`).
