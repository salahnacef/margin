import { z } from "zod";
import { id, labelOnly, packSchema, type Pack } from "./pack";

const name = z.string().trim().min(1).max(120);
export const certification = z
  .strictObject({
    version: z.literal(2),
    id,
    title: name,
    edition: name,
    lessons: z.array(packSchema).min(1),
  })
  .refine(
    (c) => new Set(c.lessons.map((p) => p.id)).size === c.lessons.length,
    "Duplicate lesson ID",
  );
export type Certification = z.infer<typeof certification>;
export function exportBank(packs: Pack[], code: string): Certification {
  const selected = packs.filter((p) => p.certification === code);
  const first = selected[0];
  return certification.parse({
    version: 2,
    id: code,
    title: first.title,
    edition: first.edition,
    lessons: selected.map(
      ({ certification, title, edition, ...lesson }) => lesson,
    ),
  });
}
const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function mergeBank(current: Pack[], raw: unknown) {
  const bank = certification.parse(raw);
  const packs = current.slice();
  const conflicts: string[] = [];
  let labeled = 0,
    added = 0,
    cards = 0,
    duplicates = 0;
  const index = new Map(current.map((p, i) => [p.id, i]));
  for (const lesson of bank.lessons) {
    const incoming = {
      ...lesson,
      certification: bank.id,
      title: bank.title,
      edition: bank.edition,
    };
    const i = index.get(lesson.id);
    if (i === undefined) {
      packs.push(incoming);
      cards += lesson.cards.length;
      added += lesson.cards.reduce((n, c) => n + c.questions.length, 0);
      continue;
    }
    const old = current[i];
    if (
      old.certification !== bank.id ||
      old.topic !== lesson.topic ||
      old.course !== lesson.course ||
      old.lesson !== lesson.lesson ||
      old.subject !== lesson.subject ||
      old.board !== lesson.board ||
      old.source !== lesson.source ||
      old.title !== bank.title
    ) {
      conflicts.push(old.id);
      continue;
    }
    const next = old.cards.slice();
    for (const c of incoming.cards) {
      const j = old.cards.findIndex((x) => x.id === c.id);
      if (j < 0) {
        next.push(c);
        cards++;
        added += c.questions.length;
        continue;
      }
      const { questions, ...base } = old.cards[j],
        { questions: extra, ...header } = c;
      if (!equal(base, header)) {
        conflicts.push(old.id + "/" + c.id);
        continue;
      }
      const joined = questions.slice();
      for (const q of extra) {
        const existing = questions.find((x) => x.id === q.id);
        if (!existing) {
          joined.push(q);
          added++;
        } else if (equal(existing, q)) duplicates++;
        else if (labelOnly(existing, q)) {
          joined[joined.indexOf(existing)] = q;
          labeled++;
        } else conflicts.push([old.id, c.id, q.id].join("/"));
      }
      next[j] = { ...base, questions: joined };
    }
    const links = [
      ...old.links,
      ...lesson.links.filter((l) => !old.links.some((o) => equal(l, o))),
    ];
    packs[i] = packSchema.parse({ ...old, links, cards: next });
  }
  const changed =
    labeled > 0 ||
    added > 0 ||
    packs.some((p, i) => p.links.length !== current[i]?.links.length);
  return {
    bank,
    packs: changed
      ? packs.map((p) =>
          p.certification === bank.id ? { ...p, edition: bank.edition } : p,
        )
      : current,
    changed,
    conflicts,
    added,
    labeled,
    cards,
    duplicates,
  };
}
