import { useState } from "react";
import { FileUp, Download, ArrowRight, Copy } from "lucide-react";
import { parsePack, addPack, type Pack } from "../lib/pack";
import { inspect, type Study } from "../lib/study";
import { authorPrompt, coachPrompt, download, csv } from "../lib/files";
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
type Preview = { restore: Study } | { pack: Pack };
export function Library({ s, update, go, ask }: Controls) {
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function read(file: File) {
    setPreview(undefined);
    setError("");
    setBusy(true);
    try {
      if (file.size > 3900000)
        throw Error("Choose a JSON file smaller than 3.9 MB.");
      const raw = JSON.parse(await file.text());
      if (raw?.format === "margin-1") {
        setPreview({ restore: inspect(raw) });
        return;
      }
      const pack = parsePack(raw);
      const library = addPack(s.packs, pack);
      if (new Blob([JSON.stringify({ ...s, packs: library })]).size > 3900000)
        throw Error("This import would exceed the sync limit.");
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
    if ("restore" in preview) {
      ask({
        title: "Restore this backup?",
        detail:
          "This replaces your lessons, answer history and current session. Changes made since the backup will be lost.",
        action: "Restore backup",
        accept: () => {
          update(preview.restore);
          setPreview(undefined);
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
      go("Revise", pack.id);
    }
    setPreview(undefined);
  }
  return (
    <>
      <div className="heading">
        <h1>Study library</h1>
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
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {preview && (
        <section className="preview">
          {"restore" in preview ? (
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
            <button type="button" className="primary" onClick={confirmImport}>
              {"restore" in preview ? "Restore backup" : "Add to library"}
            </button>
            <button type="button" onClick={() => setPreview(undefined)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      <div className="split">
        <section>
          <h2>{count(s.packs.length, "lesson")}</h2>
          {!s.packs.length && (
            <p className="hint">
              Copy the transcript prompt, use it in ChatGPT with your notes and
              import the resulting JSON.
            </p>
          )}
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
          <h2>Study with ChatGPT</h2>
          <Prompt text={authorPrompt} label="Turn a transcript into a pack" />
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
    </>
  );
}
