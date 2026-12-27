"use client";
import { useState, type FormEvent } from "react";
import { createAuthClient } from "@neon/auth/next";
import { ArrowRight } from "lucide-react";
import { displayName } from "../lib/recovery";
import { managedOwner } from "../lib/owner";

type Props = {
  google: boolean;
  disabled: boolean;
  signup: boolean;
  toggle: () => void;
  complete: () => Promise<void>;
};
export function EmailForm({
  google,
  disabled,
  signup,
  toggle,
  complete,
}: Props) {
  const [pending, setPending] = useState(false);
  const [message, warn] = useState("");
  const busy = pending || disabled;
  function failed(status?: unknown) {
    if (status === 429) return "Too many attempts. Please wait and try again.";
    return signup
      ? "Couldn’t create your account. Check your details or sign in if you already have one."
      : "Couldn’t sign in. Check your email and password.";
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email")).trim();
    const password = String(values.get("password"));
    const name = displayName.safeParse(values.get("name"));
    if (signup && !name.success) {
      warn(name.error.issues[0].message);
      return;
    }
    setPending(true);
    warn("");
    try {
      const client = createAuthClient();
      const result =
        signup && name.success
          ? await client.signUp.email({ name: name.data, email, password })
          : await client.signIn.email({ email, password });
      if (result.error) {
        warn(failed(result.error.status));
        return;
      }
      const { data, error } = await client.getSession();
      if (error || !data?.user) {
        warn(
          signup
            ? "No session yet. Check your email for verification, then sign in."
            : "Couldn’t confirm your session. Please try signing in again.",
        );
        return;
      }
      if (signup && name.success && result.data?.user.id === data.user.id) {
        // A missed profile save falls back to the existing name step.
        await fetch("/api/account", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-margin-account": managedOwner(data.user.id),
          },
          body: JSON.stringify({ name: name.data }),
        }).catch(() => {});
      }
      await complete();
    } catch (error) {
      // The SDK can either return a failed result or throw an HTTP error.
      const status =
        error && typeof error === "object" && "status" in error
          ? error.status
          : undefined;
      warn(
        navigator.onLine
          ? failed(status)
          : "You’re offline. Reconnect and try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="email-entry" onSubmit={submit}>
      {google && !signup && <div className="or">or</div>}
      {signup && (
        <>
          <label htmlFor="signup-name">Name</label>
          <input
            id="signup-name"
            name="name"
            autoComplete="name"
            required
            maxLength={80}
            disabled={busy}
          />
        </>
      )}
      <label htmlFor="email">Email</label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        disabled={busy}
      />
      <label htmlFor="password">
        Password {signup && <span>· At least 8 characters</span>}
      </label>
      <input
        key={signup ? "new" : "current"}
        id="password"
        name="password"
        type="password"
        required
        minLength={signup ? 8 : undefined}
        maxLength={128}
        autoComplete={signup ? "new-password" : "current-password"}
        disabled={busy}
      />
      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}
      <button type="submit" className="primary full" disabled={busy}>
        {pending ? "Please wait…" : signup ? "Create account" : "Sign in"}
        <ArrowRight />
      </button>
      <button
        type="button"
        className="link"
        disabled={busy}
        onClick={() => {
          warn("");
          toggle();
        }}
      >
        {signup ? "Already have an account? Sign in" : "Create an account"}
      </button>
    </form>
  );
}
