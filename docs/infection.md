# Infection and bites

**Status: proposed, not built yet.** This is the design for the system; once it
is implemented, rewrite it to describe what the code does (as the other docs
do), and update the docs listed under [Docs to update](#docs-to-update).

Wounds from the dead can turn a survivor. A bite starts a countdown the player
can slow, cut out or end, but never ignore. Part of the game design notes
indexed in [CLAUDE.md](../CLAUDE.md), which holds the architecture and coding
rules.

## Goals

- **A wound that isn't just a number.** Today damage only lowers health and adds
  1 trauma. A bite adds a decision: spend scarce medicine, spend a limb (or a
  chunk of your health, if you have no Clinic), spend a friend, or gamble.
- **Rare but memorable.** A typical run should see a handful of bites, not one
  per fight. Every bite is a story the log can tell.
- **Reuse what exists.** Relationships, medicine, the Clinic, trauma, the Run
  Summary and the horde fights already carry most of the weight. Only the
  parts that must be new are new (a countdown, a few items, one facility).
- **Fair and readable.** The countdown is always visible and exact. The player
  is never killed by a hidden roll they could not have answered.
- **No new randomness in old places.** Bite rolls use their own streams, so the
  turn stream and every existing seed's outcomes stay the same.

## Not in scope

- Zombie characters or special zombie types (the docs say zombies aren't built
  yet; a threat number is all the fights use).
- A pill that cures. There is deliberately no medicine that removes an
  infection that has taken hold: the only ways out are catching the wound at
  once (Antiseptic) or cutting it off (amputation, at any bite site). See
  [Open questions](#open-questions).
- Bites from living enemies: **raids and hostile survivors never infect**, only
  the dead do.
- Immunity, concealed bites and exile (listed under [Later](#later)).

## Vocabulary

| Term           | Meaning                                                                                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bite**       | A roll made when a survivor takes damage from the dead. A hit starts the infection.                                                                                                 |
| **Infection**  | The state a bitten survivor is in until they are cured, put down or turned.                                                                                                         |
| **Incubation** | The number of turns from the bite to turning (1 turn = 6 hours, 4 = a day).                                                                                                         |
| **Stage**      | Bitten, Feverish or Critical: a third of the incubation each (see below).                                                                                                           |
| **Turn**       | The survivor dies and comes back as one of the dead. The verb always means this, never a game turn; the code and UI say "turned", "becomes one of them", never "turn" alone for it. |
| **Suppressed** | An antibiotic has paused the countdown for a while.                                                                                                                                 |

## State

One new optional field on `Human` (`human.ts`), added to `HumanSchema`
(`schema.ts`) and set to `null` in `generateHuman` (`generate.ts`). Nothing
else is stored: stage, time left and the rest are derived.

```ts
interface Infection {
  /** GameState.turnsElapsed when the bite landed. */
  bittenAtTurn: number;
  /** Incubation length in turns, rolled once at the bite (after the bite-site and reductions below). */
  incubation: number;
  /** Where it landed: sets the cost of cutting it out and how long they have. */
  site: 'arm' | 'leg' | 'body';
  /** True once an improvised (no Clinic) amputation has failed: that route is closed for this bite. */
  cutAttempted: boolean;
  /** Turns the countdown has been paused for (antibiotics); counted down each turn. */
  suppressedFor: number;
  /** Total turns spent paused, so the clock and the cap still add up. */
  suppressedTotal: number;
  /** Set by the turning phase on the turn it happens; `causeOfDeath` reads it. */
  turned: boolean;
}
// Human.infection: Infection | null
```

Derived, pure functions in a new `src/sim/infection/` (exported through
`src/sim/index.ts`):

- `infectionClock(human, now)`: turns elapsed on the countdown = `now −
bittenAtTurn − suppressedTotal`, and `turnsLeft = incubation − elapsed`.
- `infectionStage(human, now)`: `bitten` (under ⅓ elapsed), `feverish` (⅓ up to
  ⅔), `critical` (⅔ or more), or `null` when not infected.
- `infectionProgress(human, now)`: the fraction of the countdown elapsed, 0 to
  1, that fills the **infection bar** (see [UI](#ui)).
- `isInfected(human)`, `isQuarantined(state, human)` (see Quarantine Room).

Because stage and time left come from `bittenAtTurn`, nothing can drift out of
sync (the "store facts, derive the rest" rule).

`SAVE_VERSION` in `src/sim/save.ts` is bumped (the shape of `Human` changes). Old
saves are rejected and a fresh run starts, as for every other change before
release.

## When a bite can happen

Every place a survivor takes damage from the dead calls one shared function,
`rollBite(draft, human, source)`, **right after the damage lands**. It is not a
separate phase, because it needs the damage that was just dealt.

| Damage source                            | Where it is today                               | Bite?                                     |
| ---------------------------------------- | ----------------------------------------------- | ----------------------------------------- |
| Horde alert on a visit (leftover threat) | `resolveEncounters`, `combat.ts`                | Yes, base chance from the location's tier |
| Bare-handed fighting cost (health)       | `wearWeapons`, `combat.ts`                      | Yes, +5 points: up close                  |
| Horde attack on the base                 | `events/run.ts` (the unarmed and spread wounds) | Yes, chance from the horde's strength     |
| **Raid** on the base                     | `events/run.ts`                                 | **No** (living raiders)                   |
| Hostile survivor (NPC)                   | `recruitNpc.ts`                                 | **No**                                    |
| A turned survivor's attack               | new, see Turning                                | Yes, at a lower chance                    |
| Starvation, thirst, stress, trauma       | `needs.ts`                                      | No                                        |

Rules for every roll:

- Only a survivor who actually lost health rolls. A dodge or a shrug-off
  (damage 0) is no bite.
- Nobody already infected rolls again.
- At most one bite roll per survivor per turn, even if more than one thing hurt them.
- A survivor who died of the same damage doesn't roll. They're dead, and
  nothing is left to turn.

### Bite chance

```
bite % = clamp( tierPoints × tierRisk
              + ⌊damage ÷ damagePerPoint⌋
              + closeQuarters
              − ⌊Endurance ÷ enduranceDivisor⌋,
              minChance, maxChance )
```

- `tierPoints`: the threat divided by `COMBAT_RULES.threatPerTier` (50), so a
  location's tier (Few = 1 … Overwhelming = 5) and a horde attack's strength
  (150 = 3) share one scale.
- `damage`: what the survivor actually took.
- `closeQuarters`: +5 for the bare-handed cost.
- Endurance is already subtracted from damage; this is a second, smaller
  reward for having it. With the divisor at 5, a typical Endurance skill of
  about 14 takes 2 points off and a trained one of 50 takes 10. At the old
  divisor of 10 it took about 1 point off, which was barely noticeable (see
  the [simulation check](#simulation-check)).

Numbers (checked by simulation, see [below](#simulation-check)), all in `src/content/infection.ts` (`INFECTION_RULES`):

| Setting              | Value | Note                                                |
| -------------------- | ----- | --------------------------------------------------- |
| `tierRisk`           | 4     | Moderate 8%, Many 12%, Overwhelming 20%             |
| `damagePerPoint`     | 10    | A 30-damage hit adds 3                              |
| `closeQuarters`      | 5     |                                                     |
| `enduranceDivisor`   | 5     | Was 10; the simulation showed it did almost nothing |
| `minChance`          | 1     | A bite is never impossible                          |
| `maxChance`          | 25    | A late-game horde can't make every wound a bite     |
| `turnedAttackChance` | 10    | Replaces the formula for the turned's attack        |

The roll is a d100 on its own stream, `infection/turn<n>/<humanId>`, drawn in
this order: bite roll, then (on a hit) the bite site, then the incubation roll.
It is "roll below the chance", as the other chances are.

## What a bite does

On a hit:

1. **Site** (same stream): arm 35%, leg 35%, body 30%. Shown on the card ("Bitten
   on the leg").
2. **Incubation**: rolled `baseTurns.min`–`baseTurns.max` (first draft 8–16, so
   2 to 4 days), **plus ⌊Endurance skill ÷ 5⌋**. A **body** bite then takes 30%
   off, rounded down (minimum `minIncubation`, 4). Limbs give the survivor time;
   the torso doesn't.
3. The log says it, in `danger` colour, with the exact time left:
   "Ann was bitten on the leg. About 3 days."
4. The survivor's card gets a status (see [UI](#ui)).

The bite is **not hidden**. The player always knows who is bitten and how long
is left; the drama is in the decision, not in a surprise.

## The countdown and its stages

The countdown runs in the `advanceInfections` phase, once a turn, for every
infected survivor, whatever they are doing (on a mission, at the base, building).
It lowers `suppressedFor` first; while that is above 0 the clock does not move.

| Stage        | Share of the incubation | Effects                                                                                                                                                                                                             |
| ------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bitten**   | first third             | No symptoms. They work as normal. The only stage a wound can still be cleaned (see Treatment).                                                                                                                      |
| **Feverish** | middle third            | Fight score ×0.75 (rounded, as the night rule does); rest recovers half the stamina; a Friend or better at the same place gains +1 stress, once, when this stage starts.                                            |
| **Critical** | last third              | Fight score 0 (they cannot fight, and add nothing to base fortification); cannot be sent on a mission (`canAssign` says "is too sick"); cannot build, cook, train or craft. A group already out keeps them with it. |

Why these: the player gets a window to keep using the survivor (their loss is
earlier risk, not instantly useful stat), then a clear moment when keeping them
costs something.

When the clock reaches `incubation`, they [turn](#turning).

## Treatment

Each option is an action available on the survivor's card or inventory, using
the existing instant-action pattern (`can…` check, pure `(state, …) → state`,
refused with a reason).

Medicine items work on **the holder**, as every medicine does today, so to
treat someone else, give them the item first (the existing `transferStack`).
The healer's skill is the patient's Medicine skill, or, at a base with a Clinic,
the best Medicine skill at the base (the existing Clinic rule in
[survival.md](survival.md)).

### 1. Clean the wound (Antiseptic)

Existing item: Antiseptic ("Keeps cuts from turning into something worse").

- Used by hand on a **Bitten**-stage survivor and within `cleanWindowTurns`
  (2) of the bite: a d100 on `infection/clean/<human>/turn<n>` against
  `40 + Medicine skill + Luck`, at most 95. Under it, the infection is gone
  ("…cleaned the wound in time.").
- A failure uses up the Antiseptic, and the survivor keeps the infection. The
  window is then over for that bite.
- A body bite is harder to reach: −15.
- The click is allowed even at full health (today `applyMedicine` refuses
  with nothing to heal). A bitten survivor in the window is a valid target.
- The automatic `lookAfterThemselves` use is unchanged: if it happens to use
  Antiseptic in the window, the same roll applies. The player cannot rely on
  that, which is why it's a manual action.

### 2. Antibiotics (new medicine)

A new entry in `src/content/items/medicine.ts`, `treatsInfection: true`,
`heals: 0`, weight 0.1, value 40 (a rare find: low `findWeight`, so a few
per run; the Field Hospital cache and caravan medicine lines can carry it).

- Used by hand on an infected survivor of any stage: `suppressedFor` is raised to
  `suppressTurns` (8: two days), the clock stops, and `suppressedTotal` goes up
  by the time actually spent paused each turn.
- Doses do **not** stack; a new one tops the pause up to 8. It does not shrink
  a pause already longer.
- Total pause per infection is capped at `maxSuppressedTotal` (24: six
  days), after which they can't be paused again. It buys time to get back to a
  Clinic, to find a caravan, or to say goodbye. It does not save the survivor.
- **Not used automatically.** `lookAfterThemselves` skips it (it would
  otherwise be picked first as the "lowest `heals`" medicine and wasted), so
  the content test must also check it is excluded from auto use.

### 3. Amputation (any bite, safest at a Clinic)

Cutting out the bitten part is the only way to remove an infection that has
taken hold. It works for **any bite site**: a limb comes off, and a body bite
is cut out at far greater cost (what is lost is described by the site, below).
The Clinic doesn't allow it, it makes it **safe**. Without one it is possible but
risky.

Rules common to both ways:

- `canAmputate`: the patient is infected, in the **Bitten** or **Feverish**
  stage (not Critical: too late), and a Bandages item is available (their own
  inventory, or base storage when they are at the base; used up).
- Instant, like the other treatments. Allowed at the base or on a visit with the
  group: whoever is bitten can be cut, wherever they are.
- Effect on **success**: the infection is removed, and the patient pays the price
  for the site:

| Site     | Health lost    | Trauma | Permanent loss           |
| -------- | -------------- | ------ | ------------------------ |
| **Arm**  | ⌈health × 0.4⌉ | +2     | −2 Strength              |
| **Leg**  | ⌈health × 0.4⌉ | +2     | −2 Speed                 |
| **Body** | ⌈health × 0.6⌉ | +3     | −1 Strength and −1 Speed |

Attributes never fall below 1. Stat maximums follow from the formulas as usual,
so health, hunger and carry weight shrink with Strength. The log gives a plain
account ("Ann lost her left leg to stop the bite", "Ann had the wound cut out
of her side").

**With a Clinic** (any level), at the base:

- Safe: no roll. Needs at least `amputationMinHealth` (30) health, so the cut
  can never kill them. The price above is the whole cost.

**Without a Clinic** (an improvised cut: at the base without a Clinic, or on a
visit):

- No health minimum, and a roll: d100 on `infection/amputate/<human>/turn<n>`
  against `improvisedChance` = **40 + Medicine skill + Luck**, at most 90, with
  −15 for a body bite. The tooltip shows the odds before the player commits.
- **Success:** the same price, plus 1 more trauma (done on a table, awake).
- **Botched:** the infection stays. They lose `⌈health × 0.6⌉` health, whatever
  the site, and gain 2 trauma. That can kill them ("Bled out under the knife": the
  usual death by health 0). `cutAttempted` is set and the improvised route is
  closed for this bite; a **Clinic** can still be used for a safe cut.
- A Medicine skill near 50 and a decent Luck makes it about even odds; an
  unskilled survivor at 10 Medicine on a body bite is well under a coin
  flip. Nothing in the roll is hidden.

Once built, a Clinic turns a gamble into a certainty; before then, the player
chooses between the gamble, Antibiotics to buy time to reach the base,
and mercy.

### 4. Put them down (mercy)

Available for any infected survivor, any stage, anywhere (at the base or on a
mission, with the group present).

- Instant. The survivor dies with the cause **"Put down after a bite"**; their
  items stay where they fell, as for any death.
- Everyone at the same place with a **Friend or better** bond takes +1
  trauma (+2 for **Close Friend** or **Partners**). It's one less than a turn
  would cost them (below), and never any harm beyond that.
- It gives up the survivor's remaining time and any chance to cut or medicate
  them. The Run Summary counts it as its own cause.

### 5. Do nothing

They keep working through Bitten and Feverish, then hit Critical and turn.

## Turning

In the `advanceInfections` phase, when `elapsed ≥ incubation` (and not suppressed):

1. `infection.turned = true`. `causeOfDeath` returns **"Turned after a bite"**, so
   the same `removeDead` phase that runs right after handles the removal,
   `fallen` record, relationships and the items left behind (their belongings
   stay where they fell).
2. **At a Quarantine Room** (see below): contained. No attack, no bites, no
   damage. The log says it quietly. Everyone with a Friend-or-better bond
   still takes the grief (below).
3. **Anywhere else**: they attack the others in the same place. The turned
   survivor's attack strength is `turnedAttack.base + turnedAttack.perLevel ×
level` (first draft 15 + 5 × level, so 20 at level 1). It is resolved by the same
   routine as a horde attack on the base, with these differences:
   - the Static Defence does **not** absorb it (they're already inside);
   - it uses everyone in the place except the victim (at the base: those
     present; on a mission: the party);
   - the bite chance for anyone wounded is `turnedAttackChance` (10%), not the formula.
     No tactic is available: there is no fleeing from someone sitting next to you.
4. **Grief and fear** to everyone present who survives (these are also the only
   place relationships feed this system):
   - **Friend, Close Friend or Partner:** +1 trauma and +1 stress; **Close Friend or
     Partners** +2 trauma instead.
   - Everyone else: no change.
     Numbers are small on purpose: trauma maxes at 4 or 5, stress at 4 to 7.
5. Not at the base or the same place as anyone (a survivor alone on a visit):
   there is nobody to hurt. They just die.

A bitten survivor who turns on a mission is the nastiest case: the party is on
site, the fight is sudden, and the horde at the location may be alerted
too (see Open questions).

## Quarantine Room (new facility)

Added to `src/content/base/facilities.ts`, as an entry like the others.

| Setting      | First draft                                                        |
| ------------ | ------------------------------------------------------------------ |
| Cost         | 10 Wood, 6 Components, 4 Machine Parts                             |
| Build time   | 10 turns                                                           |
| Max level    | 2 (upgrades cost half, take half, as usual)                        |
| Capacity     | Level 1: 1 survivor, level 2: 3                                    |
| Needs        | Nothing built first                                                |
| Takes a slot | Yes (one of the 10 facility slots: a real trade-off with the rest) |

**Who is quarantined** is derived, not stored (`isQuarantined`): infected survivors
**at the base**, the oldest bite first, up to the capacity. Nobody is assigned by
hand.

A quarantined survivor:

- cannot be sent out, build, cook, craft, train or rest as a job (the checks
  say "is in quarantine"), but still eats, drinks and heals as normal;
- gets **+10 to** any wound-cleaning roll and the Clinic's best-Medicine skill, if there is a Clinic;
- when they turn: **contained**, as above, and the other survivors don't
  get the fever-stage stress;
- is shown in the base panel's new Quarantine section: who, the stage, the time left.

Without enough room, the extra infected simply stay in the base and behave as in
"do nothing", turning among the others.

## Deaths, game over and the Run Summary

- `causeOfDeath` (`deaths.ts`) gets two new causes, **"Turned after a bite"** and
  **"Put down after a bite"**, shown in the death log and in the `fallen` record.
- `summarizeRun` counts them with the other causes ("how they died"); it needs
  no new field, since `fallen.cause` already holds it. A test pins that a run with
  a bite death summarises correctly, and that an old save without these causes
  still does.
- A run where the last survivor is infected still ends the usual way (game over
  once nobody is alive). A survivor dying while infected counts under their
  actual cause (starved, trauma), not as a turn.
- `GAME_OVER_REASON` gating applies to every new action (`gameOverBlock`):
  clean, antibiotic, amputate and put down all refuse once the game is over,
  and their buttons use `useGameOver()`.

## UI

(Layout details belong in [ui-layout.md](ui-layout.md) when built.)

- **Infection bar** (new, on the survivor card, list row and panel, **only
  while infected**), the **green** one:
  - It sits with the other bars but **counts up** like stress and trauma: empty at
    the bite, full at turning. Its fill is `infectionProgress(human, now)`.
  - It is **green throughout**, a sickly, toxic green that isn't the calm
    `success` one: a new token `--color-infection` in `@theme` in
    `src/index.css` (`bg-infection`, `text-infection`; a `src/ui/theme.test.ts`
    check that it exists). It deliberately does **not** turn yellow and red like the
    count-down bars in `src/ui/barTone.ts` (those mean "low is bad"; this one
    is a creeping dread, not a danger level), so `barTone` gets no infection case.
  - Urgency is carried by **two tick marks at ⅓ and ⅔** (the stage boundaries),
    the stage chip beside it, and the time left, never by colour alone.
  - While suppressed by Antibiotics the bar is dimmed with a diagonal stripe and
    reads "paused" (no movement, no colour change).
  - Accessible: `role="progressbar"`, with the value and the label "Infection:
    Feverish, about 2 days left" as its text; the tooltip shows the working
    ("5 of 12 turns elapsed (42%), Feverish; 7 turns, about 1½ days left; paused 0
    of 24"), as the max formulas do.
- **Survivor card / list row:** a status chip, "Bitten", "Feverish" or "Critical" in
  `text-warn` then `text-danger`, beside the infection bar, with the time left
  ("~2 days", the UI's usual hours). A suspended survivor reads "Bitten · paused".
- **Survivor panel:** an Infection section: where, the stage, the time left to the
  hour in a tooltip with the working (as the max formulas do), and buttons for
  Clean wound (when allowed), Amputate (when allowed) and Put down, each with a
  disabled reason in the tooltip. **Amputate** shows what it costs for this site
  and, without a Clinic, the odds and the botched outcome ("40% to succeed; on a
  miss, loses 24 health and the infection stays"), and asks to confirm either way.
  Put down asks to confirm, naming the survivor and what it costs the others.
- **Inventory:** Antiseptic and Antibiotics show a "Treats infection" line in their
  tooltips.
- **Base card:** the number of infected at the base, with the soonest to turn ("1
  bitten: 9 hours left"). The base panel gets the Quarantine section.
- **Log:** bites, stage changes, cleaned wounds, amputations and turns, all
  logged (`addLog`), turns and bites as `danger`.
- **Mission cards:** a survivor on a visit who is Feverish or worse shows a small
  warning so the player is not surprised when the group's fight score drops.

Cursors, accessibility and dark-mode rules are as in CLAUDE.md. Use Radix for the
confirm dialog.

## Where it plugs in (code map)

| Piece                      | Where                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------- |
| Rules and numbers          | `src/content/infection.ts` (`INFECTION_RULES`), header comment for the designer       |
| Antibiotics                | `src/content/items/medicine.ts`                                                       |
| Quarantine Room            | `src/content/base/facilities.ts` (+ `FACILITY_EFFECTS.quarantine`)                    |
| Model                      | `Human.infection` in `humans/human.ts`, `schema.ts`, `generate.ts`                    |
| Stream                     | `STREAMS.infection = 'infection'` in `seed.ts` (new; never reuse or rename)           |
| Bite roll                  | `src/sim/infection/bite.ts`, called from `combat.ts` and `events/run.ts`              |
| Countdown, stages, turning | `src/sim/infection/advance.ts`, phase `advanceInfections`                             |
| Treatment actions          | `src/sim/infection/treat.ts` (`cleanWound`, `giveAntibiotics`, `amputate`, `putDown`) |
| Infection bar              | `src/ui/components/InfectionBar.tsx`, token in `src/index.css`                        |
| Fight score modifiers      | `humans/weapons.ts` / `encounters/chances.ts` (Feverish ×0.75, Critical 0)            |
| Stamina rest halving       | `needs.ts` (`applyNeeds`)                                                             |
| Mission/job refusals       | `canAssign`, `canBuild`, `startCooking`, `setTrainee`, crafting                       |
| Deaths                     | `deaths.ts` (`causeOfDeath`)                                                          |
| Save                       | `SAVE_VERSION`, `HumanSchema`                                                         |

### Turn phase order

Add `advanceInfections(draft)` to `runPhases` in `turn.ts`, **after
`stressFromLowNeeds` and before `removeDead`**:

```
…
applyNeeds
finishTraining
lookAfterThemselves
stressFromLowNeeds
advanceInfections   ← new: countdown, stage effects, turning (+ the attack on others)
removeDead          ← removes the turned (cause "Turned after a bite")
bondTogether
…
```

Bites themselves are rolled earlier in the same turn, inside `resolveEncounters`
(and the base events at the start of the next turn's `runEvents`, which already
damage people), so a bite always has at least one phase to be seen before it can
progress. A survivor bitten in `runEvents` shows as Bitten for the player's
whole next turn. The bite turn itself is elapsed 0.

## Balance targets

Tune by simulation, not by feel. Write a test that plays a few hundred seeds
for 28 days with a simple policy (send groups out, fight, never treat) and report:

- **Bites per run:** about 2 to 4 in a month of play for a group of around 8;
  never more than 1 in 4 wounds. The first simulation gives about 0.5 to 1 bite
  per 100 survivor-days (see the [simulation check](#simulation-check)).
- **Infected deaths** should be a minority of all deaths (under a third); starvation and
  fights should stay the main killers.
- **Turns that hurt someone** should be rare when the player treats, and
  common when they don't.
- Antibiotics: about 3 to 5 found per run in the first month; enough to be a
  real choice, never enough to hold off every bite.
- A run with a Quarantine Room and a Clinic should be a safe-ish but expensive
  build, and one without them should still be survivable.

All numbers are in content; the designer can rebalance without touching logic.

## Simulation check

Before building, the bite formula was run against the real game: 150 seeds
over 28 days through `resolveTurn`, with a bot that visits nearby locations
(looting water and food first, fleeing fights it can't win), and a stocked base
so starvation didn't end the runs early. Every time a survivor's health dropped
in a fight, the formula was applied to that wound as an expected value (no dice,
so no noise). The test file was thrown away; redo it with real bite rolls once
the system is built.

| Policy                         | Wounds per 100 survivor-days | Avg bite chance per wound | Expected bites per 100 survivor-days    |
| ------------------------------ | ---------------------------- | ------------------------- | --------------------------------------- |
| Visits unscouted places, flees | 5.7                          | 16.3%                     | 0.94                                    |
| Scouts first, avoids tier 4+   | 3.6                          | 12.6%                     | 0.46                                    |
| Visits unscouted, never flees  | not measured                 | 15.3%                     | 0.72 per run (about 4.7 wounds per run) |

What it showed, and what changed because of it:

- **Per-wound chance is in range** (11% to 16%): `tierRisk` stays at 4. At 3 or 2
  the bites per run fell 20% to 40%, which would be too rare for a group this
  small.
- **Mean damage per wound was about 25**, so the damage term adds about 2 points.
- **Bare-handed wounds were 31% to 38% of all wounds**, so the close-quarters
  bonus matters. Kept at 5.
- **The Endurance term did almost nothing at divisor 10** (mean Endurance skill
  about 14, so about 1 point off). Changed to **5**.
- **The 25% cap only bound on base horde attacks** (2% to 9% of wounds, hordes
  counted as threat tier 3 to 8). Left as it is. If it feels too safe late on, raise it with the
  weeks rather than raise the base risk.
- **Deaths:** the group lost about 1.2 survivors per run, against 0.3 to 0.7
  expected bites, so infection would be roughly a fifth to a third of all deaths
  (the target is under a third).
- **Per-run totals look low** (0.3 to 0.7 bites) only because the groups were
  small (about 1.8 survivors left of 3). At 8 survivors over 28 days the same rates give about 1 to 2
  bites, a little under the target of 2 to 4. Watch this when real groups are
  tested; the likeliest fix is `tierRisk` 5, not a lower cap.

Limits: the bot is no clever player; base hordes were rare because the Static
Defence was topped up daily (about 0.3 base wounds per run); wounds that killed
the survivor were counted as possible bites (a small overcount); and nothing
after the bite (cleaning, amputation, chain bites, turning) was simulated.

## Testing

Follow the repo's conventions (`foo.ts` → `foo.test.ts`, sim tests in Node, no
module state, many turns, no `vi.mock`).

- **Chance formula:** table-driven checks of `biteChance` at each tier, with and
  without damage, close quarters and Endurance, hitting both clamps.
- **Determinism:** the same seed and orders give the same bites, sites and
  incubations over 50 turns; two different survivors in the same turn do not
  influence each other's draws.
- **No leakage:** a run where bites are disabled (max chance 0) plays out
  **identically** to before the change, turn stream included, proving the new
  rolls don't touch `GameState.rng`. A raid never bites.
- **Countdown:** stages change at exactly the thresholds; suppressed turns don't
  advance; the pause cap holds; the turn happens on the turn it should.
- **Effects:** Feverish and Critical fight scores, rest halving, and
  `canAssign` / `canBuild` / `startCooking` / `setTrainee` / crafting refusals.
- **Treatment:** cleaning succeeds and fails by the roll and refuses outside the
  window; allowed at full health; Antibiotics don't stack; never used by
  `lookAfterThemselves`; amputation at every site, with the right price for each; safe
  and roll-free at a Clinic (refused under the health minimum); improvised
  without one, with the odds formula, the botched outcome (including death) and
  the one-attempt limit; putting down gives
  the right trauma by tier.
- **Turning:** contained in a Quarantine Room; at the base, on a mission and alone;
  Static Defence is ignored; the attack can't infect past the cap; the death
  record, items and the Run Summary cause are right; relationships to the dead
  are cleared (existing behaviour).
- **Saves:** a save with an infection round-trips; an old-version save is rejected.
- **Game over:** every action refuses once nobody is alive.
- **UI** (jsdom): the chip, the section, the disabled reasons, and the confirm
  dialog for Put down, by role and visible text.
- **Content:** Antibiotics exists and is excluded from auto use; the Quarantine
  Room costs only construction materials; `INFECTION_RULES` has sensible
  ranges (min < max, chance caps in order, shares sum to 100).

## Open questions

1. **Is "no pill cure" right?** The design lets the player delay, cut or end
   an infection but never fix it with medicine. A rare late-game item or a
   research facility is an obvious later addition, but it would change the tone
   from dread to problem-solving. Decide before building.
   **Is a body cut too cheap?** At a Clinic it is a certain cure for 60% of
   health, 3 trauma and a point each of Strength and Speed. If that makes
   Clinics too safe, raise the body price or give the Clinic a Medicine-skill roll.
2. **Hidden countdown?** Showing the exact time makes it a planning puzzle.
   Showing only the stage ("Feverish") would be tenser but harsher. This
   doc picks exact; revisit after play.
3. **Turn on a mission and the alert.** Should a survivor turning at a location
   also raise that location's horde alert (noise)? Simple to add (set
   `Mission.encounter` at the location's tier) but doubles the punishment.
4. **Who treats whom.** Items act on the holder. A proper "Treat" action
   (a medic using their own skill on someone else's wound) would be nicer, but
   the inventory code assumes self-use.
5. **Quarantine by hand.** Auto-housing the oldest bites is simple, but the
   player may want to choose. A stored assignment would add a field to
   `base`.
6. **Auto-play.** A player who ends turns without looking should not lose a
   survivor to a countdown they never saw. The End turn confirmation could warn
   when anyone infected is Critical.

## Later

Ideas outside the first version:

- **Immunity:** a very rare survivor whose bite does not infect (hidden until
  tried), driven by Luck. A thrilling NPC recruit.
- **Concealed bites:** an NPC or survivor hides a bite for a turn or two, so the
  player sees the fever first.
- **Exile:** order an infected survivor out of the base; they leave with their
  items and the chain ends, but the gear is lost.
- **Prosthetics:** a Workshop item that removes the amputation's attribute
  penalty.
- **Zombie variants** (screamers, runners) with their own bite chances once zombies
  exist as characters.

## Docs to update

When this ships:

- [CLAUDE.md](../CLAUDE.md): the index line (already added as "proposed"), and the
  phase order note if it changes.
- [survival.md](survival.md): the new deaths, the `applyNeeds` rest change, the
  `medicine` refusal rule for the infection window.
- [encounters.md](encounters.md): bite rolls after fight damage, the Feverish and
  Critical fight score, the turned survivor's attack.
- [events.md](events.md): horde attacks bite, raids don't.
- [items.md](items.md): Antibiotics, Antiseptic's new use, auto-use exclusion.
- [base.md](base.md): the Quarantine Room and its section in the base panel.
- [humans.md](humans.md): the `infection` field and the attribute loss from
  amputation.
- [ui-layout.md](ui-layout.md): the infection bar (green, counts up, exempt from
  `barTone`), the chip, panel section and base card line.
