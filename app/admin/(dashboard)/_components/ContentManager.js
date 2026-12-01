"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost, apiPatch, apiDelete } from "../../../../lib/api";
import { errorText, listOf } from "../../../../lib/helpers";
import styles from "../admin.module.css";

export default function ContentManager({ isBlog, title, noun }) {
  const flag = isBlog ? 1 : 0;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: "", description: "" });
  const [files, setFiles] = useState([]);
  const [fileKey, setFileKey] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(listOf(await apiGet(`/content/?is_blog=${flag}`)));
      setError("");
    } catch {
      setError(`Couldn't load ${title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [flag, title]);

  useEffect(() => {
    load();
  }, [load]);

   useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ title: "", description: "" });
    setFiles([]);
    setFileKey((k) => k + 1);
  }

  function openCreate() {
    resetForm();
    setShowForm(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({ title: item.title ?? "", description: item.description ?? "" });
    setFiles([]);
    setFileKey((k) => k + 1);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!editingId && files.length === 0) {
      setError("Add at least one image.");
      return;
    }

    const body = new FormData();
    body.append("title", form.title.trim());
    body.append("description", form.description.trim());
    body.append("is_blog", String(flag));
    files.forEach((file) => body.append("images", file));

    setSaving(true);
    try {
      if (editingId) {
        await apiPatch(`/content/${editingId}/`, body);
        setNotice(`${noun} updated.`);
      } else {
        await apiPost("/content/", body);
        setNotice(`${noun} created.`);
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
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    setError("");
    setNotice("");
    try {
      await apiDelete(`/content/${item.id}/`);
      setNotice(`${noun} deleted.`);
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <div className={styles.toolbar}>
        <h1>{title}</h1>
        <button
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={showForm ? resetForm : openCreate}
        >
          {showForm ? "Cancel" : `Add ${noun.toLowerCase()}`}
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
          <div className={styles.field}>
            <label htmlFor="c-title">Title</label>
            <input
              id="c-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              maxLength={255}
              required
            />
          </div>
          <div className={`${styles.field} ${styles.fieldGap}`}>
            <label htmlFor="c-description">Description</label>
            <textarea
              id="c-description"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              required
            />
          </div>
          <div className={`${styles.field} ${styles.fieldGap}`}>
            <label htmlFor="c-images">
              Images{editingId ? " (optional, only if you want to change them)" : ""}
            </label>
            <input
              key={fileKey}
              id="c-images"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </div>
          <div className={styles.formActions}>
            <button
              type="submit"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={saving}
            >
              {saving ? "Saving..." : editingId ? "Save changes" : `Create ${noun.toLowerCase()}`}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : items.length === 0 ? (
        <p className={styles.empty}>Nothing here yet.</p>
      ) : (
        <div className={styles.contentGrid}>
          {items.map((item) => {
            const imgs = Array.isArray(item.image) ? item.image : [];
            return (
              <article key={item.id} className={styles.contentCard}>
                {imgs[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className={styles.thumb} src={imgs[0]} alt={item.title} />
                ) : (
                  <div className={styles.thumb} />
                )}
                <div className={styles.cardBody}>
                  <h3>{item.title}</h3>
                  <p className={styles.clamp}>{item.description}</p>
                  <span className={styles.muted}>
                    {imgs.length} image{imgs.length === 1 ? "" : "s"}
                  </span>
                  <div className={styles.actions}>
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
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}