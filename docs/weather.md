# Weather

Random weather spells: rain and heat waves.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Weather** (`src/sim/weather.ts`; kinds in `WEATHER`, numbers in
  `WEATHER_RULES`, `src/content/weather.ts`). Stored as a fact in
  `GameState.weather = { current, lastEndedAtTurn }`: `current` is the spell
  happening now (`kind`, `startedAtTurn`, `endsAtTurn`, the first turn
  without it) or null.
- **When it happens:** the `runWeather` phase runs at the start of each
  turn, after the clock moves on and before `runEvents` (so the
  watchtower looks out in the new weather). Weather whose `endsAtTurn` has
  come ends (logged "The rain is over."). Then, with none active and at
  least `gapDays` (3 days, 12 turns) since the last one ended (or none
  yet), the `weather/turn<n>` stream rolls `chancePerTurn` (10%); on a hit
  the same stream picks the kind (equal weights) and its length (1–6
  turns, `durationTurns`). The start is logged with its emoji and what it
  does. Only one kind at a time; weather ignores caravans, horde attacks
  and raids (they can all happen at once).
- **Rain** (🌧️): travelling, on foot or driving, costs
  `rainTravelStaminaCost` (1) more stamina a turn (`travelStaminaExtra`,
  used by `applyNeeds`; the experience earned follows the stamina spent).
  The watchtower sees half as far ahead (`warningTurns`, rounded down: 3
  turns instead of 6), for both the upcoming list and its warnings (see
  [events.md](events.md)). The radio tower is unaffected.
- **Heat** (🔥, the `heatWave` kind: shown as just "Heat" to match "Rain"): everyone loses `heatWaveExtraThirst` (2) more thirst a
  turn, 9 in all (`thirstExtra`, used by `applyNeeds`).
- **On screen** (every kind alike; on a phone the time left is just the turns and an hourglass, "2 ⏳"): `WeatherBadge`, beside the clock in the header: emoji, name
  and time left ("Rain · 18 hours left"), with what it does on hover.
  Nothing shows in clear weather.
