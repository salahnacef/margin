import { correct, lookup, shuffled, type Study, type Item } from "./study";
import type { Pack } from "./pack";
export const category = (p: Pack) =>
  JSON.stringify([p.certification ?? "", p.topic, p.course]);
export const subject = (p: Pack) =>
  JSON.stringify([category(p), p.subject ?? p.lesson]);
export const questionId = (i: Item) => [i.pack, i.card, i.q].join("/");
export type Review = {
  streak: number;
  lastSession?: string;
  lastTick: number;
  group: string;
  weak: "wrong" | "guess" | null;
  last: number;
  attempts: number;
};
export function reviews(s: Study) {
  const records = new Map<string, Review>(),
    ticks = new Map<string, number>(),
    turns = new Map<string, number>();
  const sessions = new Map<
    string,
    { groups: Set<string>; touched: Set<string> }
  >();
  const now = (g: string) => ticks.get(g) ?? 0;
  for (const [index, a] of s.history.entries()) {
    const { pack, question } = lookup(s.packs, a.item);
    const id = questionId(a.item),
      group = category(pack);
    const prev = records.get(id);
    const weak = !correct(question, a.selected)
      ? "wrong"
      : a.guessed
        ? "guess"
        : null;
    const streak =
      !a.session || weak
        ? 0
        : Math.min(
            2,
            (prev?.streak ?? 0) + Number(prev?.lastSession !== a.session),
          );
    records.set(id, {
      group,
      streak,
      lastSession: a.session,
      lastTick: now(group),
      weak: weak ?? (streak === 2 ? null : (prev?.weak ?? null)),
      last: index,
      attempts: (prev?.attempts ?? 0) + 1,
    });
    if (!a.session) continue;
    const session = sessions.get(a.session) ?? {
      groups: new Set<string>(),
      touched: new Set<string>(),
    };
    session.groups.add(group);
    session.touched.add(id);
    sessions.set(a.session, session);
    if (a.complete) {
      for (const g of session.groups) ticks.set(g, now(g) + 1);
      for (const q of session.touched) {
        const record = records.get(q)!;
        record.lastTick = now(record.group);
        turns.set(record.group, (turns.get(record.group) ?? 0) + 1);
      }
      sessions.delete(a.session);
    }
  }
  function rank(i: Item) {
    const r = records.get(questionId(i));
    if (!r || (r.streak === 2 && now(r.group) - r.lastTick >= 2)) return 0;
    return r.weak === "wrong" ? 1 : r.weak === "guess" ? 2 : 3;
  }
  return { records, rank, turns };
}
export function catalog(s: Study) {
  const groups = new Map<
    string,
    {
      id: string;
      name: string;
      topic: string;
      subjects: Map<string, { id: string; name: string; items: Item[] }>;
    }
  >();
  for (const p of s.packs) {
    const id = category(p),
      sub = subject(p);
    if (!groups.has(id))
      groups.set(id, {
        id,
        name: p.course,
        topic: p.topic,
        subjects: new Map(),
      });
    const group = groups.get(id)!;
    if (!group.subjects.has(sub))
      group.subjects.set(sub, {
        id: sub,
        name: p.subject ?? p.lesson,
        items: [],
      });
    for (const card of p.cards)
      for (const q of card.questions)
        group.subjects.get(sub)!.items.push({
          pack: p.id,
          card: card.id,
          q: q.id,
          order: q.options.map((_, i) => i),
        });
  }
  return [...groups.values()].map((g) => ({
    ...g,
    subjects: [...g.subjects.values()],
  }));
}
export type Group = ReturnType<typeof catalog>[number];
export const capacity = (g: Group) =>
  g.subjects.reduce((n, x) => n + x.items.length, 0);
export function distribute(limits: number[], total: number, offset = 0) {
  const counts = limits.map(() => 0);
  while (total > 0) {
    const before = total;
    for (let j = 0; j < limits.length && total > 0; j++) {
      const i = (j + offset) % limits.length;
      if (counts[i] < limits[i]) {
        counts[i]++;
        total--;
      }
    }
    if (before === total) break;
  }
  return counts;
}
export function plan(s: Study, groups = catalog(s)) {
  const { rank, turns } = reviews(s);
  const counts: Record<string, number> = {},
    items: Item[] = [];
  const selected =
    s.counts ??
    Object.fromEntries(
      groups.flatMap((g) =>
        g.subjects.map((x) => [
          x.id,
          s.topics.includes(g.topic) ? Math.min(5, x.items.length) : 0,
        ]),
      ),
    );
  for (const topic of s.topics)
    for (const g of groups.filter((g) => g.topic === topic)) {
      const total = s.totals?.[g.id];
      const limits = g.subjects.map((x) =>
        selected[x.id] ? x.items.length : 0,
      );
      const split =
        total === undefined
          ? g.subjects.map((x) => Math.min(x.items.length, selected[x.id] ?? 0))
          : distribute(limits, total, turns.get(g.id) ?? 0);
      g.subjects.forEach((x, i) => {
        counts[x.id] = split[i];
        if (!split[i]) return;
        const pool = shuffled(x.items).sort((a, b) => rank(a) - rank(b));
        for (const q of pool.slice(0, split[i]))
          items.push({ ...q, order: shuffled(q.order) });
      });
    }
  const cards = new Set(items.map((i) => i.pack + "/" + i.card)).size;
  return { items, cards, counts, selected };
}
