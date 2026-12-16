import type { StartingPackageId } from '@/content';
import { newGame } from '../newGame';
import { startingPackageOffer } from '../base';
import type { BaseAttack } from '../events';
import { isGameOver } from '../gameOver';
import { hasWon } from '../story';
import { resolveTurn } from '../turn';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import { staticDefenceMax } from '../base';
import type { GameState } from '../state';
import type { Bot } from './bot';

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
}

export interface RunOptions {
  /** Stop after this many turns (default: 70 days). */
  maxTurns?: number;
  /** The starting package to take (default: the first one offered for the seed). */
  package?: StartingPackageId;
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
  const pkg = options.package ?? startingPackageOffer(seed)[0];
  let game = newGame(seed, undefined, pkg);
  while (!isGameOver(game) && game.turnsElapsed < maxTurns) {
    const turn = bot.play(game);
    game = resolveTurn(turn.game, turn.orders, turn.tactics, turn.rests);
    yield game;
  }
}

/** Plays a whole run of `seed` with `bot` (see `playTurns`) and sums up how it went. */
export function playRun(seed: string, bot: Bot, options: RunOptions = {}): RunResult {
  let game: GameState | null = null;
  const weeks: RunResult['weeks'] = [];
  const attacks: AttackRecord[] = [];
  const weekTurns = DAYS_PER_WEEK * TURNS_PER_DAY;

  for (game of playTurns(seed, bot, options)) {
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
  // No turns played (maxTurns 0): the run ends where it began.
  game ??= newGame(seed, undefined, options.package ?? startingPackageOffer(seed)[0]);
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
  };
}
