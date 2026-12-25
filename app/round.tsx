import { useEffect } from "react";
import { ArrowRight, Check, X, Flag, Pause, BookOpen } from "lucide-react";
import { Tick, toggle, count, type Controls } from "./ui";
import { correct, lookup, submit, needsRecall } from "../lib/study";
export function Round({ s, go, update }: Controls) {
  const run = s.run!;
  const { phase, items, answers, missed, mode } = run;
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
    const total = answers.reduce(
      (n, a) =>
        n + (a.missed ? lookup(s.packs, a.item).card.details.length : 0),
      0,
    );
    const lost = answers.flatMap((a) => a.missed ?? []).length;
    return (
      <section className="reader">
        <h1>{mode === "quiz" ? "Quiz" : "Session"} complete</h1>
        <p className="lead">
          {score} of {answers.length} scenarios correct.{" "}
          {count(answers.filter((a) => a.guessed).length, "guess")}.
          {total
            ? " You recalled " + (total - lost) + " of " + total + " details."
            : ""}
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
                {a.missed?.length ? " / " + a.missed.length + " missed" : ""}
              </summary>
              <p>{question.prompt}</p>
              {question.options.map((o, i) => (
                <p key={i} className="hint">
                  {a.selected.includes(i) ? "You chose " : ""}
                  {o.text} {o.correct ? "✓" : "✗"} {o.why}
                </p>
              ))}
              {card.details
                .filter((d) => a.missed?.includes(d.id))
                .map((d) => (
                  <p key={d.id}>
                    <b>Missed</b> {d.text}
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
          <button type="button" onClick={() => go("Missed")}>
            Details I missed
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
      {phase === "think" || phase === "reveal" ? (
        <>
          <h1>{card.prompt}</h1>
          {phase === "think" ? (
            <>
              <p>Answer in your head, then check the details.</p>
              <button
                type="button"
                className="primary"
                onClick={() => modify({ phase: "reveal" })}
              >
                Reveal answer <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <p key="answer" className="answer">
                {card.summary}
              </p>
              <h2>Mark only what you missed</h2>
              {card.details.map((d) => (
                <button
                  type="button"
                  key={d.id}
                  aria-pressed={missed.includes(d.id)}
                  className="option"
                  onClick={() => modify({ missed: toggle(missed, d.id) })}
                >
                  <Tick on={missed.includes(d.id)} />
                  {d.text}
                </button>
              ))}
              <button
                type="button"
                className="primary"
                onClick={() => modify({ phase: "choose" })}
              >
                {missed.length ? "Try the scenario" : "I recalled everything"}
                <ArrowRight />
              </button>
            </>
          )}
        </>
      ) : (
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
                  "option reviewed " +
                  (option.correct ? "good" : on ? "bad" : "")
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
                    phase:
                      answers.length === items.length
                        ? "summary"
                        : needsRecall(run)
                          ? "think"
                          : "choose",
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
      )}
    </section>
  );
}
