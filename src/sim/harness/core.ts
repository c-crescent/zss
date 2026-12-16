import {
  ITEMS,
  ZOMBIE_TIERS,
  itemDef,
  storyEventDef,
  type FacilityId,
  type HordeTraitId,
  type ItemId,
} from '@/content';
import {
  activeVisitAt,
  answerRoad,
  answerStoryEvent,
  closeStoryEvent,
  readStory,
  alertChance,
  assignBuilder,
  assignToOrders,
  canAssign,
  canAssignBuilder,
  canBuild,
  canLeave,
  canLoot,
  canRecruitNpc,
  canRepair,
  canRepairDefence,
  canSpendSkillPoints,
  canTakeFromBase,
  canUpgrade,
  acceptNpc,
  persuadeNpc,
  intimidateNpc,
  attackNpc,
  equipWeapon,
  fleeTarget,
  foeAt,
  encounterFoe,
  traitsOf,
  humansAtBase,
  facilityLevel,
  canFillNeed,
  fillNeed,
  maxHunger,
  maxThirst,
  isDepleted,
  materialsAtBase,
  leaveLocation,
  lootStack,
  partyFightScore,
  repairWeapon,
  shownCategories,
  spendSkillPoints,
  startBuilding,
  startDefenceRepair,
  startUpgrade,
  statMax,
  storeAll,
  takeFromBase,
  tooSickReason,
  upcomingEvents,
  visitIsQuiet,
  maxReceivable,
  type Human,
  type InventoryStack,
  type Location,
  type Tactic,
} from '..';
import type { MissionOrder } from '..';
import type { GameState } from '../state';
import type { Bot, BotTurn } from './bot';
import { equipParty, keepEngaged } from './engage';
import { keepEconomy, keepTraining } from './economy';
import { step, uses, type FeatureSwitches } from './features';

/**
 * The shared core of the play-style bots (see docs/balance.md): a
 * configurable player that keeps everyone fed and rested, sends parties to
 * promising locations, takes what is useful (food and drink first), flees
 * fights it can't win, builds facilities in a set order, keeps the Static
 * Defence up and spends skill points. `BotConfig` says how much of the rest
 * it does: the BALANCED style (balanced.ts) is the plain version the targets
 * are measured on, the RISKY style (risky.ts) pushes every risk, and the
 * CONSERVATIVE style (conservative.ts) also scouts, trades, cooks, crafts,
 * trains, studies skill items and plans around the attacks its Watchtower
 * shows.
 *
 * All of them use only what a player can see: a location's public card (type,
 * distance, item categories) before arriving, and on site the items, the
 * alert chance and the horde's threat. Zombie counts are read only once a
 * location is scouted, and the event schedule only through the Watchtower.
 */
export interface BotConfig extends FeatureSwitches {
  name: string;
  /**
   * The base plan, in order: each step brings a facility to a level (1 = build
   * it). The bot works through it, waiting when the next step lacks materials
   * and skipping one that can't be done for another reason.
   */
  plan: { facility: FacilityId; level: number }[];
  /** It sends parties to places with materials while the base has less Wood than this. */
  woodGoal: number;
  /** Party size of a visit. */
  partySize: number;
  /** Loots while the chance of alerting the horde is at most this. */
  riskTolerance: number;
  /** Fights when the group's fight score is at least this share of the horde's threat. */
  fightRatio: number;
  /** The share of survivors kept at the base when sending parties. */
  homeShare: number;
  /** Visits a location at most this many turns away. */
  maxDistance: number;
  /** What a party packs from base storage before a trip: thirst-restoring items, plain food, then medicine. */
  provisions: { drinks: number; food: number; medicine: number };
  /** Sends scouts, and skips scouted locations of this zombie tier or higher. */
  scout: boolean;
  avoidTier: number;
  /** Trades with caravans, cooks, crafts, trains and studies skill items. */
  economy: boolean;
  /** Keeps one rested survivor at the Training Area (the economy does this too). */
  train: boolean;
  /**
   * Also uses what the plain routine skips (engage.ts): the Generator's
   * power, cars for the parties, repair supplies and skill items lying in
   * base storage, medicine at the base and the radio. Off for the Balanced
   * and Risky styles so their numbers stay as measured.
   */
  engage: boolean;
  /** Uses the Watchtower's view: recalls parties and stays home for an attack. */
  planAttacks: boolean;
  /**
   * Horde traits (once scouted, or on arrival) that make the bot skip a
   * location. Every bot reads the traits of a horde it faces: the alert chance,
   * the fight score and the flee odds all take them into account.
   */
  avoidTraits: HordeTraitId[];
}

const ratio = (h: Human, stat: 'health' | 'stamina'): number =>
  h.stats[stat] / Math.max(1, statMax(h, stat));

/** A survivor fit to be sent out: rested, fed, hydrated and not sick. */
function fitToTravel(h: Human, turn: number): boolean {
  return (
    ratio(h, 'health') >= 0.6 &&
    ratio(h, 'stamina') >= 0.6 &&
    h.stats.hunger >= 40 &&
    h.stats.thirst >= 40 &&
    !tooSickReason(h, turn)
  );
}

/** A weapon stack's base damage, 0 for a broken one or anything else. */
function damageOf(stack: InventoryStack): number {
  const def = ITEMS[stack.item];
  return def.category === 'weapon' && (stack.durability ?? 0) > 0 ? def.damage : 0;
}

/** Thirst a food or drink restores, 0 if none. */
function thirstOf(item: ItemId): number {
  const def = itemDef(item);
  return def.category === 'food' ? ((def.restores as { thirst?: number }).thirst ?? 0) : 0;
}

/** How much the bot wants a stack, 0 for not at all. */
function wanted(stack: InventoryStack, game: GameState, party: readonly Human[]): number {
  const def = ITEMS[stack.item];
  switch (def.category) {
    case 'food':
      return thirstOf(stack.item) >= 20 ? 10 : 8; // drink goes fast
    case 'medicine':
      return 9;
    case 'material':
      return 6;
    case 'weapon': {
      const best = Math.max(0, ...party.flatMap((h) => h.inventory.map(damageOf)));
      return damageOf(stack) > best ? 7 : 1;
    }
    case 'consumable':
      return 'repairs' in def ? 5 : 4;
    case 'vehicle':
      return game.humans.some((h) => h.inventory.some((s) => ITEMS[s.item].category === 'vehicle'))
        ? 0
        : 3;
  }
}

/** The carrier for a stack: the survivor who can take the most of it. */
function carrierFor(party: readonly Human[], stack: InventoryStack): Human | undefined {
  return [...party].sort((a, b) => maxReceivable(b, stack) - maxReceivable(a, stack))[0];
}

/** Loots a visit until nothing useful is left or the horde is alerted. Returns the new state. */
function lootVisit(
  start: GameState,
  locationId: string,
  cfg: BotConfig,
): { game: GameState; done: boolean } {
  let game = start;
  for (let guard = 0; guard < 80; guard++) {
    const visit = activeVisitAt(game, locationId);
    if (!visit || visit.mission.encounter) return { game, done: false };
    const items = visit.location.hidden.items;
    const ranked = items
      .map((stack, index) => ({ stack, index, score: wanted(stack, game, visit.party) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    const chance = alertChance(
      visit.location.hidden.zombies,
      visit.party,
      game.turnsElapsed,
      foeAt(game, visit.location),
    ).result;
    if (chance > cfg.riskTolerance && !visitIsQuiet(game, locationId)) return { game, done: true };
    let took = false;
    for (const { stack, index } of ranked) {
      const who = carrierFor(visit.party, stack);
      const n = who ? maxReceivable(who, stack) : 0;
      if (!who || n === 0 || canLoot(game, locationId, index, who.id, n)) continue;
      game = lootStack(game, locationId, index, who.id, n).state;
      took = true;
      break;
    }
    if (!took) return { game, done: true };
  }
  return { game, done: true };
}

/** Turns until the next horde or raid the Watchtower shows, or Infinity (none seen, or no Watchtower). */
function turnsToAttack(game: GameState): number {
  const next = upcomingEvents(game).find((e) => e.kind !== 'caravan');
  return next ? next.turn - game.turnsElapsed : Infinity;
}

/** The visit's decisions for one turn: fight or flee if alerted, else loot and perhaps leave. */
function runVisit(
  start: GameState,
  missionId: string,
  locationId: string,
  tactics: Record<string, Tactic>,
  cfg: BotConfig,
): GameState {
  let game = start;
  const visit = activeVisitAt(game, locationId);
  if (!visit) return game;
  if (visit.mission.encounter) {
    const foe = encounterFoe(game, visit.location, visit.mission.encounter);
    const score = partyFightScore(visit.party, game.turnsElapsed, foe).result;
    const threat = visit.mission.encounter.threat;
    // Runners make fleeing a gamble: stand and fight if the odds are decent.
    const escape = fleeTarget(visit.party, game.turnsElapsed, foe).result;
    const stand = score >= threat * cfg.fightRatio || (escape < 40 && score >= threat * 0.5);
    tactics[missionId] = stand ? 'fight' : 'flee';
    return game;
  }
  if (visit.location.hidden.npc && !canRecruitNpc(game, locationId, 'friendly')) {
    game = acceptNpc(game, locationId);
  }
  // A neutral survivor is always asked: a failed ask costs only that survivor.
  const npcHere = activeVisitAt(game, locationId);
  if (npcHere && uses(cfg, 'persuade') && !canRecruitNpc(game, locationId, 'neutral')) {
    game = persuadeNpc(game, locationId).state;
    cfg.onUse?.('persuade');
  }
  const looted = lootVisit(game, locationId, cfg);
  game = looted.game;
  const now = activeVisitAt(game, locationId);
  if (!now || now.mission.encounter) return game;
  // A horde with a trait the bot shuns (read on arrival): not worth the risk.
  const shunned = traitsOf(now.location).some((t) => cfg.avoidTraits.includes(t));
  const weary = now.party.some(
    (h) => h.stats.stamina - now.location.distance * 5 < 25 || h.stats.thirst < 25,
  );
  // With a Watchtower, head home in time to be back before an attack.
  const recall =
    cfg.planAttacks && uses(cfg, 'planAttacks') && turnsToAttack(game) <= now.location.distance + 2;
  if (looted.done || weary || recall || shunned) {
    // A hostile survivor won't let the group walk away: scare them off first.
    if (now.location.hidden.npc?.attitude === 'hostile' && canLeave(game, locationId)) {
      game = step(cfg, 'intimidate', game, (g) => intimidateNpc(g, locationId).state);
      // Still blocked and no fight started (the scare was skipped): attack, rather than sit there until thirst wins.
      const after = activeVisitAt(game, locationId);
      if (after && !after.mission.encounter && canLeave(game, locationId)) {
        game = step(cfg, 'attack', game, (g) => attackNpc(g, locationId));
      }
    }
    if (!canLeave(game, locationId)) game = leaveLocation(game, locationId);
  }
  return game;
}

/** Spends a survivor's skill points on the skill of their weapon, then Stealth. */
function spendPoints(game: GameState, human: Human): GameState {
  if (human.stats.skillPoints <= 0) return game;
  const weaponSkill = {
    melee: 'meleeWeapons',
    ranged: 'rangedWeapons',
    firearm: 'firearms',
  } as const;
  const equipped = human.inventory.find((s) => s.equipped);
  const type = equipped && ITEMS[equipped.item].category === 'weapon' ? ITEMS[equipped.item] : null;
  const main = type && 'weaponType' in type ? weaponSkill[type.weaponType] : 'unarmed';
  const allocation = { [main]: human.stats.skillPoints };
  return canSpendSkillPoints(game, human.id, allocation) === null
    ? spendSkillPoints(game, human.id, allocation)
    : game;
}

/** Looks after the base: stores loot, repairs, builds, upgrades and assigns builders. */
function keepBase(start: GameState, cfg: BotConfig): GameState {
  let game = start;
  const stored = cfg.engage
    ? (['material', 'food', 'medicine', 'vehicle'] as const) // cars wait in storage for the next party
    : (['material', 'food', 'medicine'] as const);
  for (const filter of stored) game = storeAll(game, filter);

  for (const h of humansAtBase(game)) {
    game = step(cfg, 'skillPoints', game, (g) => spendPoints(g, h));
    const stacks = game.humans.find((x) => x.id === h.id)?.inventory ?? [];
    stacks.forEach((s, i) => {
      if (ITEMS[s.item].category === 'consumable' && !canRepair(game, h.id, i)) {
        game = step(cfg, 'repairWeapons', game, (g) => repairWeapon(g, h.id, i));
      }
    });
    const gun = (game.humans.find((x) => x.id === h.id)?.inventory ?? [])
      .map((s, i) => ({ s, i }))
      .filter((x) => ITEMS[x.s.item].category === 'weapon')
      .sort((a, b) => damageOf(b.s) - damageOf(a.s))[0];
    if (gun && !gun.s.equipped) game = equipWeapon(game, h.id, gun.i);
  }

  if (!canRepairDefence(game)) game = step(cfg, 'repairDefence', game, startDefenceRepair);
  if (game.base.construction.length === 0) game = nextStep(game, cfg);
  for (const c of game.base.construction) {
    // Building costs stamina every turn and a rest order does nothing to a busy
    // survivor, so a worn-out builder is taken off until they've recovered.
    const current = game.humans.find((h) => h.id === c.builderId);
    if (current && ratio(current, 'stamina') < 0.35) game = assignBuilder(game, c.facility, null);
    else if (current) continue;
    const builder = humansAtBase(game)
      .filter((h) => ratio(h, 'stamina') >= 0.6 && h.id !== current?.id)
      .filter((h) => !game.base.construction.some((x) => x.builderId === h.id))
      .filter((h) => !canAssignBuilder(game, c.facility, h.id))
      .sort((a, b) => b.attributes.intelligence - a.attributes.intelligence)[0];
    if (builder) game = assignBuilder(game, c.facility, builder.id);
  }
  return game;
}

/**
 * Eats and drinks until full whenever hunger or thirst is under 60%. Survivors
 * only look after themselves at 20, which keeps them hovering around the
 * low-needs stress line, so a player fills them up by hand.
 */
function topUp(start: GameState): GameState {
  let game = start;
  for (const h of start.humans) {
    if (h.stats.thirst < maxThirst(h) * 0.6 && !canFillNeed(game, h.id, 'thirst')) {
      game = fillNeed(game, h.id, 'thirst');
    }
    if (h.stats.hunger < maxHunger(h) * 0.6 && !canFillNeed(game, h.id, 'hunger')) {
      game = fillNeed(game, h.id, 'hunger');
    }
  }
  return game;
}

/** Starts the next step of the base plan, or waits for its materials. */
function nextStep(game: GameState, cfg: BotConfig): GameState {
  for (const step of cfg.plan) {
    const level = facilityLevel(game, step.facility);
    if (level >= step.level) continue;
    const refusal = level === 0 ? canBuild(game, step.facility) : canUpgrade(game, step.facility);
    if (refusal === null) {
      return level === 0 ? startBuilding(game, step.facility) : startUpgrade(game, step.facility);
    }
    if (/^Needs \d/.test(refusal)) return game; // short of materials: wait for them
  }
  return game;
}

/** Tops a survivor up with drinks, food and medicine from base storage before a trip, as the style packs. */
function provision(start: GameState, humanId: string, cfg: BotConfig): GameState {
  let game = start;
  const wants: { test: (id: ItemId) => boolean; count: number }[] = [
    { test: (id) => thirstOf(id) >= 20, count: cfg.provisions.drinks },
    {
      test: (id) => itemDef(id).category === 'food' && thirstOf(id) < 20,
      count: cfg.provisions.food,
    },
    { test: (id) => itemDef(id).category === 'medicine', count: cfg.provisions.medicine },
  ];
  for (const { test, count } of wants) {
    if (count <= 0) continue;
    const index = game.baseInventory.findIndex((s) => test(s.item));
    const stack = game.baseInventory[index];
    if (!stack) continue;
    const n = Math.min(count, stack.quantity);
    if (!canTakeFromBase(game, index, humanId, n)) game = takeFromBase(game, index, humanId, n);
  }
  return game;
}

/** How attractive a location is to visit: its useful categories over its distance and danger. */
function appeal(l: Location, needWood: boolean): number {
  const worth: Record<string, number> = {
    food: 3,
    medicine: 3,
    weapon: 2,
    material: needWood ? 5 : 2,
    consumable: 2,
    vehicle: 0,
  };
  const value = (shownCategories(l) ?? ['food']).reduce((sum, c) => sum + (worth[c] ?? 0), 0);
  const danger = l.scouted ? ZOMBIE_TIERS[l.hidden.zombies].tier : 2;
  return (value + 1) / (l.distance + danger);
}

/** Locations nobody is at or heading for that are worth a visit, best first. */
function visitTargets(game: GameState, cfg: BotConfig): Location[] {
  const busy = new Set(game.missions.map((m) => m.locationId));
  const needWood = materialsAtBase(game).wood < cfg.woodGoal; // most facilities are mainly wood
  return game.locations
    .filter((l) => !busy.has(l.id) && !isDepleted(l) && l.distance <= cfg.maxDistance)
    .filter((l) => !l.scouted || ZOMBIE_TIERS[l.hidden.zombies].tier < cfg.avoidTier)
    .filter((l) => !l.scouted || !traitsOf(l).some((t) => cfg.avoidTraits.includes(t)))
    .sort((a, b) => appeal(b, needWood) - appeal(a, needWood));
}

/** Sends one party to the best location. */
function sendParty(
  game: GameState,
  orders: MissionOrder[],
  ready: Human[],
  cfg: BotConfig,
): MissionOrder[] {
  const party = ready.slice(0, cfg.partySize);
  // Stamina for the round trip (5 a turn each way) and still 20+ on arrival home;
  // below 20 every turn adds stress, which kills far more often than zombies.
  const weakest = Math.min(...party.map((h) => h.stats.stamina));
  const target = visitTargets(game, cfg).find((l) => l.distance * 10 + 20 <= weakest);
  if (!target) return orders;
  let next = orders;
  for (const h of party) {
    if (canAssign(game, h.id, target.id, 'visit', next)) continue;
    next = assignToOrders(next, h.id, target.id, 'visit');
  }
  return next;
}

/** Sends one scout to the nearest location nobody has scouted (at most one scout out at a time). */
function sendScout(game: GameState, orders: MissionOrder[], ready: Human[]): MissionOrder[] {
  if (game.missions.some((m) => m.kind === 'scout')) return orders;
  const busy = new Set(game.missions.map((m) => m.locationId));
  const target = game.locations
    .filter((l) => !l.scouted && !busy.has(l.id) && l.distance <= 3)
    .sort((a, b) => a.distance - b.distance)[0];
  const scout = [...ready].sort((a, b) => b.attributes.perception - a.attributes.perception)[0];
  if (!target || !scout || canAssign(game, scout.id, target.id, 'scout', orders)) return orders;
  return assignToOrders(orders, scout.id, target.id, 'scout');
}

/**
 * Reads any milestone story, then answers a story event with its first choice
 * that costs and risks nothing (every event has one). An unread story would
 * hold back the next event.
 */
function answerStory(start: GameState): GameState {
  let game = start;
  // (The bots stay when the trucks come, so a run still shows how long they last.)
  while (game.story.pending) game = readStory(answerRoad(game, 'stay'));
  const { event } = game.story;
  if (!event) return game;
  const free = Object.entries(storyEventDef(event.id).choices).find(([, c]) => !c.cost && !c.check);
  return closeStoryEvent(free ? answerStoryEvent(game, free[0]) : game);
}

export function makeBot(cfg: BotConfig): Bot {
  return {
    name: cfg.name,
    play(start: GameState): BotTurn {
      let game = step(cfg, 'topUp', step(cfg, 'story', start, answerStory), topUp);
      const tactics: Record<string, Tactic> = {};

      for (const m of start.missions.filter((x) => x.kind === 'visit')) {
        game = runVisit(game, m.id, m.locationId, tactics, cfg);
      }
      game = keepBase(game, cfg);
      if (cfg.economy) game = keepEconomy(game, cfg.engage ? 2 : 1, cfg);
      else if (cfg.train) game = step(cfg, 'train', game, keepTraining);
      if (cfg.engage) game = keepEngaged(game, cfg);

      // Rest anyone idle at the base who is worn out; send the fit ones out.
      const rests: string[] = [];
      let orders: MissionOrder[] = [];
      const atBase = humansAtBase(game).filter(
        (h) =>
          !game.base.construction.some((c) => c.builderId === h.id) &&
          h.id !== game.base.traineeId &&
          h.id !== game.base.crafting?.crafterId &&
          h.id !== game.base.cooking?.cookId,
      );
      const keepHome = Math.max(1, Math.floor(game.humans.length * cfg.homeShare));
      const fit = atBase.filter((h) => fitToTravel(h, game.turnsElapsed));
      for (const h of atBase) {
        if (!fit.includes(h) || ratio(h, 'stamina') < 0.8) rests.push(h.id);
      }
      // Builders, cooks and trainees spend stamina every turn and would sink under
      // the low-stamina stress line, so they take a rest turn when worn down.
      for (const h of humansAtBase(game)) {
        if (!atBase.includes(h) && ratio(h, 'stamina') < 0.4) rests.push(h.id);
      }
      // An attack the Watchtower shows: nobody goes out, everyone is home and rested.
      const attackSoon = cfg.planAttacks && uses(cfg, 'planAttacks') && turnsToAttack(game) <= 8;
      const sendable = attackSoon ? [] : fit.slice(0, Math.max(0, atBase.length - keepHome));
      if (sendable.length >= 2 || (sendable.length === 1 && game.humans.length <= 2)) {
        let ready = sendable;
        // Scout only with someone to spare, and only when fewer than two scouted
        // places are worth a visit (otherwise the group is better off looting).
        const known = visitTargets(game, cfg).filter((l) => l.scouted).length;
        if (cfg.scout && uses(cfg, 'scout') && ready.length >= 3 && known < 2) {
          const before = orders.length;
          orders = sendScout(game, orders, ready);
          if (orders.length > before) cfg.onUse?.('scout');
          const scouting = new Set(orders.flatMap((o) => o.humanIds));
          ready = ready.filter((h) => !scouting.has(h.id));
        }
        if (ready.length >= 2 || (ready.length === 1 && game.humans.length <= 2)) {
          for (const h of ready)
            game = step(cfg, 'provision', game, (g) => provision(g, h.id, cfg));
          if (cfg.engage) {
            const ids = ready.slice(0, cfg.partySize).map((h) => h.id);
            game = step(cfg, 'cars', game, (g) => equipParty(g, ids));
          }
          const fresh = ready.map((h) => game.humans.find((x) => x.id === h.id) ?? h);
          orders = sendParty(game, orders, fresh, cfg);
        }
        for (const o of orders) {
          for (const id of o.humanIds) {
            const at = rests.indexOf(id);
            if (at >= 0) rests.splice(at, 1);
          }
        }
      }
      return { game, orders, tactics, rests };
    },
  };
}
