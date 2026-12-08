import { COMBAT_RULES, HORDE_TRAIT_RULES, ITEMS, itemDef } from '@/content';
import {
  ensureEquipped,
  equippedWeapon,
  healFromFighting,
  maxStress,
  maxTrauma,
  skillValue,
  traitMod,
  type Human,
  type InventoryStack,
} from '../humans';
import { rollBite } from '../infection';
import { addLog } from '../log';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import { encounterFoe, hasTrait, type Foe } from './horde';
import { chanceBelow, dodgeTarget, fightScore, fleeTarget, partyFightScore } from './chances';
import { partyTooHeavy } from './loot';
import { activeVisitAt } from './party';

/** What a group facing a horde does this turn. Chosen by the player; defaults to fight. */
export type Tactic = 'fight' | 'flee';

/** Tactics chosen this turn, by mission id. */
export type Tactics = Readonly<Record<string, Tactic>>;

/**
 * Turn phase: every group facing an alerted horde either flees or fights.
 *
 * Flee: roll a d100; below the group's flee target (fleeTarget) and they
 * escape, starting home next turn. Otherwise they're caught and must fight.
 *
 * Fight: the horde's threat drops by the group's total fight score. If
 * that leaves nothing, the horde is wiped out (the location is cleared of
 * zombies and looting can resume). Otherwise what's left is dealt as damage,
 * split evenly between the group. Each survivor rolls a d100 against their
 * Dodge: lower and they take nothing; otherwise the damage is reduced by
 * their Endurance. Any damage taken adds 1 trauma.
 *
 * A weapon with `healPerFight` (Red Rain) restores that much health to
 * whoever fights with it, every turn.
 *
 * Fighting wears weapons: each survivor's equipped weapon loses durability
 * equal to their fight score (the damage it dealt). A weapon with less left
 * still fights at full strength, then breaks (0), and the next usable
 * weapon they carry is equipped (weapon order). Fighting bare-handed costs
 * the fight score in health instead (never below 1; at 1 already, it kills).
 */
export function resolveEncounters(draft: GameState, rng: Rng, tactics: Tactics): void {
  const d100 = () => rng.int(1, COMBAT_RULES.dieSides);

  for (const mission of draft.missions) {
    if (!mission.encounter) continue;
    const visit = activeVisitAt(draft, mission.locationId);
    if (!visit || visit.mission.id !== mission.id || visit.party.length === 0) continue;
    const { location } = visit;
    const hostile = mission.encounter.hostile === true;
    const foe = encounterFoe(draft, location, mission.encounter);
    const party = visit.party
      .map((p) => draft.humans.find((h) => h.id === p.id))
      .filter((h) => h !== undefined);
    const log = (message: string, tone: 'info' | 'success' | 'warn' | 'danger') =>
      addLog(draft, { turn: draft.turnsElapsed, tone, locationId: location.id, message });

    // Jumpy survivors are shaken by an alerted horde, every turn it's there.
    for (const h of party) {
      const fear = traitMod(h, 'hordeStress');
      if (fear > 0) h.stats.stress = Math.min(maxStress(h), h.stats.stress + fear);
    }

    // Flee? Not with someone carrying too much: they stay and fight.
    const tooHeavy = partyTooHeavy(party);
    if ((tactics[mission.id] ?? 'fight') === 'flee' && tooHeavy) {
      log(`The group couldn’t flee: ${tooHeavy.split(' (')[0]}. They had to fight.`, 'warn');
    } else if ((tactics[mission.id] ?? 'fight') === 'flee') {
      const target = fleeTarget(party, draft.turnsElapsed, foe).result;
      const roll = d100();
      if (roll < target) {
        delete mission.encounter;
        mission.leftSiteAtTurn = draft.turnsElapsed + 1;
        log(
          `The group escaped from ${location.name} (rolled ${roll}, needed under ${target}).`,
          'success',
        );
        continue;
      }
      log(
        `The group couldn’t get away (rolled ${roll}, needed under ${target}) and had to fight.`,
        'warn',
      );
    }

    // Fight. Anyone who loses health to the dead may be bitten, once, after all of it (see biteSurvivors).
    const fight = partyFightScore(party, draft.turnsElapsed, foe).result;
    const hordeThreat = mission.encounter.threat;
    const healthBefore = new Map(party.map((h) => [h.id, h.stats.health]));
    const bareHanded = wearWeapons(
      party,
      draft.turnsElapsed,
      log,
      foe,
      Math.min(hordeThreat, fight),
    );
    const threat = Math.max(0, hordeThreat - fight);
    if (threat === 0 && hostile) {
      delete mission.encounter;
      defeatHostile(location, log);
      continue;
    }
    if (threat === 0) {
      delete mission.encounter;
      location.hidden.zombies = 'none';
      delete location.hidden.traits;
      log(`The group fought off the horde at ${location.name}!`, 'success');
      biteSurvivors(draft, party, healthBefore, bareHanded, hordeThreat, location.id, foe);
      continue;
    }
    mission.encounter.threat = threat;
    // Screamers call more of the dead, unless the group is quiet enough.
    if (hasTrait(foe, 'screamers')) {
      const sc = HORDE_TRAIT_RULES.screamers;
      const stealth =
        party.reduce((sum, h) => sum + skillValue(h, 'stealth'), 0) / Math.max(1, party.length);
      const chance = Math.max(sc.minChance, sc.chance - Math.floor(stealth / sc.stealthPerPoint));
      if (d100() <= chance) {
        mission.encounter.threat += sc.extraThreat;
        log('Screams echo through the dead: more are coming.', 'danger');
      }
    }

    const share = Math.floor(threat / party.length);
    for (const human of party) {
      const dodge = dodgeTarget(human, foe).result; // their own Dodge + Luck
      const roll = d100();
      if (roll < dodge) {
        log(`${human.info.firstName} dodged the attack (rolled ${roll}, under ${dodge}).`, 'info');
        continue;
      }
      const toughness = Math.floor(
        skillValue(human, 'endurance') /
          (hasTrait(foe, 'swarmers') ? HORDE_TRAIT_RULES.swarmers.enduranceDivisor : 1),
      );
      const damage = Math.max(0, share - toughness);
      if (damage === 0) {
        log(`${human.info.firstName} shrugged off the attack.`, 'info');
        continue;
      }
      human.stats.health = Math.max(0, human.stats.health - damage);
      human.stats.trauma = Math.min(maxTrauma(human), human.stats.trauma + 1);
      log(`${human.info.firstName} took ${damage} damage (+1 trauma).`, 'danger');
    }
    // Only the dead bite: a hostile survivor never infects.
    if (!hostile) {
      biteSurvivors(draft, party, healthBefore, bareHanded, hordeThreat, location.id, foe);
    }
    log(
      `${hostile ? 'The hostile survivor' : 'The horde'} has ${mission.encounter.threat} threat left (${chanceBelow(fleeTarget(party, draft.turnsElapsed, foe).result)}% chance to flee).`,
      'warn',
    );
  }
}

/**
 * A hostile survivor beaten: they're gone from the location and everything
 * they carried is left there to loot (their equipped weapon no longer equipped).
 */
function defeatHostile(
  location: GameState['locations'][number],
  log: (message: string, tone: 'success') => void,
): void {
  const npc = location.hidden.npc;
  if (!npc) return;
  const drops = npc.human.inventory.map((stack) => {
    const drop = { ...stack };
    delete drop.equipped;
    return drop;
  });
  location.hidden.items = [...location.hidden.items, ...drops];
  location.hidden.npc = null;
  log(
    `The group beat ${npc.human.info.firstName} at ${location.name}, and they dropped everything they carried.`,
    'success',
  );
}

/**
 * After a fight: one bite roll for each survivor who lost health to the
 * horde (the bare-handed cost and the damage taken together), at the horde's
 * threat from before the fight. A bare-handed fighter is up close, so likelier.
 */
function biteSurvivors(
  draft: GameState,
  party: Human[],
  healthBefore: ReadonlyMap<string, number>,
  bareHanded: ReadonlySet<string>,
  threat: number,
  locationId: string,
  foe: Foe,
): void {
  for (const human of party) {
    rollBite(draft, human, {
      threat,
      damage: (healthBefore.get(human.id) ?? 0) - human.stats.health,
      closeQuarters: bareHanded.has(human.id),
      locationId,
      ...(hasTrait(foe, 'plague') ? { plague: true } : {}),
    });
  }
}

/**
 * How much durability a fight costs a weapon: the fight score, changed by its
 * wielder's traits (Edge Keeper, Rough Hands, Trigger Happy's firearms),
 * rounded up, and at least 1 if they dealt any.
 */
function weaponWear(human: Human, weapon: InventoryStack, score: number, foe: Foe): number {
  const def = itemDef(weapon.item);
  const percent =
    traitMod(human, 'weaponWear') +
    (def.category === 'weapon' && def.weaponType === 'firearm'
      ? traitMod(human, 'firearmWear')
      : 0);
  const brutes = hasTrait(foe, 'brutes') ? HORDE_TRAIT_RULES.brutes.wearMultiplier : 1;
  if (score <= 0) return score;
  if (percent === 0 && brutes === 1) return score;
  return Math.max(1, Math.ceil((score * (100 + percent) * brutes) / 100));
}

/**
 * After the group's blows land: each fighter's equipped weapon loses their
 * share of the damage dealt (their fight score, scaled down when the group
 * out-scored the horde) in durability (broken ones are swapped). Fighting bare-handed
 * costs that much health instead, but never below 1, unless they were
 * already at 1: then it kills them (their blows still counted).
 * Returns who fought bare-handed.
 */
function wearWeapons(
  party: Human[],
  turn: number,
  log: (message: string, tone: 'warn' | 'danger' | 'success') => void,
  foe: Foe,
  dealt: number,
): Set<string> {
  const bareHanded = new Set<string>();
  // Only the damage the horde could absorb costs anything, shared out by each
  // fighter's part of the group's score (a bigger group doesn't wear more).
  const total = party.reduce((sum, h) => sum + fightScore(h, turn, foe).result, 0);
  const costOf = (score: number): number =>
    score <= 0 || total <= dealt ? score : Math.min(score, Math.ceil((score * dealt) / total));
  for (const human of party) {
    const weapon = equippedWeapon(human);
    if (!weapon) {
      bareHanded.add(human.id);
      const hurt = costOf(fightScore(human, turn, foe).result);
      const health = human.stats.health;
      human.stats.health = health <= 1 ? 0 : Math.max(1, health - hurt);
      log(
        human.stats.health === 0
          ? `${human.info.firstName} fought bare-handed with nothing left to give.`
          : `${human.info.firstName} fought bare-handed (−${health - human.stats.health} health).`,
        human.stats.health === 0 ? 'danger' : 'warn',
      );
      continue;
    }
    const healed = healFromFighting(human); // a healing weapon, before it wears
    if (healed > 0) {
      log(
        `${human.info.firstName}’s ${ITEMS[weapon.item].name} restored ${healed} health.`,
        'success',
      );
    }
    const index = human.inventory.indexOf(weapon);
    const left = Math.max(
      0,
      (weapon.durability ?? 0) -
        weaponWear(human, weapon, costOf(fightScore(human, turn, foe).result), foe),
    );
    human.inventory = human.inventory.map((s, i) => (i === index ? { ...s, durability: left } : s));
    if (left > 0) continue;
    human.inventory = ensureEquipped(human.inventory);
    const next = equippedWeapon(human);
    log(
      `${human.info.firstName}'s ${ITEMS[weapon.item].name} broke.${next ? ` They switched to their ${ITEMS[next.item].name}.` : ''}`,
      'warn',
    );
  }
  return bareHanded;
}
