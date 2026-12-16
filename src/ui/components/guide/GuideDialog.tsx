import { GUIDE, type GuideSection } from '@/content';
import { BaseScene } from '../../art/scenes';
import { BoldText } from '../BoldText';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { GuideCatalogueList } from './GuideCatalogueList';

function Section({ section }: { section: GuideSection }) {
  return (
    <SheetSection title={section.title}>
      {section.points && (
        <ul className="list-disc space-y-1.5 py-2 pl-5 marker:text-faint">
          {section.points.map((text) => (
            <li key={text}>
              <BoldText text={text} />
            </li>
          ))}
        </ul>
      )}
      {section.steps && (
        <ol className="list-decimal space-y-1.5 py-2 pl-6 marker:font-extrabold marker:text-warn">
          {section.steps.map((text) => (
            <li key={text}>
              <BoldText text={text} />
            </li>
          ))}
        </ol>
      )}
      {section.catalogue && <GuideCatalogueList catalogue={section.catalogue} />}
    </SheetSection>
  );
}

/** How to play: the game's rules by subject, one part at a time. The words are in src/content/guide.ts. */
export function GuideDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      title="How to play"
      subtitle="Keep your group alive for as long as you can"
      art={<BaseScene hordeComing={false} />}
      tabs={GUIDE.map(({ id, label }) => ({ id, label }))}
      alwaysTabs
      tall
    >
      {(shows) =>
        GUIDE.filter((part) => shows(part.id)).map((part) =>
          part.sections.map((section) => <Section key={section.title} section={section} />),
        )
      }
    </PopupPanel>
  );
}
