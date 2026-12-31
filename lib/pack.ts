import { z } from "zod";

export const id = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9_-]{0,79}$/,
    "Use a short lowercase ID with letters, digits, hyphens or underscores",
  );
const label = z.string().trim().min(1).max(120);
const prose = z.string().trim().min(1).max(1600);
const unique = (values: string[]) => new Set(values).size === values.length;
const source = z.url({ protocol: /^https$/ });
const question = z
  .strictObject({
    id,
    target: id,
    tasks: z.array(label).optional(),
    references: z.array(source).optional(),
    prompt: prose,
    options: z
      .array(
        z.strictObject({
          text: prose,
          correct: z.boolean(),
          why: prose,
          // Older notebooks have no labels. New imports require them in variety.ts.
          conceptId: z.string().max(80).optional(),
        }),
      )
      .min(2)
      .max(8),
  })
  .refine(
    (q) =>
      q.options.some((o) => o.correct) &&
      q.options.some((o) => !o.correct) &&
      unique(q.options.map((o) => o.text)),
    "Give distinct options with at least one right and one wrong answer",
  );

const card = z
  .strictObject({
    id,
    label,
    prompt: prose,
    summary: prose,
    timestamp: z.number().int().min(0).optional(),
    details: z
      .array(z.strictObject({ id, text: prose }))
      .min(1)
      .max(6),
    questions: z.array(question).min(1),
  })
  .refine(
    (c) =>
      unique(c.details.map((d) => d.id)) &&
      unique(c.questions.map((q) => q.id)),
    "Duplicate detail or question ID",
  )
  .refine(
    (c) => c.questions.every((q) => c.details.some((d) => d.id === q.target)),
    "Each question must target a detail on this card",
  );

export const packSchema = z
  .strictObject({
    version: z.literal(1),
    id,
    topic: label,
    course: label,
    lesson: label,
    subject: label.optional(),
    certification: id.optional(),
    edition: label.optional(),
    title: label.optional(),
    source: z.url({ protocol: /^https$/ }).optional(),
    board: z.enum(["process", "comparison", "architecture", "map"]),
    cards: z.array(card).min(1).max(100),
    links: z
      .array(z.strictObject({ from: id, to: id, label }))
      .max(300)
      .default([]),
  })
  .refine((p) => unique(p.cards.map((c) => c.id)), "Duplicate card ID")
  .refine(
    (p) =>
      p.links.every(
        (l) =>
          l.from !== l.to &&
          [l.from, l.to].every((key) => p.cards.some((c) => c.id === key)),
      ),
    "Links must join two different cards in this lesson",
  )
  .refine(
    (p) => p.board !== "architecture" || p.links.length > 0,
    "Architecture boards need connections",
  );
export type Pack = z.infer<typeof packSchema>;
export type Card = Pack["cards"][number];
export type Question = Card["questions"][number];
export function parsePack(input: unknown): Pack {
  const parsed = packSchema.safeParse(input);
  if (!parsed.success)
    throw new Error(
      parsed.error.issues
        .slice(0, 3)
        .map((i) => i.path.join(".") + " — " + i.message)
        .join("\n"),
    );
  return parsed.data;
}

// A label-only upgrade must preserve every existing choice, index and grade.
export function labelOnly(previous: Question, incoming: Question) {
  const options = previous.options.map((o, i) => ({
    ...o,
    conceptId: o.conceptId ?? incoming.options[i]?.conceptId,
  }));
  return JSON.stringify({ ...previous, options }) === JSON.stringify(incoming);
}

// An existing ID is a promise that historical answers still describe the same item.
function combine<T extends { id: string }>(
  original: T[],
  additions: T[],
  merge: (a: T, b: T) => T = identical,
) {
  const byId = new Map(original.map((x) => [x.id, x]));
  for (const row of additions) {
    const prev = byId.get(row.id);
    byId.set(row.id, prev ? merge(prev, row) : row);
  }
  return [...byId.values()];
}
function identical<T>(a: T, b: T) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Error(
      "An existing ID has changed content. Keep its original wording or assign new IDs.",
    );
  return a;
}
export function addPack(library: Pack[], incoming: Pack) {
  const next = combine(
    library,
    [incoming],
    ({ cards, links, ...meta }, { cards: extra, links: edges, ...header }) => {
      identical(meta, header);
      const joined = combine(
        cards,
        extra,
        (
          { questions, details, ...a },
          { questions: more, details: points, ...b },
        ) => ({
          ...identical(a, b),
          // Earlier answers were graded against exactly these details.
          details: identical(details, points),
          questions: combine(questions, more, (old, next) =>
            labelOnly(old, next) ? next : identical(old, next),
          ),
        }),
      );
      return parsePack({
        ...meta,
        cards: joined,
        links: [
          ...links,
          ...edges.filter(
            (e) =>
              !links.some(
                (l) =>
                  l.from === e.from && l.to === e.to && l.label === e.label,
              ),
          ),
        ],
      });
    },
  );
  if (JSON.stringify(library) === JSON.stringify(next))
    throw new Error(
      "This pack is already in your library. No changes were made.",
    );
  return next;
}
