# Base events and trading

Caravans, horde attacks and raids on the base, and trading with caravans.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Base events** (`src/sim/events/`; numbers in `EVENT_RULES`,
  `src/content/events.ts`): caravans, horde attacks and raids. The schedule
  is never stored: `eventsBetween(seed, from, to)` rolls it from the seed
  (streams `events/block<period>`, `events/raid/day<n>`). Each two-week
  period has one caravan (random turn, stays 3 days; one rolled to arrive
  while the previous period's is still here waits until it leaves). Hordes
  run on the same two-week cycle but start a week later, on day 8
  (`EVENT_RULES.horde.startDay`): week 1 never has one, and each horde falls in days
  8–21, 22–35 and so on (random turn at least a day clear of any caravan's stay); from day 15,
  each day has a 19% chance of a raid (`raid.dailyChance`; after the filters below that is about one raid every 14 days on average, never forced: some stretches have none, some two close together) (dropped if within a day of a
  caravan's stay or a horde, or less than `raid.minGapDays` (3) after an earlier raid). `runEvents()` (start-of-turn phase, after the
  clock moves on) handles arrivals: a caravan sets `GameState.caravan`
  (goods from `caravanStock()`, stream `events/caravan/<turn>`: 10–20
  different items, each line's category by `EVENT_RULES.caravan.categories`
  (material 4, consumable 4, weapon 4, medicine 3, food 3, vehicle 1; a
  category with no different items left drops out), then the item by
  `itemFindWeight` (`src/sim/findWeight.ts`, as in location loot), then 1–5
  of it (weapons and vehicles 1; materials 10–30,
  `caravan.materialQuantity`). About 15 lines worth $4,700 on average:
  57 materials (17 Wood, 16 Components, 12 each of the Parts: with only 4 to
  choose from, most caravans carry most of them), 4.5 fuel and weapon supplies, 5 skill
  items, 7 medicine, 7 food, 3 weapons (40/30/20/10% by tier) and a
  vehicle 84% of the time) and leaves
  after its stay; a horde (50–150) or raid (10–50, before growth) hits the base: its
  strength comes off the base's Static Defence first (that loss stays until
  it's repaired; see [base.md](base.md)),
  then the defenders' fight scores (10% lower at night, see [encounters.md](encounters.md)) take the rest (no lasting harm), then
  what's left is spread evenly one point at a time over the defenders: an
  armed one's equipped weapon loses durability, an unarmed one (fight score
  Unarmed + Strength) loses health instead, never below 1 unless already at
  1 (then that point kills them, removed straight away; the base can still
  hold), and gains 1 trauma if hurt at all (as in fights away from the
  base). A **horde** (not a raid) may also bite each unarmed defender it hurt
  (`rollBite`, [infection.md](infection.md)). If what's left is more than those weapons and what the unarmed
  defenders can give (health − 1, or 1 for anyone at 1) can take, the base
  falls: every survivor joins `fallen` and the run is
  over. **Nobody home** (nobody at the base): a raid takes the base outright
  (it falls, whatever the Static Defence: "Raiders found the base undefended
  and took it."), while a horde only wears down the Static Defence and moves
  on, harming nobody ("A horde hit the empty base…"). Every attack writes its
  own numbers into `GameState.baseAttacks` (`BaseAttack`: the strength that
  arrived, the Static Defence and the defenders' total fight score when it
  did, and whether it felled the base; cleared each turn) — the balance
  harness measures with it ([balance.md](balance.md)). The player only learns of an event when it
  arrives, unless a Watchtower is built: then `upcomingEvents()` lists the
  next 6 turns (`watchtowerRange`; 3 in rain, see [weather.md](weather.md))
  on the Base card and panel, and each event is logged once as soon as it
  comes into range ("in N hours"; `GameState.warnedUntilTurn` remembers how
  far it has warned, so a range that shrinks and grows back neither repeats
  nor skips a warning). (Tests that play many turns give the base a huge `staticDefence`
  so an attack can't end the run mid-test.)
  **Horde traits at the base** (see [encounters.md](encounters.md)): each horde attack rolls 0 to 2
  traits (60%, then 30% for a second; stream `hordeTraits/base/turn<n>`, never moving the turn or
  strength) that are part of the schedule (`ScheduledEvent.traits`). The Watchtower's list and
  warning show them (`HordeTraitChips`, "From the watchtower: horde attack (runners) in 18
  hours"). At the base: Runners make each defender's fight score ×0.85; Brutes make the Static
  Defence lose 1.5 points for each it absorbs and weapons lose 2 durability a point; Screamers make
  the attack ×1.25 as strong; Plague carriers make bites 50% likelier; Night
  stalkers cost defenders ×0.9 more at night; Armoured makes bare-handed defenders count for
  nothing and weak weapons half; Swarmers let a quarter of the attack past the Static Defence;
  Weather-bound attacks are ×0.85 in rain and ×1.1 in a heat wave (and ×0.9 defenders' score in
  heat); **Lurkers** are never shown by the Watchtower (no list entry, no warning); and **Siege**
  (base only) splits the attack into 2 or 3 waves on consecutive turns (`ScheduledEvent.wave`) that
  total 1.2× one attack, so the player can repair between waves; raids keep clear of the whole
  siege (`nearHorde`).
  **Raider types** (`RAIDER_TYPES`, `src/content/raiders.ts`): each raid
  rolls one of 10 types by weight (stream `raiders/turn<n>`, so its turn and baseline
  never move) and `ScheduledEvent.raiders` carries it; the Watchtower list shows a chip.
  The baseline strength is 125% of the old 10–50 (`raid.strength` 13–63; growth is
  unchanged) and the type multiplies it (`strength`): **Bandits** (18, ×1, plain),
  **Looters** (15, ×0.6; if the base holds they carry off one weapon, one stack of
  medicine and two stacks of food, whole and random, from storage), **Marauders** (11, ×1.3, weapons wear ×1.5), **Snipers** (9, 40% of the attack
  skips the Static Defence, +1 trauma to defenders if the base holds), **Arsonists** (9,
  the Static Defence loses ×2), **Ambushers** (9, ×0.8, unseen by the Watchtower),
  **Night raiders** (9, defenders ×0.8 at night), **Fanatics** (6, ×1.3, +1 trauma),
  **Mercenaries** (5, ×1.5, defenders ×0.9, weapon wear ×1.25) and **Bikers** (9, ×0.9,
  defenders ×0.85). Weighted, the types average about 0.99× the baseline, so raids are
  about 24% stronger than before overall. Effects stack with nothing else (raids have no
  horde traits). `SAVE_VERSION` 87.
  **Escalating difficulty** (`attackStrengthRange`, `schedule.ts`): both
  ends of a horde's strength range grow by `EVENT_RULES.horde.growthPerWeek`
  (100) for every full week since the run began; a raid's by
  `raid.growthPerWeek` (25) for every full week since raids started (day 15),
  plus `raid.lateGrowthPerWeek` (50) for every full week after week 4
  (`lateAfterWeek`), so late raids climb about three times as fast.
  **Breather:** `horde.breather` holds a horde's strength back by 40 more
  each full week in weeks 3 to 5 (up to 120 less in week 5), then gives it
  back at the same rate. **Ramp:** from the end of week 3 (`horde.ramp`) each
  full week adds 60 more on top of the 100, so late hordes climb faster
  than the plain line and the breather is paid back by week 6.
  It only shifts the range of the strength draw, so when events happen and
  the draws are unchanged.
  **Trading** (`trade.ts`, instant; `TradePanel`, opened from the Base card
  or panel while a caravan is here): pick goods to buy and items to pay
  with (base storage and survivors at the base); `canTrade` needs what's
  paid (by item `value`) ≥ what the caravan asks, and room to park any
  vehicles bought (see Parking in [base.md](base.md)). Goods go to base storage,
  payment to the caravan. **One deal per caravan**: a trade ends the visit
  (`GameState.caravan` is cleared, logged "Deal done: the caravan packed up
  and moved on."); otherwise it leaves when its stay is up. Without this,
  what's paid could be bought straight back at the barter discount, over
  and over, for endless profit. The player is warned on arrival (the log
  says it "makes one deal, then moves on"), on the Base card ("A caravan is
  here for one deal"), in the trade panel (a warning line), and by a
  confirm step ("Make this deal? … this is your only trade with it.";
  "Keep choosing" or "Trade, and they leave"), after which the panel closes.
  **Rare stock:** when a caravan arrives, the best Barter at the base adds one
  rare item (a Tier 3 or 4 weapon, or a Serum from Barter 40) per 20 points, at most 3
  (`EVENT_RULES.caravan.rare`, `caravanStock`'s `barter`), on top of the usual
  goods, which stay the same. Rolled after them from the same stream.
  **Bartering** (`barterDiscount`): the survivor at
  the base with the best Barter skill (busy building or cooking
  or not; first in the roster on a tie; nobody if everyone is away) takes
  `EVENT_RULES.caravan.barterDiscountPerPoint` (0.5%) per point off the
  asking price (up to 50% at Barter 100, which takes Mental 20 and all 80
  trained points): `tradeTotals` gives `listed`, `buy` (the asking price after
  the discount, rounded to the dollar) and `pay`. The panel shows who
  haggles and the percentage, and the log says when it saved anything.
