"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, ArrowUpDown, SlidersHorizontal, Check } from "lucide-react";
import styles from "./ListTools.module.css";

/* ------------------------------------------------------------------ */
/* useListTools: search + sort + filter on a list that is already loaded */
/*                                                                      */
/*   searchKeys   fields the search box looks in                        */
/*   sorts        [{ id, label, key, type: "text" | "date", dir: 1|-1 }] */
/*                an option without key means "keep the server's order" */
/*   defaultSort  id of the sort that starts selected                   */
/*   dateKey      field used by the From / To date filter (optional)    */
/*   select       { key, label, format? } dropdown filter (optional)    */
/* ------------------------------------------------------------------ */
export function useListTools(items, { searchKeys, sorts, defaultSort = "", dateKey, select }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(defaultSort);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sel, setSel] = useState("");

  const selectOptions = useMemo(() => {
    if (!select) return [];
    return [...new Set(items.map((i) => i[select.key]).filter(Boolean))].sort((a, b) =>
      String(a).localeCompare(String(b), undefined, { sensitivity: "base" })
    );
  }, [items, select]);

  const filtered = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const start = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const end = to ? new Date(`${to}T23:59:59.999`).getTime() : null;

    let list = items.filter((item) => {
      if (words.length) {
        const text = searchKeys.map((k) => String(item[k] ?? "")).join(" ").toLowerCase();
        if (!words.every((w) => text.includes(w))) return false;
      }
      if (dateKey && (start !== null || end !== null)) {
        const t = new Date(item[dateKey]).getTime();
        if (Number.isNaN(t)) return false;
        if (start !== null && t < start) return false;
        if (end !== null && t > end) return false;
      }
      if (select && sel && item[select.key] !== sel) return false;
      return true;
    });

    const s = sorts.find((o) => o.id === sort);
    if (s && s.key) {
      const val = (i) => (s.type === "date" ? new Date(i[s.key]).getTime() || 0 : String(i[s.key] ?? ""));
      list = [...list].sort((a, b) =>
        s.type === "date"
          ? (val(a) - val(b)) * s.dir
          : val(a).localeCompare(val(b), undefined, { sensitivity: "base", numeric: true }) * s.dir
      );
    }
    return list;
  }, [items, q, from, to, sel, sort, sorts, searchKeys, dateKey, select]);

  const activeFilters = (from || to ? 1 : 0) + (sel ? 1 : 0);

  return {
    filtered,
    // changes whenever the result set should go back to page 1
    key: `${q}|${sort}|${from}|${to}|${sel}`,
    searching: Boolean(q.trim()) || activeFilters > 0,
    ui: {
      q, setQ, sort, setSort, sorts, from, setFrom, to, setTo, sel, setSel,
      dateKey, select, selectOptions, activeFilters,
      defaultSort,
      clearAll: () => {
        setQ("");
        setFrom("");
        setTo("");
        setSel("");
      },
    },
  };
}

/* ------------------------------------------------------------------ */
/* small popover that closes on outside click / Escape                   */
/* ------------------------------------------------------------------ */
function Pop({ button, children, align = "left" }) {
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
    <div className={styles.pop} ref={ref}>
      {button(open, () => setOpen((o) => !o))}
      {open && (
        <div className={`${styles.panel} ${align === "right" ? styles.right : ""}`}>{children(() => setOpen(false))}</div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* <ListTools>: the search box, Sort button and Filter button           */
/* ------------------------------------------------------------------ */
export default function ListTools({ tools, placeholder = "Search…" }) {
  const u = tools.ui;
  const current = u.sorts.find((o) => o.id === u.sort);
  const hasFilter = Boolean(u.dateKey || u.select);
  const sortActive = u.sort !== u.defaultSort;

  return (
    <div className={styles.bar} role="search">
      <label className={styles.search}>
        <Search size={17} className={styles.searchIcon} />
        <input
          type="search"
          value={u.q}
          onChange={(e) => u.setQ(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        {u.q && (
          <button type="button" className={styles.clearBtn} onClick={() => u.setQ("")} aria-label="Clear search">
            <X size={15} />
          </button>
        )}
      </label>

      <Pop
        align="right"
        button={(open, toggle) => (
          <button type="button" className={`${styles.tool} ${open || sortActive ? styles.toolOn : ""}`} onClick={toggle} aria-haspopup="listbox" aria-expanded={open}>
            <ArrowUpDown size={16} />
            <span>{sortActive && current ? current.label : "Sort"}</span>
          </button>
        )}
      >
        {(close) => (
          <ul className={styles.menu} role="listbox" aria-label="Sort by">
            {u.sorts.map((o) => (
              <li key={o.id || "default"}>
                <button
                  type="button"
                  role="option"
                  aria-selected={u.sort === o.id}
                  className={`${styles.item} ${u.sort === o.id ? styles.itemOn : ""}`}
                  onClick={() => {
                    u.setSort(o.id);
                    close();
                  }}
                >
                  <span>{o.label}</span>
                  {u.sort === o.id && <Check size={16} />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Pop>

      {hasFilter && (
        <Pop
          align="right"
          button={(open, toggle) => (
            <button type="button" className={`${styles.tool} ${open || u.activeFilters ? styles.toolOn : ""}`} onClick={toggle} aria-expanded={open}>
              <SlidersHorizontal size={16} />
              <span>Filter</span>
              {u.activeFilters > 0 && <b className={styles.badge}>{u.activeFilters}</b>}
            </button>
          )}
        >
          {() => (
            <div className={styles.filters}>
              {u.dateKey && (
                <fieldset className={styles.group}>
                  <legend>Created between</legend>
                  <div className={styles.dates}>
                    <label>
                      <span>From</span>
                      <input type="date" value={u.from} max={u.to || undefined} onChange={(e) => u.setFrom(e.target.value)} />
                    </label>
                    <label>
                      <span>To</span>
                      <input type="date" value={u.to} min={u.from || undefined} onChange={(e) => u.setTo(e.target.value)} />
                    </label>
                  </div>
                </fieldset>
              )}
              {u.select && (
                <label className={styles.group}>
                  <span className={styles.legend}>{u.select.label}</span>
                  <select value={u.sel} onChange={(e) => u.setSel(e.target.value)}>
                    <option value="">All</option>
                    {u.selectOptions.map((o) => (
                      <option key={o} value={o}>
                        {u.select.format ? u.select.format(o) : o}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                className={styles.reset}
                disabled={!u.activeFilters}
                onClick={() => {
                  u.setFrom("");
                  u.setTo("");
                  u.setSel("");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </Pop>
      )}

      {tools.searching && (
        <button type="button" className={styles.clearAll} onClick={u.clearAll}>
          Clear all
        </button>
      )}
    </div>
  );
}