import { ATTRIBUTE_IDS, ATTRIBUTES, GENDERS, SKILL_IDS, SKILLS } from '@/content';
import { fullName, skillValue, statMax, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { PopupPanel } from '../PopupPanel';
import { OccupationTag } from '../survivors/OccupationTag';
import { TraitTags } from '../survivors/TraitTags';
import { ItemNameList } from '../items/ItemNameList';
import { StoryDialog } from '../StoryDialog';
import { PackageChoice } from './PackageChoice';

/**
 * Starting a run: the opening story, then pick one of three candidates, three times, then one of
 * three starting packages for the base. Can't be closed until it's done;
 * the run starts with the package.
 */
export function RecruitPanel() {
  const recruit = useGameStore((s) => s.recruit);
  const recruitSurvivor = useGameStore((s) => s.recruitSurvivor);
  const dismissIntroStory = useGameStore((s) => s.dismissIntroStory);
  if (!recruit) return null;
  if (!recruit.storyRead) return <StoryDialog story="intro" onContinue={dismissIntroStory} />;

  const roundIndex = recruit.picked.length;
  const round = recruit.rounds[roundIndex] ?? [];
  const total = recruit.rounds.length;
  const choosingPackage = roundIndex >= total;

  return (
    <PopupPanel
      open
      onOpenChange={() => {}}
      closable={false}
      title={choosingPackage ? 'Choose your supplies' : 'Recruit your survivors'}
      subtitle={
        <span className="flex flex-wrap gap-x-4">
          <span>
            {choosingPackage
              ? `Pick ${total + 1} of ${total + 1}: choose one package for your base.`
              : `Pick ${roundIndex + 1} of ${total + 1}: choose one survivor to join your group.`}
          </span>
          <span>
            Seed <code className="font-mono text-ink">{recruit.seed}</code>
          </span>
        </span>
      }
      footer={
        recruit.picked.length > 0 && (
          <span className="mr-auto text-sm text-muted" data-testid="recruited">
            So far: {recruit.picked.map(fullName).join(', ')}
          </span>
        )
      }
    >
      {choosingPackage ? (
        <PackageChoice seed={recruit.seed} picked={recruit.picked} packages={recruit.packages} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-3" aria-label="Candidates">
          {round.map((h) => (
            <CandidateCard key={h.id} human={h} onPick={() => recruitSurvivor(h.id)} />
          ))}
        </ul>
      )}
    </PopupPanel>
  );
}

/** A candidate: who they are, their attributes, best skills and what they'd bring. */
function CandidateCard({ human, onPick }: { human: Human; onPick: () => void }) {
  const { info, attributes } = human;
  const topSkills = [...SKILL_IDS]
    .sort(
      (a, b) =>
        skillValue(human, b) - skillValue(human, a) || SKILLS[a].name.localeCompare(SKILLS[b].name),
    )
    .slice(0, 4);

  return (
    <li
      aria-label={fullName(human)}
      className="flex flex-col rounded-lg border border-line bg-raised/40 p-3"
    >
      <h3 className="font-semibold">{fullName(human)}</h3>
      <p className="text-sm text-muted">
        {info.age} · {GENDERS[info.gender].name} · <OccupationTag occupation={info.occupation} />
      </p>
      <div className="mt-1">
        <TraitTags traits={human.traits} />
      </div>

      <ul className="mt-2 grid grid-cols-6 gap-1 text-center" aria-label="Attributes">
        {ATTRIBUTE_IDS.map((id) => (
          <li key={id} className="rounded bg-raised py-0.5" title={ATTRIBUTES[id].name}>
            <div className="text-[10px] text-muted">{ATTRIBUTES[id].short}</div>
            <div className="text-sm font-semibold tabular-nums">{attributes[id]}</div>
          </li>
        ))}
      </ul>

      <p className="mt-2 text-xs text-muted">
        Health <span className="text-ink tabular-nums">{statMax(human, 'health')}</span> · Stamina{' '}
        <span className="text-ink tabular-nums">{statMax(human, 'stamina')}</span>
      </p>

      <h4 className="mt-2 text-xs tracking-wide text-muted uppercase">Best skills</h4>
      <ul className="text-sm" aria-label="Best skills">
        {topSkills.map((s) => (
          <li key={s} className="flex justify-between">
            <span className="text-muted">{SKILLS[s].name}</span>
            <span className="tabular-nums">{skillValue(human, s)}</span>
          </li>
        ))}
      </ul>

      {human.inventory.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Carries:{' '}
          <span className="text-ink">
            <ItemNameList stacks={human.inventory} />
          </span>
        </p>
      )}

      {/* `mt-auto` pushes the button to the card's bottom; `pt-3` keeps a gap above it when the card is full. */}
      <div className="mt-auto pt-3">
        <button
          type="button"
          onClick={onPick}
          className="w-full rounded bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90"
        >
          Recruit {info.firstName}
        </button>
      </div>
    </li>
  );
}
