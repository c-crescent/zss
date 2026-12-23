import { FACILITY_EFFECTS, type FacilityId, type ItemId, type StartingPackageId } from '@/content';
import { newGame } from '../newGame';
import { startingPackageOffer } from '../base';
import type { BaseAttack } from '../events';
import { addItem } from '../humans';
import { isGameOver } from '../gameOver';
import { hasWon } from '../story';
import { resolveTurn } from '../turn';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import { staticDefenceMax } from '../base';
import type { GameState } from '../state';
import type { Bot } from './bot';
import { makeBot, type BotConfig } from './core';
import type { BotFeature } from './features';
import { newTally, tallyTurn, type SystemTally } from './telemetry';

/** An attack the harness recorded: what arrived, and what met it. */
export type AttackRecord = BaseAttack & { /** The turn it arrived. */ turn: number };

/** What one simulated run came to. */
export interface RunResult {
  seed: string;
  bot: string;
  /** True if everyone was lost before `maxTurns`. */
  lost: boolean;
  /** True if anyone was alive at dawn on WIN_DAY, whatever happened after. */
  won: boolean;
  /** The turn the run ended (the last turn played). */
  turns: number;
  /** The 1-based day it ended on. */
  day: number;
  /** What killed the last survivor ("Starved", "Killed when the base fell", ...), or null if the run survived. */
  cause: string | null;
  /** Every death's cause, in order. */
  causes: string[];
  /** At the end of each week (index 0 = week 1): survivors left, Static Defence points, and facilities built. */
  weeks: {
    survivors: number;
    staticDefence: number;
    staticDefenceMax: number;
    facilities: number;
  }[];
  /** Every attack on the base that arrived during the run, in order (GameState.baseAttacks). */
  attacks: AttackRecord[];
  /** What the run did with each system (telemetry.ts). */
  systems: SystemTally;
  /** How many times each bot step changed the game (`playStyle` only). */
  uses?: Partial<Record<BotFeature, number>>;
}

export interface RunOptions {
  /** Stop after this many turns (default: 70 days). */
  maxTurns?: number;
  /** The starting package to take (default: the first one offered for the seed). */
  package?: StartingPackageId;
  /** Facilities the base starts with, at these levels: what one is worth once it stands, whatever it costs. */
  give?: Partial<Record<FacilityId, number>>;
  /** Items added to base storage at the start (fuel for a given Generator, or a facility's cost in materials to compare it with). */
  supply?: Partial<Record<ItemId, number>>;
}

/** The game a run starts from. */
export function startOf(seed: string, options: RunOptions = {}): GameState {
  const game = newGame(seed, undefined, options.package ?? startingPackageOffer(seed)[0]);
  const base = { ...game.base, facilities: [...game.base.facilities] };
  for (const [key, level] of Object.entries(options.give ?? {})) {
    const id = key as FacilityId;
    if (!base.facilities.includes(id)) base.facilities.push(id);
    base.builtAtTurn = { ...base.builtAtTurn, [id]: 0 };
    base.levels = { ...base.levels, [id]: Math.max(level, base.levels[id] ?? 0) };
  }
  if (options.give?.staticDefence) {
    base.staticDefence =
      (base.levels.staticDefence ?? 0) * FACILITY_EFFECTS.staticDefence.pointsPerLevel;
  }
  let { baseInventory } = game;
  for (const [item, quantity] of Object.entries(options.supply ?? {})) {
    baseInventory = addItem(baseInventory, item as ItemId, quantity, game.turnsElapsed);
  }
  return { ...game, base, baseInventory };
}

export const DEFAULT_MAX_TURNS = 70 * TURNS_PER_DAY;

/**
 * The games of a run of `seed` played by `bot`, one after each turn, from the
 * first recruit group and the first starting package offered (or
 * `options.package`), until everyone is lost or `options.maxTurns`.
 */
export function* playTurns(
  seed: string,
  bot: Bot,
  options: RunOptions = {},
): Generator<GameState, void, undefined> {
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  let game = startOf(seed, options);
  while (!isGameOver(game) && game.turnsElapsed < maxTurns) {
    const turn = bot.play(game);
    game = resolveTurn(turn.game, turn.orders, turn.tactics, turn.rests);
    yield game;
  }
}

/** Plays a whole run of `seed` with `bot` (see `playTurns`) and sums up how it went. */
export function playRun(seed: string, bot: Bot, options: RunOptions = {}): RunResult {
  let game = startOf(seed, options);
  const systems = newTally(game);
  const weeks: RunResult['weeks'] = [];
  const attacks: AttackRecord[] = [];
  const weekTurns = DAYS_PER_WEEK * TURNS_PER_DAY;

  for (const next of playTurns(seed, bot, options)) {
    tallyTurn(systems, game, next);
    game = next;
    for (const attack of game.baseAttacks) attacks.push({ ...attack, turn: game.turnsElapsed });
    if (game.turnsElapsed % weekTurns === 0) {
      weeks.push({
        survivors: game.humans.length,
        staticDefence: game.base.staticDefence,
        staticDefenceMax: staticDefenceMax(game),
        facilities: game.base.facilities.length,
      });
    }
  }
  const lost = game.humans.length === 0;
  return {
    seed: game.seed,
    bot: bot.name,
    lost,
    won: hasWon(game),
    turns: game.turnsElapsed,
    day: Math.floor(game.turnsElapsed / TURNS_PER_DAY) + 1,
    cause: lost ? (game.fallen.at(-1)?.cause ?? null) : null,
    causes: game.fallen.map((f) => f.cause),
    weeks,
    attacks,
    systems,
  };
}

/** Plays a whole run of `seed` in a style, and counts how often each of the bot's steps fired. */
export function playStyle(seed: string, cfg: BotConfig, options: RunOptions = {}): RunResult {
  const uses: Partial<Record<BotFeature, number>> = {};
  const bot = makeBot({ ...cfg, onUse: (f) => (uses[f] = (uses[f] ?? 0) + 1) });
  return { ...playRun(seed, bot, options), uses };
}
