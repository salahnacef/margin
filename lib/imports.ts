import { z } from "zod";
import { certification, mergeBank, type Certification } from "./certification";
import { packSchema, addPack, type Pack } from "./pack";
import { catalog, plan, subject } from "./planner";
import { readBackup } from "./recovery";
import { inspect, type Study } from "./study";
import { checkChoices, ImportIssues } from "./variety";

const aws = "aif-c01";

// Only the complete successor to the bundled legacy bank can offer a reset.
const requiredLessons = [
  "aif-learning-signals",
  "aif-choosing-the-task",
  "aif-models-and-inference",
  "aif-data-splits-and-fit",
  "aif-classification-metrics",
  "aif-error-and-ranking-metrics",
  "aif-speech-and-language",
  "aif-documents-vision-and-recommendations",
  "aif-experimentation-and-features",
  "aif-pipelines-and-model-governance",
  "aif-inference-patterns",
  "aif-catalogs-and-preparation",
  "aif-tokens-and-representations",
  "aif-model-families",
  "aif-reliability-and-business-value",
  "aif-choosing-an-aws-platform",
  "aif-agent-collaboration-and-tools",
  "aif-agent-runtime-and-identity",
  "aif-throughput-and-cost",
  "aif-knowledge-bases-and-rag",
  "aif-retrieval-quality",
  "aif-vector-stores-and-relationships",
  "aif-agents-and-actions",
  "aif-flows",
  "aif-sampling-and-output-limits",
  "aif-examples-and-decomposition",
  "aif-templates-and-prompt-management",
  "aif-training-and-customization",
  "aif-model-evaluation",
  "aif-evaluating-a-workflow",
  "aif-bias-and-robustness",
  "aif-guardrails",
  "aif-explainability-and-transparency",
  "aif-human-oversight-and-impact",
  "aif-instruction-integrity",
  "aif-access-and-data-protection",
  "aif-audit-and-compliance-evidence",
  "aif-observability-and-data-lifecycle",
  "aif-feedback-and-training-data",
  "aif-agent-safeguards",
  "aif-data-and-deep-learning",
];

function replacement(s: Study, bank: Certification, old: Pack[]) {
  const ids = new Set(
    bank.lessons.filter((l) => l.cards.length >= 2).map((l) => l.id),
  );
  if (!requiredLessons.every((id) => ids.has(id)))
    throw Error(
      "Choose the complete updated AWS certification file to replace the old bank.",
    );
  const retired = new Set(old.map((p) => p.id));
  const other = s.packs.filter((p) => !retired.has(p.id));
  const edition = mergeBank(other, bank);
  if (edition.conflicts.length)
    throw Error("A lesson ID is in use outside this certification.");
  const packs = edition.packs;
  const affected = !!s.run?.items.some((i) => retired.has(i.pack));
  const removed = s.history.filter((a) => retired.has(a.item.pack));
  // Retain completion credit for other categories if AWS was the session's last item.
  const ended = new Set(
    removed.flatMap((a) => (a.session && a.complete ? [a.session] : [])),
  );
  const history = s.history.filter((a) => !retired.has(a.item.pack));
  for (let i = history.length - 1; i >= 0; i--) {
    const a = history[i];
    if (a.session && ended.delete(a.session))
      history[i] = { ...a, complete: true };
  }
  const topics = s.topics.filter((t) => packs.some((p) => p.topic === t));
  const next = { ...s, packs, history, topics, run: affected ? null : s.run };
  const counts = { ...plan(s).selected };
  const totals = { ...s.totals };
  for (const g of catalog({
    ...next,
    packs: packs.filter((p) => p.certification === aws),
  })) {
    let available = 0;
    for (const x of g.subjects) {
      counts[x.id] = Math.min(counts[x.id] ?? 0, x.items.length);
      if (counts[x.id]) available += x.items.length;
    }
    if (totals[g.id] !== undefined)
      totals[g.id] = Math.min(totals[g.id], available);
  }
  return {
    action: "replace-aws" as const,
    edition,
    removed: removed.length,
    discard: affected && s.run?.phase !== "summary",
    next: inspect({ ...next, counts, totals }),
  };
}

// Preserve question and option locations even for values rejected before
// the subject-level checks (for example a numeric or oversized concept ID).
function parseMaterial<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const issues = result.error.issues.map(({ path, message }) => {
    if (path.at(-1) !== "conceptId") return path.join(".") + " — " + message;
    let node: unknown = data;
    const parts: string[] = [];
    for (const key of path) {
      if (!node || typeof node !== "object") break;
      node = Reflect.get(node, key);
      if (typeof key !== "number") continue;
      if (
        node &&
        typeof node === "object" &&
        "id" in node &&
        typeof node.id === "string"
      )
        parts.push(node.id);
      else parts.push("option " + (key + 1));
    }
    return (
      parts.join(" / ") +
      " needs a conceptId (1–80 lowercase letters, digits, hyphens or underscores)."
    );
  });
  if (result.error.issues.some((i) => i.path.at(-1) === "conceptId"))
    throw new ImportIssues(issues);
  throw Error(issues.slice(0, 3).join("\n"));
}
export function previewFile(s: Study, data: unknown) {
  if (
    data &&
    typeof data === "object" &&
    "format" in data &&
    data.format === "margin-1"
  ) {
    return { action: "restore" as const, next: readBackup(data) };
  }
  if (
    data &&
    typeof data === "object" &&
    "version" in data &&
    data.version === 2
  ) {
    const bank = parseMaterial(certification, data);
    checkChoices(bank.lessons.map((l) => ({ ...l, certification: bank.id })));
    const old = s.packs.filter((p) => p.certification === aws);
    if (
      bank.id === aws &&
      /^\d+$/.test(bank.edition) &&
      Number(bank.edition) >= 2 &&
      old.some((p) =>
        p.cards.some((c) =>
          c.questions.some((q) => q.options.some((o) => !o.conceptId)),
        ),
      )
    )
      return replacement(s, bank, old);
    const edition = mergeBank(s.packs, bank);
    const { packs } = edition;
    checkChoices(
      packs,
      new Set(
        bank.lessons.map((l) => subject({ ...l, certification: bank.id })),
      ),
    );
    const first = packs[0];
    const next = {
      ...s,
      packs,
      topics: s.packs.length ? s.topics : [first.topic],
      counts: s.packs.length
        ? plan(s).selected
        : {
            [subject(first)]: Math.min(
              5,
              first.cards.reduce((n, c) => n + c.questions.length, 0),
            ),
          },
    };
    return { action: "add" as const, edition, next };
  }
  const pack = parseMaterial(packSchema, data);
  if (pack.certification)
    throw Error(
      "Import the complete certification instead of an individual certification lesson.",
    );
  checkChoices([pack]);
  const packs = addPack(s.packs, pack);
  checkChoices(packs, new Set([subject(pack)]));
  return {
    action: "lesson" as const,
    pack,
    next: { ...s, packs, topics: s.topics.length ? s.topics : [pack.topic] },
  };
}
export type Preview = ReturnType<typeof previewFile>;
export type FileRequest = { action: Preview["action"]; data: unknown };
