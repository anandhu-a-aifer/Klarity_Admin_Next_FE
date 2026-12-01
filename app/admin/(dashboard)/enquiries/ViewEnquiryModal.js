"use client";

import { useEffect, useId, useRef } from "react";
import styles from "../admin.module.css";
import modal from "./ViewEnquiryModal.module.css";

export default function ViewEnquiryModal({
  enquiry,
  onClose,
  onEdit,
  editDisabled = false,
}) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  // Only http and https links are clickable
  const safeLink = /^https?:\/\//i.test(enquiry.profile_link ?? "");

  return (
    <dialog
      ref={ref}
      className={modal.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={modal.panel}>
        <header className={modal.header}>
          <h2 id={titleId}>Enquiry details</h2>
          <button
            type="button"
            className={modal.close}
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </header>

        <div className={modal.body}>
          <dl className={modal.details}>
            <div>
              <dt>Name</dt>
              <dd>{enquiry.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <a className={styles.link} href={`mailto:${enquiry.email_id}`}>
                  {enquiry.email_id}
                </a>
              </dd>
            </div>
            <div>
              <dt>Phone number</dt>
              <dd>
                <a className={styles.link} href={`tel:${enquiry.phone_number}`}>
                  {enquiry.phone_number}
                </a>
              </dd>
            </div>
            <div>
              <dt>Profile link</dt>
              <dd>
                {safeLink ? (
                  <a
                    className={styles.link}
                    href={enquiry.profile_link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {enquiry.profile_link}
                  </a>
                ) : (
                  enquiry.profile_link || "—"
                )}
              </dd>
            </div>
          </dl>

          <h3 className={modal.label}>Message</h3>
          <p className={modal.message}>{enquiry.message}</p>
        </div>

        <footer className={modal.footer}>
          <button type="button" className={styles.btn} onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={onEdit}
            disabled={editDisabled}
          >
            Edit
          </button>
        </footer>
      </div>
    </dialog>
  );
}