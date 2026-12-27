"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createAuthClient } from "better-auth/react";
import { ArrowRight, FileUp } from "lucide-react";
import { EmailForm } from "./email";
import { Studio } from "./studio";
import { ConfirmDialog, type Confirmation } from "./confirmation";
import { previousNotebook, markTransferred } from "../lib/local";
import { download } from "../lib/files";
import { restore } from "../lib/sync";
import { displayName, readBackup } from "../lib/recovery";
import type { Study } from "../lib/study";

type Member = {
  state: "member";
  google?: boolean;
  emailEnabled?: boolean;
  id: string;
  email: string;
  name: string | null;
  ready: boolean;
};
type Access =
  | Member
  | { state: "guest"; google?: boolean; email?: boolean }
  | { state: "unavailable" | "failed" | "loading" };
function GoogleMark() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path
        fill="#EA4335"
        d="M24 9.5c3.55 0 6.72 1.22 9.22 3.6l6.9-6.9C35.93 2.43 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l8.04 6.24C12.48 13.74 17.76 9.5 24 9.5Z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.14-3.08-.39-4.55H24v9.1h12.94a11.07 11.07 0 0 1-4.8 7.24l7.8 6.05c4.55-4.2 7.04-10.39 7.04-17.84Z"
      />
      <path
        fill="#FBBC05"
        d="M10.6 28.54a14.94 14.94 0 0 1 0-9.08l-8.04-6.24a24.07 24.07 0 0 0 0 21.56Z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.94-5.61l-7.8-6.05c-2.16 1.45-4.94 2.16-8.14 2.16-6.24 0-11.52-4.24-13.4-9.96l-8.04 6.24C6.51 42.62 14.62 48 24 48Z"
      />
    </svg>
  );
}

async function current(): Promise<Access> {
  const res = await fetch("/api/account", { cache: "no-store" });
  if (!res.ok) throw Error();
  return res.json();
}
export function Account({ loginError }: { loginError: boolean }) {
  const [signup, setSignup] = useState(false);
  const [access, set] = useState<Access>({ state: "loading" });
  const [busy, working] = useState(false);
  const [error, warn] = useState(
    loginError ? "Google sign-in didn’t finish. Try again." : "",
  );
  const [local, found] = useState<Study | null>(null);
  const [checked, checkedLocal] = useState(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const serial = useRef(0);
  const lock = useCallback(() => {
    ++serial.current;
    working(false);
    setSignup(false);
    set((prev) =>
      prev.state === "member"
        ? { state: "guest", google: prev.google, email: prev.emailEnabled }
        : { state: "guest" },
    );
    found(null);
    warn("Your account changed. Sign in again to continue.");
    history.replaceState({}, "", "/");
  }, []);
  const refresh = useCallback(async () => {
    const n = ++serial.current;
    try {
      const result = await current();
      if (n === serial.current) set(result);
    } catch {
      if (n === serial.current) set({ state: "failed" });
    }
  }, []);
  useEffect(() => {
    void refresh();
    if ("BroadcastChannel" in window) {
      channel.current = new BroadcastChannel("margin-account");
      channel.current.onmessage = lock;
    }
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) {
        lock();
        void refresh();
      }
    };
    window.addEventListener("pageshow", resume);
    return () => {
      channel.current?.close();
      window.removeEventListener("pageshow", resume);
    };
  }, [lock, refresh]);
  const id = access.state === "member" ? access.id : "";
  useEffect(() => {
    let active = true;
    found(null);
    checkedLocal(false);
    if (id || access.state === "unavailable") {
      previousNotebook(id || "recovery")
        .then((value) => {
          if (active) found(value);
        })
        .catch(() => {
          if (active)
            warn(
              "Browser storage is unavailable. You can still use a backup file.",
            );
        })
        .finally(() => {
          if (active) checkedLocal(true);
        });
    }
    if (!id)
      return () => {
        active = false;
      };
    const verify = async () => {
      if (document.hidden) return;
      try {
        const account = await current();
        if (!active) return;
        if (account.state !== "member" || account.id !== id) lock();
        else set(account);
      } catch {
        /* Study saves keep their own retry state while offline. */
      }
    };
    const interval = window.setInterval(verify, 60000);
    window.addEventListener("focus", verify);
    document.addEventListener("visibilitychange", verify);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", verify);
      document.removeEventListener("visibilitychange", verify);
    };
  }, [id, access.state, lock]);
  async function signIn() {
    working(true);
    warn("");
    try {
      const res = await createAuthClient().signIn.social({
        provider: "google",
        callbackURL: "/",
        errorCallbackURL: "/?error=1",
      });
      if (res.error) throw Error();
    } catch {
      working(false);
      warn("Could not start Google sign-in. Please try again.");
    }
  }
  async function logout() {
    working(true);
    try {
      const client = id.startsWith("neon:")
        ? (await import("@neon/auth/next")).createAuthClient()
        : createAuthClient();
      const res = await client.signOut();
      if (res.error) throw Error();
      channel.current?.postMessage("logout");
      lock();
      warn("");
      location.replace("/");
    } catch {
      warn("Could not sign out. Check your connection and retry.");
      working(false);
    }
  }
  const backup = local
    ? () => download("margin-backup.json", JSON.stringify(local))
    : undefined;
  if (access.state === "member" && access.ready)
    return (
      <>
        {error && (
          <p role="alert" className="wrap error">
            {error}
          </p>
        )}
        <Studio
          key={access.id}
          account={access.id}
          name={access.name!}
          logout={logout}
          lock={lock}
          backup={backup}
        />
      </>
    );
  const google = access.state === "guest" && access.google !== false;
  const email = access.state === "guest" && !!access.email;
  const unavailable = access.state === "unavailable";
  return (
    <>
      <header>
        <div className="wrap mast">
          <span className="brand">Margin</span>
          {access.state === "member" && (
            <div className="account">
              <button type="button" onClick={logout} disabled={busy}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="wrap access">
        <section className="entry">
          {access.state === "member" ? (
            <Setup
              key={id}
              user={access}
              local={local}
              checked={checked}
              lock={lock}
              refresh={refresh}
              done={() => found(null)}
            />
          ) : access.state === "loading" ? (
            <p role="status">Opening Margin…</p>
          ) : access.state === "failed" ? (
            <>
              <h1>Can’t open Margin</h1>
              <p>Check your connection and try again.</p>
              <button className="primary" onClick={refresh}>
                Retry
              </button>
            </>
          ) : (
            <>
              <h1>{signup ? "Create your account" : "Sign in to Margin"}</h1>
              <p>
                Practice questions, review your notes and pick up where you left
                off on any device.
              </p>
              {google && !signup && (
                <button
                  className="google"
                  disabled={busy || unavailable}
                  onClick={signIn}
                >
                  <GoogleMark />
                  {busy ? "Connecting…" : "Continue with Google"}
                </button>
              )}
              {email && (
                <EmailForm
                  google={google}
                  disabled={busy}
                  signup={signup}
                  toggle={() => {
                    warn("");
                    setSignup(!signup);
                  }}
                  complete={async () => {
                    warn("");
                    setSignup(false);
                    await refresh();
                  }}
                />
              )}
              {unavailable && (
                <p className="hint" role="status">
                  Sign-in hasn’t been set up on this site yet.
                </p>
              )}
              {unavailable && backup && (
                <button className="link" onClick={backup}>
                  Download previous browser backup
                </button>
              )}
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
      <footer className="wrap access-footer">
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </footer>
    </>
  );
}

function Setup({
  user,
  local,
  checked,
  lock,
  refresh,
  done,
}: {
  user: Member;
  local: Study | null;
  checked: boolean;
  lock: () => void;
  refresh: () => Promise<void>;
  done: () => void;
}) {
  const [name, change] = useState("");
  const [busy, working] = useState(false);
  const [error, warn] = useState("");
  const [request, ask] = useState<Confirmation>();
  const prev = user.name;
  useEffect(() => {
    ask(undefined);
    warn("");
  }, [prev]);
  async function send(
    action:
      { name: string } | { skip: true } | { study: Study; browser: boolean },
  ) {
    if (busy) return;
    working(true);
    warn("");
    try {
      const res =
        "study" in action
          ? await restore(user.id, action.study)
          : await fetch("/api/account", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-margin-account": user.id,
              },
              body: JSON.stringify(action),
            });
      if (res.status === 401 || res.status === 403) {
        lock();
        return;
      }
      if (res.status === 409) {
        await refresh();
        warn(
          "The notebook changed on another device. Your data was left in place.",
        );
        return;
      }
      if (!res.ok) throw Error();
      if ("study" in action && action.browser) {
        done();
        try {
          markTransferred();
        } catch {
          /* The source remains available if browser storage was disabled. */
        }
      }
      await refresh();
    } catch {
      warn(
        "Could not confirm the save. Your original data is safe. Retry or reload.",
      );
    } finally {
      working(false);
    }
  }
  function confirm(study: Study, browser: boolean) {
    const checkedStudy = readBackup(study);
    ask({
      title: browser ? "Copy this notebook?" : "Restore this backup?",
      detail:
        "Add " +
        checkedStudy.packs.length +
        " lessons and " +
        checkedStudy.history.length +
        " answers to " +
        user.email +
        ". Only continue if this is your own notebook.",
      action: browser ? "Copy notebook" : "Restore backup",
      accept: () => void send({ study: checkedStudy, browser }),
    });
  }
  return (
    <>
      {!user.name ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const valid = displayName.safeParse(name);
            if (!valid.success) {
              warn(valid.error.issues[0].message);
              return;
            }
            void send({ name: valid.data });
          }}
        >
          <h1>What should we call you?</h1>
          <p>{user.email}</p>
          <label htmlFor="chosen-name">Name</label>
          <input
            id="chosen-name"
            autoComplete="off"
            maxLength={80}
            value={name}
            onChange={(e) => {
              change(e.target.value);
              warn("");
            }}
            onBlur={() => {
              if (name && !name.trim()) warn("Enter your name.");
            }}
            disabled={busy}
          />
          <button className="primary full" disabled={busy || !name.trim()}>
            Continue <ArrowRight />
          </button>
        </form>
      ) : (
        <>
          <h1>Bring your notebook with you</h1>
          <p>
            Restore your progress to <strong>{user.email}</strong> or start with
            an empty notebook.
          </p>
          {!checked ? (
            <p role="status">Checking for a previous notebook…</p>
          ) : (
            <>
              {local && (
                <button
                  className="primary full"
                  disabled={busy}
                  onClick={() => confirm(local, true)}
                >
                  Use this browser’s notebook <ArrowRight />
                </button>
              )}
              <label
                className={(local ? "secondary" : "primary") + " full file"}
              >
                <FileUp />
                Restore a backup
                <input
                  aria-label="Restore a backup"
                  type="file"
                  accept=".json,application/json"
                  disabled={busy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    working(true);
                    warn("");
                    try {
                      confirm(JSON.parse(await file.text()), false);
                    } catch (err) {
                      warn(
                        err instanceof Error &&
                          err.message.startsWith("Choose a Margin")
                          ? err.message
                          : "Choose a valid Margin backup JSON file. Your notebook hasn’t changed.",
                      );
                    } finally {
                      working(false);
                    }
                  }}
                />
              </label>
              <button
                className="link"
                disabled={busy}
                onClick={() => send({ skip: true })}
              >
                Start fresh <ArrowRight />
              </button>
            </>
          )}
        </>
      )}
      {busy && <p role="status">Saving…</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {request && (
        <ConfirmDialog request={request} dismiss={() => ask(undefined)} />
      )}
    </>
  );
}
