"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { apiGet, apiDelete } from "../../../../lib/api";
import { errorText, listOf } from "../../../../lib/helpers";
import { formatDateTime } from "../../../../lib/formatDate";
import styles from "../admin.module.css";
import modal from "./ContentManager.module.css";
import ConfirmDialog, { useDeleteConfirm } from "./ConfirmDialog";
import gallery from "./CardGallery.module.css";
import useScrollToError from "./useScrollToError";
import Pagination, { usePagination, useFitPageSize } from "./Pagination";
import ListTools, { useListTools } from "./ListTools";

// the picture fills whatever height the card gets
const fillBox = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };

// Soft gradients for posts without a carousel image (picked by the post id, so each card keeps its own)
const PLACEHOLDERS = [
  "linear-gradient(135deg, #0b3d91 0%, #3b82c4 100%)",
  "linear-gradient(135deg, #6a1b9a 0%, #d81b60 100%)",
  "linear-gradient(135deg, #00796b 0%, #4db6ac 100%)",
  "linear-gradient(135deg, #e65100 0%, #ffb74d 100%)",
  "linear-gradient(135deg, #283593 0%, #7986cb 100%)",
  "linear-gradient(135deg, #1b5e20 0%, #81c784 100%)",
];

// Card picture: shows the first image, with arrows and dots when the post has several
function CardImage({ imgs, href, label, seed = 0 }) {
  const [i, setI] = useState(0);
  const n = imgs.length;
  const at = Math.min(i, Math.max(n - 1, 0));
  const go = (d) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    setI((v) => (Math.min(v, n - 1) + d + n) % n);
  };

  return (
    <div className={gallery.wrap}>
      <Link
        href={href}
        className={modal.thumbButton}
        style={{ position: "absolute", inset: 0, display: "block" }}
        aria-label={label}
      >
        {n ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.thumb} style={fillBox} src={imgs[at]} alt="" />
        ) : (
          <div className={gallery.placeholder} style={{ ...fillBox, background: PLACEHOLDERS[Math.abs(Number(seed) || 0) % PLACEHOLDERS.length] }}>
            <FileText size={46} strokeWidth={1.5} />
          </div>
        )}
      </Link>
      {n > 1 && (
        <>
          <button type="button" className={`${gallery.nav} ${gallery.prev}`} onClick={go(-1)} aria-label="Previous image">
            <ChevronLeft size={20} />
          </button>
          <button type="button" className={`${gallery.nav} ${gallery.next}`} onClick={go(1)} aria-label="Next image">
            <ChevronRight size={20} />
          </button>
          <div className={gallery.dots} aria-hidden="true">
            {imgs.map((_, d) => (
              <span key={d} className={`${gallery.dot} ${d === at ? gallery.dotOn : ""}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// search / sort / filter setup (kept outside the component so it stays stable)
const SEARCH_KEYS = ["title"];
const SORTS = [
  { id: "new", label: "Newest first", key: "created_at", type: "date", dir: -1 },
  { id: "old", label: "Oldest first", key: "created_at", type: "date", dir: 1 },
  { id: "az", label: "Title A → Z", key: "title", type: "text", dir: 1 },
  { id: "za", label: "Title Z → A", key: "title", type: "text", dir: -1 },
];

const imagesOf = (item) => (Array.isArray(item?.image) ? item.image : []);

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
  const gridRef = useRef(null);
  const tools = useListTools(items, { searchKeys: SEARCH_KEYS, sorts: SORTS, defaultSort: "new", dateKey: "created_at" });
  const fit = useFitPageSize(gridRef, tools.filtered.length > 0, { fallback: 6 });
  const pager = usePagination(tools.filtered, fit.size, tools.key);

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
  const errorRef = useScrollToError(error);

  return (
    <>
      <div className={styles.toolbar}>
        <h1>{title}</h1>
        <Link href={`${pathname}/new`} className={`${styles.btn} ${styles.btnPrimary}`}>
          {`Add ${noun.toLowerCase()}`}
        </Link>
      </div>

      {error && (
        <p className={`${styles.notice} ${styles.noticeError}`} role="alert" ref={errorRef} style={{ scrollMarginTop: 90 }}>
          {error}
        </p>
      )}
      {notice && <p className={styles.notice}>{notice}</p>}

      {!loading && items.length > 0 && <ListTools tools={tools} placeholder={`Search ${title.toLowerCase()} by title…`} />}

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : items.length === 0 ? (
        !loadError && <p className={styles.empty}>Nothing here yet.</p>
      ) : tools.filtered.length === 0 ? (
        <p className={styles.empty}>No {title.toLowerCase()} match your search or filters.</p>
      ) : (
        <div className={styles.contentGrid} ref={gridRef} style={
            fit.minHeight
              ? { height: fit.minHeight, gridTemplateRows: `repeat(${fit.rows}, minmax(0, 1fr))`, alignContent: "start" }
              : undefined
          }
        >
          {pager.pageItems.map((item) => {
            const imgs = imagesOf(item);
            return (
              <article key={item.id} className={styles.contentCard} style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
                <CardImage imgs={imgs} href={`${pathname}/${item.id}`} label={`View ${item.title}`} seed={item.id} />
                <div className={styles.cardBody} style={{ flex: "0 0 auto" }}>
                  <h3>{item.title}</h3>
                  <span className={styles.muted}>{formatDateTime(item.created_at)}</span>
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
      {!loading && <Pagination pager={pager} />}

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