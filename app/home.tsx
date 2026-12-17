import { useState } from "react";
import {
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Clock3,
  Plus,
  Layers,
  BookOpenCheck,
  Network,
  BrainCircuit,
  Cloud,
  BookMarked,
  RotateCcw,
} from "lucide-react";
import { type Controls, Tick, count, toggle, age } from "./ui";
import { choices, practice, progress, lookup } from "../lib/study";

function SymbolFor({ name }: { name: string }) {
  const Icon = /aws|cloud/i.test(name)
    ? Cloud
    : /^ai|intelligence/i.test(name)
      ? BrainCircuit
      : /system|design/i.test(name)
        ? Network
        : BookMarked;
  return <Icon size={28} strokeWidth={1.45} className="symbol" aria-hidden />;
}
export function Home({ s, update, launch, go }: Controls) {
  const [quiz, setQuiz] = useState(false);
  const [lessons, setLessons] = useState(
    s.packs.filter((p) => s.topics.includes(p.topic)).map((p) => p.id),
  );
  const [size, setSize] = useState(5);
  const topics = [...new Set(s.packs.map((p) => p.topic))];
  const pool = choices(s);
  const selection = quiz ? lessons : s.topics;
  const rows = quiz ? s.packs.map((p) => p.id) : topics;
  const name = (v: string) =>
    quiz ? s.packs.find((p) => p.id === v)!.lesson : v;
  const change = (values: string[]) =>
    quiz ? setLessons(values) : update({ ...s, topics: values });
  const move = (i: number, by: number) => {
    const copy = selection.slice();
    copy.splice(i + by, 0, ...copy.splice(i, 1));
    change(copy);
  };
  const questions = selection
    .flatMap((id) =>
      pool.filter((row) => row.pack.id === id).flatMap((row) => row.questions),
    )
    .sort((a, b) => a.last - b.last);
  const items = quiz
    ? questions.slice(0, size).map((q) => q.item)
    : practice(s, selection);
  const resume = s.run && s.run.phase !== "summary";
  const weak = [...progress(s).values()].filter((p) => p.weak);
  return (
    <>
      <div className="heading">
        <h1>Build a session</h1>
        <div className="tabs">
          <button
            type="button"
            aria-pressed={!quiz}
            onClick={() => setQuiz(false)}
          >
            <Layers />
            Mixed practice
          </button>
          <button
            type="button"
            aria-pressed={quiz}
            onClick={() => setQuiz(true)}
          >
            <BookOpenCheck />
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
      <div className="split builder">
        <section>
          <div className="line">
            <h2>{quiz ? "Choose lessons" : "Choose topics"}</h2>
            <button
              className="link"
              type="button"
              onClick={() =>
                change(selection.length === rows.length ? [] : rows)
              }
            >
              {selection.length === rows.length ? "Clear all" : "Select all"}
            </button>
          </div>
          {rows.map((v) => {
            const group = pool.filter((x) =>
              quiz ? x.pack.id === v : x.pack.topic === v,
            );
            const seen = s.history
              .filter((a) => group.some((g) => g.pack.id === a.item.pack))
              .at(-1);
            const due = group.filter((c) => c.due).length;
            const checked = selection.includes(v);
            return (
              <button
                type="button"
                key={v}
                className="topic"
                aria-pressed={checked}
                onClick={() => change(toggle(selection, v))}
              >
                <SymbolFor name={group[0].pack.topic} />
                <span className="grow">
                  <strong>{name(v)}</strong>
                  <small>
                    {quiz
                      ? group[0].pack.course
                      : count(
                          new Set(group.map((x) => x.pack.id)).size,
                          "lesson",
                        ) +
                        " / " +
                        count(group.length, "card")}
                  </small>
                </span>
                <small className={due ? "emph" : ""}>
                  {quiz
                    ? count(
                        group.flatMap((g) => g.questions).length,
                        "question",
                      )
                    : due
                      ? due + " due"
                      : seen
                        ? age(seen.at)
                        : "New"}
                </small>
                <Tick on={checked} />
              </button>
            );
          })}
          <button
            type="button"
            className="link add"
            onClick={() => go("Library")}
          >
            <Plus />
            Import a study pack
          </button>
        </section>
        <aside className={quiz ? "paper" : "paper arrange"}>
          <div className="line">
            <h2>{quiz ? "Your quiz" : "Your session"}</h2>
            <small className="inline">
              <Clock3 />
              {items.length
                ? "~" + Math.ceil(items.length * (quiz ? 1 : 1.6)) + " min"
                : "0 min"}
            </small>
          </div>
          {quiz ? (
            <>
              <label>
                Number of questions
                <select
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                >
                  {[5, 10, 20, 50].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <p className="hint">
                {count(items.length, "question")} available in this quiz. Unseen
                questions come first.
              </p>
            </>
          ) : (
            <>
              <ol className="order">
                {selection.map((v, i) => (
                  <li key={v}>
                    <span className="num">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="grow">{v}</span>
                    <button
                      type="button"
                      disabled={!i}
                      aria-label={"Move " + v + " up"}
                      onClick={() => move(i, -1)}
                    >
                      <ChevronUp />
                    </button>
                    <button
                      type="button"
                      disabled={i === selection.length - 1}
                      aria-label={"Move " + v + " down"}
                      onClick={() => move(i, 1)}
                    >
                      <ChevronDown />
                    </button>
                  </li>
                ))}
              </ol>
              <p className="hint">
                {items.length
                  ? count(items.length, "recall card") +
                    " and " +
                    count(items.length, "scenario")
                  : "Select a topic to build your session."}
              </p>
            </>
          )}
          <button
            type="button"
            className="primary full"
            disabled={!items.length}
            onClick={() => launch(items, quiz ? "quiz" : "practice")}
          >
            {resume ? "Start new " : "Start "}
            {quiz ? "quiz" : "session"}
            <ArrowRight />
          </button>
        </aside>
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
