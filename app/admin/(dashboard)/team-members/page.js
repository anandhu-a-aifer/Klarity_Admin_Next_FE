"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet, apiPost, apiPatch, apiDelete } from "../../../../lib/api";
import { errorText, listOf } from "../../../../lib/helpers";
import styles from "../admin.module.css";
import photo from "./photo.module.css";
import ConfirmDialog, { useDeleteConfirm } from "../_components/ConfirmDialog";
import ViewTeamMemberModal from "./ViewTeamMemberModal";
import useScrollToError from "../_components/useScrollToError";
import Pagination, { usePagination, useFitPageSize } from "../_components/Pagination";
import ListTools, { useListTools } from "../_components/ListTools";

const empty = {
  name: "",
  designation: "",
  short_biography: "",
  phone_number: "",
  email_id: "",
  profile: "",
};

// search / sort / filter setup (kept outside the component so it stays stable)
const SEARCH_KEYS = ["name", "designation", "email_id", "phone_number"];
const SORTS = [
  { id: "", label: "Default order" },
  { id: "az", label: "Name A → Z", key: "name", type: "text", dir: 1 },
  { id: "za", label: "Name Z → A", key: "name", type: "text", dir: -1 },
];
const DESIGNATION_FILTER = { key: "designation", label: "Designation" };

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const PHONE_ERROR =
  "Enter a valid phone number (7-15 digits, optional leading +).";

// keeps digits, plus a "+" only at the start
const cleanPhone = (value) =>
  value.replace(/[^0-9+]/g, "").replace(/(?!^)\+/g, "");

// Shows the newly selected file, or else the saved photo
function PhotoPreview({ file, savedUrl }) {
  const imgRef = useRef(null);

  useEffect(() => {
    if (!file) {
      imgRef.current.src = savedUrl;
      return;
    }
    const url = URL.createObjectURL(file);
    imgRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, savedUrl]);

  return (
    <figure className={photo.preview}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={imgRef} alt={file ? "New photo preview" : "Current photo"} />
      <figcaption>{file ? "New photo (not saved yet)" : "Current photo"}</figcaption>
    </figure>
  );
}

export default function TeamMembersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const errorRef = useScrollToError(error);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const tableRef = useRef(null);
  const tools = useListTools(items, { searchKeys: SEARCH_KEYS, sorts: SORTS, select: DESIGNATION_FILTER });
  const fit = useFitPageSize(tableRef, tools.filtered.length > 0, { watch: showForm });
  const pager = usePagination(tools.filtered, fit.size, tools.key);
  const savedPhoto = items.find((item) => item.id === editingId)?.image ?? "";

  const load = useCallback(async () => {
    try {
      setItems(listOf(await apiGet("/team-members/")));
      setError("");
    } catch {
      setError("Couldn't load team members.");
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

  function resetForm() {
    setError("");
    setShowForm(false);
    setEditingId(null);
    setForm(empty);
    setFile(null);
    setFileKey((k) => k + 1);
  }

  function openCreate() {
    resetForm();
    setShowForm(true);
  }

  function openEdit(item) {
    setError("");
    setEditingId(item.id);
    setForm({
      name: item.name ?? "",
      designation: item.designation ?? "",
      short_biography: item.short_biography ?? "",
      phone_number: cleanPhone(item.phone_number ?? ""),
      email_id: item.email_id ?? "",
      profile: item.profile ?? "",
    });
    setFile(null);
    setFileKey((k) => k + 1);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function clearSelectedPhoto() {
    setFile(null);
    setFileKey((k) => k + 1); // also empties the file input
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

    const body = new FormData();
    Object.entries(form).forEach(([key, value]) =>
      body.append(key, value.trim()),
    );
    if (file) body.append("image", file);

    try {
      if (editingId) {
        await apiPatch(`/team-members/${editingId}/`, body);
        setNotice("Team member updated.");
      } else {
        await apiPost("/team-members/", body);
        setNotice("Team member added.");
      }
      resetForm();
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
      await apiDelete(`/team-members/${item.id}/`);
      setNotice("Team member removed.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  });

  return (
    <>
      <div className={styles.toolbar}>
        <h1>Team Members</h1>
        <button
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={showForm ? resetForm : openCreate}
        >
          {showForm ? "Cancel" : "Add team member"}
        </button>
      </div>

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
              <label htmlFor="t-name">Name</label>
              <input
                id="t-name"
                value={form.name}
                onChange={update("name")}
                maxLength={150}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="t-designation">Designation</label>
              <input
                id="t-designation"
                value={form.designation}
                onChange={update("designation")}
                maxLength={150}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="t-email">Email</label>
              <input
                id="t-email"
                type="email"
                value={form.email_id}
                onChange={update("email_id")}
                maxLength={254}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="t-phone">Phone number</label>
              <input
                id="t-phone"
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
              <label htmlFor="t-profile">Profile link (optional)</label>
              <input
                id="t-profile"
                type="url"
                value={form.profile}
                onChange={update("profile")}
                maxLength={500}
                placeholder="https://"
              />
            </div>
          </div>
          <div className={`${styles.field} ${styles.fieldGap}`}>
            <label htmlFor="t-bio">Short biography</label>
            <textarea
              id="t-bio"
              value={form.short_biography}
              onChange={update("short_biography")}
              required
            />
          </div>
          <div className={`${styles.field} ${styles.fieldGap}`}>
            <label htmlFor="t-image">
              Photo{editingId ? " (optional, only if you want to change it)" : ""}
            </label>
            <input
              key={fileKey}
              id="t-image"
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={saving}
            />
            {(file || savedPhoto) && (
              <PhotoPreview file={file} savedUrl={savedPhoto} />
            )}
            {file && (
              <button
                type="button"
                className={`${styles.btn} ${photo.remove}`}
                onClick={clearSelectedPhoto}
                disabled={saving}
              >
                {savedPhoto ? "Keep current photo" : "Remove selected photo"}
              </button>
            )}
          </div>
          <div className={styles.formActions}>
            <button
              type="submit"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={saving}
            >
              {saving ? "Saving..." : editingId ? "Save changes" : "Add team member"}
            </button>
          </div>
        </form>
      )}

      {!loading && items.length > 0 && <ListTools tools={tools} placeholder="Search name, designation, email or phone…" />}

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : items.length === 0 ? (
        <p className={styles.empty}>No team members yet.</p>
      ) : tools.filtered.length === 0 ? (
        <p className={styles.empty}>No team members match your search or filters.</p>
      ) : (
        <div style={{ minHeight: fit.minHeight || undefined }}>
          <div className={styles.tableWrap} ref={tableRef}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Photo</th>
                <th>Name</th>
                <th>Designation</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Profile</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className={styles.avatar}
                        src={item.image}
                        alt={item.name}
                      />
                    ) : (
                      <div className={styles.avatar} />
                    )}
                  </td>
                  <td>{item.name}</td>
                  <td>{item.designation}</td>
                  <td>{item.email_id}</td>
                  <td>{item.phone_number}</td>
                  <td>
                    {item.profile && /^https?:\/\//i.test(item.profile) ? (
                      <a
                        className={styles.link}
                        href={item.profile}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={styles.actions}>
                    <button
                      className={styles.btn}
                      onClick={() => setViewing(item)}
                      aria-label={`View ${item.name}`}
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
        <ViewTeamMemberModal
          member={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            const member = viewing;
            setViewing(null);
            openEdit(member);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(del.target)}
        busy={del.busy}
        title="Remove this team member?"
        message={`${del.target?.name ?? ""} will be permanently removed from the team, along with their photo. This can't be undone.`}
        onConfirm={del.confirm}
        onCancel={del.cancel}
      />
    </>
  );
}