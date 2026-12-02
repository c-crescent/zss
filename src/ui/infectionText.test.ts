import { newGame, type Human, type Infection } from '@/sim';
import { infectionSummary } from './infectionText';

const base = newGame('INFECT-TEXT').humans[0] as Human;
const sick = (over: Partial<Infection> = {}): Human => ({
  ...base,
  infection: {
    bittenAtTurn: 0,
    incubation: 12,
    site: 'leg',
    cutAttempted: false,
    cleanAttempted: false,
    suppressedFor: 0,
    suppressedTotal: 0,
    ...over,
  },
});

describe('infectionSummary', () => {
  it('is null for a healthy survivor', () => {
    expect(infectionSummary(base, 5)).toBeNull();
  });

  it('names the stage, the time left and the site', () => {
    const s = infectionSummary(sick(), 5); // 5 of 12: Feverish, 7 turns = 1 day 18 hours
    expect(s).toMatchObject({
      stage: 'feverish',
      stageLabel: 'Feverish',
      paused: false,
      site: 'Bitten on the leg',
      timeLeft: 'about 1 day 18 hours left',
      label: 'Infection: Feverish, about 1 day 18 hours left',
    });
    expect(s?.progress).toBeCloseTo(5 / 12);
    expect(s?.working).toBe(
      '5 of 12 turns elapsed (42%), Feverish; 7 turns, 1 day 18 hours left; paused 0 of 24',
    );
  });

  it('says paused, and shows the paused turns', () => {
    const s = infectionSummary(sick({ suppressedFor: 3, suppressedTotal: 5 }), 10); // elapsed 5
    expect(s?.paused).toBe(true);
    expect(s?.label).toMatch(/^Infection: Feverish, paused,/);
    expect(s?.working).toMatch(/paused 5 of 24$/);
  });

  it('says it is the last turn once nothing is left', () => {
    expect(infectionSummary(sick(), 12)?.timeLeft).toBe('turns when this turn ends');
    expect(infectionSummary(sick({ site: 'body' }), 3)?.site).toBe('Bitten in the side');
  });
});
