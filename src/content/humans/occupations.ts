import type { AttributeId } from './attributes';

/**
 * OCCUPATIONS
 *
 * What each survivor did before the outbreak. A survivor's occupation adjusts
 * their starting attributes.
 *
 * Design rule: the changes must add up to exactly +3
 * (HUMAN_RULES.occupationAttributeTotal). For example:
 *     { intelligence: 3 }
 *     { intelligence: 2, mental: 1 }
 *     { strength: 1, speed: 1, perception: 1 }
 *     { strength: 1, speed: 1, perception: 1, mental: 1, luck: -1 }
 * A test (humans.test.ts) checks every occupation follows this rule.
 *
 * Changes are applied on top of the random starting attributes, and the
 * result still stays within 1–20.
 *
 * To add an occupation: copy an entry below. The key (e.g. `busDriver`) is the
 * id used in code and saves; `name` is shown to the player. Every survivor
 * gets one occupation at random, each equally likely.
 */

export interface OccupationDef {
  name: string;
  /** Changes to starting attributes. Must add up to exactly +3. */
  attributes: Partial<Record<AttributeId, number>>;
}

export const OCCUPATIONS = {
  accountant: {
    name: 'Accountant',
    attributes: { intelligence: 2, mental: 1 },
  },
  bartender: {
    name: 'Bartender',
    attributes: { mental: 2, perception: 1 },
  },
  busDriver: {
    name: 'Bus Driver',
    attributes: { perception: 2, mental: 1 },
  },
  carpenter: {
    name: 'Carpenter',
    attributes: { strength: 1, intelligence: 1, perception: 1 },
  },
  chef: {
    name: 'Chef',
    attributes: { speed: 1, intelligence: 1, perception: 1 },
  },
  constructionWorker: {
    name: 'Construction Worker',
    attributes: { strength: 2, mental: 1 },
  },
  courier: {
    name: 'Courier',
    attributes: { speed: 2, perception: 1 },
  },
  electrician: {
    name: 'Electrician',
    attributes: { intelligence: 2, perception: 1 },
  },
  farmer: {
    name: 'Farmer',
    attributes: { strength: 2, intelligence: 1 },
  },
  firefighter: {
    name: 'Firefighter',
    attributes: { strength: 1, speed: 1, mental: 1 },
  },
  highSchoolTeacher: {
    name: 'High-school Teacher',
    attributes: { intelligence: 1, mental: 2 },
  },
  itTechnician: {
    name: 'IT Technician',
    attributes: { intelligence: 3 },
  },
  lawyer: {
    name: 'Lawyer',
    attributes: { intelligence: 1, mental: 2 },
  },
  mechanic: {
    name: 'Mechanic',
    attributes: { strength: 1, intelligence: 1, perception: 1 },
  },
  nurse: {
    name: 'Nurse',
    attributes: { intelligence: 2, mental: 1 },
  },
  paramedic: {
    name: 'Paramedic',
    attributes: { speed: 1, intelligence: 1, mental: 1 },
  },
  plumber: {
    name: 'Plumber',
    attributes: { strength: 2, intelligence: 1 },
  },
  policeOfficer: {
    name: 'Police Officer',
    attributes: { perception: 2, mental: 1 },
  },
  retailClerk: {
    name: 'Retail Clerk',
    attributes: { perception: 1, mental: 1, luck: 1 },
  },
  securityGuard: {
    name: 'Security Guard',
    attributes: { strength: 1, perception: 2 },
  },
  soldier: {
    name: 'Soldier',
    attributes: { strength: 1, speed: 1, perception: 1, mental: 1, luck: -1 },
  },
  student: {
    name: 'Student',
    attributes: { speed: 1, intelligence: 2 },
  },
  unemployed: {
    name: 'Unemployed',
    attributes: { mental: 1, luck: 2 },
  },
  warehouseWorker: {
    name: 'Warehouse Worker',
    attributes: { strength: 2, speed: 1 },
  },
} as const satisfies Record<string, OccupationDef>;

export type OccupationId = keyof typeof OCCUPATIONS;

export const OCCUPATION_IDS = Object.keys(OCCUPATIONS) as OccupationId[];
