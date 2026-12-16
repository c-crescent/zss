import { COMBAT_RULES } from '@/content';
import {
  chanceBelow,
  fightScore,
  fleeTarget,
  isNight,
  mightDie,
  partyTooHeavy,
  encounterFoe,
  partyFightScore,
  teamwork,
  type ActiveVisit,
  type Tactic,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { Tip } from '../Tip';
import { whole } from '../../format';

const TACTICS: { id: Tactic; label: string }[] = [
  { id: 'fight', label: 'Fight' },
  { id: 'flee', label: 'Flee' },
];

/**
 * The alerted horde: its threat, the group's odds, who might not
 * live through it, and fight-or-flee for this turn.
 */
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
  const inDanger = mightDie(visit.party, turn, encounter.threat, foe);

  return (
    <section
      aria-label={hostile ? 'Hostile survivor' : 'Horde'}
      className="mb-6"
      data-testid="encounter"
    >
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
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
            <p className="text-muted underline decoration-dotted underline-offset-3">
              Group fight score
            </p>
            <p className="font-display text-6xl leading-none" data-testid="fight-score">
              {whole(fight.result)}
            </p>
          </div>
        </Tip>
        <span aria-hidden className="pb-1.5 font-display text-2xl text-muted">
          against
        </span>
        <div className="text-right">
          <p className="text-muted">{hostile ? `${attacker}’s threat` : 'Horde threat'}</p>
          <p className="font-display text-6xl leading-none text-danger" data-testid="threat">
            {encounter.threat}
          </p>
        </div>
      </div>
      <div aria-hidden className="shove my-3 h-5.5 border-3 border-accent">
        <span
          className="block h-full bg-accent"
          style={{
            width: `${(fight.result / Math.max(1, fight.result + encounter.threat)) * 100}%`,
          }}
        />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <HordeTraitChips traits={foe.traits} />
        {isNight(turn) && (
          <p className="text-muted" data-testid="night-note">
            Dark: fighting is {Math.round((1 - COMBAT_RULES.night.fightMultiplier) * 100)}% weaker,
            and fleeing {COMBAT_RULES.night.fleeBonus}% likelier.
          </p>
        )}
      </div>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">This turn (happens when you end the turn)</legend>
        {TACTICS.map((t) => {
          // Someone carrying too much can't run: fleeing is off until they drop something.
          const off = t.id === 'flee' ? tooHeavy : null;
          const picked = tactic === t.id && !off;
          return (
            <label
              key={t.id}
              className={`block border-3 px-4 pt-2 pb-3.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-warn ${
                picked
                  ? 'border-accent bg-accent text-accent-ink'
                  : off
                    ? 'border-hair text-faint'
                    : 'border-line bg-panel hover:border-accent'
              } ${off ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <input
                type="radio"
                name={`tactic-${visit.mission.id}`}
                checked={picked}
                disabled={off !== null}
                onChange={() => setTactic(visit.mission.id, t.id)}
                className="sr-only"
              />
              <span className="block font-display text-3xl">{t.label}</span>
              {t.id === 'fight' ? (
                <>
                  <span className="block text-lg font-extrabold">
                    {left > 0
                      ? `Threat drops to ${left}`
                      : hostile
                        ? `${attacker} is beaten`
                        : 'Wipes them out'}
                  </span>
                  <span className="block text-sm">
                    {left > 0
                      ? `The ${left} left lands as damage${visit.party.length > 1 ? ', split between the group' : ''}. Each can dodge it, and Endurance soaks some up.`
                      : hostile
                        ? 'They drop everything they carry.'
                        : 'Nothing is left to hit back.'}
                  </span>
                </>
              ) : (
                <>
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
                    <span className="block text-lg font-extrabold">
                      <span data-testid="flee-chance">{chanceBelow(flee.result)}%</span> to get away
                    </span>
                  </Tip>
                  <span className={`block text-sm ${off ? 'text-warn' : ''}`}>
                    {off ??
                      'Escape and head home. If it fails, the group has to fight this turn anyway.'}
                  </span>
                </>
              )}
            </label>
          );
        })}
      </fieldset>
      {inDanger.length > 0 && (
        <p className="mt-3 bg-blood-dim px-3.5 py-2.5">
          <span className="font-extrabold">
            {inDanger.map((h) => h.info.firstName).join(', ')} could die here.
          </span>{' '}
          {inDanger
            .map((h) => `${h.info.firstName} has ${whole(h.stats.health)} health`)
            .join(', ')}
          .
        </p>
      )}
    </section>
  );
}
