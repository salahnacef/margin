import type { Confirmation } from "./confirmation";
import type { Study, Run, Item } from "../lib/study";
import { Check } from "lucide-react";
export type Screen = "Practice" | "Revise" | "Missed" | "Library" | "Session";
export type Controls = {
  s: Study;
  ask: (request: Confirmation) => void;
  update: (s: Study) => void;
  go: (screen: Screen, pack?: string, card?: string) => void;
  launch: (items: Item[], mode: Run["mode"]) => void;
};
export function Tick({ on, round = false }: { on: boolean; round?: boolean }) {
  return (
    <span
      aria-hidden
      className={"tick" + (on ? " yes" : "") + (round ? " round" : "")}
    >
      {on && <Check size={15} strokeWidth={3} />}
    </span>
  );
}
export const count = (n: number, name: string) =>
  n + " " + name + (n === 1 ? "" : name.endsWith("s") ? "es" : "s");
export function toggle<T>(items: T[], value: T) {
  return items.includes(value)
    ? items.filter((x) => x !== value)
    : [...items, value];
}
export function age(at: number) {
  const days = Math.floor((Date.now() - at) / 86400000);
  return days < 1 ? "Today" : days === 1 ? "Yesterday" : days + " days ago";
}
