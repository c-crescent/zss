/** The balance harness: plays whole runs with a bot and reports where they end. See docs/balance.md. */
export { balancedBot } from './balanced';
export { conservativeBot } from './conservative';
export { riskyBot } from './risky';
export type { Bot, BotTurn } from './bot';
export { CHECK_DAYS, TARGETS, formatSummary, summarize, type BatchSummary } from './report';
export { DEFAULT_MAX_TURNS, playRun, type RunOptions, type RunResult } from './run';
export type { AttackRecord } from './run';
