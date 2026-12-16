# Balance plan

**Built:** the harness, the three play-style bots (Risky, Balanced, Conservative), the first tuning rounds (Wood costs, horde breather and ramp) and most of the feature audit's changes.
**Not built:** the single difficulty curve (Step 4) and `balance:check` (Step 6). What to tune next is under "Still open" in [After the changes](#after-the-changes).

A mass rebalancing driven by simulated runs: the game
should be **safe early, then turn hard, with 80% of runs lost by day 40**.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md). How to run the
harness is in CLAUDE.md's Commands; the targets and the current numbers are here.

## Target

A run is **lost** when `isGameOver` (everyone dead, or the base fell). A day
is 4 turns, so day 14 is turn 56 and day 40 is turn 160 (week 6).

Measured on the **balanced bot** (below) over a fixed seed set: the risky
style should fall below the curve and the conservative style above it, so
the band brackets the targets. The two fixed points
are the ones decided; the rest of the curve is interpolated to give a
steadily rising loss rate (convex early, steepest in weeks 4 to 6):

| By day   | Runs lost (cumulative) |                                    |
| -------- | ---------------------- | ---------------------------------- |
| 7        | about 2%               | fixed point: week 1 is nearly safe |
| **14**   | **10%**                | fixed point                        |
| 21       | about 22%              |                                    |
| 28       | about 45%              |                                    |
| 35       | about 68%              |                                    |
| **40**   | **80%**                | fixed point                        |
| 49       | at least 93%           |                                    |
| 56       | at least 97%           |                                    |
| after 70 | under 2% still alive   |                                    |

**Winning** (alive at dawn on day 50, [narrative.md](narrative.md)) has no target
of its own: it follows from the day 49 row, about 7% of runs at most. The
report prints it. On `BASE-0..299`: Risky 2.0%, Balanced 4.7%, Conservative 18.0%.

That puts the **median loss at about day 31** (week 5). The curve is not
"safe, then a cliff": about one run in ten is lost by the end of week 2, so
week 1 to 2 should be forgiving but not risk-free. Targets are for the
whole population, so the conservative style may last into weeks 6 to 7 and the
risky one may fall in week 2. A target with no number here is a preference,
not a rule. The tolerance on each fixed point is plus or minus 3 points on the
tuning seeds and plus or minus 5 on the holdout seeds.

**Causes of loss** (from `GameState.fallen`) should shift over time: early
losses should be rare and mostly mistakes (starvation, a lone fight), late
losses should be mostly the base overrun by a horde or raid, then infection
and attrition on missions. Starvation or thirst as the main late cause means
the economy is too tight, not that the game is hard in the intended way.

## Built so far

The tuning bullets below give the `HOLD` numbers for each change.
`balance/*.json` hold the current build's `BASE` runs. Re-run `npm run balance`
and replace them after any balance change.

- **Harness:** `src/sim/harness/` (`playRun`, `playTurns` for each turn's game, `summarize`, `formatSummary`,
  `TARGETS`, `CHECK_DAYS`; `findSampleGame` serves the save tests, see [save-migrations.md](save-migrations.md)) and `scripts/balance.mjs`, run as
  `npm run balance -- --seeds 300 --prefix BASE [--bot balanced] [--max-days 70] [--json out.json]`.
  Seeds are `<prefix>-<n>`, so arguments replay the same runs; about 30 ms a
  run, so 300 runs take about 10 s on 8 threads. Unit tests in
  `harness.test.ts` (fast, 25-day runs). Every attack on the base is recorded
  with its own numbers (`GameState.baseAttacks` → `RunResult.attacks`), so the
  report splits the base falls by attacker (horde, raid, undefended) and
  prints the **defence capacity curve**: per week, the average strength that
  arrived against the average capacity (Static Defence + defenders' fight
  score) that met it — the heart of the tuning (Step 3 below).
- **Balanced bot:** `src/sim/harness/balanced.ts`. The reference the targets
  are measured on: a sensible, unambitious routine. Builds the Well first
  (thirst is the early killer: 7 a turn), then Static Defence, Sleeping Area,
  Garden, Kitchen, Clinic, Watchtower, Training Area and Generator, and
  upgrades the Static Defence to level 3. Sends parties of up to 3 to the
  best nearby location by public card (item categories over distance and
  assumed danger), provisions them with drinks, food and a medicine, loots
  food and drink first and stops at 30% alert chance, fights only when the
  group's fight score is at least 80% of the horde's threat, rests the tired,
  repairs weapons and the Static Defence, spends skill points on the weapon
  skill. It asks every neutral survivor to join (a failed ask costs only that
  survivor), scares off a hostile one that blocks the way home, and trains
  one rested survivor from 3 survivors up, with the Training Area fourth in its
  plan. It never scouts, cooks, crafts, trades or reads the
  schedule.
- **Risky bot:** `src/sim/harness/risky.ts` on the same core. The greedy floor
  of the band. Compared with the Balanced bot it loots until 50% alert
  chance, fights at 60% of the threat, sends parties of 4 up to 5 turns away
  with only a quarter of the group kept home, packs 2 drinks and 1 food and
  no medicine, builds only the Well, Static Defence (to level 2), Garden,
  Kitchen and Sleeping Area, and never trains or plans ahead. It should be
  lost mostly in weeks 2 to 4.
- **Conservative bot:** `src/sim/harness/conservative.ts` on the same core
  (`core.ts`, config in `BotConfig`) plus `economy.ts`. The careful ceiling
  of the band. Compared with the Balanced bot it plans a bigger base (Well,
  Sleeping Area, Garden, Static Defence, Latrine, Watchtower, Kitchen, Workshop,
  Clinic, up to Static Defence 10: living quarters first since the audit), aims for 60 Wood, keeps half the group
  home, loots only to 20% alert, fights only at a 95% score, scouts when it
  has spare survivors and avoids tier 4+ hordes it has scouted, holds parties
  back when the Watchtower shows an attack within 8 turns, asks every neutral
  survivor to join (all bots do since the audit: the `persuadeMin` bar is gone),
  attacks a hostile survivor that is still in the way (all bots), and
  runs the economy: uses skill items, trades with caravans (spare weapons,
  vehicles and materials for Wood, repair supplies, medicine and better
  weapons), cooks, crafts repair supplies and weapons, and trains. It also
  **engages with the rest of the game** (`engage`, `src/sim/harness/engage.ts`;
  off for the other two): feeds the Generator Gas Cans and keeps it on, takes a
  car from storage for each party and refuels it with Gas Cans, mends worn
  weapons with repair supplies and studies skill items that are lying in base
  storage, uses medicine on the hurt at the base, takes in a survivor who
  answers the radio, and plans the Latrine, a refrigerated Kitchen, the radio
  tower and the Storage Area at the end of its base. On 100 seeds
  it did not change survival (Scout 33.6 to 34.1, Lab Site 33.5 to 34.3,
  Fortress 34.5 to 34.5, mean day lost). All three
  bots top survivors up with eating and drinking to full when under 60%
  (survivors only look after themselves at 20, which keeps them near the
  low-needs stress line).
- **Baselines** (`balance/risky.json`, `balance/balanced.json`,
  `balance/conservative.json`, 300 seeds `BASE-0..299`, build 0.10.0-beta).
  Share of runs lost by day 14 / 21 / 28 / 35 / 40 / 49, and the median loss
  day:

  |              | 14  | 21  | 28  | 35  | 40  | 49  | median |
  | ------------ | --- | --- | --- | --- | --- | --- | ------ |
  | Target       | 10  | 22  | 45  | 68  | 80  | 93  | ~31    |
  | Risky        | 13  | 40  | 64  | 81  | 88  | 98  | 24     |
  | Balanced     | 10  | 30  | 47  | 62  | 75  | 95  | 30     |
  | Conservative | 7   | 17  | 26  | 38  | 51  | 81  | 40     |

  The **balanced** bot is close to the target curve but misses it in three
  places: too many runs lost by day 21 (30% against 22%), then too few by day
  35 (62% against 68%) and day 40 (75% against 80%). Risky falls below the
  curve and conservative above it, so the band still brackets the targets.
  Risky is lost mostly in weeks 2 to 4 (40% by day 21, 64% by day 28), as the
  floor should be. Nearly all losses are the base falling to a horde or raid
  (95% Balanced, 92% Risky, 98% Conservative); stress, once the Conservative
  bot's second killer, now ends under 1% of its runs.

- **Persuasion, training and Intimidate for the bots** (build 0.6.2-beta, `BASE`, 300
  seeds), prompted by comparing a playtester's journal with the bots: the
  tester recruited 4 survivors by turn 108, trained from turn 3 and lost
  nobody, while the bots ended with 2 to 3. Both bots now ask neutral
  survivors to join, train from 3 survivors, and build the Training Area after
  the Garden. This also fixed a bot bug: a hostile survivor stops the group
  leaving a location, and the bots never scared them off, so parties sat
  there until they died of thirst (it had been failing the harness
  test). Lost by day 14/21/28/35/40/49 before (0.6.2 build, bots unchanged):
  Average 20/51/69/88/92, Skilled 11/30/54/75/85. After: Average
  11/21/34/53/66/90 (median day 35), Skilled 3/3/12/33/57/89 (median day
  39). Both are now **safer than the targets**, Skilled by a lot: the bots
  grew nearer to the tester, so the targets or the game need retuning (not
  done yet; the stored baseline table above is the older 0.6.1 one).
- **First tuning change:** Wood cost cut about a quarter on the Wood-heavy
  facilities (Static Defence 20 to 15, Watchtower 15 to 12, Sleeping Area 12
  to 10, Parking and Dining Area 10 to 8). On the 500 `HOLD` seeds the
  effect is small, inside noise: Skilled day 14/28/40 went 6/33/80 to
  3/33/78, Average 13/56/91 to 13/60/91. Wood was not the main limit on the
  bots' survival after all.
- **Second tuning change:** a horde-strength breather (`horde.breather`):
  up to 120 weaker in week 5, back on the line by week 8. On `HOLD`
  (500 seeds) lost by day 14/21/28/35/40/49: Average 13/31/51/74/83/97,
  Skilled 3/7/22/43/67/93. Average is now within a few points of the target
  curve (45 at 28, 68 at 35, 80 at 40) and Skilled sits above it (safer),
  which is the intended band.
- **Third tuning change:** a horde ramp after the breather (`horde.ramp`,
  +60 a week from week 4). On `HOLD` (500 seeds) lost by day
  14/21/28/35/40/49: Average 13/31/51/78/87/99, Skilled 3/7/22/48/71/97.
  It moves both bots together, so Skilled's easy weeks 3 to 5 (about 20
  points under the curve at day 28 to 35) remain: the gap between the bots
  is wider than the band the targets sit in, and closing it takes a change
  that rewards a stronger base less, not just a steeper curve.
- **Upgrades for the Workshop, Dining Area and Generator** (Forge, Mess
  Hall, efficient engine; see [base.md](base.md)) were added after the
  ramp. The Skilled bot's plan now ends with them, but its runs never get
  that far (the numbers above did not move), so no balance effect was
  measured.
- **Horde traits** (ten kinds, see [encounters.md](encounters.md)) were added with
  every number a first guess. On `HOLD` (500 seeds) lost by day 14/21/28/35/40/49:
  Average 14/33/53/78/87/99, Skilled 4/9/25/52/73/97, a little harder than before
  (neither bot read traits yet). Tuning is still to do.
- **Bots read horde traits** (`avoidTraits` in `BotConfig`). Both use the foe
  in the alert chance, fight score and flee odds on a visit, and stand and fight
  when runners make fleeing too unlikely (escape under 40% and half the threat
  covered). Skilled also skips scouted sites, and leaves on arrival, with
  runners, swarmers, plague carriers, screamers or armoured dead. Result on
  `HOLD`: Average 14/33/53/78/87/99, Skilled 4/9/25/52/73/97, unchanged within
  noise, so awareness alone does not close the gap to the targets.
- **Play-style revamp** (0.7.0-beta): the Average and Skilled bots became the
  **Balanced** and **Conservative** styles, and a new **Risky** bot joined as
  the floor, so difficulty reads as a band of play styles rather than skill.
  Balanced is the old Average config unchanged; Conservative is the old
  Skilled config plus `persuadeMin: 50` (asks a neutral survivor to join only
  at half odds or better, so it recruits less and stress became its second
  killer at 24%); Risky loots to 50% alert chance, fights at 60% of the
  threat, sends four as far as the map goes and builds little. Two new
  `BotConfig` levers went in: `maxDistance` (how far parties go) and
  `provisions` (what they pack). Baselines re-run on the current build (see
  the table above): the band now brackets the targets — Risky median day 24,
  Balanced 30 (on the curve), Conservative 34.
- **Lesson from building the bots:** the first versions lost 35 to 60% of
  runs to "Broke under the stress" and looked far too hard. The cause was the
  bots, not the game: a rest order does nothing to a survivor who is building
  or training (only an idle one rests), so builders and trainees sank below 20
  stamina, and every turn under 20 adds stress; parties also set out on trips
  too long for their stamina. Both are now handled (take worn-out builders and
  trainees off the job, only send a party where the round trip leaves 20+
  stamina, head home early). A real player can fall into the same trap, which
  is a possible UI hint (a tired builder) rather than a balance change.
- **Fourth tuning change** (0.7.1-beta): the late horde ramp cut from +60 to
  +40 a week (`horde.ramp.perWeek`). The scheduled attack strength was
  climbing about +200 a week from week 5 on while a typical base's defence
  capacity stayed near 220 to 290, so after a smooth run to day 40 the tail
  turned into a cliff: on the 600-seed holdout the reference bot's day-49
  loss was 98%, just past its 89 to 97 band, and every late loss was the base
  falling to a horde. On `BASE` (300 seeds) lost by day 14/21/28/35/40/49 went
  10/22/43/67/79/97 to 10/22/43/67/78/97, and the holdout day-49 came back
  inside its band (97%); the early and middle curve is unchanged, which is
  the goal — this trims the tail only. A companion idea, lifting max stress
  from `3 + ⌈Mental ÷ 5⌉` to `4 + ⌈Mental ÷ 5⌉` to curb the Conservative
  bot's 24% stress deaths, was tested and **dropped**: on the holdout it made
  those deaths go up (26% to 28%), and alone or paired with the ramp it
  pushed the Balanced bot's day 40 below its band. Stress there is the
  Conservative bot's small group (it recruits less by design), which is a bot
  trait, not something to tune the game around.

- **Starting packages** (0.7.7-beta): each package's **meta value** is the
  shift in mean survival day against the other packages, played on the same
  300 seeds (`PKG-0..299`) with the **engaged Conservative bot** only
  (`npm run balance -- --bot conservative --package <id>`; noise about ±0.7
  days a package). A package's price in dollars predicts nothing (a Scout's
  car is worth $2,100 and it was below average), so survival is the measure.
  **Helping Hand is the benchmark** (mean day 33.1), since one more survivor
  can't be tuned in parts; the others were set to match it. Result, gap to
  Helping Hand: Fortress +0.9, Green Thumb +0.5, Visionary +0.4, Warehouse
  +0.2, Wilderness 0.0, Scout −0.4, Chef −0.6, Lab Site −0.7, Salt of the
  Earth −0.7: all inside the noise. Each package is built around one theme and
  differs from the rest (Scout: 2 cars, 6 Gas Cans, 8 foods, 3 weapons;
  Wilderness: 6 weapons, 8 medicines, 6 foods, repair supplies and 3 field
  guides; Chef: Kitchen, Dining Area, 17 ready meals, 20 materials; Lab Site:
  Generator, Clinic, 10 Gas Cans, 6 medicines; Salt: a level 2 Well, 25 Water
  Bottles, 10 materials; Fortress: level 1 Static Defence, 4 weapons;
  Warehouse: 40 materials; Visionary: 25 materials and a Watchtower), with
  materials (about 0.1 day each) as the fine adjustment. **Findings along the way:** the Latrine &
  Showers is worth about **6 days** to this bot (Green Thumb with it sat at
  39.4 against 33.1), since stress is its second killer, so it was taken out
  of the package, and it deserves a look as a facility; a **pre-built
  Workshop costs about 3 days** (the bot's crafting spends the Wood and
  Components its Static Defence needs), so it needs 70 materials to break
  even; a pre-built **Training Area is a disaster** (24.7, the trainee
  exhausts themselves from turn 0), so neither is in a package. The Balanced
  and Risky bots were not run. Not changed: the stored `balance/*.json`
  baselines, which use the first package offered for each seed.

- **Feature audit** (build 0.8.0-beta, Conservative bot, 300 seeds `ABL-0..299`,
  70-day cap). Each bot step can now be switched off (`BotConfig.skip`, the
  ids in `BOT_FEATURES`, `src/sim/harness/features.ts`) and every step that
  changed the game is reported to `BotConfig.onUse`, so a run can measure what
  a feature is worth (survival with it off, paired on the same seeds) and how
  often it fires. Facilities were judged two ways: dropped from the plan, and
  **given** at level 1 on day 1 (what it is worth once it exists, whatever it
  costs). Δ is the change in mean day lost; ± one standard error, so only
  gaps over about twice that count. Full write-up and proposals in
  "Feature audit: findings and proposals" below.

Known limits of the bots: none fully optimises (they don't plan trades
ahead, farm Wood on purpose, or manage stress with rest and relationships),
so the targets are for the band between them, and the Conservative bot is a
reference for "a careful player", not a ceiling.

## Feature audit: findings and proposals

**Status:** proposals 1, 2 (to 3%), 3, 6, 7 (the merge), 8 (the bots' half: in the game a group still
can't leave until it scares off or fights the survivor) and 10 are done; 4, 5 and 9 are not. Results are in
"After the changes" just below; the findings after it are the audit as it was measured (build 0.8.0-beta).

### After the changes

Changed: Static Defence repairs use Wood and Components only (3 of each per
100 points) and end by themselves when out of materials; Workshop crafting
uses Machine and Electronic Parts only; the Parking Area is merged into the
Storage Area (+2 spaces a level); the radio tower brings a recruit on 3% of
turns (was 5%); the bots always ask neutral survivors to join, fall back to
attacking a hostile one, and the Conservative bot builds its living quarters
first. Paired on
`ABL-0..299` (the Conservative bot, mean day lost 40.1, median 42, against
33.2 and 33 before; stress deaths 2.3 a run down to 0.2; 97% of its losses
are now the base falling):

| Feature                       | Before              | After                       |
| ----------------------------- | ------------------- | --------------------------- |
| Workshop given free           | −6.3 days           | **−1.2** (within noise)     |
| Intimidate switched off       | −11.7 days (stuck)  | **−0.5** (attack fallback)  |
| Radio tower (Watchtower Lv 2) | +14.3, 8.2 recruits | **+12.5**, 5.4 recruits     |
| Training Area given free      | −6.9                | −6.5 (not changed)          |
| Kitchen, Clinic, Dining given | −0.8, −0.1, +0.9    | −1.2, 0.0, +1.0 (no effect) |
| Storage Area Lv 2 given       | (Parking: 0.0)      | 0.0                         |

Still open: **the radio tower at 3% is still worth +12.5 days**, more than any
other single feature, so it wants a further cut or a cost; the Training Area
still costs 6.5 days; Static Defence 2 is reached in 46% of runs and 3 in 12%
(Wood is the binding material), so most of the plan is still never built;
Kitchen, Clinic and Dining Area had no measurable effect.

**Since then** (0.8.1-beta) those three got passive effects, proposal 6: resting
at a base with a Clinic heals, food eaten at a base with a Kitchen eases stress, and
the Dining Area raises the stress a meal eases (see [base.md](base.md)). What each is
worth hasn't been measured again; the baselines barely moved.

Measured with the switches above. **C1** is the Conservative bot as it is
(mean day lost 33.2, median 33). **C3** is the same bot with three bot fixes
and one rule change from this audit (below), mean 40.2, median 42: it gets
far enough into its plan that later features can be judged at all.

### The base plan stalls: the root cause

C1 reaches only the Well (100% of runs), Static Defence 1 (99%), Watchtower
(88%), Static Defence 2 (67%), Sleeping Area (41%), Garden (30%) and the
Training Area (15%). Static Defence 3 is reached in 3% of runs; the Kitchen,
Workshop, Clinic, Dining Area, Generator, Latrine & Showers, Parking and
Storage Areas are never built. Dropping any of them from the plan changes
nothing (Δ exactly 0), so 8 of the 14 facilities are content this player
never sees.

- **A stalled Static Defence repair blocks building 48% of all turns.**
  Repairing 100 points costs 8 Wood, 10 Components, **10 Machine Parts and
  10 Electronic Parts**; building a fresh level (also 100 points) costs 8 Wood
  and 5 Components. A repair short of the rare parts sits in the queue
  restoring nothing, and the bot (like a player following one job at a time)
  starts nothing else until it ends. Skipping repairs altogether was worth
  +3.6 ± 0.5 days; dropping the Static Defence from the plan +2.1 ± 0.7.
  Cancelling a stalled repair (bot fix) is worth **+3.7 ± 0.4**.
- **Wood and Components are the binding materials; Machine and Electronic
  Parts pile up.** In C2 (below) the base holds about 7 Wood and 10 → 3
  Components from week 1 to 5, against 12 → 17 Machine Parts and 15 → 21
  Electronic Parts. Repairs are the main Components sink.
- **Stress deaths come from the build order, not the stress rules.** C1
  builds Static Defence 1, Watchtower and Static Defence 2 before the Sleeping
  Area. Building Well, Sleeping Area, Garden, Static Defence 1, Latrine first
  (bot change) cuts stress deaths from 2.31 to 0.42 a run and moves the loss
  day +2.9 ± 0.7.

Bot fixes (C2 = all of them together, **+4.9 ± 0.8 days**, stress deaths 0.22 a
run): cancel a stalled repair; living quarters first; ask neutral survivors
to join at any odds (`persuadeMin` 50 is met in 1% of runs: Charm + Luck
rarely reaches 50). The rule change **repairs from Wood and Components only, at
a quarter of today's rate** (`repairMaterialFactor` Wood and Components 0.25,
Machine and Electronic Parts 0) adds **+2.1 ± 0.5** on top: C3.

### What each feature is worth

On C1 (dropped or switched off), and on C3 (given free, or switched off):

| Feature                        | C1 Δ        | C3 Δ                                    | Fires in   | Verdict                     |
| ------------------------------ | ----------- | --------------------------------------- | ---------- | --------------------------- |
| Well                           | −25.8 drop  | +1.8 Lv 2 (ns)                          | 100%       | essential                   |
| Radio tower (Watchtower Lv 2)  | never built | **+14.3** given                         | 8 recruits | **far too strong**          |
| Static Defence                 | +2.1 drop   | +3.9 Lv 1, +4.9 Lv 3                    | 99%        | good, repairs broken        |
| Watchtower (schedule)          | +1.4 drop   | +4.3 given, −4.2 off                    | 88%        | good once affordable        |
| Caravan trading                | −2.0 off    | −3.8 off                                | 91%        | good                        |
| Spending skill points          | −2.0 off    |                                         | 98%        | good                        |
| Garden                         | −2.0 drop   | +1.3 Lv 2 (ns)                          | 30%        | good                        |
| Sleeping Area                  | −0.8 drop   | +2.3 Lv 2                               | 41%        | good                        |
| Studying skill items           | −0.1 (ns)   | −1.4 off                                | 92%        | useful                      |
| Scouting                       | +0.2 (ns)   | −1.0 off                                | 11%        | useful                      |
| Mending from storage           | −0.5 off    | −0.8 off                                | 57%        | small                       |
| Generator                      | never built | +2.9 given                              |            | unclear (see below)         |
| Latrine & Showers              | never built | +0.4 given (ns)                         |            | value is in the build order |
| Dining Area                    | never built | +0.9 given (ns)                         |            | weak                        |
| Kitchen and cooking            | +0.1 drop   | −0.8 given (ns)                         | 6% cook    | **does nothing**            |
| Clinic, medicine at the base   | never built | −0.1 given                              | 10% heal   | **does nothing**            |
| Parking Area, Storage Area     | never built | 0.0 given                               |            | **does nothing**            |
| Cars on visits                 | +0.4 off    | +0.9 off (ns)                           | 61%        | does nothing                |
| Packing provisions             | +0.9 off    | +0.4 off (ns)                           | 100%       | does nothing                |
| Arming up from storage         | +0.3 off    | **+2.0 off**                            | 100%       | harmful (see below)         |
| Training Area                  | 0.0 drop    | **−6.9 given**                          | 15%        | **harmful**                 |
| Workshop and crafting          | never built | **−6.3 given** (+2.9 with crafting off) |            | **harmful**                 |
| Intimidating hostile survivors | −5.6 off    | −11.7 off; attacking instead −0.4 (ns)  | 46%        | see below                   |

(ns: within two standard errors of zero.)

Notes on the surprising ones:

- **Radio tower:** a 5% chance a turn of a recruit is one every 5 days; given
  the tower with a Generator, runs gained 8.2 survivors and lost 1% by day 28. One upgrade outweighs everything else in the game put together.
- **Workshop:** crafting spends the Wood and Components the Static Defence
  needs (Static Defence 2 reached in 7% of runs instead of 58%). With crafting
  switched off, the same gift is worth +2.9 (the Generator's share). This
  matches the starting-package finding that a pre-built Workshop costs 3 days.
- **Training Area:** given free, the group shrinks (most survivors 3.1
  against 4.5, recruits 0.2 against 1.55). A trainee is a survivor who is
  never on a visit, and at triple stamina cost they are also the one most
  often tired. Matches the starting-package finding (24.7 days).
- **Arming up:** handing the better weapons in storage out strips the base of
  the spare weapons that pay caravans for Wood (2.21 deals a run
  with it off against 1.33). Weapons are worth more as currency than as gear.
- **Hostile survivors:** the bot only ever tries Intimidate; it never attacks
  on purpose. Without Intimidate a party can neither loot, leave nor fight, so
  it waits for thirst. Attacking instead is as good (−0.4, ns). A real player
  who doesn't think of the Attack button meets the same trap.
- **Generator:** the gift's +2.9 is not the radio (Watchtower Lv 2 was never
  reached in those runs) nor the 6 Gas Cans (alone 0.0). The likeliest source
  is power in cold snaps; not traced further.

### Proposals, most important first

1. **Static Defence repair** (`FACILITY_EFFECTS.staticDefence`): repair from
   Wood and Components only, cheaper than a fresh level (tested: factors 0.25
   and 0, +2.1 days on C2). In the game, refuse or flag a repair that can't
   restore anything instead of leaving it in the queue, and let an upgrade
   start while damaged.
2. **Radio tower**: cut `watchtower.recruitChance` from 5% to about 1% a turn
   (one recruit every 25 days), or make each recruit need something (food in
   storage, a free bed), then re-measure.
3. **Workshop**: move crafting costs onto Machine and Electronic Parts, which
   pile up unused, and off Wood and Components; or let the Workshop salvage
   spare weapons into Wood and Components.
4. **Training Area**: lower the stamina cost (`staminaMultiplier` 3 to 2), or
   let training happen while resting at the base, so the trainee isn't lost to
   visits; then re-measure the gift.
5. **Materials**: shift `findWeight` from Machine and Electronic Parts to
   Components (for example 5 : 4 : 0.5 : 0.5) once repairs and crafting no
   longer use the rare parts. (A plain Components 3 → 5 test was −1.2 ± 0.9:
   inside the noise, and it changes every map.)
6. **Kitchen, Clinic, Dining Area**: each is a small bonus on something the
   group rarely does (8 ingredients for a meal, medicine used at the base,
   eating at the base). Give each a passive effect that works without the
   player's attention: the Clinic heals resting survivors a little each turn,
   a cooked meal eases more stress, the Dining Area eases 1 stress a day.
7. **Parking and Storage Areas**: their limits are never reached, so they do
   nothing. Fold Parking into the Storage Area, or drop both until a limit
   bites.
8. **Hostile survivors**: let the group leave with a penalty (they take
   something, or everyone gains stress), so a blocked party is never stuck
   for good; and have the bots attack when a scare fails or isn't worth it.
9. **Persuasion**: the group's best Charm + average Luck is rarely 50, so
   asking is a long shot. Raise the base chance, or let a failed ask leave the
   survivor neutral for another visit.
10. **Bot fixes** for the Conservative style (cancel stalled repairs, living
    quarters first, ask at any odds, attack hostile survivors when the scare
    fails): +4.9 days together, so the baselines and the targets band move;
    re-run all three bots after the rule changes above, not before.

Not yet audited (the bot never touches them, or they aren't switches): weather,
infection, traits, relationships, vehicles beyond the party car, and the
special locations.

## Step 1: the harness (the TODO item)

A headless runner, not part of the app and not in the default test suite.

- **Where:** `src/sim/harness/` (pure, no I/O: `playRun(seed, policy, maxTurns)`
  returns a summary) plus a thin Node script `scripts/balance.mjs` that runs many
  seeds across worker threads and prints a report (`npm run balance`).
  Everything goes through `resolveTurn` and the same instant actions the store
  calls, never around them, so it plays the real rules.
- **Output per run:** turn of loss and its cause, survivors by week, food and
  water days in stock, Static Defence against incoming attack strength, items
  looted, facilities built by week, missions sent, fights won and fled.
  **Per batch:** the survival curve, the cause mix, percentiles, and a
  confidence interval (use at least 300 seeds; 1000 for final numbers).
- **Speed:** about 200 turns a run, so a batch of 300 should take well under a
  minute on 8 cores. If not, profile `resolveTurn` first; that is also useful
  for players.
- **Determinism:** same seeds and same policy give the same report, so a tuning
  change shows as a diff against the saved baseline (`balance/<bot>.json`).
  Use one set of seeds to tune and a **separate holdout set** to check, so
  numbers aren't tuned to particular seeds.

## Step 2: reference bots

The bot decides what the UI would let a player do. Three play styles, so
difficulty can be read as a band instead of one number (all three are
built — see "Built so far"):

1. **Risky:** the greedy floor. Loots to 50% alert chance, fights at 60% of
   the threat, sends parties far and light, builds little, never plans. It
   should be lost mostly in weeks 2 to 4.
2. **Balanced:** a sensible routine. Keep everyone fed and rested, rotate
   scavenging parties by distance and zombie tier, spend Static Defence and
   build the cheap facilities in a fixed order, repair and equip the best
   weapon, flee when the fight score is below the horde threat, take NPCs,
   spend skill points. The reference the targets are measured on.
3. **Conservative:** the same plus care: scouts and avoids danger, plans
   against the schedule it can see (hordes, raids, caravans from
   `eventsBetween`) so it fortifies before a hit, keeps defenders home on
   attack days, trades, crafts weapons and uses every facility and the
   Barter and Training systems well.

Bots must not read hidden state a player can't (zombie counts before scouting,
loot before looting); they may use the schedule only as the Watchtower allows.
Keep them small and boring: a bot that finds a degenerate trick tells us the
game has one, but a bot that is cleverer than players makes the target
meaningless. Review each policy against two or three real tester runs.

## Step 3: baseline

Before changing any number, run all three bots on the current build (which
already has the recent steeper hordes, more raids, stronger weapons, new
traits) and record the survival curve, the cause mix and the **defence
capacity curve**: what a typical bot's Static Defence plus defenders' fight
score is each week, next to the attack strength that arrives. That last
curve is the heart of the tuning. Save it as `balance/<bot>.json`.

## Step 4: shape the pressure with one curve (not built)

Today the late game is tuned by many unrelated numbers: horde `growthPerWeek`,
raid `growthPerWeek` and `lateGrowthPerWeek`, location `difficulty.growthPerWeek`
and `tippingWeek`, alert minimums. Move them behind **one difficulty curve**
(`src/content/difficulty.ts`): `pressure(week)`, a table of multipliers per week
(a plain table, so a designer can read and edit it), consumed by:

- horde and raid strength (`attackStrengthRange`),
- the weekly map's horde-size weights (`zombieWeight`), keeping its relative
  shape and scaling the whole drift,
- optionally raid and horde frequency.

The curve is what gives "safe early, hard later": at or below 1 through week
2, climbing from week 3, and past the typical bot's capacity in week 5 (so the
median loss lands near day 31) and well past it by week 6, when 80% are lost.
It is also the natural hook for the planned **Difficulties** feature (easy and
hard are multipliers on, or shifts of, the same curve) and keeps every other
balance number about the economy.

Set the curve **backwards from capacity**: pick the week where median defence
capacity should be overtaken (week 5), put attack strength there at about
110% of capacity, and interpolate down through weeks 1 to 4. Hazard should
rise smoothly with the table above, so check each week's loss against it, not
only the day 14 and day 40 points. Then check the rest.

## Step 5: levers, in the order to try them

Change few at a time, rerun, and keep a log of each round (change, new
numbers) in this file.

**Early safety (weeks 1 to 2, with a deliberate 10% loss by day 14)**

- First horde (day 8) and early locations: lower tier weights at weeks 1 to 2
  (the guaranteed "one of every horde size" rule gives week 1 an overwhelming
  site even though the weights drift; consider capping it before week 3).
- Starting food, water and medicine; the Sleeping Area and Garden costs.
- Hunger and thirst losses and stress, which are a slow killer a new player
  can't read yet.
- Alert minimums and the cost of a first mistake (one bite, one fled fight).

**Mid and late pressure (weeks 4 to 8)**

- The curve above (strength, map weights, event frequency).
- Raid frequency (now about one per 14 days) and whether raids and hordes may
  fall close together.
- Repair and ammo supply find rates and weapon wear (a steady tax on missions).
- Infection (bite chance, incubation, Antibiotic availability): a late
  attrition source that doesn't depend on the base falling.
- Food and Garden output against a growing group.

**Do not tune with these:** survivor traits (already uneven by seed), unique
weapons, or per-seed luck. If traits swing outcomes much more than the curve,
fix traits.

## Step 6: guard rails (`balance:check` not built)

- A **small regression run in CI** is too slow for the default suite, so add
  `npm run balance:check`: 100 seeds, average bot, asserts the loss-day
  percentiles stay inside wide bands (for example the median between day 26 and
  day 38, and 70 to 90% lost by day 40). It runs on request and before a release, not on every push.
- The existing unit tests keep checking rules; **balance numbers should not be
  pinned in tests** (pin them in the harness bands). Tests that read numbers
  from content stay as they are.
- Record the baseline and the result of every round in the changelog's
  Unreleased section in player words ("raids are stronger in the late game").

## Order of work

1. Harness and one bot (Average), with the report. Run the baseline.
2. The other two bots; review against tester runs.
3. The difficulty curve file, replacing the scattered growth numbers
   (behaviour unchanged at first, verified by an identical baseline).
4. Tuning rounds until the targets hold on the tuning seeds, then confirm on
   the holdout seeds and with fresh tester runs.
5. `balance:check`, docs, changelog, version.

## Risks and open questions

- **Bot versus player.** Players are worse early (they don't know the rules) and
  better late (they find exploits). The band of three bots is a hedge, and the
  tester feedback is the real check: ask testers on which day they were lost
  and why.
- **Variance.** A seed can hand a group a lucky Armory or a bad trait pair, so
  judge by distributions, never single runs.
- **Meaning of "lost".** This plan counts a fallen base as lost. Confirm that
  is wanted; a base that falls with survivors away might be softer.
- **Everything is relative.** A retuned curve changes the value of every item
  and facility, so economy numbers (prices, supply rates, build costs) get a
  second pass after the pressure curve is set.
- **Number of weeks.** If 80% of runs end by day 40, content past
  week 6 (late tiers, Upgrade Branches) is barely seen; decide whether late
  content should move earlier or be dropped.
