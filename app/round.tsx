import { useEffect } from "react";
import { ArrowRight, Check, X, Flag, Pause, BookOpen } from "lucide-react";
import { Tick, toggle, count, type Controls } from "./ui";
import { correct, lookup, submit } from "../lib/study";
export function Round({ s, go, update }: Controls) {
  const run = s.run!;
  const { phase, items, answers } = run;
  const { draft: selected = [], guess = false } = run;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [run.answers.length, phase]);
  const feedback = phase === "feedback";
  const index = answers.length - Number(feedback || phase === "summary");
  const item = items[index];
  const { pack, card, question: q } = lookup(s.packs, item);
  const multi = q.options.filter((o) => o.correct).length > 1;
  const last = answers.at(-1);
  const picked = feedback ? last!.selected : selected;
  const right = correct(q, picked);
  const modify = (patch: Partial<typeof run>) =>
    update({ ...s, run: { ...run, ...patch } });
  if (phase === "summary") {
    const score = answers.filter((a) =>
      correct(lookup(s.packs, a.item).question, a.selected),
    ).length;
    return (
      <section className="reader">
        <h1>Quiz complete</h1>
        <p className="lead">
          {score} of {answers.length} questions correct.{" "}
          {count(answers.filter((a) => a.guessed).length, "guess")}.
        </p>
        <h2>Review your answers</h2>
        {answers.map((a) => {
          const { pack, card, question } = lookup(s.packs, a.item);
          const ok = correct(question, a.selected);
          return (
            <details key={[pack.id, card.id, question.id].join("/")}>
              <summary>
                {card.label} / {ok ? "Correct" : "Incorrect"}
                {a.guessed ? " (guessed)" : ""}
              </summary>
              <p>{question.prompt}</p>
              {question.options.map((o, i) => (
                <p key={i} className="hint">
                  {a.selected.includes(i) ? "You chose " : ""}
                  {o.text} {o.correct ? "✓" : "✗"} {o.why}
                </p>
              ))}

              <button
                type="button"
                className="link"
                onClick={() => go("Revise", pack.id, card.id)}
              >
                <BookOpen />
                Open board
              </button>
            </details>
          );
        })}
        <div className="actions">
          <button
            type="button"
            className="primary"
            onClick={() => go("Practice")}
          >
            Done
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="reader">
      <div className="line">
        <strong>
          {pack.topic} / {index + 1} of {items.length}
        </strong>
        <button type="button" onClick={() => go("Practice")}>
          <Pause />
          Pause
        </button>
      </div>
      <div className="steps">
        {items.map((_, i) => (
          <span key={i} className={i <= index ? "filled" : ""} />
        ))}
      </div>
      <small>{pack.lesson}</small>
      <>
        <h1>{q.prompt}</h1>
        {feedback &&
          q.references?.map((link, i) => (
            <p key={link}>
              <a
                className="link"
                href={link}
                target="_blank"
                rel="noopener noreferrer"
              >
                Source {i + 1} · {new URL(link).hostname}
              </a>
            </p>
          ))}
        {!feedback ? (
          <p>{multi ? "Choose all that apply." : "Choose one answer."}</p>
        ) : (
          <h2 className={right ? "emph" : "error"} role="status">
            {right ? "Correct" : "Not quite"}
            {last!.guessed ? " (guessed)" : ""}
          </h2>
        )}
        {item.order.map((i) => {
          const option = q.options[i];
          const on = picked.includes(i);
          return feedback ? (
            <div
              key={i}
              className={
                "option reviewed " + (option.correct ? "good" : on ? "bad" : "")
              }
            >
              <span>{option.correct ? <Check /> : <X />}</span>
              <div>
                <strong>{option.text}</strong>
                {on && " (your choice)"}
                <p>{option.why}</p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="option"
              aria-pressed={on}
              key={i}
              onClick={() =>
                modify({ draft: multi ? toggle(selected, i) : [i] })
              }
            >
              <Tick round={!multi} on={on} />
              {option.text}
            </button>
          );
        })}
        {!feedback ? (
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={!selected.length}
              onClick={() => {
                update(submit(s, selected, guess));
              }}
            >
              Check answer
            </button>
            <button
              type="button"
              aria-pressed={guess}
              onClick={() => modify({ guess: !guess })}
            >
              <Flag />I guessed{guess && <Check />}
            </button>
          </div>
        ) : (
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() =>
                modify({
                  phase: answers.length === items.length ? "summary" : "choose",
                  missed: [],
                })
              }
            >
              {answers.length === items.length
                ? "See results"
                : "Next question"}
              <ArrowRight />
            </button>
            <button
              type="button"
              onClick={() => go("Revise", pack.id, card.id)}
            >
              Open board
            </button>
          </div>
        )}
      </>
    </section>
  );
}
