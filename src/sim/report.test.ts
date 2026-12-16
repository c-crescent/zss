import { newGame } from './newGame';
import { buildRunReport, runReportFileName, runReportJson } from './report';
import { SAVE_VERSION } from './save';
import { resolveTurn } from './turn';

describe('run report', () => {
  const game = (() => {
    let g = newGame('REPORT SEED/1');
    for (let i = 0; i < 6; i++) g = resolveTurn(g);
    return g;
  })();

  it('carries the seed, versions, clock and the whole state', () => {
    const r = buildRunReport(game, '2026-12-03T10:00:00.000Z', '0.2.0');
    expect(r).toMatchObject({
      format: 'zss-report',
      seed: 'REPORT SEED/1',
      saveVersion: SAVE_VERSION,
      upgradedFrom: null,
      turnsElapsed: 6,
      clock: 'Day 2, evening',
      exportedAt: '2026-12-03T10:00:00.000Z',
      gameVersion: '0.2.0',
    });
    expect(r.state).toBe(game);
  });

  it('reads the log as dated lines, oldest first', () => {
    const logged = {
      ...game,
      log: [
        { turn: 0, message: 'First.', tone: 'info' as const },
        { turn: 5, message: 'Ann was hurt.', tone: 'warn' as const },
      ],
    };
    expect(buildRunReport(logged, 'x', '0.2.0').log).toEqual([
      'Day 1 · morning [info] First.',
      'Day 2 · afternoon [warn] Ann was hurt.',
    ]);
  });

  it('reads the journal as dated lines, with any refusal', () => {
    const journaled = {
      ...game,
      journal: [
        { turn: 0, action: 'build', note: 'Starts building the Garden' },
        { turn: 5, action: 'upgrade', note: 'Upgrades the Kitchen', refused: 'Needs 3 Wood more.' },
      ],
    };
    expect(buildRunReport(journaled, 'x', '0.2.0').journal).toEqual([
      'Day 1 · morning  Starts building the Garden',
      'Day 2 · afternoon  Upgrades the Kitchen (refused: Needs 3 Wood more.)',
    ]);
  });

  it('is valid JSON that round-trips the seed and state', () => {
    const parsed = JSON.parse(runReportJson(game, 'x', '0.2.0'));
    expect(parsed.seed).toBe('REPORT SEED/1');
    expect(parsed.state.turnsElapsed).toBe(6);
  });

  it('makes a safe file name from the seed', () => {
    expect(runReportFileName(game)).toBe('zss-REPORT-SEED-1-day2.json');
    expect(runReportFileName({ seed: '///', turnsElapsed: 0 })).toBe('zss-run-day1.json');
  });

  it('says which save version an upgraded run came from', () => {
    expect(buildRunReport({ ...game, upgradedFrom: 89 }, 'x', '0.2.0').upgradedFrom).toBe(89);
  });
});
