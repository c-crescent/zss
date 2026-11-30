import {
  canAssign,
  canBuild,
  canDrop,
  canLeave,
  canLoot,
  canSendMission,
  canSpendSkillPoints,
  canTakeFromBase,
  cancelConstruction,
  GAME_OVER_REASON,
  isGameOver,
  newGame,
} from '.';
import type { FacilityId } from '@/content';

describe('game over', () => {
  const game = newGame('GAME-OVER');
  const dead = { ...game, humans: [] };
  const location = game.locations[0]?.id ?? '';
  const facility: FacilityId = 'diningArea';

  it('is over only once nobody is left alive', () => {
    expect(isGameOver(game)).toBe(false);
    expect(isGameOver(dead)).toBe(true);
  });

  it('refuses every action with the same reason', () => {
    expect(canSendMission(dead, location, 'scout')).toBe(GAME_OVER_REASON);
    expect(canAssign(dead, 'h1', location, 'scout')).toBe(GAME_OVER_REASON);
    expect(canBuild(dead, facility)).toBe(GAME_OVER_REASON);
    expect(canDrop(dead, 'h1', 0, 1)).toBe(GAME_OVER_REASON);
    expect(canTakeFromBase(dead, 0, 'h1', 1)).toBe(GAME_OVER_REASON);
    expect(canLoot(dead, location, 0, 'h1', 1)).toBe(GAME_OVER_REASON);
    expect(canLeave(dead, location)).toBe(GAME_OVER_REASON);
    expect(canSpendSkillPoints(dead, 'h1', {})).toBe(GAME_OVER_REASON);
  });

  it('keeps a construction from being cancelled', () => {
    const over = {
      ...dead,
      base: {
        ...dead.base,
        construction: [{ facility, toLevel: 1, builderId: null, workDone: 0, spent: { wood: 5 } }],
      },
    };
    expect(cancelConstruction(over, facility)).toBe(over);
  });
});
