"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import styles from "./Pagination.module.css";

/* ------------------------------------------------------------------ */
/* usePagination: slices a list into pages                              */
/* ------------------------------------------------------------------ */
export function usePagination(items, perPage, resetKey) {
  const [page, setPage] = useState(1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(page, totalPages); // e.g. after deleting the last row of the last page
  const start = (current - 1) * perPage;

  useEffect(() => {
    if (page !== current) setPage(current);
  }, [page, current]);

  // a new search / sort / filter starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  return {
    page: current,
    totalPages,
    total,
    perPage,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + perPage, total),
    pageItems: items.slice(start, start + perPage),
    setPage: (p) => setPage(Math.min(Math.max(1, p), totalPages)),
  };
}

/* ------------------------------------------------------------------ */
/* useFitPageSize: how many rows / cards fill the screen exactly        */
/*   ref    -> the element that wraps the rows (table wrapper / grid)   */
/*   ready  -> true once there is data to measure                       */
/*   watch  -> anything that moves the table down (e.g. a form opening) */
/* Returns { size, minHeight }: rows per page, and the height to give    */
/* the wrapper so the page bar stays at the bottom of the screen.        */
/* ------------------------------------------------------------------ */
const BAR = 76; // pagination bar + its margin
const BOTTOM = 8; // breathing room under the bar (the bar also sticks 12px above the screen edge)

export function useFitPageSize(ref, ready, { minRows = 3, fallback = 8, watch } = {}) {
  const [fit, setFit] = useState({ size: fallback, rows: 1, minHeight: 0 });

  useEffect(() => {
    if (!ready) return;
    // Card grids get stretched to fill the screen, so measure them un-stretched
    const measure = () => {
      const box = ref.current;
      if (!box) return;
      const grid = !box.querySelector("tbody tr");
      const saved = box.style.cssText;
      if (grid) {
        box.style.height = "";
        box.style.gridTemplateRows = "";
      }
      try {
        measureBox(box);
      } finally {
        if (grid) box.style.cssText = saved;
      }
    };
    const measureBox = (box) => {
      const row = box.querySelector("tbody tr");
      const first = row || box.firstElementChild;
      if (!first) return;
      // average height of a row, from the whole table (more exact than one row: borders, rounding)
      const table = row ? row.closest("table") : null;
      const headH = box.querySelector("thead")?.getBoundingClientRect().height || 0;
      const count = row ? row.parentElement.rows.length : 0;
      const h = table && count ? (table.getBoundingClientRect().height - headH) / count : first.getBoundingClientRect().height;
      if (!h) return;
      const head = box.querySelector("thead")?.getBoundingClientRect().height || 0;
      let cols = 1;
      let rowH = h;
      if (!row) {
        // card grid: count the columns and add the gap between rows
        rowH = h + (parseFloat(getComputedStyle(box).rowGap) || 0);
        const top = first.offsetTop;
        cols = [...box.children].filter((c) => c.offsetTop === top).length || 1;
      }
      // distance from the top of the page to the top of the table (scroll-independent)
      let top = 0;
      for (let el = box; el; el = el.offsetParent) top += el.offsetTop;
      const avail = window.innerHeight - top - head - BAR - BOTTOM;
      const rows = Math.max(row ? minRows : 1, Math.floor(avail / rowH));
      setFit((f) => {
        const next = { size: rows * cols, rows, minHeight: Math.round(Math.max(rows * rowH, avail) + head) };
        return f.size === next.size && f.rows === next.rows && f.minHeight === next.minHeight ? f : next;
      });
    };
    const id = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", measure);
    };
  }, [ref, ready, minRows, watch]);

  return fit;
}

/* ------------------------------------------------------------------ */
/* <Pagination>: Previous, page numbers, Next                           */
/* ------------------------------------------------------------------ */
function numbers(page, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((n) => set.add(n));
  const list = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out = [];
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push("gap" + n);
    out.push(n);
  });
  return out;
}

export default function Pagination({ pager }) {
  const { page, totalPages, total, setPage } = pager;
  if (total === 0 || totalPages <= 1) return null;
  const many = totalPages > 7;

  return (
    <nav className={styles.bar} aria-label="Pagination">
      {totalPages > 1 && (
        <div className={styles.pages}>
          {many && (
            <button type="button" className={styles.icon} onClick={() => setPage(1)} disabled={page === 1} aria-label="First page" title="First page">
              <ChevronsLeft size={18} />
            </button>
          )}
          <button type="button" className={styles.nav} onClick={() => setPage(page - 1)} disabled={page === 1}>
            <ChevronLeft size={18} />
            <span>Previous</span>
          </button>
          <div className={styles.numbers}>
            {numbers(page, totalPages).map((n) =>
              typeof n === "string" ? (
                <span key={n} className={styles.gap}>
                  …
                </span>
              ) : (
                <button
                  type="button"
                  key={n}
                  className={`${styles.num} ${n === page ? styles.on : ""}`}
                  onClick={() => setPage(n)}
                  aria-current={n === page ? "page" : undefined}
                  aria-label={`Page ${n}`}
                >
                  {n}
                </button>
              )
            )}
          </div>
          <button type="button" className={styles.nav} onClick={() => setPage(page + 1)} disabled={page === totalPages}>
            <span>Next</span>
            <ChevronRight size={18} />
          </button>
          {many && (
            <button type="button" className={styles.icon} onClick={() => setPage(totalPages)} disabled={page === totalPages} aria-label="Last page" title="Last page">
              <ChevronsRight size={18} />
            </button>
          )}
        </div>
      )}
    </nav>
  );
}