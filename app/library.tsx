import { FileSkeleton, Spinner } from "./skeleton";
import { useState } from "react";
import { FileUp, Download, Copy } from "lucide-react";
import { previewFile, type Preview, type FileRequest } from "../lib/imports";
import { ImportIssues } from "../lib/variety";
import { type Study } from "../lib/study";
import { exportBank } from "../lib/certification";

import { certCsv, authorPrompt, download, csv } from "../lib/files";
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
type Props = Controls & {
  importFile: (next: Study, request: FileRequest) => void;
  pending: boolean;
};
export function Library({ s, ask, importFile, pending }: Props) {
  const [preview, setPreview] = useState<
    Preview & { base: Study; data: unknown }
  >();
  const [copied, setCopied] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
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
    setIssues([]);
    setCopied(false);
    setBusy(true);
    try {
      const raw = JSON.parse(await file.text());
      setPreview({ ...previewFile(s, raw), base: s, data: raw });
    } catch (e) {
      if (e instanceof ImportIssues) {
        setIssues(e.issues);
        return;
      }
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
    if (!preview || pending) return;
    if (preview.base !== s) {
      setPreview(undefined);
      setError("Your notebook changed. Choose the file again.");
      return;
    }
    const accept = () =>
      importFile(preview.next, { action: preview.action, data: preview.data });
    switch (preview.action) {
      case "lesson":
        accept();
        break;
      case "restore":
        ask({
          title: "Restore this backup?",
          detail:
            "This replaces your lessons, answer history and current session. Changes made since the backup will be lost.",
          action: "Restore backup",
          accept,
        });
        break;
      case "add":
        ask({
          title: "Add " + preview.edition.bank.title + "?",
          detail:
            count(preview.edition.added, "new question") +
            " will be added. Existing material, answers and paused sessions stay in place.",
          action: "Import certification",
          accept,
        });
        break;
      case "replace-aws":
        ask({
          title: "Replace AWS AI Practitioner?",
          detail:
            "You’ll replace this question bank and clear " +
            count(preview.removed, "past answer") +
            "." +
            (preview.discard ? " Your paused quiz will end." : "") +
            " Answers from other banks stay in your history.",
          action: "Replace and reset",
          accept,
        });
    }
  }
  return (
    <>
      <div className={s.packs.length ? "heading" : "empty-upload"}>
        <h1>
          {s.packs.length ? "Study library" : "Upload your first study file"}
        </h1>
        {!s.packs.length && <p>Upload a JSON file to start practicing.</p>}
        <label className="primary file" aria-busy={busy}>
          {busy ? <Spinner /> : <FileUp />}
          Import JSON
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Import JSON"
            disabled={busy || pending}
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
      {!!issues.length && (
        <section className="preview">
          <h2 role="alert">Check the answer choices</h2>
          <p>
            Nothing was imported. Give each option a concept ID and share at
            most one concept per question pair in a subject.
          </p>
          <details open>
            <summary>{count(issues.length, "issue")}</summary>
            <button
              className="link"
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(issues.join("\n"));
                  setError("");
                  setCopied(true);
                } catch {
                  setError("Select the issues below to copy them.");
                }
              }}
            >
              <Copy />
              {copied ? "Copied" : "Copy issues"}
            </button>
            <textarea
              readOnly
              aria-label="Import issues"
              value={issues.join("\n")}
              onFocus={(e) => e.target.select()}
            />
          </details>
        </section>
      )}
      {busy && (
        <div className="preview">
          <FileSkeleton label="Reading study file" />
        </div>
      )}
      {preview && (
        <section className="preview">
          {preview.edition !== undefined ? (
            <>
              <h2>{preview.edition.bank.title}</h2>
              <p>
                Edition {preview.edition.bank.edition} ·{" "}
                {count(preview.edition.bank.lessons.length, "lesson")}
              </p>
              {preview.action === "replace-aws" ? (
                <>
                  <p>
                    {count(preview.edition.added, "question")} will replace your
                    AWS bank. This clears{" "}
                    {count(preview.removed, "past answer")}.
                    {preview.discard ? " Your paused quiz will end." : ""} Other
                    banks keep their answers.
                  </p>
                  <button
                    type="button"
                    className="link"
                    onClick={() =>
                      download(
                        "margin-before-replacement.json",
                        JSON.stringify(s),
                      )
                    }
                  >
                    <Download /> Save backup first
                  </button>
                </>
              ) : (
                <p>
                  {preview.edition.changed
                    ? count(preview.edition.cards, "new card") +
                      " · " +
                      count(preview.edition.added, "new question")
                    : "Nothing to add."}{" "}
                  · {count(preview.edition.duplicates, "unchanged question")}
                </p>
              )}
              {!!preview.edition.labeled && (
                <p>
                  {count(preview.edition.labeled, "existing question")} will be
                  updated with concept IDs.
                </p>
              )}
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
          ) : preview.action === "restore" ? (
            <>
              <h2>Restore backup</h2>
              <p>
                {count(preview.next.packs.length, "lesson")} and{" "}
                {count(preview.next.history.length, "answer")} will replace your
                current library.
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
              disabled={
                pending ||
                (preview.edition !== undefined && !preview.edition.changed)
              }
              onClick={confirmImport}
            >
              {preview.action === "restore"
                ? "Restore backup"
                : preview.action === "replace-aws"
                  ? "Replace AWS bank"
                  : "Add to library"}
            </button>
            <button type="button" onClick={() => setPreview(undefined)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      {!!s.packs.length && (
        <div className="split exports">
          <div>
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
                  Complete certification JSON <Download aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    download(code + "-performance.csv", certCsv(s, code))
                  }
                >
                  Performance CSV <Download aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    download(code + "-weaknesses.csv", certCsv(s, code, true))
                  }
                >
                  Weaknesses CSV <Download aria-hidden="true" />
                </button>
              </section>
            ))}
            {s.packs.some((p) => !p.certification) && (
              <section className="downloads">
                <h2>Practice results</h2>
                <p className="hint">All lessons and quizzes</p>
                <button
                  type="button"
                  className="link"
                  disabled={!s.history.length}
                  onClick={() => download("margin-results.csv", csv(s))}
                >
                  Export results CSV <Download aria-hidden="true" />
                </button>
              </section>
            )}
          </div>
          <section className="downloads">
            <h2>Notebook backup</h2>
            <p className="hint">All lessons, answers and your current quiz</p>
            <button
              type="button"
              className="link"
              onClick={() => download("margin-backup.json", JSON.stringify(s))}
            >
              Download backup <Download aria-hidden="true" />
            </button>
          </section>
        </div>
      )}
    </>
  );
}
