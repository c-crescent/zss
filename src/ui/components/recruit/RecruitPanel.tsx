import { ATTRIBUTE_IDS, ATTRIBUTES, GENDERS, SKILL_IDS, SKILLS, WIN_DAY } from '@/content';
import { equippedWeapon, fullName, skillValue, statMax, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { GateScene } from '../../art/scenes';
import { GuideButton } from '../guide/GuideButton';
import { PopupPanel } from '../PopupPanel';
import { OccupationTag } from '../survivors/OccupationTag';
import { TraitTags } from '../survivors/TraitTags';
import { ItemNameList } from '../items/ItemNameList';
import { StoryDialog } from '../StoryDialog';
import { ChoiceCard } from './ChoiceCard';
import { PackageChoice } from './PackageChoice';
import { Tip } from '../Tip';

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
      variant="wide"
      art={<GateScene />}
      title={choosingPackage ? 'Choose your supplies' : 'Recruit your survivors'}
      subtitle={
        choosingPackage
          ? 'Choose one package for your base.'
          : 'Choose one survivor to join your group.'
      }
      lead={
        <>
          To win, keep someone alive until <b className="text-ink">day {WIN_DAY}</b>.
        </>
      }
      facts={[
        {
          label: `Pick ${roundIndex + 1} of ${total + 1}`,
          value: (
            <span aria-hidden className="flex gap-1">
              {Array.from({ length: total + 1 }, (_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-7 max-sm:w-4 ${i < roundIndex ? 'bg-accent' : i === roundIndex ? 'bg-blood' : 'bg-emblem'}`}
                />
              ))}
            </span>
          ),
        },
      ]}
      footer={
        <>
          <p data-testid="recruited">
            {recruit.picked.length > 0
              ? `So far: ${recruit.picked.map(fullName).join(', ')}`
              : 'Nobody has joined yet.'}
          </p>
          <span className="text-sm text-muted">
            Seed <code className="font-mono text-ink">{recruit.seed}</code>
          </span>
          <GuideButton inSheet />
        </>
      }
    >
      {choosingPackage ? (
        <PackageChoice seed={recruit.seed} picked={recruit.picked} packages={recruit.packages} />
      ) : (
        <ul className="grid min-h-full gap-3.5 md:grid-cols-3" aria-label="Candidates">
          {round.map((h, i) => (
            <CandidateCard key={h.id} index={i} human={h} onPick={() => recruitSurvivor(h.id)} />
          ))}
        </ul>
      )}
    </PopupPanel>
  );
}

/** A candidate: who they are, their attributes, best skills and what they'd bring. */
function CandidateCard({
  index,
  human,
  onPick,
}: {
  index: number;
  human: Human;
  onPick: () => void;
}) {
  const { info, attributes } = human;
  const topSkills = [...SKILL_IDS]
    .sort(
      (a, b) =>
        skillValue(human, b) - skillValue(human, a) || SKILLS[a].name.localeCompare(SKILLS[b].name),
    )
    .slice(0, 4);

  return (
    <ChoiceCard
      index={index}
      name={fullName(human)}
      detail={
        <>
          {info.age}, {GENDERS[info.gender].name.toLowerCase()},{' '}
          <OccupationTag occupation={info.occupation} />
        </>
      }
      weapon={equippedWeapon(human)?.item ?? null}
      action={`Recruit ${info.firstName}`}
      onPick={onPick}
    >
      <TraitTags traits={human.traits} />
      <ul
        className="grid grid-cols-6 border-2 border-accent text-center short:grid-cols-3"
        aria-label="Attributes"
      >
        {ATTRIBUTE_IDS.map((id) => (
          <Tip key={id} content={`${ATTRIBUTES[id].name}. ${ATTRIBUTES[id].description}`}>
            <li className="cursor-help border-l-2 border-accent py-0.5 first:border-l-0">
              <div className="text-xs font-bold text-muted">{ATTRIBUTES[id].short}</div>
              <div className="font-display text-xl leading-tight">{attributes[id]}</div>
            </li>
          </Tip>
        ))}
      </ul>
      <p>
        Health <span className="font-extrabold tabular-nums">{statMax(human, 'health')}</span>,
        Stamina <span className="font-extrabold tabular-nums">{statMax(human, 'stamina')}</span>
      </p>
      <ul aria-label="Best skills">
        {topSkills.map((s) => (
          <li key={s} className="flex justify-between border-t border-hair py-0.5">
            <span>{SKILLS[s].name}</span>
            <span className="font-extrabold tabular-nums">{skillValue(human, s)}</span>
          </li>
        ))}
      </ul>
      {human.inventory.length > 0 && (
        <p className="text-sm">
          <span className="text-muted">Carries</span> <ItemNameList stacks={human.inventory} />
        </p>
      )}
    </ChoiceCard>
  );
}
