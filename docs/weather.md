# Weather

Random weather spells: rain, heat, cold snaps, storms and fog.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Weather** (`src/sim/weather.ts`, `src/sim/weatherEffects.ts`; kinds in `WEATHER`, numbers in
  `WEATHER_RULES`, `src/content/weather.ts`). Stored as a fact in
  `GameState.weather = { current, lastKind, lastEndedAtTurn }`: `current` is the spell
  happening now (`kind`, `startedAtTurn`, `endsAtTurn`, the first turn
  without it) or null; `lastKind` is the kind of the latest spell, running or
  over.
- **When it happens:** the `runWeather` phase runs at the start of each
  turn, after the clock moves on and before `runEvents` (so the
  watchtower looks out in the new weather). Weather whose `endsAtTurn` has
  come ends (logged "The rain is over."). Then, with none active and at
  least `gapDays` (3 days, 12 turns) since the last one ended (or none
  yet), the `weather/turn<n>` stream rolls `chancePerTurn` (10%); on a hit
  the same stream picks the kind by weight (Rain 3, Heat 2, Cold snap 2, Fog 2,
  Storm 1) and its length (each kind has its own, `WEATHER[kind].turns`).
  **Never the same kind twice in a row:** the kind in `lastKind` is left out of
  the pick. Only one kind at a time; weather ignores caravans, horde attacks
  and raids (they can all happen at once). Every kind helps one thing and hurts another.
- **Rain** 🌧️ (1–6 turns): travelling, on foot or driving, costs
  `rainTravelStaminaCost` (1) more stamina a turn (`travelStaminaExtra`,
  used by `applyNeeds`; the experience earned follows the stamina spent).
  The watchtower sees half as far ahead (`warningTurns`, rounded down: 3
  turns instead of 6), for both the upcoming list and its warnings (see
  [events.md](events.md)). The radio tower is unaffected. Rain covers the noise:
  the alert chance is 5 points lower (`alertCover`, in `alertChance`). **Rain
  barrel:** each turn it rains, a built Well gets one extra Water
  Bottle (`rainBarrelChance` 1, so always: `drawWater`, still rolled from
  `weather/barrel/turn<n>` so the chance can be tuned; nothing is added when storage is full).
- **Heat** 🔥 (1–6 turns; the `heatWave` kind, shown as just "Heat"): everyone loses `heatWaveExtraThirst` (2) more thirst a
  turn, 9 in all (`thirstExtra`, used by `applyNeeds`). Food spoils 50% faster
  (`spoilFood`: its spoil-by turn moves one turn earlier every other turn, for
  survivors, locations and base storage, but not food kept cold). The Garden
  gives a crop only every other turn (`growGarden`; the Well is unaffected). A
  rest restores 5 less stamina (`restHeatLoss`).
- **Cold snap** ❄️ (3–8 turns): everyone loses 1 more hunger a turn
  (`hungerExtra`). Stored food doesn't spoil (`spoilFood`, as in a refrigerated
  base). The Garden stops (`growGarden`). The dead are slow: +10 to the flee
  target (`fleeHelp`). A running Generator burns 1.5× the fuel (an extra turn of
  fuel every other turn, `runGenerator`). **Without power**
  (`unpoweredCold`: no electricity at the base) it is hard on survivors at the
  base: a rest restores half the stamina (`applyNeeds`), and each turn
  (`coldHardship`, right after `applyNeeds`) each gains 1 stress every other turn (Discipline can spare it,
  from its own roll; a built Sleeping Area gives shelter and spares everyone the stress) and anyone with
  stamina under 20 loses 1 health. Only power stops the health loss; the Sleeping Area doesn't. Survivors away from the base only
  suffer the extra hunger.
- **Storm** ⛈️ (1–3 turns): thunder covers every sound, so the alert chance is 10 points
  lower. A built Well gets one extra Water Bottle each turn (`stormBarrelChance` 1; same barrel
  roll as rain). The base loses power while it lasts (`hasElectricity` is false: no
  fuel burned, no refrigeration, no hot showers, and the radio tower gets no
  calls). Driven vehicles lose 1 more durability a turn (`wearVehicles`, `extraVehicleWear`).
  **Lightning** (`lightningStrikes`, after `applyNeeds`): each turn, each survivor away from the base
  has `lightningChance` (5% less 0.1 per Luck, at least 0.5%; own roll from
  `weather/lightning/turn<n>/<id>`) of being struck: −20 health (never below 1) and +1 trauma, logged.
- **Fog** 🌫️ (4–10 turns): the alert chance is 10 points lower and the flee target 10 higher.
  Vehicles can't be driven (`drivingCheck` takes the weather: a leg that starts in fog is
  walked; a leg already under way finishes at its pace). The watchtower sees only 2 turns ahead
  (`warningTurns`). A scout rolls Sharp-eyed with half their Awareness.
- **Traits:** the Weatherproof and Thin-Skinned traits still only cover rain and heat.
  The Weather-bound horde trait also only knows rain and heat.
- **On screen** (every kind alike; on a phone the time left is just the turns and an hourglass, "2 ⏳"): `WeatherBadge`, beside the clock in the header: emoji, name
  and time left ("Rain · 18 hours left"), with what it does on hover.
  Nothing shows in clear weather.
