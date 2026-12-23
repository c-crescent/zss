import type { GameState } from '../state';

/**
 * The bot's actions that can be switched off one at a time, so an ablation
 * run can measure what each is worth to survival (docs/balance.md, The
 * harness). A step switched off is skipped; every step that changed the game
 * is reported to `onUse`, so a run can also count how often each one fired.
 */
export const BOT_FEATURES = [
  // The plain routine (core.ts)
  'story', // answers story events (the style's way, else the first free, certain choice)
  'topUp', // eats and drinks to full under 60%
  'provision', // packs drinks, food and medicine before a trip
  'skillPoints', // spends skill points on the weapon skill
  'repairWeapons', // uses repair supplies the survivor carries
  'repairDefence', // repairs the damaged Static Defence
  'persuade', // asks neutral survivors to join (friendly ones always come)
  'intimidate', // scares off a hostile survivor blocking the way home
  'attack', // attacks a hostile survivor that is still in the way
  'scout', // sends scouts
  'treat', // treats bites (treat.ts)
  'planAttacks', // reads the Watchtower's schedule
  // The economy (economy.ts)
  'study', // studies skill items survivors carry
  'trade', // trades with caravans
  'armUp', // hands better weapons from storage
  'cook', // cooks meals at the Kitchen
  'craft', // crafts repair supplies and weapons at the Workshop
  'train', // keeps a trainee at the Training Area
  // Engaging with the rest of the game (engage.ts)
  'power', // fuels the Generator and keeps it on
  'cars', // takes a car on each visit and refuels it
  'mend', // mends worn weapons with supplies from storage
  'studyStored', // studies skill items from storage
  'heal', // uses medicine on the hurt at the base
  'radio', // takes in a radio recruit
] as const;

export type BotFeature = (typeof BOT_FEATURES)[number];

/** Which bot steps run, and who hears that one fired. */
export interface FeatureSwitches {
  /** Steps switched off (default none): what a style doesn't do, and what an ablation takes away. */
  skip?: readonly BotFeature[];
  /** Called each time a step changed the game. Not part of the game: for counting only. */
  onUse?: (feature: BotFeature) => void;
}

/** Runs `fn` as the step `feature`, unless it is switched off; reports it if it changed the game. */
export function step(
  sw: FeatureSwitches | undefined,
  feature: BotFeature,
  game: GameState,
  fn: (game: GameState) => GameState,
): GameState {
  if (sw?.skip?.includes(feature)) return game;
  const next = fn(game);
  if (next !== game) sw?.onUse?.(feature);
  return next;
}

/** Whether the step `feature` is switched on. */
export const uses = (sw: FeatureSwitches | undefined, feature: BotFeature): boolean =>
  !sw?.skip?.includes(feature);
