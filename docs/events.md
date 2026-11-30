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
  while the previous period's is still here waits until it leaves) and one horde attack
  (random turn at least a day clear of any caravan's stay); from day 15,
  each day has a 10% chance of a raid (dropped if within a day of a
  caravan's stay or a horde, or less than `raid.minGapDays` (3) after an earlier raid). `runEvents()` (start-of-turn phase, after the
  clock moves on) handles arrivals: a caravan sets `GameState.caravan`
  (goods from `caravanStock()`, stream `events/caravan/<turn>`) and leaves
  after its stay; a horde (50–150) or raid (10–50, before growth) hits the base: its
  strength comes off the base's Static Defence first (that loss stays until
  it's repaired; see [base.md](base.md)),
  then the defenders' fight scores take the rest (no lasting harm), then
  what's left wears their equipped weapons, spread evenly one point at a
  time. If what's left is more than those weapons can take (or nobody home
  has one), the base falls: every survivor joins `fallen` and the run is
  over. The player only learns of an event when it
  arrives, unless a Watchtower is built: then `upcomingEvents()` lists the
  next 6 turns (shown on the Base card and panel) and each is logged 6
  turns ahead. (Tests that play many turns give the base a huge `staticDefence`
  so an attack can't end the run mid-test.)
  **Escalating difficulty** (`attackStrengthRange`, `schedule.ts`): both
  ends of a horde's strength range grow by `EVENT_RULES.horde.growthPerWeek`
  (75) for every full week since the run began; a raid's by
  `raid.growthPerWeek` (25) for every full week since raids started (day 15).
  It only shifts the range of the strength draw, so when events happen and
  the draws are unchanged.
  **Trading** (`trade.ts`, instant; `TradePanel`, opened from the Base card
  or panel while a caravan is here): pick goods to buy and items to pay
  with (base storage and survivors at the base); `canTrade` needs what's
  paid (by item `value`) ≥ what the caravan asks, and room to park any
  vehicles bought (see Parking in [base.md](base.md)). Goods go to base storage,
  payment to the caravan. **Bartering** (`barterDiscount`): the survivor at
  the base with the best Barter skill (busy building or cooking
  or not; first in the roster on a tie; nobody if everyone is away) takes
  `EVENT_RULES.caravan.barterDiscountPerPoint` (0.5%) per point off the
  asking price (up to 50% at Barter 100, which takes Mental 20 and all 80
  trained points): `tradeTotals` gives `listed`, `buy` (the asking price after
  the discount, rounded to the dollar) and `pay`. The panel shows who
  haggles and the percentage, and the log says when it saved anything.
