"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiGet,
  apiPost,
  apiPatch,
  apiDelete,
  apiDownloadPost,
} from "../../../../lib/api";
import { errorText, listOf } from "../../../../lib/helpers";
import { formatDateTime } from "../../../../lib/formatDate";
import styles from "../admin.module.css";
import ViewEnquiryModal from "./ViewEnquiryModal";
import ConfirmDialog, { useDeleteConfirm } from "../_components/ConfirmDialog";
import useScrollToError from "../_components/useScrollToError";
import Pagination, { usePagination, useFitPageSize } from "../_components/Pagination";
import ListTools, { useListTools } from "../_components/ListTools";

const empty = {
  name: "",
  phone_number: "",
  email_id: "",
  profile_link: "",
  message: "",
};

// search / sort / filter setup (kept outside the component so it stays stable)
const SEARCH_KEYS = ["name", "email_id", "phone_number", "message"];
const SORTS = [
  { id: "new", label: "Newest first", key: "created_at", type: "date", dir: -1 },
  { id: "old", label: "Oldest first", key: "created_at", type: "date", dir: 1 },
  { id: "az", label: "Name A → Z", key: "name", type: "text", dir: 1 },
  { id: "za", label: "Name Z → A", key: "name", type: "text", dir: -1 },
];

// Spreadsheet programs run text that starts with = + - @ as a formula, so defuse it
const csvCell = (value) => {
  let text = value == null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
};
const pad = (n) => String(n).padStart(2, "0");
const localStamp = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

// Builds the CSV in the browser from the rows currently shown (S.No is 1..N in that order)
function downloadCsv(rows) {
  const head = ["S.No", "name", "phone_number", "email_id", "profile_link", "message", "created_at"];
  const lines = [head.map(csvCell).join(",")];
  rows.forEach((e, i) => {
    lines.push(
      [i + 1, e.name, e.phone_number, e.email_id, e.profile_link, e.message, localStamp(e.created_at)]
        .map(csvCell)
        .join(",")
    );
  });
  // the BOM makes Excel read non-English text correctly
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "enquiries.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const PHONE_ERROR =
  "Enter a valid phone number (7-15 digits, optional leading +).";

// keeps digits, plus a "+" only at the start
const cleanPhone = (value) =>
  value.replace(/[^0-9+]/g, "").replace(/(?!^)\+/g, "");

export default function EnquiriesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const errorRef = useScrollToError(error);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(""); // "" | "csv" | "pdf"
  const [viewing, setViewing] = useState(null);
  const tableRef = useRef(null);
  const tools = useListTools(items, { searchKeys: SEARCH_KEYS, sorts: SORTS, defaultSort: "new", dateKey: "created_at" });
  const fit = useFitPageSize(tableRef, tools.filtered.length > 0, { watch: showForm });
  const pager = usePagination(tools.filtered, fit.size, tools.key);

  const load = useCallback(async () => {
    try {
      setItems(listOf(await apiGet("/enquiries/")));
      setError("");
    } catch {
      setError("Couldn't load enquiries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  function updatePhone(e) {
    const phone = cleanPhone(e.target.value);
    setForm((f) => ({ ...f, phone_number: phone }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(empty);
    setShowForm(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      name: item.name ?? "",
      phone_number: cleanPhone(item.phone_number ?? ""),
      email_id: item.email_id ?? "",
      profile_link: item.profile_link ?? "",
      message: item.message ?? "",
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(empty);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!PHONE_REGEX.test(form.phone_number)) {
      setError(PHONE_ERROR);
      return;
    }

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      phone_number: form.phone_number,
      email_id: form.email_id.trim(),
      profile_link: form.profile_link.trim() || null,
      message: form.message.trim(),
    };
    try {
      if (editingId) {
        await apiPatch(`/enquiries/${editingId}/`, payload);
        setNotice("Enquiry updated.");
      } else {
        await apiPost("/enquiries/", payload);
        setNotice("Enquiry added.");
      }
      closeForm();
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  // Delete only runs after the person confirms in the dialog below
  const del = useDeleteConfirm(async (item) => {
    setError("");
    setNotice("");
    try {
      await apiDelete(`/enquiries/${item.id}/`);
      setNotice("Enquiry deleted.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  });

  // true when a search, filter or non-default sort changes what is on screen
  const viewChanged = tools.searching || tools.ui.sort !== tools.ui.defaultSort;

  async function handleExport(kind) {
    setExporting(kind);
    setError("");
    try {
      const rows = tools.filtered; // exactly what the table shows: search, filters and sort
      if (kind === "pdf") {
        await apiDownloadPost("/enquiries/export-pdf/", { ids: rows.map((r) => r.id) }, "enquiries.pdf");
      } else {
        downloadCsv(rows);
      }
      setNotice(
        viewChanged
          ? `Exported ${rows.length} of ${items.length} enquiries: only the filtered and sorted list shown on screen.`
          : `Exported all ${rows.length} enquiries.`
      );
    } catch {
      setError(`Couldn't export the ${kind.toUpperCase()}. Please try again.`);
    } finally {
      setExporting("");
    }
  }

  return (
    <>
      <div className={styles.toolbar}>
        <h1>Enquiries</h1>
        <div className={styles.actions}>
          <button
            className={styles.btn}
            onClick={() => handleExport("csv")}
            disabled={Boolean(exporting) || tools.filtered.length === 0}
          >
            {exporting === "csv" ? "Exporting..." : viewChanged ? `Export CSV (${tools.filtered.length})` : "Export CSV"}
          </button>
          <button
            className={styles.btn}
            onClick={() => handleExport("pdf")}
            disabled={Boolean(exporting) || tools.filtered.length === 0}
          >
            {exporting === "pdf" ? "Exporting..." : viewChanged ? `Export PDF (${tools.filtered.length})` : "Export PDF"}
          </button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={showForm ? closeForm : openCreate}
          >
            {showForm ? "Cancel" : "Add enquiry"}
          </button>
        </div>
      </div>

      {viewChanged && items.length > 0 && (
        <p className={styles.notice} role="status">
          Export CSV and Export PDF will include only the {tools.filtered.length} enquir{tools.filtered.length === 1 ? "y" : "ies"} shown
          below (your current search, filter and sort order), not all {items.length}.
        </p>
      )}

      {error && (
        <p className={`${styles.notice} ${styles.noticeError}`} role="alert" ref={errorRef} style={{ scrollMarginTop: 90 }}>
          {error}
        </p>
      )}
      {notice && <p className={styles.notice}>{notice}</p>}

      {showForm && (
        <form className={styles.formCard} onSubmit={handleSubmit}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="e-name">Name</label>
              <input
                id="e-name"
                value={form.name}
                onChange={update("name")}
                maxLength={150}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="e-email">Email</label>
              <input
                id="e-email"
                type="email"
                value={form.email_id}
                onChange={update("email_id")}
                maxLength={254}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="e-phone">Phone number</label>
              <input
                id="e-phone"
                type="tel"
                inputMode="tel"
                value={form.phone_number}
                onChange={updatePhone}
                pattern="\+?[0-9]{7,15}"
                title={PHONE_ERROR}
                maxLength={20}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="e-link">Profile link (optional)</label>
              <input
                id="e-link"
                type="url"
                value={form.profile_link}
                onChange={update("profile_link")}
                maxLength={500}
              />
            </div>
          </div>
          <div className={`${styles.field} ${styles.fieldGap}`}>
            <label htmlFor="e-message">Message</label>
            <textarea
              id="e-message"
              value={form.message}
              onChange={update("message")}
              required
            />
          </div>
          <div className={styles.formActions}>
            <button
              type="submit"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={saving}
            >
              {saving ? "Saving..." : editingId ? "Save changes" : "Add enquiry"}
            </button>
          </div>
        </form>
      )}

      {!loading && items.length > 0 && <ListTools tools={tools} placeholder="Search name, email, phone or message…" />}

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : items.length === 0 ? (
        <p className={styles.empty}>No enquiries yet.</p>
      ) : tools.filtered.length === 0 ? (
        <p className={styles.empty}>No enquiries match your search or filters.</p>
      ) : (
        <div style={{ minHeight: fit.minHeight || undefined }}>
          <div className={styles.tableWrap} ref={tableRef}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Profile</th>
                <th>Message</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.email_id}</td>
                  <td>{item.phone_number}</td>
                  <td>
                    {item.profile_link &&
                    /^https?:\/\//i.test(item.profile_link) ? (
                      <a
                        className={styles.link}
                        href={item.profile_link}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={styles.cellClamp} title={item.message}>
                    {item.message}
                  </td>
                  <td>{formatDateTime(item.created_at)}</td>
                  <td>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() => setViewing(item)}
                        aria-label={`View enquiry from ${item.name}`}
                      >
                        View
                      </button>
                      <button
                        className={styles.btn}
                        onClick={() => openEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        className={`${styles.btn} ${styles.btnDanger}`}
                        onClick={() => del.ask(item)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
      {!loading && <Pagination pager={pager} />}

      {viewing && (
        <ViewEnquiryModal
          enquiry={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setViewing(null);
            openEdit(viewing);
          }}
          editDisabled={saving}
        />
      )}

      <ConfirmDialog
        open={Boolean(del.target)}
        busy={del.busy}
        title="Delete this enquiry?"
        message={`The enquiry from ${del.target?.name ?? ""} will be permanently deleted. This can't be undone.`}
        onConfirm={del.confirm}
        onCancel={del.cancel}
      />
    </>
  );
}