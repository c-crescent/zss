import { COMBAT_RULES } from '@/content';
import {
  chanceBelow,
  fightScore,
  fleeTarget,
  isNight,
  partyTooHeavy,
  encounterFoe,
  fullName,
  partyFightScore,
  teamwork,
  type ActiveVisit,
  type Tactic,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { Tip } from '../Tip';
import { whole } from '../../format';

const TACTICS: { id: Tactic; label: string; help: string }[] = [
  {
    id: 'fight',
    label: 'Fight',
    help: 'Wear the enemy down with your group’s fight score. Whatever threat is left hits you.',
  },
  {
    id: 'flee',
    label: 'Flee',
    help: 'Try to escape and head home. If it fails, the group has to fight this turn anyway.',
  },
];

/** The alerted horde: its threat, the group's odds, and fight-or-flee for this turn. */
export function EncounterSection({ visit }: { visit: ActiveVisit }) {
  const tactics = useGameStore((s) => s.tactics);
  const setTactic = useGameStore((s) => s.setTactic);
  const game = useGameStore((s) => s.game);
  const turn = game.turnsElapsed;
  const { encounter } = visit.mission;
  if (!encounter) return null;

  const tactic = tactics[visit.mission.id] ?? 'fight';
  const foe = encounterFoe(game, visit.location, encounter);
  const hostile = encounter.hostile === true;
  const attacker = visit.location.hidden.npc?.human.info.firstName ?? 'The survivor';
  const fight = partyFightScore(visit.party, turn, foe);
  const flee = fleeTarget(visit.party, turn, foe);
  const tooHeavy = partyTooHeavy(visit.party);
  const left = Math.max(0, encounter.threat - fight.result);

  return (
    <section
      aria-label={hostile ? 'Hostile survivor' : 'Horde'}
      className="rounded-lg border border-blood bg-blood/20 p-3"
      data-testid="encounter"
    >
      <h3 className="font-semibold text-danger">
        {hostile
          ? `${attacker} is attacking! Looting has stopped.`
          : 'The horde is alerted! Looting has stopped.'}
      </h3>
      <HordeTraitChips traits={foe.traits} />
      {isNight(turn) && (
        <p className="mt-1 text-xs text-muted" data-testid="night-note">
          Dark: fighting is {Math.round((1 - COMBAT_RULES.night.fightMultiplier) * 100)}% weaker,
          and fleeing {COMBAT_RULES.night.fleeBonus}% likelier.
        </p>
      )}
      <dl className="mt-2 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted">
            {hostile ? `${attacker}’s threat` : 'Horde threat'}
          </dt>
          <dd className="text-lg font-semibold text-danger tabular-nums" data-testid="threat">
            {encounter.threat}
          </dd>
        </div>
        <Tip
          content={
            <ul className="space-y-0.5 tabular-nums">
              {visit.party.map((h) => {
                const s = fightScore(h, turn, foe);
                return (
                  <li key={h.id}>
                    {h.info.firstName}: {s.formula} = {s.working} = {whole(s.result)}
                  </li>
                );
              })}
              <li className="text-success">Teamwork: +{teamwork(visit.party).result}</li>
            </ul>
          }
        >
          <div tabIndex={0} className="cursor-help">
            <dt className="text-xs text-muted underline decoration-dotted">Group fight score</dt>
            <dd className="text-lg font-semibold tabular-nums" data-testid="fight-score">
              {whole(fight.result)}
            </dd>
          </div>
        </Tip>
        <Tip
          content={
            <div className="space-y-0.5 tabular-nums">
              <p className="text-muted">Escape if a d100 rolls under</p>
              <p>= {flee.formula}</p>
              <p>
                = {flee.working} = {whole(flee.result)}
              </p>
            </div>
          }
        >
          <div tabIndex={0} className="cursor-help">
            <dt className="text-xs text-muted underline decoration-dotted">Chance to flee</dt>
            <dd className="text-lg font-semibold tabular-nums" data-testid="flee-chance">
              {chanceBelow(flee.result)}%
            </dd>
          </div>
        </Tip>
      </dl>

      <fieldset className="mt-3">
        <legend className="text-xs tracking-wide text-muted uppercase">
          This turn (happens when you end the turn)
        </legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {TACTICS.map((t) => {
            // Someone carrying too much can't run: fleeing is off until they drop something.
            const off = t.id === 'flee' ? tooHeavy : null;
            return (
              <label
                key={t.id}
                title={off ?? undefined}
                className={`flex gap-2 rounded border p-2 text-sm ${tactic === t.id && !off ? 'border-accent bg-accent/10' : 'border-line'} ${off ? 'text-faint' : 'cursor-pointer'}`}
              >
                <input
                  type="radio"
                  name={`tactic-${visit.mission.id}`}
                  checked={tactic === t.id && !off}
                  disabled={off !== null}
                  onChange={() => setTactic(visit.mission.id, t.id)}
                  className="mt-1 accent-accent"
                />
                <span>
                  <span className="font-medium">{t.label}</span>
                  <span className={`block text-xs ${off ? 'text-warn' : 'text-muted'}`}>
                    {off ?? t.help}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted">
          If you fight, {hostile ? attacker : 'the horde'} drops to {left} threat
          {left === 0
            ? hostile
              ? ` and is beaten: they drop everything they carry.`
              : ' and is wiped out.'
            : `, and the ${left} is dealt as damage split between ${visit.party
                .map((h) => fullName(h))
                .join(', ')}: each can dodge it, and Endurance soaks some up.`}
        </p>
      </fieldset>
    </section>
  );
}
