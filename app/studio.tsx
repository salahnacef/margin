"use client";
import { useEffect, useRef, useState } from "react";
import { createAuthClient } from "better-auth/react";
import { LogOut, ArrowRight } from "lucide-react";
import { inspect, progress, start, type Study } from "../lib/study";
import { sync } from "../lib/sync";
import { readLocal, writeLocal } from "../lib/local";
import { download } from "../lib/files";
import { ConfirmDialog, type Confirmation } from "./confirmation";
import { Home } from "./home";
import { Round } from "./round";
import { Library } from "./library";
import { Missed, Revise } from "./revise";
import type { Controls, Screen } from "./ui";

const screens = ["Practice", "Revise", "Missed", "Library"] as const;
type Snapshot = { revision: number; study: Study };
type Props = {
  initial: Snapshot;
  mode: "sample" | "local" | "cloud";
  signedIn: boolean;
  available: boolean;
  authError: boolean;
};

export function Studio({
  initial,
  mode,
  signedIn,
  available,
  authError,
}: Props) {
  const [s, set] = useState(initial.study);
  const [request, ask] = useState<Confirmation>();
  const [screen, navigate] = useState<Screen>("Practice");
  const [board, select] = useState<string[]>([]);
  const [error, warn] = useState("");
  const [publishing, publish] = useState(false);
  const [pending, saving] = useState(false);
  const [loginError, loginFail] = useState(authError);
  const savedState = useRef(initial);
  const [ready, setReady] = useState(mode === "sample");
  const revision = useRef(-1);
  const waiting = useRef<Study | null>(null);
  const busy = useRef(false);
  const sample = mode === "sample",
    cloud = mode === "cloud";
  const cacheKey = "margin-" + mode + "-1";
  const storage = () => (sample ? sessionStorage : localStorage);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    let active = true;
    if (mode === "local") {
      readLocal()
        .then((value) => {
          if (active) {
            savedState.current = value;
            set(value.study);
            setReady(true);
          }
        })
        .catch(() => {
          if (active)
            warn(
              "Could not open this browser’s notebook. Check available storage and reload. Your original data is unchanged.",
            );
        });
    } else if (!cloud) {
      try {
        const saved = storage().getItem(cacheKey);
        if (saved) set(inspect(JSON.parse(saved)));
      } catch {
        warn("Could not read the notebook stored in this browser.");
      }
    }
    function visit() {
      ask(undefined);
      // Keep old bookmarks usable, then store the view in this history entry.
      const legacy = location.hash.slice(1);
      const marginView = legacy || history.state?.marginView || "Practice";
      if (legacy || !history.state?.marginView) {
        history.replaceState(
          { marginView },
          "",
          location.pathname + location.search,
        );
      }
      const [tab, ...args] = marginView.split("/");
      navigate(
        tab === "Session" || screens.some((name) => name === tab)
          ? (tab as Screen)
          : "Practice",
      );
      select(args);
    }
    visit();
    async function refresh() {
      if (!cloud || busy.current || waiting.current) return;
      try {
        const res = await fetch("/api/study?since=" + revision.current, {
          cache: "no-store",
        });
        if (!res.ok) throw Error();
        if (res.status === 204 || !active) return;
        const newer = (await res.json()) as Snapshot;
        if (
          active &&
          newer.revision > revision.current &&
          !busy.current &&
          !waiting.current
        ) {
          revision.current = newer.revision;
          ask(undefined);
          savedState.current = newer;
          set(newer.study);
          setReady(true);
          warn("");
        }
      } catch {
        warn(
          "Could not refresh progress. Check your connection or sign in again.",
        );
      }
    }
    if (cloud) void refresh();
    const guard = (e: BeforeUnloadEvent) => {
      if (busy.current || waiting.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("popstate", visit);
    window.addEventListener("focus", refresh);
    window.addEventListener("beforeunload", guard);
    return () => {
      active = false;
      window.removeEventListener("popstate", visit);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("beforeunload", guard);
    };
  }, [cloud, cacheKey]);
  async function flush() {
    if (busy.current) return;
    busy.current = true;
    saving(true);
    try {
      while (waiting.current) {
        const value: Study = waiting.current;
        if (mode === "local") {
          const revision = await writeLocal(savedState.current, value);
          savedState.current = { revision, study: value };
          if (waiting.current === value) waiting.current = null;
          continue;
        }
        const response = await sync(savedState.current, value);
        if (!response.ok) {
          warn(
            response.status === 409
              ? "Another device saved changes. Back up this copy or reload the latest version."
              : response.status === 413
                ? "Library exceeds the sync limit. Download a backup."
                : "Changes are not synced. Retry or back up this copy.",
          );
          return;
        }
        revision.current = (await response.json()).revision;
        savedState.current = { revision: revision.current, study: value };
        if (waiting.current === value) waiting.current = null;
      }
      warn("");
    } catch {
      warn(
        mode === "local"
          ? "Could not save. Check storage or changes in another tab. Back up before reloading."
          : "Changes are not synced. Check your connection and retry.",
      );
    } finally {
      busy.current = false;
      saving(false);
      publish(false);
    }
  }
  function update(value: Study) {
    set(value);
    if (!sample) {
      if (value.packs !== s.packs) publish(true);
      waiting.current = value;
      void flush();
    } else
      try {
        storage().setItem(cacheKey, JSON.stringify(value));
        warn("");
      } catch {
        warn(
          "Browser storage is full or unavailable. Download a backup before leaving.",
        );
      }
  }
  const go: Controls["go"] = (screen, pack, card) => {
    const marginView = [screen, pack, card].filter(Boolean).join("/");
    if (history.state?.marginView !== marginView) {
      history.pushState({ marginView }, "");
    }
    navigate(screen);
    select([pack ?? "", card ?? ""]);
    if (screen !== "Revise" || !pack) {
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
  };
  const launch: Controls["launch"] = (items, mode) => {
    const begin = () => {
      update({ ...s, run: start(mode, items) });
      go("Session");
    };
    if (s.run && s.run.phase !== "summary") {
      ask({
        title: "Replace paused session?",
        detail:
          "You won’t be able to resume this session. Completed answers will stay in your history.",
        action: mode === "quiz" ? "Start new quiz" : "Start new session",
        accept: begin,
      });
    } else begin();
  };
  async function account() {
    try {
      const auth = createAuthClient();
      if (signedIn) {
        const r = await auth.signOut();
        if (r.error) throw Error();
        location.assign("/");
      } else {
        const r = await auth.signIn.social({
          provider: "google",
          callbackURL: "/",
          errorCallbackURL: "/?error=1",
        });
        if (r.error) throw Error();
      }
    } catch {
      loginFail(true);
    }
  }
  if (publishing)
    return (
      <main className="wrap">
        <h1>Study library</h1>
        <p role="status">Saving your notebook…</p>
      </main>
    );
  if (!ready)
    return (
      <main className="wrap">
        <h1>Margin</h1>
        <p role="status">{error || "Opening your notebook…"}</p>
        {error && (
          <button type="button" onClick={() => location.reload()}>
            Reload
          </button>
        )}
      </main>
    );
  const controls = { s, update, go, launch, ask };
  const missed = [...progress(s).values()].filter((p) => p.weak).length;
  const tab: Screen = screen === "Session" && !s.run ? "Practice" : screen;
  return (
    <>
      <header>
        <div className="wrap mast">
          <a
            className="brand"
            aria-label="Margin home"
            href={sample ? "/?sample=1" : cloud ? "/" : "/?local=1"}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                go("Practice");
              }
            }}
          >
            Margin
          </a>
          <nav aria-label="Study">
            {screens.map((name) => {
              return (
                <button
                  type="button"
                  key={name}
                  onClick={() => go(name)}
                  aria-current={
                    (tab === "Session" ? "Practice" : tab) === name
                      ? "page"
                      : undefined
                  }
                >
                  {name}
                  {name === "Missed" && missed > 0 && <span>({missed})</span>}
                </button>
              );
            })}
          </nav>
          <div className="account">
            <small role="status">
              {sample
                ? "Sample session"
                : cloud
                  ? pending
                    ? "Saving…"
                    : error
                      ? "Unsynced"
                      : "Synced"
                  : pending
                    ? "Saving…"
                    : error
                      ? "Unsaved"
                      : "This browser"}
            </small>
            {sample && (signedIn || !available) ? (
              <a href={signedIn ? "/" : "/?local=1"}>
                My notebook <ArrowRight />
              </a>
            ) : !available ? (
              <a href="/">Try sample</a>
            ) : (
              <button type="button" disabled={pending} onClick={account}>
                {signedIn ? (
                  <>
                    <LogOut />
                    Sign out
                  </>
                ) : (
                  "Sign in with Google"
                )}
              </button>
            )}
          </div>
        </div>
      </header>
      <main
        onPointerDownCapture={(e) => {
          e.currentTarget.dataset.pointer = "";
        }}
        onKeyDownCapture={(e) => {
          if (!e.currentTarget.hasAttribute("data-pointer")) return;
          delete e.currentTarget.dataset.pointer;
          for (const animation of e.currentTarget.getAnimations({
            subtree: true,
          })) {
            if (animation.id === "reorder") animation.cancel();
          }
        }}
        ref={main}
        tabIndex={-1}
        className="wrap"
      >
        {loginError && (
          <p role="alert" className="error">
            Sign-in failed. Use the verified owner account.
          </p>
        )}
        {error && (
          <div className="actions error" role="alert">
            {error}
            <button type="button" onClick={() => update(s)}>
              Retry
            </button>
            <button
              type="button"
              onClick={() => download("margin-unsaved.json", JSON.stringify(s))}
            >
              Backup
            </button>
            <button type="button" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        )}
        {tab === "Practice" && !!s.packs.length && <Home {...controls} />}
        {!s.packs.length && (tab === "Practice" || tab === "Revise") && (
          <section className="reader wide">
            <h1>{tab === "Practice" ? "Study session" : "Revision boards"}</h1>
            <p>
              {tab === "Practice"
                ? "Import your first lesson to start practicing in this notebook."
                : "Import a lesson to see its revision board here."}
            </p>
            <button
              type="button"
              className="primary"
              onClick={() => go("Library")}
            >
              Import a study pack <ArrowRight />
            </button>
          </section>
        )}
        {tab === "Session" && s.run && <Round {...controls} />}
        {tab === "Revise" && !!s.packs.length && (
          <Revise {...controls} packId={board[0]} cardId={board[1]} />
        )}
        {tab === "Missed" && <Missed {...controls} />}
        {tab === "Library" && <Library {...controls} />}
      </main>
      <footer className="wrap">
        {sample ? (
          <>
            <span>Sample notebook. Changes stay in this tab.</span>
            <button
              type="button"
              onClick={() =>
                ask({
                  title: "Reset sample notebook?",
                  detail:
                    "This clears your progress and imported lessons in this sample tab. Your personal notebook stays unchanged.",
                  action: "Reset sample",
                  accept: () => {
                    storage().removeItem(cacheKey);
                    location.assign("/?sample=1");
                  },
                })
              }
            >
              Reset sample
            </button>
          </>
        ) : cloud ? (
          <a href="/?sample=1">Try sample lessons</a>
        ) : (
          <span>
            Saved on this device only. Download a backup to move your notebook.
          </span>
        )}
      </footer>
      {request && (
        <ConfirmDialog request={request} dismiss={() => ask(undefined)} />
      )}
    </>
  );
}
