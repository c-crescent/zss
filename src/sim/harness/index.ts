/** The balance harness: plays whole runs with a bot and reports where they end. See docs/balance.md. */
export { BALANCED, balancedBot } from './balanced';
export { makeBot, type BotConfig } from './core';
export { BOT_FEATURES, type BotFeature, type FeatureSwitches } from './features';
export { CONSERVATIVE, conservativeBot } from './conservative';
export { RISKY, riskyBot } from './risky';
export { TRADER, traderBot } from './trader';
export { RECRUITER, recruiterBot } from './recruiter';
export { STYLES, STYLE_IDS, type StyleId } from './styles';
export type { SystemTally } from './telemetry';
export type { Bot, BotTurn } from './bot';
export { CHECK_DAYS, TARGETS, formatSummary, summarize, type BatchSummary } from './report';
export {
  DEFAULT_MAX_TURNS,
  playRun,
  playStyle,
  playTurns,
  startOf,
  type RunOptions,
  type RunResult,
} from './run';
export { findSampleGame, missingSampleFeatures, SAMPLE_FEATURES } from './sample';
export type { AttackRecord } from './run';
