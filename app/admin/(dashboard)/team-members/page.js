"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost, apiPatch, apiDelete } from "../../../../lib/api";
import { errorText, listOf } from "../../../../lib/helpers";
import styles from "../admin.module.css";

const empty = {
  name: "",
  designation: "",
  short_biography: "",
  phone_number: "",
  email_id: "",
};

export default function TeamMembersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [saving, setSaving] = useState(false);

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

  function resetForm() {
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
    setEditingId(item.id);
    setForm({
      name: item.name ?? "",
      designation: item.designation ?? "",
      short_biography: item.short_biography ?? "",
      phone_number: item.phone_number ?? "",
      email_id: item.email_id ?? "",
    });
    setFile(null);
    setFileKey((k) => k + 1);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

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

  async function handleDelete(item) {
    if (!window.confirm(`Remove ${item.name} from the team?`)) return;
    setError("");
    setNotice("");
    try {
      await apiDelete(`/team-members/${item.id}/`);
      setNotice("Team member removed.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  }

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
        <p className={`${styles.notice} ${styles.noticeError}`} role="alert">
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
                value={form.phone_number}
                onChange={update("phone_number")}
                maxLength={20}
                required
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
            />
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

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : items.length === 0 ? (
        <p className={styles.empty}>No team members yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Photo</th>
                <th>Name</th>
                <th>Designation</th>
                <th>Email</th>
                <th>Phone</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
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
                  <td className={styles.actions}>
                    <button
                      className={styles.btn}
                      onClick={() => openEdit(item)}
                    >
                      Edit
                    </button>
                    <button
                      className={`${styles.btn} ${styles.btnDanger}`}
                      onClick={() => handleDelete(item)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}