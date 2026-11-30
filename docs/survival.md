# Survival, deaths and game over

Needs each turn, what kills a survivor, and what happens when nobody is left.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- Health, stamina, hunger and thirst count **down** (max = fine; everyone
  starts full). Stress and trauma count **up** (0 = fine).
- **Survival** (`src/sim/needs.ts`; numbers in `src/content/survival.ts`).
  Turn phases, in order: `applyNeeds` (every turn −1 hunger, −7 thirst;
  busy survivors per `activityOf` — travelling, scouting, fighting,
  building — lose 5 stamina (double when fighting, only 1 when travelling by
  vehicle: `drivingStaminaCost`, activity `driving`, and the experience earned
  from it shrinks to match); resting ones, at base or visiting with no
  horde, gain 15 stamina (30 at a base with a **Sleeping Area**) and lose 1
  stress; any stamina gain that would go
  over the cap eases 1 more stress, via `gainStamina`), then `lookAfterThemselves`
  (hunger or thirst at or below 20: eat/drink one item at a time until
  above 20, soonest-to-spoil first; food eaten at a base with a **Dining
  Area** restores 20% more hunger and thirst, rounded; trauma at max or health below 20: use
  medicine, lowest `heals` first, until trauma is below max and health is
  20+; each use also heals
  `medicineHealth(heals, user)` = heals × 15 + the user's **Medicine** skill
  health (the hint shows the working; at a base with a **Clinic**, ×1.25 health and the
  best Medicine skill at the base, and +1 trauma at level 2, see [base.md](base.md)); own inventory first, then the base's
  if at base). The player can also use medicine by hand: clicking a
  medicine's name in a survivor's inventory (`applyMedicine`,
  `src/sim/medicine.ts`, instant; same healing; refused with nothing to
  heal), and eat or drink by hand: clicking a food's name ("Eat …" /
  "Drink …"; `eatFood`, `src/sim/eat.ts`, instant; same amounts, including
  the Dining Area bonus; refused when it would restore nothing because
  they're full). The log says "drank" for food marked `drink` in content
  (water, juice, milk…) and "ate" for everything else, meals included,
  whatever need it was eaten for (`consumedVerb`). Then `stressFromLowNeeds` (+1 stress if any of health,
  stamina, hunger or thirst is still below 20), then `removeDead`.
- **Deaths** (`src/sim/deaths.ts`, turn phase `removeDead`): health, hunger
  or thirst at 0, or stress/trauma at max. Items stay where they died;
  they're recorded in `GameState.fallen`. Notable events go in
  `GameState.log` (`addLog`, last 100). The header shows the latest one,
  left of End turn (`HistoryLog`); its log icon opens the full history in a
  panel. A location's own events also show in its location panel.
- **Game over** (`src/sim/gameOver.ts`): once nobody is alive
  (`isGameOver`), every `can…` check returns `GAME_OVER_REASON` first
  (`gameOverBlock`), so all actions are refused and their buttons disabled
  with that reason; `cancelConstruction` and the store's `endTurn` do
  nothing. Buttons that don't ask a `can…` check (End turn, Build…, cancel,
  builder +/×, Take, Give) use `useGameOver()` from the store; a new action
  must do the same. `GameOverPanel` pops up (store `gameOverOpen`, reset for
  each new or loaded run); closing it leaves the board to look around, the
  header's Game over button reopens it, and Start a new run begins
  recruitment. Looking (opening panels) stays allowed.
