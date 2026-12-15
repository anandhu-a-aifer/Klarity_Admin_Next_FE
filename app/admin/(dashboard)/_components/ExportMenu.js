"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ChevronDown, FileText, Table2, Info } from "lucide-react";
import styles from "./ExportMenu.module.css";

// One "Export" button. Clicking it opens a small menu to choose the file format.
//   <ExportMenu busy={exporting} disabled={...} note="Only the 12 shown …" onPick={(kind) => ...} />
// `note` (optional) is shown inside the menu, so people only see it when they are about to export.
export default function ExportMenu({ onPick, busy = "", disabled = false, note = "" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const down = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={styles.btn}
        onClick={() => setOpen((o) => !o)}
        disabled={Boolean(busy) || disabled}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Download size={16} />
        <span>{busy ? "Exporting..." : "Export"}</span>
        <ChevronDown size={16} className={open ? styles.flip : ""} />
      </button>

      {open && (
        <div className={styles.menu} role="menu" aria-label="Export format">
          {note && (
            <p className={styles.note}>
              <Info size={16} />
              <span>{note}</span>
            </p>
          )}
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            onClick={() => {
              setOpen(false);
              onPick("csv");
            }}
          >
            <Table2 size={18} />
            <span>
              <b>CSV</b>
              <small>Spreadsheet (Excel, Sheets)</small>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            onClick={() => {
              setOpen(false);
              onPick("pdf");
            }}
          >
            <FileText size={18} />
            <span>
              <b>PDF</b>
              <small>Document to read or print</small>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}