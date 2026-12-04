import { GENDERS, NPC_RULES } from '@/content';
import {
  canRecruitNpc,
  fullName,
  intimidateChance,
  persuadeChance,
  type ActiveVisit,
  type Worked,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { NpcAttitudeTag } from '../NpcAttitudeTag';
import { OccupationTag } from '../survivors/OccupationTag';
import { TraitTags } from '../survivors/TraitTags';
import { Tip } from '../Tip';
import { whole } from '../../format';

/** A chance's working, for its tooltip. */
function ChanceTip({ chance }: { chance: Worked }) {
  return (
    <div className="space-y-0.5 tabular-nums">
      <p>= {chance.formula}</p>
      <p>
        = {chance.working} = {whole(chance.result)}%
      </p>
    </div>
  );
}

const PRIMARY =
  'rounded bg-accent px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40';

/**
 * Another survivor met on a visit. A friendly one offers to join the group;
 * a neutral one can be asked once (a roll against the group's best Charm);
 * a hostile one can be scared off (a roll against the best Intimidate).
 */
export function NpcSection({ visit }: { visit: ActiveVisit }) {
  const game = useGameStore((s) => s.game);
  const answer = useGameStore((s) => s.answerNpcOffer);
  const persuade = useGameStore((s) => s.persuadeNpc);
  const intimidate = useGameStore((s) => s.intimidateNpc);
  const attack = useGameStore((s) => s.attackNpc);
  const npc = visit.location.hidden.npc;
  if (!npc) return null;

  const { human, attitude } = npc;
  const first = human.info.firstName;
  const locationId = visit.location.id;

  let body;
  if (npc.declined) {
    body = <p className="text-sm text-faint">{first} won’t join the group.</p>;
  } else if (attitude === 'friendly') {
    const blocked = canRecruitNpc(game, locationId, 'friendly');
    body = (
      <>
        <p className="text-sm">{first} offers to join your group.</p>
        <div className="mt-2 flex items-center gap-3">
          <Tip content={blocked ?? `${first} travels home with the group.`}>
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={blocked !== null}
                onClick={() => answer(locationId, true)}
                className={PRIMARY}
              >
                Welcome {first}
              </button>
            </span>
          </Tip>
          <button
            type="button"
            disabled={blocked !== null}
            onClick={() => answer(locationId, false)}
            className="px-3 py-1 text-sm text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            Turn down
          </button>
        </div>
      </>
    );
  } else if (attitude === 'neutral') {
    const blocked = canRecruitNpc(game, locationId, 'neutral');
    const chance = persuadeChance(visit.party);
    body = (
      <>
        <p className="text-sm">
          {first} keeps their distance, but might join if asked. You get one try.
        </p>
        <div className="mt-2 flex items-center gap-3">
          <Tip content={blocked ?? <ChanceTip chance={chance} />}>
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={blocked !== null}
                onClick={() => persuade(locationId)}
                className={PRIMARY}
              >
                Ask {first} to join ({whole(chance.result)}%)
              </button>
            </span>
          </Tip>
        </div>
      </>
    );
  } else {
    const blocked = canRecruitNpc(game, locationId, 'hostile');
    const chance = intimidateChance(visit.party, human);
    body = (
      <>
        <p className="text-sm">
          {first} (level {human.stats.level}) wants nothing to do with you. Scare them off and they
          leave; a higher level makes that harder. If it goes wrong they attack, and if you beat
          them they drop everything they carry.
        </p>
        <div className="mt-2 flex items-center gap-3">
          <Tip content={blocked ?? <ChanceTip chance={chance} />}>
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={blocked !== null}
                onClick={() => intimidate(locationId)}
                className={PRIMARY}
              >
                Scare {first} off ({whole(chance.result)}%)
              </button>
            </span>
          </Tip>
          <Tip
            content={
              blocked ??
              `Skip the scare and fight ${first} now. Everyone in the group takes +${NPC_RULES.attackStress} stress and +${NPC_RULES.attackTrauma} trauma. Beat them and they drop everything they carry.`
            }
          >
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={blocked !== null}
                onClick={() => attack(locationId)}
                className="rounded border border-blood px-3 py-1 text-sm font-medium text-danger hover:bg-blood/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Attack {first}
              </button>
            </span>
          </Tip>
        </div>
      </>
    );
  }

  return (
    <section aria-label="Survivor here" className="rounded-lg border border-line p-3">
      <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">Survivor here</h3>
      <p className="text-sm">
        <span className="font-medium">{fullName(human)}</span>{' '}
        <span className="text-muted">
          · {human.info.age} · {GENDERS[human.info.gender].name} ·{' '}
          <OccupationTag occupation={human.info.occupation} /> ·{' '}
        </span>
        <NpcAttitudeTag attitude={attitude} />
      </p>
      <TraitTags traits={human.traits} />
      <div className="mt-1">{body}</div>
    </section>
  );
}
