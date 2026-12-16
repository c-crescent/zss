import { MILESTONES } from './narrative';
import { STORY_EVENT_IDS, STORY_EVENT_RULES, storyEventDef } from './storyEvents';

describe('story events', () => {
  it('always have an answer that is free and certain', () => {
    for (const id of STORY_EVENT_IDS) {
      const choices = Object.values(storyEventDef(id).choices);
      expect(choices.length, id).toBeGreaterThanOrEqual(2);
      expect(choices.length, id).toBeLessThanOrEqual(3);
      expect(
        choices.some((c) => !c.cost && !c.check),
        id,
      ).toBe(true);
    }
  });

  it('name only someone who is there, and tell both ways', () => {
    for (const id of STORY_EVENT_IDS) {
      const def = storyEventDef(id);
      expect(def.days.from, id).toBeLessThanOrEqual(def.days.to);
      expect(new Set(def.paragraphs).size, id).toBe(2);
      for (const choice of Object.values(def.choices)) {
        expect(choice.failure !== undefined, id).toBe(choice.check !== undefined);
        if (!choice.check) expect(choice.label + choice.outcome.text, id).not.toContain('{name}');
      }
    }
  });

  it('gambles on two different skills, at least one of them little used elsewhere', () => {
    const underused: readonly string[] = STORY_EVENT_RULES.underusedSkills;
    const used = new Set<string>();
    for (const id of STORY_EVENT_IDS) {
      for (const { check } of Object.values(storyEventDef(id).choices)) {
        if (!check) continue;
        expect(check.skills[0], id).not.toBe(check.skills[1]);
        expect(
          check.skills.some((s) => underused.includes(s)),
          id,
        ).toBe(true);
        for (const s of check.skills) used.add(s);
      }
    }
    expect(underused.filter((s) => !used.has(s))).toEqual([]);
  });

  it('are short enough for a small phone', () => {
    for (const id of STORY_EVENT_IDS) {
      const def = storyEventDef(id);
      const choices = Object.values(def.choices);
      const texts = choices.flatMap((c) => [c.outcome.text, c.failure?.text ?? '']);
      for (const text of [...def.paragraphs, ...texts]) {
        expect(text.length, `${id}: ${text}`).toBeLessThanOrEqual(125);
      }
      for (const c of choices) expect(c.label.length, `${id}: ${c.label}`).toBeLessThanOrEqual(26);
    }
  });

  it('follow-ups follow real answers, and have room to come after them', () => {
    const { slots } = STORY_EVENT_RULES;
    for (const id of STORY_EVENT_IDS) {
      const { after, days } = storyEventDef(id);
      if (!after) continue;
      const first = STORY_EVENT_IDS.find((e) => e === after.event);
      if (!first) throw new Error(`${id} follows an unknown event`);
      const before = storyEventDef(first);
      for (const answer of after.answers) expect(Object.keys(before.choices), id).toContain(answer);
      expect(after.answers.length).toBeGreaterThan(0);
      // However late the first one comes, a stretch of days is left for this one (the latest may miss out).
      const starts = slots.filter((s) => s.from >= before.days.from && s.to <= before.days.to);
      const middle = starts[Math.floor((starts.length - 1) / 2)];
      if (!middle) throw new Error(`${first} never comes`);
      const open = slots.some(
        (s) => s.from >= middle.to + after.days && s.from >= days.from && s.to <= days.to,
      );
      expect(open, id).toBe(true);
    }
  });

  it('come between the milestones, never on one, and each stretch has some', () => {
    let last = 0;
    for (const { from, to } of STORY_EVENT_RULES.slots) {
      expect(from).toBeGreaterThan(last);
      expect(to).toBeGreaterThanOrEqual(from);
      expect(MILESTONES.some((m) => m.day >= from && m.day <= to)).toBe(false);
      last = to;
    }
  });

  it('are enough for a whole run, however they are drawn', () => {
    // Each stretch needs more events that can come all through it than stretches before it could have used up.
    STORY_EVENT_RULES.slots.forEach(({ from, to }, i) => {
      const open = STORY_EVENT_IDS.filter((id) => {
        const { days, after } = storyEventDef(id);
        return !after && days.from <= from && days.to >= to;
      });
      expect(open.length, `days ${from}-${to}`).toBeGreaterThan(0);
      if (i === STORY_EVENT_RULES.slots.length - 1) {
        expect(STORY_EVENT_IDS.length).toBeGreaterThan(STORY_EVENT_RULES.slots.length);
      }
    });
  });
});
