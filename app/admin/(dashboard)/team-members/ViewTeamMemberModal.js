"use client";

import { useEffect, useId, useRef } from "react";
import styles from "./ViewTeamMemberModal.module.css";

// Read-only popup with everything about one team member, including the full bio.
//   <ViewTeamMemberModal member={viewing} onClose={...} onEdit={...} />
export default function ViewTeamMemberModal({ member, onClose, onEdit }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const hasLink = member.profile && /^https?:\/\//i.test(member.profile);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // Esc
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // click on the dimmed backdrop
      }}
    >
      <div className={styles.panel}>
        <button type="button" className={styles.x} onClick={onClose} aria-label="Close">
          ×
        </button>

        <header className={styles.head}>
          {member.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.photo} src={member.image} alt={member.name} />
          ) : (
            <div className={styles.photo} aria-hidden="true">
              {(member.name || "?").trim().charAt(0).toUpperCase()}
            </div>
          )}
          <div className={styles.who}>
            <h2 id={titleId}>{member.name}</h2>
            <p>{member.designation}</p>
          </div>
        </header>

        <dl className={styles.facts}>
          <div>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${member.email_id}`}>{member.email_id}</a>
            </dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{member.phone_number}</dd>
          </div>
          {hasLink && (
            <div>
              <dt>Profile</dt>
              <dd>
                <a href={member.profile} target="_blank" rel="noopener noreferrer">
                  Open profile
                </a>
              </dd>
            </div>
          )}
        </dl>

        <section>
          <h3 className={styles.label}>Biography</h3>
          <p className={styles.bio}>{member.short_biography || "No biography added."}</p>
        </section>

        <footer className={styles.footer}>
          <button type="button" className={styles.btn} onClick={onClose}>
            Close
          </button>
          <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={onEdit}>
            Edit
          </button>
        </footer>
      </div>
    </dialog>
  );
}