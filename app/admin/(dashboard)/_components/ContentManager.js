"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { apiGet, apiDelete } from "../../../../lib/api";
import { errorText, listOf } from "../../../../lib/helpers";
import styles from "../admin.module.css";
import modal from "./ContentManager.module.css";
import ConfirmDialog, { useDeleteConfirm } from "./ConfirmDialog";

const imagesOf = (item) => (Array.isArray(item?.image) ? item.image : []);

// Descriptions are HTML now; cards need a plain-text snippet.
function plainText(html) {
  if (typeof DOMParser === "undefined") return (html || "").replace(/<[^>]*>/g, " ");
  const text = new DOMParser().parseFromString(html || "", "text/html").body.textContent;
  return text.replace(/\s+/g, " ").trim();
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
  const router = useRouter();
  const pathname = usePathname(); // /admin/blogs or /admin/case-studies

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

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

  // Old links such as /admin/blogs?view=12 now go to the full view page
  const viewId = useSearchParams().get("view");
  useEffect(() => {
    if (viewId) router.replace(`${pathname}/${viewId}`);
  }, [viewId, pathname, router]);

  // Delete only runs after the person confirms in the dialog below
  const del = useDeleteConfirm(async (item) => {
    setActionError("");
    setNotice("");
    try {
      await apiDelete(`/content/${item.id}/`);
      setNotice(`${noun} deleted.`);
      await load();
    } catch (err) {
      setActionError(errorText(err));
    }
  });

  const error = actionError || loadError;

  return (
    <>
      <div className={styles.toolbar}>
        <h1>{title}</h1>
        <Link href={`${pathname}/new`} className={`${styles.btn} ${styles.btnPrimary}`}>
          {`Add ${noun.toLowerCase()}`}
        </Link>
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
            return (
              <article key={item.id} className={styles.contentCard}>
                <Link
                  href={`${pathname}/${item.id}`}
                  className={modal.thumbButton}
                  aria-label={`View ${item.title}`}
                >
                  {imgs[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={styles.thumb} src={imgs[0]} alt="" />
                  ) : (
                    <div className={styles.thumb} />
                  )}
                </Link>
                <div className={styles.cardBody}>
                  <h3>{item.title}</h3>
                  <p className={styles.clamp}>{plainText(item.description)}</p>
                  <span className={styles.muted}>
                    {imgs.length} image{imgs.length === 1 ? "" : "s"}
                  </span>
                  <div className={styles.actions}>
                    <Link href={`${pathname}/${item.id}`} className={styles.btn}>
                      View
                    </Link>
                    <Link href={`${pathname}/${item.id}/edit`} className={styles.btn}>
                      Edit
                    </Link>
                    <button
                      className={`${styles.btn} ${styles.btnDanger}`}
                      onClick={() => del.ask(item)}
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

      <ConfirmDialog
        open={Boolean(del.target)}
        busy={del.busy}
        title={`Delete this ${noun.toLowerCase()}?`}
        message={
          <>
            &ldquo;{del.target?.title}&rdquo; and its images will be permanently deleted.
            This can&apos;t be undone.
          </>
        }
        onConfirm={del.confirm}
        onCancel={del.cancel}
      />
    </>
  );
}