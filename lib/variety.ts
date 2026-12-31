import { id, type Pack, type Question } from "./pack";
import { subject } from "./planner";

export class ImportIssues extends Error {
  constructor(public readonly issues: string[]) {
    super("Check the answer choices. Nothing was imported.");
  }
}

type Entry = { path: string; concepts: Set<string> };

// Keep the original question and option indices when upgrading older notebooks.
export function labelOnly(previous: Question, incoming: Question) {
  const options = previous.options.map((o, i) => ({
    ...o,
    conceptId: o.conceptId ?? incoming.options[i]?.conceptId,
  }));
  return JSON.stringify({ ...previous, options }) === JSON.stringify(incoming);
}

export function checkChoices(packs: Pack[], affected?: Set<string>) {
  const issues: string[] = [];
  const groups = new Map<
    string,
    { pairs: Map<string, Entry[]>; labels: Map<string, string> }
  >();
  for (const pack of packs) {
    const group = subject(pack);
    if (affected && !affected.has(group)) continue;
    if (!groups.has(group))
      groups.set(group, { pairs: new Map(), labels: new Map() });
    const { pairs, labels } = groups.get(group)!;
    const name = pack.course + " / " + (pack.subject ?? pack.lesson);
    for (const card of pack.cards)
      for (const q of card.questions) {
        const path = [pack.id, card.id, q.id].join("/");
        const concepts = new Set<string>();
        q.options.forEach((option, i) => {
          const value = option.conceptId;
          const where = name + " · " + path + " · option " + (i + 1);
          if (!value || !id.safeParse(value).success) {
            issues.push(
              where +
                " needs a conceptId (1–80 lowercase letters, digits, hyphens or underscores).",
            );
            return;
          }
          if (concepts.has(value))
            issues.push(where + " repeats " + value + " within the question.");
          concepts.add(value);
          const text = option.text
            .trim()
            .toLowerCase()
            .replace(/\s+/g, " ")
            .replace(/[.!?]+$/, "");
          const prior = labels.get(text);
          if (prior && prior !== value)
            issues.push(
              where +
                " uses " +
                value +
                " for a choice already labeled " +
                prior +
                ".",
            );
          else labels.set(text, value);
        });

        // Index unordered pairs instead of comparing every question with every other.
        const current = { path, concepts };
        const reported = new Set<Entry>();
        const ids = [...concepts].sort();
        for (let i = 0; i < ids.length; i++)
          for (let j = i + 1; j < ids.length; j++) {
            const pair = ids[i] + "/" + ids[j];
            const entries = pairs.get(pair) ?? [];
            for (const other of entries) {
              if (reported.has(other)) continue;
              reported.add(other);
              const shared = ids.filter((x) => other.concepts.has(x));
              issues.push(
                name +
                  " · " +
                  other.path +
                  " and " +
                  path +
                  " share " +
                  shared.join(", ") +
                  ". Limit shared concepts to one.",
              );
            }
            entries.push(current);
            pairs.set(pair, entries);
          }
      }
  }
  if (issues.length) throw new ImportIssues(issues);
}
