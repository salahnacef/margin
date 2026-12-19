import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Plus,
  RotateCcw,
} from "lucide-react";
import { type Controls, Tick, count, toggle, age } from "./ui";
import { choices, practice, progress, lookup } from "../lib/study";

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

  const minutes = Math.ceil((items.length * (quiz ? 60 : 100)) / 60);
  const schedule = new Map<string, number[]>();
  for (const [index, item] of items.entries()) {
    const { pack } = lookup(s.packs, item);
    const id = quiz ? pack.id : pack.topic;
    const slots = schedule.get(id) ?? [];
    slots.push(index);
    schedule.set(id, slots);
  }
  const ordered = quiz
    ? rows
    : [...selection, ...rows.filter((v) => !selection.includes(v))];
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
              ? "Select a " + (quiz ? "lesson" : "topic") + " to begin"
              : quiz
                ? count(items.length, "question")
                : count(items.length, "recall card") +
                  " and " +
                  count(items.length, "scenario")}
          </small>
        </div>
        {quiz && (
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
            <ChevronDown aria-hidden="true" />
          </label>
        )}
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
        <span>
          {quiz ? "Lessons" : "Topics"} ({selection.length})
        </span>
        <button
          type="button"
          onClick={() => change(selection.length === rows.length ? [] : rows)}
        >
          {selection.length === rows.length ? "Clear all" : "Select all"}
        </button>
      </div>
      <div className="timetable" ref={table}>
        {ordered.map((v, i) => {
          const group = pool.filter((x) =>
            quiz ? x.pack.id === v : x.pack.topic === v,
          );
          const packs = [...new Set(group.map((row) => row.pack))];
          const slots = schedule.get(v) ?? [];
          const due = group.filter((c) => c.due).length;
          const seen = s.history.findLast((a) =>
            packs.some((p) => p.id === a.item.pack),
          );
          const checked = selection.includes(v);
          const amount = quiz
            ? count(group.flatMap((g) => g.questions).length, "question")
            : count(checked ? slots.length : group.length, "card");
          const subtitle = quiz
            ? packs[0].course
            : packs.length === 1
              ? packs[0].lesson
              : count(packs.length, "lesson");
          return (
            <div key={v} className={"route-row" + (checked ? " selected" : "")}>
              <button
                type="button"
                className="pick"
                aria-pressed={checked}
                onClick={() => change(toggle(selection, v))}
              >
                {!quiz && (
                  <span className="timing">
                    {checked ? offset(slots[0] * 100) : ""}
                  </span>
                )}
                <span className="subject">
                  {name(v)}
                  <small>{subtitle}</small>
                </span>
                <small className="available">
                  {amount}
                  {!quiz && (due || seen) ? (
                    <span>{due ? due + " due" : age(seen!.at)}</span>
                  ) : null}
                </small>
                <Tick on={checked} />
              </button>
              {!quiz && (
                <div className="moves">
                  <button
                    type="button"
                    aria-label={"Move " + v + " up"}
                    disabled={!checked || i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ChevronUp />
                  </button>
                  <button
                    type="button"
                    aria-label={"Move " + v + " down"}
                    disabled={!checked || i === selection.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ChevronDown />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="schedule-end">
        <span>
          {quiz
            ? "Unseen questions come first"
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
