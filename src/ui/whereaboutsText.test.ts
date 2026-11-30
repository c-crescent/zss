import { newGame, type Location, type Mission, type Whereabouts } from '@/sim';
import { whereaboutsText } from './whereaboutsText';

const game = newGame('WHEREABOUTS-TEXT');
const firstLocation = game.locations[0];
if (!firstLocation) throw new Error('no locations');
const location: Location = { ...firstLocation, name: 'Riverside Pharmacy' };

const mission = (extra: Partial<Mission> = {}): Mission => ({
  id: 'm1',
  kind: 'scout',
  locationId: location.id,
  humanIds: ['h1'],
  startedAtTurn: 0,
  ...extra,
});

const onMission = (
  m: Mission,
  phase: 'outbound' | 'onSite' | 'return',
  turnsLeftInPhase: number | null,
  turnsLeft: number | null,
): Whereabouts => ({ type: 'mission', mission: m, location, phase, turnsLeftInPhase, turnsLeft });

/** The text for somewhere away from the base, where the base's name doesn't matter. */
const text = (where: Whereabouts) => whereaboutsText(where, 'Base');

describe('whereaboutsText', () => {
  it('says when a survivor is at the base', () => {
    expect(whereaboutsText({ type: 'base' }, 'Fort Hope')).toEqual({ title: 'At Fort Hope' });
  });

  it('names the mission and place for someone assigned this turn', () => {
    expect(
      text({
        type: 'assigned',
        order: { kind: 'visit', locationId: location.id, humanIds: ['h1'] },
        location,
      }),
    ).toEqual({ title: 'Visit: Riverside Pharmacy', detail: 'Leaves at end of turn' });
  });

  it('says travelling or driving on the way there, with time in hours', () => {
    expect(text(onMission(mission(), 'outbound', 2, 5))).toEqual({
      title: 'Travelling to Riverside Pharmacy',
      detail: 'Arrives in 12 hours',
    });
    expect(text(onMission(mission({ outboundByVehicle: true }), 'outbound', 4, 9))).toEqual({
      title: 'Driving to Riverside Pharmacy',
      detail: 'Arrives in 1 day',
    });
  });

  it('shows time left while scouting', () => {
    expect(text(onMission(mission(), 'onSite', 1, 3))).toEqual({
      title: 'Scouting Riverside Pharmacy',
      detail: '6 hours left',
    });
  });

  it('shows a visit, and a horde fight during one', () => {
    const visit = mission({ kind: 'visit' });
    expect(text(onMission(visit, 'onSite', null, null))).toEqual({
      title: 'Visiting Riverside Pharmacy',
    });
    expect(text(onMission({ ...visit, encounter: { threat: 50 } }, 'onSite', null, null))).toEqual({
      title: 'Fighting at Riverside Pharmacy',
      detail: 'The horde is alerted!',
    });
  });

  it('says returning or driving back, with time until home', () => {
    expect(text(onMission(mission(), 'return', 1, 1))).toEqual({
      title: 'Returning from Riverside Pharmacy',
      detail: 'Back in 6 hours',
    });
    expect(text(onMission(mission({ returnByVehicle: true }), 'return', 5, 5))).toEqual({
      title: 'Driving back from Riverside Pharmacy',
      detail: 'Back in 1 day 6 hours',
    });
  });
});
