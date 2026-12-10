"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import RichTextEditor from "./RichTextEditor";
import useScrollToError from "./useScrollToError";
import { getContent, saveContent } from "../../../../lib/contentApi";
import { errorText } from "../../../../lib/helpers";
import styles from "./blog-editor.module.css";

const imagesOf = (item) => (Array.isArray(item?.image) ? item.image : []);

// Used for /new and /[id]/edit of both blogs and case studies.
export default function ContentEditor({ isBlog }) {
  const { id } = useParams(); // undefined on the "new" route
  const router = useRouter();
  const label = isBlog ? "Blog" : "Case Study";
  const listPath = isBlog ? "/admin/blogs" : "/admin/case-studies";

  const [loading, setLoading] = useState(Boolean(id));
  const [title, setTitle] = useState("");
  const [html, setHtml] = useState("");
  const [saved, setSaved] = useState([]); // existing carousel image URLs still kept
  const [removed, setRemoved] = useState([]); // existing URLs to delete on save
  const [added, setAdded] = useState([]); // [{ key, url, file }] new, not uploaded yet
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useScrollToError(error);

  useEffect(() => {
    if (!id) return;
    getContent(id)
      .then((d) => {
        setTitle(d.title || "");
        setHtml(d.description || "");
        setSaved(imagesOf(d));
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const addFiles = (fileList) => {
    const next = [...fileList].map((file) => ({
      key: `${file.name}-${file.size}-${file.lastModified}`,
      url: URL.createObjectURL(file),
      file,
    }));
    setAdded((prev) => {
      const seen = new Set(prev.map((p) => p.key));
      return [...prev, ...next.filter((n) => !seen.has(n.key))];
    });
  };

  const removeAdded = (key) =>
    setAdded((prev) => {
      const gone = prev.find((p) => p.key === key);
      if (gone) URL.revokeObjectURL(gone.url);
      return prev.filter((p) => p.key !== key);
    });

  const removeSaved = (url) => {
    setSaved((prev) => prev.filter((u) => u !== url));
    setRemoved((prev) => [...prev, url]);
  };

  const submit = async () => {
    setError("");
    if (!title.trim()) return setError("Title is required.");
    if (!html) return setError("Write something in the body first.");
    if (saved.length + added.length === 0) return setError("Add at least one carousel image.");

    // Same field names your old modal sent, so the serializer needs no changes.
    const body = new FormData();
    body.append("title", title.trim());
    body.append("description", html);
    body.append("is_blog", isBlog ? "1" : "0");
    added.forEach((a) => body.append("images", a.file));
    removed.forEach((src) => body.append("remove_images", src));

    setSaving(true);
    try {
      await saveContent(id, body);
      router.push(listPath);
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  };

  if (loading) return <p className={styles.state}>Loading…</p>;

  return (
    <div className={styles.page}>
      <div className={styles.topbar}>
        <Link href={listPath} className={styles.back}>← Back to {isBlog ? "Blogs" : "Case Studies"}</Link>
        <h1 className={styles.pageTitle}>{id ? `Edit ${label}` : `New ${label}`}</h1>
        <button className={styles.primary} onClick={submit} disabled={saving}>
          {saving ? "Saving…" : id ? "Save changes" : "Publish"}
        </button>
      </div>

      {error && (
        <div className={styles.error} role="alert" ref={errorRef} style={{ scrollMarginTop: 90 }}>
          {error}
        </div>
      )}

      <section className={styles.card}>
        <label className={styles.label}>Title</label>
        <input
          className={styles.titleInput}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`${label} title`}
          maxLength={255}
        />
      </section>

      <section className={styles.card}>
        <label className={styles.label}>
          Carousel images <span className={styles.hint}>shown at the top of the post</span>
        </label>
        <div className={styles.thumbs}>
          {saved.map((url, i) => (
            <div key={url} className={styles.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Saved image ${i + 1}`} />
              <div className={styles.thumbBar}>
                <span />
                <button type="button" onClick={() => removeSaved(url)} aria-label="Remove image">✕</button>
              </div>
            </div>
          ))}
          {added.map((a) => (
            <div key={a.key} className={styles.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt={a.file.name} />
              <div className={styles.thumbBar}>
                <span />
                <button type="button" onClick={() => removeAdded(a.key)} aria-label="Remove image">✕</button>
              </div>
              <span className={styles.badge}>new</span>
            </div>
          ))}
          <label className={styles.addThumb}>
            + Add images
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </section>

      <section className={styles.card}>
        <label className={styles.label}>
          Body <span className={styles.hint}>paste or drag images straight into the text</span>
        </label>
        <RichTextEditor value={html} onChange={setHtml} onError={setError} />
      </section>
    </div>
  );
}