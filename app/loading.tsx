import { EntrySkeleton } from "./skeleton";

export default function Loading() {
  return (
    <main className="wrap access sign-in">
      <section className="entry">
        <EntrySkeleton />
      </section>
    </main>
  );
}
