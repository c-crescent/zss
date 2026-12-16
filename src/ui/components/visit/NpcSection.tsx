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
    body = <p className="text-muted">{first} won’t join the group.</p>;
  } else if (attitude === 'friendly') {
    const blocked = canRecruitNpc(game, locationId, 'friendly');
    body = (
      <>
        <p>{first} offers to join your group.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <Tip content={blocked ?? `${first} travels home with the group.`}>
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={blocked !== null}
                onClick={() => answer(locationId, true)}
                className="btn"
              >
                Welcome {first}
              </button>
            </span>
          </Tip>
          <button
            type="button"
            disabled={blocked !== null}
            onClick={() => answer(locationId, false)}
            className="btn btn-line"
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
        <p>{first} keeps their distance, but might join if asked. You get one try.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <Tip content={blocked ?? <ChanceTip chance={chance} />}>
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={blocked !== null}
                onClick={() => persuade(locationId)}
                className="btn"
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
        <p>
          {first} (level {human.stats.level}) wants nothing to do with you, and won’t let you take
          anything or leave. Scare them off and they go; a higher level makes that harder, and if it
          goes wrong they attack. Or attack them first. Beat them and they drop everything they
          carry.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <Tip content={blocked ?? <ChanceTip chance={chance} />}>
            <span tabIndex={0} className="inline-flex">
              <button
                type="button"
                disabled={blocked !== null}
                onClick={() => intimidate(locationId)}
                className="btn"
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
                className="btn btn-red"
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
    <section
      aria-label="Survivor here"
      className={`mb-6 border-3 bg-panel px-4 py-3 ${attitude === 'hostile' ? 'border-blood' : 'border-accent'}`}
    >
      <h3 className="text-2xl">{fullName(human)}</h3>
      <p className="text-muted">
        {human.info.age}, {GENDERS[human.info.gender].name.toLowerCase()},{' '}
        <OccupationTag occupation={human.info.occupation} />, <NpcAttitudeTag attitude={attitude} />
      </p>
      <div className="my-2">
        <TraitTags traits={human.traits} />
      </div>
      {body}
    </section>
  );
}
