"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="reader">
      <h1>Couldn’t open your notebook</h1>
      <p>
        Check your connection and try again. Your stored history is unchanged.
      </p>
      <button type="button" className="primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
