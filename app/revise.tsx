import { useState } from "react";
import {
  ArrowDown,
  ChevronDown,
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  CornerDownRight,
  RotateCcw,
} from "lucide-react";
import { choices, progress, key, lookup, correct, day } from "../lib/study";
import { age, count, type Controls } from "./ui";
import { csv, download } from "../lib/files";
export function Revise({
  s,
  go,
  launch,
  packId,
  cardId,
}: Controls & { packId?: string; cardId?: string }) {
  const pack = s.packs.find((p) => p.id === packId) ?? s.packs[0];
  const card = pack.cards.find((c) => c.id === cardId) ?? pack.cards[0];
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState(false);
  const reveal = !hidden || shown;
  const points = progress(s);
  const name = (id: string) => pack.cards.find((c) => c.id === id)!.label;
  const select = (id: string) => {
    go("Revise", pack.id, id);
    setShown(true);
    requestAnimationFrame(() =>
      document
        .querySelector(".board .notes")
        ?.scrollIntoView({ block: "nearest" }),
    );
  };
  const source = pack.source ? new URL(pack.source) : null;
  if (
    source &&
    card.timestamp !== undefined &&
    /(^|\.)(youtube\.com|youtu\.be)$/.test(source.hostname)
  )
    source.searchParams.set("t", card.timestamp + "s");
  return (
    <>
      <div className="heading">
        <h1>Revision boards</h1>
        <div className="lesson-picker">
          <span aria-hidden="true">
            {pack.lesson}
            <small>{pack.course}</small>
          </span>
          <ChevronDown aria-hidden="true" />
          <select
            aria-label="Lesson"
            value={pack.id}
            onChange={(e) => {
              setShown(false);
              go("Revise", e.target.value);
            }}
          >
            {s.packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.lesson} ({p.course})
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="split board">
        <section>
          <div className="line">
            <h2>{pack.lesson}</h2>
            <button
              type="button"
              className="link"
              aria-pressed={hidden}
              onClick={() => {
                setHidden(!hidden);
                setShown(false);
              }}
            >
              {hidden ? <Eye /> : <EyeOff />}
              {hidden ? "Show labels" : "Hide labels"}
            </button>
          </div>
          <div className={"diagram " + pack.board}>
            {pack.board === "map" && (
              <strong className="root">{pack.lesson}</strong>
            )}
            {pack.cards.map((c, i) => {
              const active = card.id === c.id;
              const visible = !hidden || (active && shown);
              const weak = c.details.filter(
                (d) => points.get(key(pack.id, c.id, d.id))?.weak,
              ).length;
              const outgoing = pack.links.filter((l) => l.from === c.id);
              return (
                <div key={c.id} className="node">
                  {pack.board === "process" && i > 0 && (
                    <ArrowDown className="connector" />
                  )}
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => select(c.id)}
                  >
                    <span className="num">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="grow">
                      {visible ? c.label : "Reveal step " + (i + 1)}
                      {pack.board === "comparison" && visible && (
                        <small>{c.summary}</small>
                      )}
                    </span>
                    {weak > 0 && <small>{weak} missed</small>}
                  </button>
                  {outgoing.map((l, j) => (
                    <button
                      type="button"
                      key={j}
                      className="edge"
                      onClick={() => select(l.to)}
                    >
                      <CornerDownRight />
                      {l.label}
                      <ArrowRight />
                      {hidden
                        ? "Step " +
                          (pack.cards.findIndex((c) => c.id === l.to) + 1)
                        : name(l.to)}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
        <aside className="notes" aria-live="polite">
          {reveal ? (
            <>
              <h2>{card.label}</h2>
              <p>{card.summary}</p>
              {card.details.map((d) => {
                const info = points.get(key(pack.id, card.id, d.id));
                return (
                  <div
                    key={d.id}
                    className={"detail" + (info?.weak ? " weak" : "")}
                  >
                    <p>{d.text}</p>
                    {info && (
                      <small>
                        {info.weak ? "Missed or guessed. " : ""}
                        {info.due <= Date.now()
                          ? "Due for review"
                          : "Review in " +
                            count(
                              Math.ceil((info.due - Date.now()) / day),
                              "day",
                            )}
                      </small>
                    )}
                  </div>
                );
              })}
              {source && (
                <a
                  href={source.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline"
                >
                  Open source{" "}
                  {card.timestamp !== undefined
                    ? "at " +
                      Math.floor(card.timestamp / 60) +
                      ":" +
                      String(card.timestamp % 60).padStart(2, "0")
                    : ""}
                  <ArrowUpRight />
                </a>
              )}
              <button
                type="button"
                className="primary full"
                onClick={() =>
                  launch(
                    [
                      choices(s).find(
                        (row) =>
                          row.pack.id === pack.id && row.card.id === card.id,
                      )!.questions[0].item,
                    ],
                    "practice",
                  )
                }
              >
                Practice this card
                <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <h2>Recall the labels</h2>
              <p>Think of each part, then select it to check your answer.</p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
export function Missed({ s, go, launch }: Controls) {
  const map = progress(s),
    pool = choices(s);
  const weak = [...map.entries()]
    .filter(([, p]) => p.weak)
    .sort((a, b) => b[1].failures - a[1].failures);
  const total = s.history.reduce(
    (n, a) => n + (a.missed ? lookup(s.packs, a.item).card.details.length : 0),
    0,
  );
  const score = s.history.filter((a) =>
    correct(lookup(s.packs, a.item).question, a.selected),
  ).length;
  const recovered = [...map.values()].filter(
    (p) => !p.weak && p.failures,
  ).length;
  return (
    <section className="reader wide">
      <div className="line">
        <h1>Details I missed</h1>
        {!!weak.length && (
          <button
            type="button"
            className="secondary"
            onClick={() => download("margin-missed.csv", csv(s, true))}
          >
            Export missed CSV
          </button>
        )}
      </div>
      <div className="stats">
        <div>
          <small>Recalled details</small>
          <strong>
            {total
              ? total -
                s.history.flatMap((a) => a.missed ?? []).length +
                " / " +
                total
              : "No attempts"}
          </strong>
        </div>
        <div>
          <small>Correct answers</small>
          <strong>
            {s.history.length
              ? score + " / " + s.history.length
              : "No attempts"}
          </strong>
        </div>
        <div>
          <small>Recovered details</small>
          <strong>{recovered}</strong>
        </div>
      </div>
      {!weak.length ? (
        <p>
          No open mistakes. Missed details and guesses will appear here after
          you check an answer.
        </p>
      ) : (
        weak.map(([id, info]) => {
          const { pack, card, question } = lookup(s.packs, info.last.item);
          const point = card.details.find(
            (d) => key(pack.id, card.id, d.id) === id,
          )!;
          const wasMissed = info.last.missed?.includes(point.id);
          const picked = question.target === point.id;
          const options = question.options;
          const qs = pool.find(
            (row) => row.pack.id === pack.id && row.card.id === card.id,
          )!.questions;
          return (
            <article className="mistake" key={id}>
              <small>
                {pack.topic} / {card.label} / {age(info.at)} /{" "}
                {count(info.failures, "miss")}
              </small>
              <h2>{point.text}</h2>
              {wasMissed && (
                <p>You marked this detail as missed during recall.</p>
              )}
              {picked && (
                <>
                  <p>{question.prompt}</p>
                  <p className="hint">
                    {info.last.guessed ? "You guessed" : "You chose"} <br />
                    {info.last.selected.map((i) => options[i].text).join(" ")}
                  </p>
                  <p className="emph">
                    Correct answer
                    <br />
                    {options
                      .filter((o) => o.correct)
                      .map((o) => o.text)
                      .join(" ")}
                  </p>
                </>
              )}
              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    launch(
                      [(qs.find((q) => q.target === point.id) ?? qs[0]).item],
                      "practice",
                    )
                  }
                >
                  <RotateCcw />
                  Retry
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => go("Revise", pack.id, card.id)}
                >
                  Open board
                  <ArrowRight />
                </button>
                <small>
                  {info.due > Date.now()
                    ? "Check again after " +
                      new Date(info.due).toLocaleDateString("en-GB", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Due for review"}
                </small>
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}
