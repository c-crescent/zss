import { produce } from 'immer';
import { FACILITY_EFFECTS, RELATIONSHIP_RULES } from '@/content';
import { gameOverBlock } from '../gameOver';
import {
  ensureEquipped,
  fullName,
  generateHuman,
  startingBond,
  traitMod,
  type Human,
} from '../humans';
import { addLog } from '../log';
import { createRng, type Rng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';
import { getClock } from '../time';
import { facilityLevel } from './building';
import { hasElectricity } from './generator';

/**
 * The radio tower: a Watchtower at level 2 (FACILITY_EFFECTS.watchtower;
 * the upgrade needs a Generator), working only while the base has power.
 * Each turn it's working, with no survivor already waiting, room at the
 * base and no horde attack or raid hitting it that turn, there's `recruitChance` that a friendly survivor answers its call
 * (the `radio/turn<n>` stream rolls the chance and, on a hit, the
 * survivor). They wait at the base (GameState.radioRecruit) until the
 * player takes them in (`acceptRadioRecruit`) or turns them away
 * (`declineRadioRecruit`). Joining rolls relationships both ways, like any
 * recruit (a story event can also bring someone to the gate, see bringToGate), then adds `relationshipBonus` both ways with everyone at the
 * base at that moment.
 */

const RULES = FACILITY_EFFECTS.watchtower;

/** Whether the radio tower is working: a level 2 Watchtower with the power on. */
export function radioWorking(state: Pick<GameState, 'base' | 'weather' | 'turnsElapsed'>): boolean {
  return facilityLevel(state, 'watchtower') >= RULES.radioLevel && hasElectricity(state);
}

const hasRoom = (state: Pick<GameState, 'humans' | 'base'>) =>
  state.humans.length < state.base.survivorSlots;

/**
 * A new survivor of this week's level waits at the gate (mutates the draft;
 * nobody may be waiting already). Their id says what brought them:
 * `radio-<turn>` the radio tower, `story-<turn>` a story event.
 */
export function bringToGate(draft: GameState, from: 'radio' | 'story', rng: Rng): Human {
  const turn = draft.turnsElapsed;
  const taken = new Set([...draft.humans.map(fullName), ...draft.fallen.map((f) => f.name)]);
  const recruit = generateHuman(`${from}-${turn}`, rng, taken, turn, getClock(turn).week);
  draft.radioRecruit = recruit;
  return recruit;
}

/** Whether the survivor waiting at the gate answered the radio (or came in a story event). */
export const cameByRadio = (recruit: Pick<Human, 'id'>): boolean =>
  !recruit.id.startsWith('story-');

/**
 * Turn phase (before the Generator burns this turn's fuel): a working radio
 * tower may bring a friendly survivor to the base. Logged. Never on a turn
 * a horde attack or raid hits the base (`underAttack`: nobody comes then,
 * and no roll is made).
 */
export function radioCall(draft: GameState, underAttack: boolean): void {
  if (
    underAttack ||
    !radioWorking(draft) ||
    draft.radioRecruit ||
    !hasRoom(draft) ||
    draft.humans.length === 0
  ) {
    return;
  }
  const turn = draft.turnsElapsed;
  const rng = createRng(deriveSeed(draft.seed, `${STREAMS.radio}/turn${turn}`));
  // Radio Voice: the best at the base adds to the chance (points, not a share).
  const voice = Math.max(0, ...humansAtBase(draft).map((h) => traitMod(h, 'radioChance')));
  if (!rng.chance(RULES.recruitChance + voice / 100)) return;
  const recruit = bringToGate(draft, 'radio', rng);
  addLog(draft, {
    turn,
    tone: 'success',
    message: `Answering your radio call, ${fullName(recruit)} has turned up at ${draft.base.name}, asking to join.`,
  });
}

/** Why the survivor at the radio can't be taken in, or null if they can. */
export function canAcceptRadioRecruit(state: GameState): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  if (!state.radioRecruit) return 'Nobody is waiting at the base.';
  const slots = state.base.survivorSlots;
  if (!hasRoom(state)) return `The base has no room: ${slots}/${slots} survivors.`;
  return null;
}

/** Takes in the survivor who answered the radio (instant). */
export function acceptRadioRecruit(state: GameState): GameState {
  if (canAcceptRadioRecruit(state)) return state;
  return produce(state, (draft) => {
    const recruit = draft.radioRecruit;
    if (!recruit) return;
    const home = new Set(humansAtBase(draft).map((h) => h.id));

    // Relationships both ways with everyone, each direction from its own stream.
    const { min, max } = RELATIONSHIP_RULES.starting;
    const roll = (from: string, to: string) =>
      createRng(deriveSeed(draft.seed, `${STREAMS.relationships}/${from}/${to}`)).int(min, max);
    const raise = (from: Human, to: Human, bonus: number) => {
      const points = from.info.relationships[to.id] ?? 0;
      from.info.relationships[to.id] = Math.min(RELATIONSHIP_RULES.max, points + bonus);
    };
    recruit.info.relationships = {};
    for (const other of draft.humans) {
      recruit.info.relationships[other.id] = startingBond(roll(recruit.id, other.id), other);
      other.info.relationships[recruit.id] = startingBond(roll(other.id, recruit.id), recruit);
      // Everyone home to welcome them gets to know them a little.
      if (home.has(other.id)) {
        raise(recruit, other, RULES.relationshipBonus);
        raise(other, recruit, RULES.relationshipBonus);
      }
    }

    recruit.inventory = ensureEquipped(recruit.inventory);
    recruit.joinedAtTurn = draft.turnsElapsed;
    draft.humans.push(recruit);
    draft.radioRecruit = null;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${fullName(recruit)} joined the group at ${draft.base.name}.`,
    });
  });
}

/** Why the survivor at the radio can't be turned away, or null if they can. */
export function canDeclineRadioRecruit(state: GameState): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  return state.radioRecruit ? null : 'Nobody is waiting at the base.';
}

/** Turns away the survivor who answered the radio (instant); they leave. */
export function declineRadioRecruit(state: GameState): GameState {
  if (canDeclineRadioRecruit(state)) return state;
  return produce(state, (draft) => {
    const recruit = draft.radioRecruit;
    if (!recruit) return;
    draft.radioRecruit = null;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'info',
      message: `${fullName(recruit)} was turned away and left ${draft.base.name}.`,
    });
  });
}
