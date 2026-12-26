import { z } from "zod";
import { inspect, type Study } from "./study";

export const displayName = z
  .string()
  .trim()
  .min(1, "Enter your name.")
  .max(80, "Use up to 80 characters.")
  .regex(/^[^\p{Cc}]+$/u, "Use a single line for your name.");
export function hasMaterial(s: Study) {
  return !!(s.packs.length || s.history.length || s.run);
}

// Validate the original session before dropping the retired mode. Submitted
// attempts live in history, including those from an abandoned session.
export function recoverNotebook(raw: unknown): Study {
  const s = inspect(raw);
  delete s.quiz;
  if (s.run?.mode === "practice") s.run = null;
  return s;
}
export function readBackup(raw: unknown) {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("format" in raw) ||
    raw.format !== "margin-1"
  )
    throw new Error(
      "Choose a Margin backup. For study JSON, start fresh and use Import JSON. CSV files are reports.",
    );
  const s = recoverNotebook(raw);
  if (!hasMaterial(s))
    throw new Error("This backup contains no study material.");
  return s;
}
