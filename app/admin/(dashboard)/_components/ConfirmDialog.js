"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./ConfirmDialog.module.css";

/**
 * Reusable confirmation dialog (built on the native <dialog>, so it traps focus,
 * closes on Esc and dims the page by itself).
 *
 *   <ConfirmDialog
 *     open={Boolean(target)}
 *     title="Delete enquiry?"
 *     message="This can't be undone."
 *     busy={busy}
 *     onConfirm={confirm}
 *     onCancel={cancel}
 *   />
 */
export default function ConfirmDialog({
  open,
  title = "Are you sure?",
  message,
  confirmLabel = "Delete",
  busyLabel = "Deleting...",
  busy = false,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Esc key. Block it while the delete request is running.
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        // Click on the dimmed backdrop
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className={styles.panel}>
        <div className={styles.icon} aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18" />
            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6M14 11v6" />
          </svg>
        </div>
        <h2 id={titleId} className={styles.title}>{title}</h2>
        {message && <p className={styles.message}>{message}</p>}

        <div className={styles.footer}>
          {/* Cancel comes first so it gets the initial focus: Enter never deletes by accident */}
          <button type="button" className={`${styles.btn} ${styles.cancel}`} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`${styles.btn} ${styles.danger}`} onClick={onConfirm} disabled={busy}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Handles the open / busy / close bookkeeping so each table page only supplies
 * the function that actually deletes. `performDelete(item)` must report its own
 * errors (set a page error message); the dialog closes either way.
 *
 *   const del = useDeleteConfirm(async (item) => { ... await apiDelete(...) ... });
 *   <button onClick={() => del.ask(item)}>Delete</button>
 *   <ConfirmDialog open={Boolean(del.target)} busy={del.busy} onConfirm={del.confirm} onCancel={del.cancel} ... />
 */
export function useDeleteConfirm(performDelete) {
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const ask = (item) => setTarget(item);
  const cancel = () => {
    if (!busy) setTarget(null);
  };
  const confirm = async () => {
    if (!target || busy) return;
    setBusy(true);
    try {
      await performDelete(target);
    } catch {
      // performDelete is responsible for showing its own error
    } finally {
      setBusy(false);
      setTarget(null);
    }
  };

  return { target, busy, ask, cancel, confirm };
}