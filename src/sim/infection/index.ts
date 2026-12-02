export { biteChance, incubationTurns, rollBite, timeLeftText, type Wound } from './bite';
export { advanceInfections, EXILED_CAUSE } from './advance';
export {
  amputate,
  amputationPlan,
  antibioticsBlock,
  applyAntibiotics,
  applyCure,
  canAmputate,
  canPutDown,
  cleanApplies,
  cleanChance,
  cureBlock,
  medicSkill,
  putDown,
  putDownGrief,
  PUT_DOWN_CAUSE,
  tryCleanWound,
  type AmputationKind,
  type AmputationPlan,
} from './treat';
export {
  infectionClock,
  infectionProgress,
  infectionStage,
  isInfected,
  isSuppressed,
  isTooSick,
  tooSickReason,
  stageForElapsed,
  type InfectionClock,
  type InfectionStage,
} from './clock';
