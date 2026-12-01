"use client";

import { Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { apiGet, apiPost, apiPatch, apiDelete } from "../../../../lib/api";
import { errorText, listOf } from "../../../../lib/helpers";
import styles from "../admin.module.css";
import modal from "./ContentManager.module.css";

const imagesOf = (item) => (Array.isArray(item?.image) ? item.image : []);
const fileId = (file) => `${file.name}-${file.size}-${file.lastModified}`;

function Modal({ title, onClose, busy = false, closeOnBackdrop = false, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  function requestClose(e) {
    e?.preventDefault();
    if (!busy) onClose();
  }

  return (
    <dialog
      ref={ref}
      className={modal.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // The file input also fires "cancel" when its picker is dismissed.
        if (e.target === e.currentTarget) requestClose(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") requestClose(e);
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) requestClose();
      }}
    >
      <div className={modal.panel}>
        <header className={modal.header}>
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className={modal.close}
            onClick={requestClose}
            disabled={busy}
            aria-label="Close"
          >
            ×
          </button>
        </header>
        <div className={modal.body}>{children}</div>
      </div>
    </dialog>
  );
}

function Gallery({ images, title }) {
  const [active, setActive] = useState(0);

  if (images.length === 0) return <p className={styles.muted}>No images.</p>;

  const step = (n) => setActive((i) => (i + n + images.length) % images.length);

  return (
    <div>
      <div className={modal.stage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[active]} alt={`${title}, image ${active + 1}`} />
        {images.length > 1 && (
          <>
            <button
              type="button"
              className={`${modal.nav} ${modal.prev}`}
              onClick={() => step(-1)}
              aria-label="Previous image"
            >
              ‹
            </button>
            <button
              type="button"
              className={`${modal.nav} ${modal.next}`}
              onClick={() => step(1)}
              aria-label="Next image"
            >
              ›
            </button>
            <span className={modal.counter}>
              {active + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className={modal.strip}>
          {images.map((src, i) => (
            <button
              type="button"
              key={`${src}-${i}`}
              className={`${modal.stripItem} ${i === active ? modal.stripActive : ""}`}
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === active}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FilePreview({ file, onRemove, disabled }) {
  const imgRef = useRef(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    imgRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <figure className={modal.tile}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={imgRef} alt={file.name} />
      <figcaption title={file.name}>{file.name}</figcaption>
      <button
        type="button"
        className={modal.remove}
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Remove ${file.name}`}
      >
        ×
      </button>
    </figure>
  );
}

function ContentForm({ item, flag, noun, onClose, onSaved }) {
  const isEdit = Boolean(item);
  const currentImages = imagesOf(item);

  const [form, setForm] = useState({
    title: item?.title ?? "",
    description: item?.description ?? "",
  });
  const [files, setFiles] = useState([]);
  // Saved images marked for deletion. Nothing is deleted until "Save changes".
  const [removed, setRemoved] = useState([]);
  const keptCount = currentImages.filter((src) => !removed.includes(src)).length;
  const finalCount = keptCount + files.length;
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function addFiles(e) {
    const picked = Array.from(e.target.files ?? []);
    // Lets the same file be picked again after it has been removed.
    e.target.value = "";

    setFiles((prev) => {
      const seen = new Set(prev.map(fileId));
      return [...prev, ...picked.filter((f) => !seen.has(fileId(f)))];
    });
    setError("");
  }

  const removeFile = (id) =>
    setFiles((prev) => prev.filter((f) => fileId(f) !== id));

  function toggleRemoved(src) {
    setRemoved((prev) =>
      prev.includes(src) ? prev.filter((s) => s !== src) : [...prev, src]
    );
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const title = form.title.trim();
    const description = form.description.trim();

    if (!title || !description) {
      setError("Title and description are required.");
      return;
    }
    if (finalCount === 0) {
      setError(
        isEdit ? "Keep or add at least one image." : "Add at least one image."
      );
      return;
    }

    const body = new FormData();
    body.append("title", title);
    body.append("description", description);
    body.append("is_blog", String(flag));
    files.forEach((file) => body.append("images", file));
    removed.forEach((src) => body.append("remove_images", src));

    setSaving(true);
    try {
      if (isEdit) {
        await apiPatch(`/content/${item.id}/`, body);
      } else {
        await apiPost("/content/", body);
      }
      onSaved(`${noun} ${isEdit ? "updated" : "created"}.`);
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`${isEdit ? "Edit" : "Add"} ${noun.toLowerCase()}`}
      onClose={onClose}
      busy={saving}
    >
      <form onSubmit={handleSubmit}>
        {error && (
          <p className={`${styles.notice} ${styles.noticeError}`} role="alert">
            {error}
          </p>
        )}

        <div className={styles.field}>
          <label htmlFor="c-title">Title</label>
          <input
            id="c-title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            maxLength={255}
            disabled={saving}
            required
          />
        </div>

        <div className={`${styles.field} ${styles.fieldGap}`}>
          <label htmlFor="c-description">Description</label>
          <textarea
            id="c-description"
            rows={6}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            disabled={saving}
            required
          />
        </div>

        {currentImages.length > 0 && (
          <div className={styles.fieldGap}>
            <p className={modal.label} aria-live="polite">
              Current images ({keptCount} of {currentImages.length} kept)
            </p>
            <div className={modal.grid}>
              {currentImages.map((src, i) => {
                const marked = removed.includes(src);
                return (
                  <figure key={`${src}-${i}`} className={modal.tile}>
                    <a href={src} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className={marked ? modal.faded : undefined}
                        src={src}
                        alt={`Current image ${i + 1}`}
                      />
                    </a>
                    <figcaption>{marked ? "Will be deleted" : "Saved"}</figcaption>
                    <button
                      type="button"
                      className={`${modal.remove} ${marked ? modal.undo : ""}`}
                      onClick={() => toggleRemoved(src)}
                      disabled={saving}
                      aria-label={`${marked ? "Restore" : "Delete"} current image ${i + 1}`}
                    >
                      {marked ? "Undo" : "×"}
                    </button>
                  </figure>
                );
              })}
            </div>
          </div>
        )}

        <div className={`${styles.field} ${styles.fieldGap}`}>
          <label htmlFor="c-images">
            {isEdit ? "Add more images (optional)" : "Images"}
          </label>
          <input
            id="c-images"
            type="file"
            accept="image/*"
            multiple
            onChange={addFiles}
            disabled={saving}
          />
        </div>

        {files.length > 0 && (
          <div className={styles.fieldGap}>
            <p className={modal.label} aria-live="polite">
              {isEdit ? "New images to add" : "Selected images"} ({files.length})
            </p>
            <div className={modal.grid}>
              {files.map((file) => (
                <FilePreview
                  key={fileId(file)}
                  file={file}
                  onRemove={() => removeFile(fileId(file))}
                  disabled={saving}
                />
              ))}
            </div>
          </div>
        )}

        <div className={modal.footer}>
          <button
            type="button"
            className={styles.btn}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={saving}
          >
            {saving ? "Saving..." : isEdit ? "Save changes" : `Create ${noun.toLowerCase()}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// useSearchParams needs a Suspense boundary for the production build
export default function ContentManager(props) {
  return (
    <Suspense fallback={<p className={styles.empty}>Loading...</p>}>
      <ContentList {...props} />
    </Suspense>
  );
}

function ContentList({ isBlog, title, noun }) {
  const flag = isBlog ? 1 : 0;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  // null | { type: "create" } | { type: "view", item } | { type: "edit", item }
  const [active, setActive] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const load = useCallback(async () => {
    try {
      setItems(listOf(await apiGet(`/content/?is_blog=${flag}`)));
      setLoadError("");
    } catch {
      setLoadError(`Couldn't load ${title.toLowerCase()}.`);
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

  const router = useRouter();
  const pathname = usePathname();
  const viewId = useSearchParams().get("view");

  // Opens the View modal for links such as /admin/blogs?view=12
  useEffect(() => {
    if (!viewId || loading || loadError) return;

    const match = items.find((item) => String(item.id) === viewId);
    if (match) {
      setActive({ type: "view", item: match });
    } else {
      setActionError(`That ${noun.toLowerCase()} couldn't be found.`);
    }
    // Remove ?view so closing or refreshing doesn't reopen the modal
    router.replace(pathname, { scroll: false });
  }, [viewId, loading, loadError, items, noun, pathname, router]);

  const closeModal = () => setActive(null);

  function openModal(next) {
    setActionError("");
    setNotice("");
    setActive(next);
  }

  async function handleSaved(message) {
    closeModal();
    setNotice(message);
    await load();
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    setActionError("");
    setNotice("");
    setDeletingId(item.id);
    try {
      await apiDelete(`/content/${item.id}/`);
      setNotice(`${noun} deleted.`);
      await load();
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setDeletingId(null);
    }
  }

  const error = actionError || loadError;

  return (
    <>
      <div className={styles.toolbar}>
        <h1>{title}</h1>
        <button
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={() => openModal({ type: "create" })}
        >
          {`Add ${noun.toLowerCase()}`}
        </button>
      </div>

      {error && (
        <p className={`${styles.notice} ${styles.noticeError}`} role="alert">
          {error}
        </p>
      )}
      {notice && <p className={styles.notice}>{notice}</p>}

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : items.length === 0 ? (
        !loadError && <p className={styles.empty}>Nothing here yet.</p>
      ) : (
        <div className={styles.contentGrid}>
          {items.map((item) => {
            const imgs = imagesOf(item);
            const busy = deletingId === item.id;
            return (
              <article key={item.id} className={styles.contentCard}>
                <button
                  type="button"
                  className={modal.thumbButton}
                  onClick={() => openModal({ type: "view", item })}
                  aria-label={`View ${item.title}`}
                >
                  {imgs[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={styles.thumb} src={imgs[0]} alt="" />
                  ) : (
                    <div className={styles.thumb} />
                  )}
                </button>
                <div className={styles.cardBody}>
                  <h3>{item.title}</h3>
                  <p className={styles.clamp}>{item.description}</p>
                  <span className={styles.muted}>
                    {imgs.length} image{imgs.length === 1 ? "" : "s"}
                  </span>
                  <div className={styles.actions}>
                    <button
                      className={styles.btn}
                      onClick={() => openModal({ type: "view", item })}
                    >
                      View
                    </button>
                    <button
                      className={styles.btn}
                      onClick={() => openModal({ type: "edit", item })}
                      disabled={busy}
                    >
                      Edit
                    </button>
                    <button
                      className={`${styles.btn} ${styles.btnDanger}`}
                      onClick={() => handleDelete(item)}
                      disabled={busy}
                    >
                      {busy ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {active?.type === "view" && (
        <Modal title={active.item.title} onClose={closeModal} closeOnBackdrop>
          <Gallery images={imagesOf(active.item)} title={active.item.title} />
          <p className={modal.description}>{active.item.description}</p>
          <div className={modal.footer}>
            <button type="button" className={styles.btn} onClick={closeModal}>
              Close
            </button>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => openModal({ type: "edit", item: active.item })}
              disabled={deletingId === active.item.id}
            >
              Edit
            </button>
          </div>
        </Modal>
      )}

      {(active?.type === "create" || active?.type === "edit") && (
        <ContentForm
          key={active.item?.id ?? "new"}
          item={active.item}
          flag={flag}
          noun={noun}
          onClose={closeModal}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}