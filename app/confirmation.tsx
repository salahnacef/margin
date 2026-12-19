import { useEffect, useRef } from "react";

export type Confirmation = {
  title: string;
  detail: string;
  action: string;
  accept: () => void;
};

export function ConfirmDialog({
  request,
  dismiss,
}: {
  request: Confirmation;
  dismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function finish(accepted: boolean) {
    ref.current?.close();
    dismiss();
    if (accepted) request.accept();
  }
  return (
    <dialog
      className="confirmation"
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-detail"
      onCancel={(event) => {
        event.preventDefault();
        finish(false);
      }}
    >
      <h2 id="confirm-title">{request.title}</h2>
      <p id="confirm-detail">{request.detail}</p>
      <div>
        <button
          type="button"
          className="secondary"
          onClick={() => finish(false)}
        >
          Cancel
        </button>
        <button type="button" className="primary" onClick={() => finish(true)}>
          {request.action}
        </button>
      </div>
    </dialog>
  );
}
