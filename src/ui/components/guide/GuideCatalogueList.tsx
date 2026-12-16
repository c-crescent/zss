import {
  ATTRIBUTE_IDS,
  ATTRIBUTES,
  FACILITIES,
  HORDE_TRAIT_IDS,
  HORDE_TRAITS,
  SKILL_IDS,
  SKILLS,
  WEATHER,
  WEATHER_IDS,
  type GuideCatalogue,
} from '@/content';
import { NEED_RECOVERY, STAT_LABEL } from '../../labels';

interface Entry {
  name: string;
  text: string;
  /** Entries that belong under this one: an attribute's skills. */
  under?: Entry[];
}

/** The words the game already uses for each list, so the guide can't disagree with the rest of it. */
const ENTRIES: Record<GuideCatalogue, Entry[]> = {
  facilities: Object.values(FACILITIES).map((f) => ({ name: f.name, text: f.description })),
  needs: (Object.keys(NEED_RECOVERY) as (keyof typeof NEED_RECOVERY)[]).map((id) => ({
    name: STAT_LABEL[id],
    text: NEED_RECOVERY[id],
  })),
  skills: ATTRIBUTE_IDS.map((id) => ({
    name: ATTRIBUTES[id].name,
    text: ATTRIBUTES[id].description,
    under: SKILL_IDS.filter((s) => SKILLS[s].attribute === id).map((s) => ({
      name: SKILLS[s].name,
      text: SKILLS[s].description,
    })),
  })),
  // A siege only happens at the base, so it has no words for a visit.
  hordeTraits: HORDE_TRAIT_IDS.map((id) => ({
    name: HORDE_TRAITS[id].name,
    text: HORDE_TRAITS[id].visit || HORDE_TRAITS[id].base,
  })),
  weather: WEATHER_IDS.map((id) => ({ name: WEATHER[id].name, text: WEATHER[id].description })),
};

function Entries({ entries }: { entries: Entry[] }) {
  return (
    <dl>
      {entries.map((e) => (
        <div key={e.name} className="border-b border-hair py-2 last:border-b-0">
          <dt className="font-extrabold text-ink">{e.name}</dt>
          <dd className="text-muted">
            {e.text}
            {e.under && e.under.length > 0 && (
              <div className="mt-1 border-l-3 border-line pl-3">
                <Entries entries={e.under} />
              </div>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** One of the game's own lists, with what each thing in it does. */
export function GuideCatalogueList({ catalogue }: { catalogue: GuideCatalogue }) {
  return <Entries entries={ENTRIES[catalogue]} />;
}
