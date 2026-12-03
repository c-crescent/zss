import type {
  AttributeId,
  ColourTagId,
  GenderId,
  InfectionSite,
  ItemId,
  OccupationId,
  SkillId,
  TraitId,
} from '@/content';

/** Stable id of a human within a run, e.g. "h1". Never reused. */
export type HumanId = string;

/**
 * A human survivor. The groups below mirror the game design: personal info,
 * attributes, statistics and skills.
 *
 * Limits for every number are in HUMAN_RULES (src/content/humans/rules.ts).
 * Values derived from others (such as maximum health) are NOT stored here:
 * they are calculated by functions in formulas.ts.
 *
 * When you add or change a field here, also update HumanSchema (schema.ts)
 * and generateHuman (generate.ts). TypeScript will point out both.
 */
export interface Human {
  id: HumanId;

  info: {
    firstName: string;
    lastName: string;
    age: number;
    gender: GenderId;
    /** See src/content/humans/occupations.ts. */
    occupation: OccupationId;
    /** How this human feels about each other human, by id. */
    relationships: Record<HumanId, number>;
  };

  /**
   * Innate traits, rolled at creation and never changed (src/content/humans/traits.ts,
   * docs/traits.md). Read their effects with traitMod() and traitSkill().
   */
  traits: TraitId[];

  /** 1–20 each. Already includes the occupation's and traits' changes. */
  attributes: Record<AttributeId, number>;

  stats: {
    /** Current health. Maximum is maxHealth(human). */
    health: number;
    level: number;
    /** Experience earned towards the next level. */
    experience: number;
    /** Points earned by levelling up, not yet spent on skills. */
    skillPoints: number;
    stamina: number;
    /** Max = fed, falling towards 0 = starving. */
    hunger: number;
    /** Max = watered, falling towards 0 = dehydrated. */
    thirst: number;
    /** 0–10 threat counter. */
    stress: number;
    /** 0–10 threat counter. */
    trauma: number;
  };

  /**
   * Points trained in each skill (0–60), NOT the skill's value. The value
   * adds the linked attribute: use skillValue(human, skill) from formulas.ts.
   */
  trainedSkills: Record<SkillId, number>;

  /**
   * Colour the player tagged this survivor with (a chevron by their name),
   * or null: untagged. Cosmetic only; see setColourTag().
   */
  colourTag: ColourTagId | null;

  /**
   * A picture (32×32 PNG data URL, see THUMBNAIL_RULES) shown by their name,
   * or null. Cosmetic only; see setThumbnail().
   */
  thumbnail: string | null;

  /**
   * The turn they joined the group: 0 for the starting group, later for
   * survivors recruited on the way. A hidden stat: it's never shown on the
   * survivor, only used for how long they survived (see turnsSurvived()).
   */
  joinedAtTurn: number;

  /**
   * Items carried (see src/content/items), in the order they were picked up.
   * Identical items share a stack (see inventory.ts); vehicles never stack.
   * At most one vehicle. Total weight counts against encumbrance: see
   * carriedWeight() and encumbranceCapacity() in formulas.ts. Change it with
   * the helpers in inventory.ts so stacks stay valid.
   */
  inventory: InventoryStack[];

  /**
   * The bite they are dying of, or null. Stage and time left are derived
   * from it, never stored (see src/sim/infection).
   */
  infection: Infection | null;
}

/** A bite's countdown (docs/infection.md). One turn is 6 hours. */
export interface Infection {
  /** GameState.turnsElapsed when the bite landed. */
  bittenAtTurn: number;
  /** Turns from the bite to turning, rolled once at the bite. */
  incubation: number;
  /** Where it landed: sets the cost of cutting it out. */
  site: InfectionSite;
  /** True once an improvised amputation has failed: that route is closed for this bite. */
  cutAttempted: boolean;
  /** True once cleaning the wound has been tried (and failed): the window is over for this bite. */
  cleanAttempted: boolean;
  /** Turns the countdown is still paused for (Antibiotics). */
  suppressedFor: number;
  /** Total turns spent paused, so the clock and the pause cap still add up. */
  suppressedTotal: number;
}

/** Some number of one item. */
export interface InventoryStack {
  item: ItemId;
  /** 1–99 (ITEM_RULES.stack). */
  quantity: number;
  /** Food only: the turn (GameState.turnsElapsed) it spoils and is thrown away. */
  expiresAtTurn?: number;
  /** Weapons and vehicles only: durability left (the maximum is the item's `durability`). */
  durability?: number;
  /**
   * Weapons in a survivor's inventory only: the one they fight with. Set
   * only by ensureEquipped() / equipWeapon(); moving a stack drops it.
   */
  equipped?: true;
}
