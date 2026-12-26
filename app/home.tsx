import { useState, useMemo } from "react";
import { ArrowRight, ChevronDown, RotateCcw } from "lucide-react";
import { type Controls, Tick, count, toggle } from "./ui";
import { catalog, plan, capacity, type Group } from "../lib/planner";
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
  const open = s.expanded ?? [];
  const expand = (expanded: string[]) => update({ ...s, expanded });
  const groups = useMemo(() => catalog(s), [s.packs]);
  const rows = [...new Set(groups.map((g) => g.topic))];
  const { items, counts, selected } = useMemo(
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
  const resume = s.run && s.run.phase !== "summary";
  const all = groups.every((g) => g.subjects.every((x) => selected[x.id]));
  const ordered = [...selection, ...rows.filter((v) => !selection.includes(v))];
  return (
    <>
      <div className="quiz-heading">
        <h1>Practice</h1>
        <div className="quiz-start">
          <strong aria-live="polite">{count(items.length, "question")}</strong>
          <button
            type="button"
            className="primary"
            disabled={!items.length}
            onClick={() => launch(items)}
          >
            {resume ? "Start new quiz" : "Start quiz"}
            <ArrowRight />
          </button>
        </div>
      </div>
      {resume && s.run && (
        <button type="button" className="resume" onClick={() => go("Session")}>
          <RotateCcw />
          Resume quiz ({s.run.answers.length} of {s.run.items.length} answered)
          <ArrowRight />
        </button>
      )}
      <div className="legend">
        <span>Topics</span>
        <button type="button" onClick={() => check(groups, !all)}>
          {all ? "Clear all" : "Select all"}
        </button>
      </div>
      <div className="timetable">
        {ordered.map((v) => {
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
    </>
  );
}
