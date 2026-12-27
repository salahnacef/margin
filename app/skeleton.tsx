import { LoaderCircle } from "lucide-react";

export function Spinner() {
  return <LoaderCircle className="spinner" size={20} aria-hidden="true" />;
}

export function EntrySkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading Margin"
      className="skeleton entry-skeleton"
    >
      <span />
      <span />
    </div>
  );
}

export function FileSkeleton({ label }: { label: string }) {
  return (
    <div className="skeleton file-skeleton" role="status" aria-label={label}>
      <span />
      <span />
    </div>
  );
}

export function NotebookSkeleton({ publishing }: { publishing: boolean }) {
  return (
    <div
      className="skeleton notebook-skeleton"
      role="status"
      aria-label={publishing ? "Saving import" : "Loading notebook"}
    >
      <div className="quiz-heading">
        <span />
        <div className="quiz-start">
          <span />
          <span />
        </div>
      </div>
      <div className="legend">
        <span />
        <span />
      </div>
      {[0, 1, 2].map((n) => (
        <div key={n} className="line">
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
