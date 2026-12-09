import type { StartingPackageId } from '@/content';
import { newGame } from '../newGame';
import { startingPackageOffer } from '../base';
import type { BaseAttack } from '../events';
import { isGameOver } from '../gameOver';
import { resolveTurn } from '../turn';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import { staticDefenceMax } from '../base';
import type { Bot } from './bot';

/** An attack the harness recorded: what arrived, and what met it. */
export type AttackRecord = BaseAttack & { /** The turn it arrived. */ turn: number };

/** What one simulated run came to. */
export interface RunResult {
  seed: string;
  bot: string;
  /** True if everyone was lost before `maxTurns`. */
  lost: boolean;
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

/** Plays a whole run of `seed` with `bot`, from the first recruit group and the first starting package offered (or `options.package`). */
export function playRun(seed: string, bot: Bot, options: RunOptions = {}): RunResult {
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  const pkg = options.package ?? startingPackageOffer(seed)[0];
  let game = newGame(seed, undefined, pkg);
  const weeks: RunResult['weeks'] = [];
  const attacks: AttackRecord[] = [];
  const weekTurns = DAYS_PER_WEEK * TURNS_PER_DAY;

  while (!isGameOver(game) && game.turnsElapsed < maxTurns) {
    const turn = bot.play(game);
    game = resolveTurn(turn.game, turn.orders, turn.tactics, turn.rests);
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
  const lost = isGameOver(game);
  return {
    seed: game.seed,
    bot: bot.name,
    lost,
    turns: game.turnsElapsed,
    day: Math.floor(game.turnsElapsed / TURNS_PER_DAY) + 1,
    cause: lost ? (game.fallen.at(-1)?.cause ?? null) : null,
    causes: game.fallen.map((f) => f.cause),
    weeks,
    attacks,
  };
}
