import { useRef, useState, useMemo } from "react";
import { flushSync } from "react-dom";
import {
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Plus,
  RotateCcw,
} from "lucide-react";
import { type Controls, Tick, count, toggle, age } from "./ui";
import { catalog, plan, capacity, type Group } from "../lib/planner";
import { progress, lookup } from "../lib/study";

function Dial({ minutes }: { minutes: number }) {
  return (
    <svg className="dial" aria-hidden="true" viewBox="-54 -54 108 108">
      {Array.from({ length: 60 }, (_, i) => (
        <path
          key={i}
          transform={"rotate(" + 6 * i + ")"}
          stroke="currentColor"
          strokeWidth={i % 5 ? 1.1 : 3.5}
          d={i % 5 ? "M0 -51V-47" : "M0 -51V-40"}
        />
      ))}
      <g
        style={{ transform: "rotate(" + 6 * minutes + "deg)" }}
        fill="var(--red)"
      >
        <path d="M-1.6 14v-50h3.2v50z" />
        <circle cy="-34" r="6.6" />
        <circle r="4" />
      </g>
    </svg>
  );
}
function offset(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

function Amount({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string>();
  return (
    <label className="quantity">
      <input
        aria-label={label + " questions"}
        type="text"
        inputMode="numeric"
        value={draft ?? String(value)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const raw = e.target.value;
          if (!/^\d*$/.test(raw)) return;
          const n = Math.min(max, Number(raw));
          setDraft(raw === "" ? "" : String(n));
          onChange(n);
        }}
        onBlur={() => setDraft(undefined)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      <span>/ {max}</span>
    </label>
  );
}

export function Home({ s, update, launch, go }: Controls) {
  const quiz = s.quiz ?? false,
    open = s.expanded ?? [];
  const setQuiz = (value: boolean) => update({ ...s, quiz: value });
  const expand = (expanded: string[]) => update({ ...s, expanded });
  const groups = useMemo(() => catalog(s), [s.packs]);
  const rows = [...new Set(groups.map((g) => g.topic))];
  const { items, cards, counts, selected } = useMemo(
    () => plan(s, groups),
    [s, groups],
  );
  const selection = s.topics;
  const forTopic = (name: string) => groups.filter((g) => g.topic === name);
  const sum = (g: Group) =>
    g.subjects.reduce((n, x) => n + (counts[x.id] ?? 0), 0);
  function commit(
    values: Record<string, number>,
    totals: Record<string, number>,
    order = selection,
  ) {
    const topics = [...new Set([...order, ...rows])].filter((t) =>
      forTopic(t).some((g) => g.subjects.some((x) => values[x.id] > 0)),
    );
    update({ ...s, counts: values, totals, topics });
  }
  function check(list: Group[], on: boolean) {
    const values = { ...selected },
      totals = { ...s.totals };
    for (const g of list) {
      delete totals[g.id];
      for (const x of g.subjects)
        values[x.id] = on ? Math.min(5, x.items.length) : 0;
    }
    commit(values, totals, list === groups ? rows : selection);
  }
  function edit(g: Group, n: number, child?: string) {
    const values = { ...selected },
      totals = { ...s.totals };
    if (child) {
      delete totals[g.id];
      for (const x of g.subjects)
        values[x.id] = x.id === child ? n : (counts[x.id] ?? 0);
    } else {
      const any = g.subjects.some((x) => values[x.id]);
      for (const x of g.subjects)
        values[x.id] = n && (!any || values[x.id]) ? 1 : 0;
      if (n) totals[g.id] = n;
      else delete totals[g.id];
    }
    commit(values, totals);
  }
  const change = (topics: string[]) => update({ ...s, topics });
  const table = useRef<HTMLDivElement>(null);
  const move = (i: number, by: number) => {
    const copy = selection.slice();
    copy.splice(i + by, 0, ...copy.splice(i, 1));
    const list = table.current;
    if (
      !list?.closest("[data-pointer]") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      change(copy);
      return;
    }
    // Move just the two labels and counts. Keep the time axis and controls fixed.
    const labels = [i, i + by].flatMap((index) =>
      Array.from(
        list.children[index].querySelectorAll<HTMLElement>(
          ".subject, .available",
        ),
      ),
    );
    const tops = labels.map((el) => el.getBoundingClientRect().top);
    labels.forEach((el) =>
      el.getAnimations().forEach((animation) => animation.cancel()),
    );
    flushSync(() => change(copy));
    const style = getComputedStyle(list);
    const duration = parseFloat(style.getPropertyValue("--dur-short"));
    const easing = style.getPropertyValue("--ease-in-out").trim();
    const distances = labels.map(
      (el, n) => tops[n] - el.getBoundingClientRect().top,
    );
    labels.forEach((el, n) => {
      if (distances[n])
        el.animate(
          [
            { transform: "translateY(" + distances[n] + "px)" },
            { transform: "translateY(0)" },
          ],
          { duration, easing, id: "reorder" },
        );
    });
  };
  const resume = s.run && s.run.phase !== "summary";
  const weak = [...progress(s).values()].filter((p) => p.weak);

  const startTimes = new Map<string, number>(),
    seen = new Set<string>();
  let seconds = 0;
  for (const item of items) {
    const { pack } = lookup(s.packs, item);
    if (!startTimes.has(pack.topic)) startTimes.set(pack.topic, seconds);
    const id = item.pack + "/" + item.card;
    seconds += 60 + (!quiz && !seen.has(id) ? 40 : 0);
    seen.add(id);
  }
  const minutes = Math.ceil(seconds / 60);
  const ordered = [...selection, ...rows.filter((v) => !selection.includes(v))];
  const all = groups.every((g) => g.subjects.every((x) => selected[x.id]));
  return (
    <>
      <div className="session-title">
        <h1>Study session</h1>
        <div className="modes">
          <button
            type="button"
            aria-pressed={!quiz}
            onClick={() => setQuiz(false)}
          >
            Mixed practice
          </button>
          <button
            type="button"
            aria-pressed={quiz}
            onClick={() => setQuiz(true)}
          >
            Focused quiz
          </button>
        </div>
      </div>
      {resume && (
        <button type="button" className="notice" onClick={() => go("Session")}>
          <RotateCcw />
          Resume {s.run!.mode} ({s.run!.answers.length} of {s.run!.items.length}{" "}
          answered)
          <ArrowRight />
        </button>
      )}
      <section className="plan" aria-label="Session overview">
        <Dial minutes={minutes} />
        <div className="meta" aria-live="polite">
          <strong>{minutes} min</strong>
          <small>
            {!items.length
              ? "Select a topic to begin"
              : quiz
                ? count(items.length, "question")
                : count(cards, "recall card") +
                  " and " +
                  count(items.length, "scenario")}
          </small>
        </div>

        <button
          type="button"
          className="primary start"
          disabled={!items.length}
          onClick={() => launch(items, quiz ? "quiz" : "practice")}
        >
          {resume ? "Start new " : "Start "}
          {quiz ? "quiz" : "session"}
          <ArrowRight />
        </button>
      </section>
      <div className="legend">
        <span>Topics ({selection.length})</span>
        <button type="button" onClick={() => check(groups, !all)}>
          {all ? "Clear all" : "Select all"}
        </button>
      </div>
      <div className="timetable" ref={table}>
        {ordered.map((v, i) => {
          const list = forTopic(v),
            checked = selection.includes(v),
            expanded = open.includes(v);
          const total = list.reduce((n, g) => n + sum(g), 0);
          const subtitle =
            list.length === 1 && list[0].subjects.length === 1
              ? list[0].subjects[0].name
              : list.length === 1
                ? "1 category"
                : list.length + " categories";
          return (
            <div
              key={v}
              className={"route-block" + (checked ? " selected" : "")}
            >
              <div className="route-row">
                <button
                  className="pick"
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => expand(toggle(open, v))}
                >
                  <span className="timing">
                    {checked ? offset(startTimes.get(v) ?? 0) : ""}
                  </span>
                  <span className="subject">
                    <span>
                      {v}
                      <ChevronDown />
                    </span>
                    <small>{subtitle}</small>
                  </span>
                  <small className="available">
                    {count(total, "question")}
                  </small>
                </button>
                <button
                  type="button"
                  className="topic-check"
                  aria-pressed={checked}
                  aria-label={"Select " + v}
                  onClick={() => check(list, !checked)}
                >
                  <Tick on={checked} />
                </button>
                {!quiz && (
                  <div className="moves">
                    {[-1, 1].map((by) => (
                      <button
                        type="button"
                        key={by}
                        aria-label={"Move " + v + (by < 0 ? " up" : " down")}
                        disabled={
                          !checked || i + by < 0 || i + by >= selection.length
                        }
                        onClick={() => move(i, by)}
                      >
                        {by < 0 ? <ChevronUp /> : <ChevronDown />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {expanded && (
                <div className="branches">
                  {list.map((g) => {
                    const unfolded = open.includes(g.id);
                    const max =
                      g.subjects.reduce(
                        (m, x) => m + (selected[x.id] ? x.items.length : 0),
                        0,
                      ) || capacity(g);
                    return (
                      <section key={g.id}>
                        <div className="branch">
                          <button
                            type="button"
                            aria-expanded={unfolded}
                            onClick={() => expand(toggle(open, g.id))}
                          >
                            <ChevronDown />
                            <span>
                              {g.name}
                              <small>
                                {count(g.subjects.length, "subject")}
                              </small>
                            </span>
                          </button>
                          <Amount
                            label={g.name}
                            value={sum(g)}
                            max={max}
                            onChange={(n) => edit(g, n)}
                          />
                          <button
                            type="button"
                            aria-label={"Select category " + g.name}
                            aria-pressed={sum(g) > 0}
                            onClick={() => check([g], !sum(g))}
                          >
                            <Tick on={sum(g) > 0} />
                          </button>
                        </div>
                        {unfolded &&
                          g.subjects.map((x) => (
                            <div key={x.id} className="branch leaf">
                              <button
                                type="button"
                                aria-pressed={!!selected[x.id]}
                                onClick={() =>
                                  edit(
                                    g,
                                    selected[x.id]
                                      ? 0
                                      : Math.min(5, x.items.length),
                                    x.id,
                                  )
                                }
                              >
                                <Tick on={!!selected[x.id]} />
                                {x.name}
                              </button>
                              <Amount
                                label={x.name}
                                value={counts[x.id] ?? 0}
                                max={x.items.length}
                                onChange={(n) => edit(g, n, x.id)}
                              />
                            </div>
                          ))}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="schedule-end">
        <span>
          {quiz
            ? "New questions and reviews come first"
            : "Estimated times from the start of practice"}
        </span>
        <button type="button" onClick={() => go("Library")}>
          <Plus />
          Import a study pack
        </button>
      </div>
      {s.history.length > 0 && (
        <section className="recent">
          <h2>Last practice</h2>
          <button type="button" className="topic" onClick={() => go("Missed")}>
            <span className="grow">
              {lookup(s.packs, s.history.at(-1)!.item).pack.lesson}
              <small>{age(s.history.at(-1)!.at)}</small>
            </span>
            {count(weak.length, "detail")} to review
            <ArrowRight />
          </button>
        </section>
      )}
    </>
  );
}
