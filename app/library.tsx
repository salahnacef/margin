import { useState } from "react";
import { FileUp, Download, ArrowRight, Copy } from "lucide-react";
import { parsePack, addPack, type Pack } from "../lib/pack";
import { recoverNotebook as inspect } from "../lib/recovery";
import { type Study } from "../lib/study";
import { mergeBank, exportBank } from "../lib/certification";
import { plan, subject } from "../lib/planner";
import {
  expandPrompt,
  certCsv,
  authorPrompt,
  coachPrompt,
  download,
  csv,
} from "../lib/files";
import { type Controls, count } from "./ui";

function Prompt({ text, label }: { text: string; label: string }) {
  const [message, setMessage] = useState("");
  return (
    <details>
      <summary>{label}</summary>
      <button
        type="button"
        className="link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setMessage("Copied");
          } catch {
            setMessage("Select and copy the text below.");
          }
        }}
      >
        <Copy />
        Copy prompt
      </button>
      <small role="status">{message}</small>
      <textarea
        readOnly
        aria-label={label}
        value={text}
        onFocus={(e) => e.target.select()}
      />
    </details>
  );
}
type Preview =
  | { restore: Study }
  | { pack: Pack }
  | { edition: ReturnType<typeof mergeBank>; base: Pack[] };
export function Library({ s, update, go, ask }: Controls) {
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const banks = new Map(
    s.packs.flatMap((p) =>
      p.certification ? [[p.certification, p] as const] : [],
    ),
  );
  async function read(file: File) {
    setPreview(undefined);
    setError("");
    setBusy(true);
    try {
      const raw = JSON.parse(await file.text());
      if (raw?.format === "margin-1") {
        setPreview({ restore: inspect(raw) });
        return;
      }
      if (raw?.version === 2) {
        setPreview({ edition: mergeBank(s.packs, raw), base: s.packs });
        return;
      }
      const pack = parsePack(raw);
      addPack(s.packs, pack);
      setPreview({ pack });
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? "This file contains invalid JSON. Export a JSON study pack, not a CSV."
          : e instanceof Error
            ? e.message.slice(0, 480)
            : "Unable to read file.",
      );
    } finally {
      setBusy(false);
    }
  }
  function confirmImport() {
    if (!preview) return;
    if ("edition" in preview) {
      if (preview.base !== s.packs) {
        setPreview(undefined);
        setError(
          "Your library changed. Choose the file again to review additions.",
        );
        return;
      }
      const { bank, packs, added } = preview.edition;
      ask({
        title: "Add " + bank.title + "?",
        detail:
          count(added, "new question") +
          " will be added. Existing material, answers and paused sessions stay in place.",
        action: "Import certification",
        accept: () => {
          const first = packs[0];
          update({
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
          });
          setPreview(undefined);
          go("Practice");
        },
      });
      return;
    }
    if ("restore" in preview) {
      ask({
        title: "Restore this backup?",
        detail:
          "This replaces your lessons, answer history and current session. Changes made since the backup will be lost.",
        action: "Restore backup",
        accept: () => {
          update(preview.restore);
          setPreview(undefined);
          go("Practice");
        },
      });
      return;
    } else {
      const { pack } = preview;
      // Another device may have updated the library while the preview was open.
      let library: Pack[];
      try {
        library = addPack(s.packs, pack);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Preview has expired.");
        setPreview(undefined);
        return;
      }
      update({
        ...s,
        packs: library,
        topics: s.topics.length ? s.topics : [pack.topic],
      });
      go("Practice");
    }
    setPreview(undefined);
  }
  return (
    <>
      <div className={s.packs.length ? "heading" : "empty-upload"}>
        <h1>
          {s.packs.length ? "Study library" : "Upload your first study file"}
        </h1>
        {!s.packs.length && <p>Upload a JSON file to start practicing.</p>}
        <label className="primary file">
          <FileUp />
          Import JSON
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Import JSON"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
          />
        </label>
        {!s.packs.length && (
          <Prompt text={authorPrompt} label="View required format" />
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {preview && (
        <section className="preview">
          {"edition" in preview ? (
            <>
              <h2>{preview.edition.bank.title}</h2>
              <p>
                Edition {preview.edition.bank.edition} ·{" "}
                {count(preview.edition.bank.lessons.length, "lesson")}
              </p>
              <p>
                {preview.edition.changed
                  ? count(preview.edition.cards, "new card") +
                    " · " +
                    count(preview.edition.added, "new question")
                  : "Nothing to add."}{" "}
                · {count(preview.edition.duplicates, "unchanged question")}
              </p>
              {preview.edition.conflicts.length > 0 && (
                <details>
                  <summary>
                    Keeping your originals for{" "}
                    {count(preview.edition.conflicts.length, "conflict")}
                  </summary>
                  {preview.edition.conflicts.map((id) => (
                    <p key={id}>{id}</p>
                  ))}
                </details>
              )}
            </>
          ) : "restore" in preview ? (
            <>
              <h2>Restore backup</h2>
              <p>
                {count(preview.restore.packs.length, "lesson")} and{" "}
                {count(preview.restore.history.length, "answer")} will replace
                your current library.
              </p>
            </>
          ) : (
            <>
              <h2>{preview.pack.lesson}</h2>
              <p>
                {preview.pack.topic} / {preview.pack.course} /{" "}
                {preview.pack.board} board
              </p>
              {preview.pack.cards.map((c) => (
                <details key={c.id}>
                  <summary>
                    {c.label} / {count(c.questions.length, "question")}
                  </summary>
                  <p>{c.summary}</p>
                  <p>{c.prompt}</p>
                  {c.details.map((d) => (
                    <p key={d.id}>{d.text}</p>
                  ))}
                  {c.questions.map((q) => (
                    <p key={q.id}>{q.prompt}</p>
                  ))}
                </details>
              ))}
            </>
          )}
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={"edition" in preview && !preview.edition.changed}
              onClick={confirmImport}
            >
              {"restore" in preview ? "Restore backup" : "Add to library"}
            </button>
            <button type="button" onClick={() => setPreview(undefined)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      {!!s.packs.length && (
        <div className={banks.size ? "split certified" : "split"}>
          <section>
            <h2>{count(s.packs.length, "lesson")}</h2>

            {s.packs.map((p) => (
              <button
                type="button"
                className="topic"
                key={p.id}
                onClick={() => go("Revise", p.id)}
              >
                <span className="grow">
                  <small>
                    {p.topic} / {p.course}
                  </small>
                  <strong>{p.lesson}</strong>
                </span>
                <small>{count(p.cards.length, "card")}</small>
                <ArrowRight />
              </button>
            ))}
          </section>
          <aside className="notes">
            {Array.from(banks, ([code, p]) => (
              <section key={code} className="downloads">
                <h2>{p.title}</h2>
                <p className="hint">
                  Edition {p.edition} · {code.toUpperCase()}
                </p>
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    download(
                      code + ".json",
                      JSON.stringify(exportBank(s.packs, code), null, 2),
                    )
                  }
                >
                  <Download />
                  Complete certification JSON
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    download(code + "-performance.csv", certCsv(s, code))
                  }
                >
                  <Download />
                  Performance CSV
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    download(code + "-weaknesses.csv", certCsv(s, code, true))
                  }
                >
                  <Download />
                  Weaknesses CSV
                </button>
              </section>
            ))}
            <h2>Study with ChatGPT</h2>
            {banks.size > 0 && (
              <Prompt text={expandPrompt} label="Expand a certification" />
            )}
            <Prompt text={authorPrompt} label="Turn a transcript into a pack" />
            {s.packs.some((p) => !p.certification) && (
              <>
                <Prompt text={coachPrompt} label="Create follow-up practice" />
                <button
                  type="button"
                  className="secondary"
                  disabled={!s.history.length}
                  onClick={() => download("margin-results.csv", csv(s))}
                >
                  <Download />
                  Export results CSV
                </button>
              </>
            )}
            <h2>Backup</h2>
            <p className="hint">
              Save your lessons, history and active session. Use Import JSON to
              restore them.
            </p>
            <button
              type="button"
              className="link"
              onClick={() => download("margin-backup.json", JSON.stringify(s))}
            >
              <Download />
              Download backup
            </button>
          </aside>
        </div>
      )}
    </>
  );
}
