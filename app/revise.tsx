import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  ArrowUpRight,
  Eye,
  EyeOff,
  CornerDownRight,
} from "lucide-react";
import { type Controls } from "./ui";
export function Revise({
  s,
  go,

  packId,
  cardId,
}: Controls & { packId?: string; cardId?: string }) {
  const pack = s.packs.find((p) => p.id === packId) ?? s.packs[0];
  const card = pack.cards.find((c) => c.id === cardId) ?? pack.cards[0];
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState(false);
  const reveal = !hidden || shown;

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
              {card.details.map((d) => (
                <div key={d.id} className="detail">
                  <p>{d.text}</p>
                </div>
              ))}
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
