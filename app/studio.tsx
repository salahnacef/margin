"use client";
import { useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { fresh, start, type Study } from "../lib/study";
import type { FileRequest } from "../lib/imports";
import { sync, syncFile } from "../lib/sync";
import { download } from "../lib/files";
import { ConfirmDialog, type Confirmation } from "./confirmation";
import { NotebookSkeleton } from "./skeleton";
import { Home } from "./home";
import { Round } from "./round";
import { Library } from "./library";
import { Revise } from "./revise";
import type { Controls, Screen } from "./ui";

const screens = ["Practice", "Revise", "Library"] as const;
type Snapshot = { revision: number; study: Study };
type Props = {
  account: string;
  signingOut: boolean;
  logout: () => void;
  lock: () => void;
  backup?: () => void;
};
export function Studio({ account, signingOut, logout, lock, backup }: Props) {
  const [s, set] = useState<Study>(() => fresh());
  const [request, ask] = useState<Confirmation>();
  const [screen, navigate] = useState<Screen>("Practice");
  const [board, select] = useState<string[]>([]);
  const [error, warn] = useState("");
  const [pending, saving] = useState(false);
  const [publishing, publish] = useState(false);
  const [ready, setReady] = useState(false);
  const savedState = useRef<Snapshot>({ revision: -1, study: s });
  const waiting = useRef<Study | null>(null);
  const file = useRef<FileRequest | null>(null);
  const busy = useRef(false);
  const main = useRef<HTMLElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    const signal = controller.signal;
    function visit() {
      ask(undefined);
      // Keep old bookmarks usable, then store the view in this history entry.
      const legacy = location.hash.slice(1);
      const marginView = legacy || history.state?.marginView || "Practice";
      if (legacy || !history.state?.marginView) {
        history.replaceState({ marginView }, "", location.pathname);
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
      if (document.hidden || busy.current || waiting.current) return;
      const revision = savedState.current.revision;
      try {
        const res = await fetch("/api/study?since=" + revision, {
          cache: "no-store",
          headers: { "x-margin-account": account },
          signal,
        });
        if (signal.aborted) return;
        if (res.status === 401 || res.status === 403) {
          lock();
          return;
        }
        if (!res.ok) throw Error();
        if (res.status === 204) {
          if (!busy.current && !waiting.current) warn("");
          return;
        }
        const newer: Snapshot = await res.json();
        if (
          !signal.aborted &&
          !busy.current &&
          !waiting.current &&
          newer.revision > savedState.current.revision
        ) {
          ask(undefined);
          savedState.current = newer;
          set(newer.study);
          setReady(true);
          warn("");
        }
      } catch {
        if (!signal.aborted)
          warn(
            "Could not load your notebook. Check your connection and reload.",
          );
      }
    }
    void refresh();
    const guard = (e: BeforeUnloadEvent) => {
      if (busy.current || waiting.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("popstate", visit, { signal });
    window.addEventListener("beforeunload", guard, { signal });
    window.addEventListener("focus", refresh, { signal });
    document.addEventListener("visibilitychange", refresh, { signal });
    return () => {
      mounted.current = false;
      controller.abort();
    };
  }, [account, lock]);

  async function flush() {
    if (busy.current) return;
    busy.current = true;
    saving(true);
    if (file.current) publish(true);
    try {
      while (waiting.current && mounted.current) {
        const value: Study = waiting.current;
        const res = file.current
          ? await syncFile(savedState.current.revision, file.current, account)
          : await sync(savedState.current, value, account);
        if (!mounted.current) return;
        if (res.status === 401 || res.status === 403) {
          waiting.current = null;
          lock();
          return;
        }
        if (!res.ok) {
          warn(
            res.status === 400 && file.current
              ? "This file failed validation. Your notebook hasn’t changed."
              : res.status === 409
                ? "Another device saved changes. Back up this copy before reloading."
                : "Changes are not synced. Retry or back up this copy.",
          );
          return;
        }
        savedState.current = {
          revision: (await res.json()).revision,
          study: value,
        };
        if (file.current) {
          file.current = null;
          set(value);
          go("Practice");
        }
        if (waiting.current === value) waiting.current = null;
      }
      warn("");
    } catch {
      warn("Could not save your notebook. Check your connection and retry.");
    } finally {
      busy.current = false;
      saving(false);
      publish(false);
    }
  }
  function importFile(value: Study, request: FileRequest) {
    if (waiting.current || busy.current) return;
    file.current = request;
    waiting.current = value;
    void flush();
  }
  function update(value: Study) {
    set(value);

    waiting.current = value;
    void flush();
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
  const launch: Controls["launch"] = (items) => {
    const begin = () => {
      update({ ...s, run: start("quiz", items) });
      go("Session");
    };
    if (s.run && s.run.phase !== "summary") {
      ask({
        title: "Replace paused session?",
        detail:
          "You won’t be able to resume this session. Completed answers will stay in your history.",
        action: "Start new quiz",
        accept: begin,
      });
    } else begin();
  };

  const loading = (!ready && !error) || publishing;
  const controls = { s, update, go, launch, ask };
  const tab: Screen = screen === "Session" && !s.run ? "Practice" : screen;
  return (
    <>
      <header>
        <div className="wrap mast">
          <a
            className="brand"
            aria-label="Margin home"
            href="/"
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
                  disabled={loading}
                  onClick={() => go(name)}
                  aria-current={
                    (tab === "Session" ? "Practice" : tab) === name
                      ? "page"
                      : undefined
                  }
                >
                  {name}
                </button>
              );
            })}
          </nav>

          <div className="account">
            <button
              type="button"
              disabled={loading || signingOut || pending || !!waiting.current}
              onClick={logout}
            >
              Sign out <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="wrap">
        {error && !publishing && (
          <div className="actions error" role="alert">
            {error}
            {ready && (
              <>
                <button
                  type="button"
                  onClick={() => (file.current ? void flush() : update(s))}
                >
                  Retry
                </button>
                {file.current && (
                  <button
                    type="button"
                    onClick={() => {
                      waiting.current = null;
                      file.current = null;
                      warn("");
                    }}
                  >
                    Cancel import
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    download("margin-unsaved.json", JSON.stringify(s))
                  }
                >
                  Backup
                </button>
              </>
            )}
            <button type="button" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        )}
        {loading ? (
          <NotebookSkeleton publishing={publishing} />
        ) : (
          ready &&
          !file.current && (
            <>
              {tab === "Practice" && !!s.packs.length && <Home {...controls} />}

              {tab === "Session" && s.run && <Round {...controls} />}
              {tab === "Revise" && !!s.packs.length && (
                <Revise {...controls} packId={board[0]} cardId={board[1]} />
              )}
              {(tab === "Library" || !s.packs.length) && (
                <Library
                  {...controls}
                  importFile={importFile}
                  pending={pending || !!waiting.current}
                />
              )}
              {backup && (
                <button
                  type="button"
                  className="link legacy-backup"
                  onClick={backup}
                >
                  Download previous browser backup
                </button>
              )}
            </>
          )
        )}
      </main>
      {request && (
        <ConfirmDialog request={request} dismiss={() => ask(undefined)} />
      )}
    </>
  );
}
