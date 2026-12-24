# Survival, deaths and game over

Needs each turn, what kills a survivor, and what happens when nobody is left.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- The panel's tooltip for each need also says how it's recovered (`NEED_RECOVERY`, `src/ui/labels.ts`: keep it in step with the rules below).
- Health, stamina, hunger and thirst count **down** (max = fine; everyone
  starts full). Stress and trauma count **up** (0 = fine).
- **Survival** (`src/sim/needs.ts`; numbers in `src/content/survival.ts`).
  Turn phases, in order: `applyNeeds` (every turn −1 hunger, −7 thirst (9 in
  a heat wave; rain adds 1 to travelling's stamina cost: see
  [weather.md](weather.md); half as much, shared out over turns, for someone
  holding Bird of Prey: see [items.md](items.md));
  busy survivors per `activityOf` — travelling, scouting, fighting,
  building, training — lose 5 stamina (15 training, for 6× the experience: see
  Training Area in [base.md](base.md)) (double when fighting, only 1 when travelling by
  vehicle: `drivingStaminaCost`, activity `driving`, and the experience earned
  from it shrinks to match); **idle** ones (nothing to do: at the base with
  no job, or on a visit with no horde alerted) recover nothing; **resting**
  ones gain 15 stamina (30 at a base with a **Sleeping Area**, 36 at its level 2;
  Homebody and Restless change it by 5 at the base). **Resting eases no stress by
  itself**, and no stamina overflow eases any while resting (`gainStamina`'s
  `easeStress` is false for rest; a meal's overflow still does). At the base,
  a level 2 **Sleeping Area** and a **Latrine & Showers** each ease 1 stress
  per rest (`restExtraStressRelief`, 2 together); a **Clinic** also heals 3
  health per rest, and 1 trauma at its level 2 (`restRecovery`, not while
  feverish or critical); meals ease stress too, and at a base with a
  **Kitchen** any food that fills hunger eases 1 stress per Kitchen level
  (`foodRelief`)), then `lookAfterThemselves`
  (hunger or thirst at or below 20: eat/drink one item at a time until
  above 20, soonest-to-spoil first; food eaten at a base with a **Dining
  Area** restores 20% more hunger and thirst, rounded; a meal also restores
  stamina and eases stress, see [base.md](base.md); trauma at max or health below 20: use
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
  they're full). **Eat/drink/heal until full** in one click (clicking the health, hunger
  or thirst number on a survivor's card, or the bar in their panel;
  `fillNeed`, `src/sim/fillNeed.ts`, instant): the same loop as looking
  after themselves (`eatWhile` in `needs.ts`; their inventory, plus base
  storage when at the base), but picking to waste as little as possible:
  for thirst, drinks before food that also fills hunger (and food before
  drinks for hunger); then items that fit in what's missing, soonest-to-spoil
  first, then whatever restores most; once every item would overshoot, the
  smallest. After the first item they stop instead of using one that would
  lose more than half of what it restores to the cap, so they may end a few
  points short of full. Otherwise it goes on until the need is at its
  maximum or nothing restores it; refused
  when already full or there's nothing to eat/drink (`canFillNeed`).
  **Health** works the same way with healing medicine (`healWhile` in
  `needs.ts`; own items, then the base's at the base; antibiotics and the Serum
  don't count): items that fit in the missing health first, then the smallest
  that wastes least, stopping rather than lose more than half of one; each use
  heals trauma and cleans wounds as by hand. Refused when unhurt or with no
  medicine. **Restore all** (in the Condition section of the survivor's sheet; `restoreAll`, `canRestoreAll`) fills health, then hunger,
  then thirst, each exactly as its own click does, skipping any that can't be
  done; refused (with every reason) only when none can. The log says "drank" for food marked `drink` in content
  (water, juice, milk…) and "ate" for everything else, meals included,
  whatever need it was eaten for (`consumedVerb`). Then `stressFromLowNeeds` (+1 stress if any of health,
  stamina, hunger or thirst is still below 20), then `removeDead`.
  **Discipline:** at the base, that stress is skipped with a chance of 1% for each point of the
  best Intimidate among the _other_ survivors at the base (not counting the first point, the minimum), at most 40%
  (`SURVIVAL_RULES.discipline`, `spared` in `needs.ts`; own stream `discipline/turn<n>/<id>`).
  The price is in bonding: see Intimidate under Relationships in [humans.md](humans.md).
- **Resting** while Feverish or Critical (infection) gives back half the stamina, rounded down
  (`INFECTION_RULES.stages.feverishRestMultiplier`, `applyNeeds`).
- **Resting** (`src/sim/rest.ts`): an order, like a mission order, that the
  player gives an idle survivor for one turn with the **Rest** button on their
  card (`RestButton`; press again to cancel). The store keeps the ids in
  `rests` (not saved, cleared at End turn) and passes them to
  `resolveTurn(state, orders, tactics, rests)`; `withRest` turns each one's
  `idle` activity into `resting` if `canRest` still allows it, and drops the
  rest. `canRest`: idle (not building or repairing, crafting, training, travelling,
  scouting or fighting), and, on a visit, the location has no zombies left
  (`zombies: 'none'`) and no hostile survivor. Ordering a rest takes them off
  any mission order; assigning a mission or a base job takes them off resting.
  Their status reads "Idle" or "Resting".
  **End turn** (`EndTurnButton`) says how many would be idle (`idleThisTurn(state, orders, rests)`: idle, with no mission order and no rest order that still holds) and, if anyone would, asks
  "Let survivors idle?", naming them, before ending the turn (Go back /
  Let them idle). Survivors idle at an unsafe location (who can't rest)
  count too. **Auto-Rest** (a checkbox in the cog menu; store `autoRest`,
  kept in localStorage as `zss.autoRest`, not in the save): End turn adds
  every idle survivor who can rest to the rest orders (`withAutoRest`) and never asks; the button still shows the count until everyone has an order, and anyone idle somewhere unsafe just idles.
- **Deaths** (`src/sim/deaths.ts`, turn phase `removeDead`): health, hunger
  or thirst at 0, or stress/trauma at max. First, with a **Clinic**, each survivor at the
  base that only stress would kill uses the weakest healing medicine to hand (their own,
  else the base's) and loses 3 stress per Clinic level (`calmAtClinic`,
  `calmStressPerLevel`); the medicine does nothing else, and without one they die. Those close to them grieve
  (trauma and stress; see Grief in [humans.md](humans.md)). Items stay where they died;
  they're recorded in `GameState.fallen`. Notable events go in
  `GameState.log` (`addLog`, last 100). The header shows the latest one,
  left of End turn (`HistoryLog`); its log icon opens the full history in a
  panel. A location's own events also show in its location panel.
- **Time survived** (hidden stat): `Human.joinedAtTurn` is 0 for the starting
  group and the current turn for survivors recruited later (an NPC joining
  a mission, or a radio recruit); it's never shown on the survivor.
  `turnsSurvived(human, now)` (`deaths.ts`) is `now − joinedAtTurn`, and the
  value is stored as `survivedTurns` in the `GameState.fallen` entry when they
  die (also when the base falls). The run summary shows the longest-lived.
- **Game over** (`src/sim/gameOver.ts`): once nobody is alive, or the group won and
  left on the trucks (`hasLeft`, see [narrative.md](narrative.md); `LEFT_REASON`, and the
  victory screen in place of this panel)
  (`isGameOver`), every `can…` check returns `GAME_OVER_REASON` first
  (`gameOverBlock`), so all actions are refused and their buttons disabled
  with that reason; `cancelConstruction` and the store's `endTurn` do
  nothing. Buttons that don't ask a `can…` check (End turn, Build…, cancel,
  builder +/×, Take, Give) use `useGameOver()` from the store; a new action
  must do the same. `GameOverPanel` pops up (store `gameOverOpen`, reset for
  each new or loaded run); closing it leaves the board to look around, the
  header's Game over button reopens it, and Start a new run begins
  recruitment. Looking (opening panels) stays allowed. If the run had been won
  first (day 50, see [narrative.md](narrative.md)), the panel and the copied
  summary say so.
  **Run summary:** the panel starts with `RunSummary`, built by the pure
  `summarizeRun(state)` (`src/sim/summary.ts`) from the finished state, so it
  stores nothing and also works for older saves: the day and time reached,
  survivors lost, how they died (causes, most common first), first and last to
  fall, the deadliest place (ties go to the first place to have a death), and
  the longest-lived survivor (the hidden **time survived** stat, below), and
  the finished facilities with their levels. **Copy summary** puts a plain-text
  version (`summaryText`) on the clipboard, with the seed, for sharing.
