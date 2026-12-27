import { z } from "zod";
import { id, packSchema, type Pack, type Question } from "./pack";
const indices = z
  .array(z.number().int().min(0).max(7))
  .max(8)
  .refine((a) => a.length === new Set(a).size);
const item = z.strictObject({ pack: id, card: id, q: id, order: indices });
export type Item = z.infer<typeof item>;
const answer = z.strictObject({
  item,
  session: id.optional(),
  position: z.number().int().nonnegative().optional(),
  complete: z.boolean().optional(),
  mode: z.enum(["practice", "quiz"]).optional(),
  at: z.number().int().min(0).max(8640000000000000),
  missed: z.array(id).nullable(),
  selected: indices,
  guessed: z.boolean(),
  skipped: z.literal(true).optional(),
});
export type Answer = z.infer<typeof answer>;
const run = z.strictObject({
  session: id.optional(),
  items: z.array(item).min(1),
  answers: z.array(answer),
  mode: z.enum(["practice", "quiz"]),
  phase: z.enum(["think", "reveal", "choose", "feedback", "summary"]),
  missed: z.array(id),
  draft: indices.optional(),
  guess: z.boolean().optional(),
});
export type Run = z.infer<typeof run>;
const data = z.strictObject({
  format: z.literal("margin-1"),
  packs: z.array(packSchema),
  quiz: z.boolean().optional(),
  expanded: z.array(z.string()).optional(),
  counts: z.record(z.string(), z.number().int().nonnegative()).optional(),
  totals: z.record(z.string(), z.number().int().nonnegative()).optional(),
  topics: z.array(z.string().max(120)),
  history: z.array(answer),
  run: run.nullable(),
});
export type Study = z.infer<typeof data>;
export const fresh = (packs: Pack[] = []): Study => ({
  format: "margin-1",
  packs,
  topics: [...new Set(packs.map((p) => p.topic))].slice(0, 3),
  history: [],
  run: null,
});
export function lookup(packs: Pack[], item: Item) {
  const pack = packs.find((p) => p.id === item.pack)!;
  const card = pack.cards.find((c) => c.id === item.card)!;
  const question = card.questions.find((q) => q.id === item.q)!;
  if (
    item.order.length !== question.options.length ||
    item.order.some((i) => !question.options[i])
  )
    throw Error("Invalid option order");
  return { pack, card, question };
}
export const correct = (q: Question, picks: number[]) =>
  picks.length > 0 &&
  q.options.every((o, i) => o.correct === picks.includes(i));
export const key = (pack: string, card: string, detail: string) =>
  [pack, card, detail].join("/");
export const same = (a: Item, b: Item) =>
  a.pack === b.pack && a.card === b.card && a.q === b.q;
export const day = 86400000;
export type Progress = {
  due: number;
  level: number;
  weak: boolean;
  failures: number;
  at: number;
  last: Answer;
};
export function progress({ packs, history }: Study) {
  const map = new Map<string, Progress>();
  for (const attempt of history) {
    const { item, at, missed, selected, guessed } = attempt;
    const { pack, card, question } = lookup(packs, item);
    for (const d of card.details) {
      const target = question.target === d.id;
      if (missed === null && !target) continue;
      const k = key(pack.id, card.id, d.id);
      const prev = map.get(k);
      const failed =
        missed?.includes(d.id) ||
        (target && (guessed || !correct(question, selected)));
      // Recognition can flag a weakness, but can't advance a recall interval.
      if (!failed && prev && (missed === null || at < prev.due)) continue;
      const level =
        failed || missed === null ? 0 : Math.min((prev?.level ?? 0) + 1, 4);
      map.set(k, {
        at,
        last: attempt,
        weak: !!failed,
        level,
        due: at + [1, 3, 7, 14, 30][level] * day,
        failures: (prev?.failures ?? 0) + Number(!!failed),
      });
    }
  }
  return map;
}
export function inspect(value: unknown) {
  const s = data.parse(value);
  if (
    new Set(s.packs.map((p) => p.id)).size !== s.packs.length ||
    new Set(s.topics).size !== s.topics.length ||
    s.topics.some((t) => !s.packs.some((p) => p.topic === t))
  )
    throw Error("Invalid library");
  const validate = (
    item: Item,
    missed: string[] | null,
    selected: number[] = [],
  ) => {
    const { card, question } = lookup(s.packs, item);
    if (
      missed?.some((d) => !card.details.some((x) => x.id === d)) ||
      selected.some((i) => !question.options[i])
    )
      throw Error("Unknown detail or option");
  };
  const seen = new Set<string>();
  for (const a of s.history) {
    if (a.session) {
      const at = a.session + "/" + a.position;
      if (seen.has(at)) throw Error("Repeated submission");
      seen.add(at);
    }
    validate(a.item, a.missed, a.selected);
    if (a.skipped ? a.selected.length || a.guessed : !a.selected.length)
      throw Error("Invalid answer");
  }
  if (s.run) {
    const { items, answers, phase, missed } = s.run;
    for (const i of items) validate(i, []);
    if (
      answers.length > items.length ||
      (phase === "summary" && answers.length !== items.length) ||
      (phase === "feedback" && !answers.length) ||
      JSON.stringify(answers) !==
        JSON.stringify(s.history.slice(s.history.length - answers.length)) ||
      answers.some((a, i) => !same(a.item, items[i]))
    )
      throw Error("Inconsistent session");
    if (phase !== "summary" && phase !== "feedback")
      validate(items[answers.length], missed, s.run.draft);
  }
  return s;
}
export const shuffled = <T>(xs: T[]) => {
  const copy = [...xs];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
export function choices(s: Study, now = Date.now()) {
  const details = progress(s);
  const lastUse = new Map<string, number>();
  for (const { item, at } of s.history)
    lastUse.set(key(item.pack, item.card, item.q), at);
  return s.packs
    .flatMap((pack) =>
      pack.cards.map((card) => {
        const points = card.details.map((d) =>
          details.get(key(pack.id, card.id, d.id)),
        );
        const due = points.filter((p): p is Progress => !!p && p.due <= now);
        const questions = card.questions
          .map((q) => {
            const target = details.get(key(pack.id, card.id, q.target));
            return {
              item: {
                pack: pack.id,
                card: card.id,
                q: q.id,
                order: shuffled(q.options.map((_, i) => i)),
              },
              last: lastUse.get(key(pack.id, card.id, q.id)) ?? 0,
              priority: target?.weak && target.due <= now ? 0 : 1,
              target: q.target,
            };
          })
          .sort((a, b) => a.priority - b.priority || a.last - b.last);
        return {
          pack,
          card,
          questions,
          due: due.length > 0,
          unseen: points.some((p) => !p),
          misses: due.reduce((n, p) => n + p.failures, 0),
          next: Math.min(...points.map((p) => p?.due ?? 0)),
        };
      }),
    )
    .sort((a, b) => b.misses - a.misses || a.next - b.next);
}
export function practice(s: Study, topics: string[], now = Date.now()) {
  const pool = choices(s, now);
  const groups = topics.map((t) => pool.filter((row) => row.pack.topic === t));
  const total = Math.max(6, topics.length);
  const plan = groups.map(() => [] as Item[]);
  let count = 0;
  while (count < total && groups.some((g) => g.length)) {
    for (const [i, group] of groups.entries()) {
      if (!group.length || count >= total) continue;
      const newSlot = count % 3 === 1;
      const pick =
        group.find((c) => (newSlot ? c.unseen : c.due)) ??
        group.find((c) => c.due || c.unseen) ??
        group[0];
      plan[i].push(pick.questions[0].item);
      group.splice(group.indexOf(pick), 1);
      count++;
    }
  }
  return plan.flat();
}
export function start(mode: Run["mode"], items: Item[]): Run {
  if (!items.length) throw Error("Select at least one lesson.");
  return {
    session: crypto.randomUUID(),
    mode,
    items,
    answers: [],
    phase: mode === "practice" ? "think" : "choose",
    missed: [],
  };
}
export function needsRecall(run: Run) {
  const next = run.items[run.answers.length];
  return (
    run.mode === "practice" &&
    !!next &&
    !run.answers.some(
      (a) => a.item.pack === next.pack && a.item.card === next.card,
    )
  );
}
export function submit(
  s: Study,
  selection: number[] | "skip",
  guessed = false,
  at = Date.now(),
): Study {
  const r = s.run!;
  const skipped = selection === "skip";
  if (r.phase !== "choose" || (skipped ? guessed : !selection.length))
    throw Error("Choose an answer");
  if (r.answers.length >= r.items.length) throw Error("Session complete");
  const record = {
    session: r.session,
    position: r.answers.length,
    complete: r.answers.length + 1 === r.items.length,
    mode: r.mode,
    item: r.items[r.answers.length],
    at,
    selected: skipped ? [] : selection,
    ...(skipped && { skipped: true as const }),
    guessed,
    missed: needsRecall(r) ? r.missed : null,
  };
  return {
    ...s,
    history: [...s.history, record],
    run: {
      ...r,
      draft: [],
      guess: undefined,
      answers: [...r.answers, record],
      phase: "feedback",
    },
  };
}
