"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";
import { getContent } from "../../../../lib/contentApi";
import { formatDateTime } from "../../../../lib/formatDate";
import styles from "./blog-editor.module.css";

// Only YouTube embeds may stay as iframes in the rendered post.
if (typeof window !== "undefined") {
  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    if (data.tagName === "iframe") {
      const src = node.getAttribute("src") || "";
      if (!/^https:\/\/www\.youtube(-nocookie)?\.com\/embed\//.test(src)) node.remove();
    }
  });
  // Checklist boxes are display-only on the public page.
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "INPUT") node.setAttribute("disabled", "");
  });
}

// The editor stores the page colour as a tiny marker at the very start of the post.
const PAGE_RE = /^\s*<div data-page-bg="(#[0-9a-fA-F]{6})"><\/div>/;
const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.55;
};

// Used for /[id] (read-only view) of both blogs and case studies.
export default function ContentView({ isBlog }) {
  const { id } = useParams();
  const label = isBlog ? "Blog" : "Case Study";
  const listPath = isBlog ? "/admin/blogs" : "/admin/case-studies";

  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    getContent(id).then(setItem).catch((e) => setError(e.message));
  }, [id]);

  const images = useMemo(() => {
    if (!item) return [];
    return Array.isArray(item.image) ? item.image : JSON.parse(item.image || "[]");
  }, [item]);

  const pageBg = useMemo(() => (item?.description || "").match(PAGE_RE)?.[1] || "", [item]);
  const pageVars = pageBg
    ? {
        "--page-bg": pageBg,
        "--page-ink": isDark(pageBg) ? "#f3f4f6" : "#1f2430",
        "--page-head": isDark(pageBg) ? "#ffffff" : "#111827",
        "--page-link": isDark(pageBg) ? "#9cc2ff" : "#0b3d91",
      }
    : undefined;

  const safeHtml = useMemo(
    () =>
      DOMPurify.sanitize((item?.description || "").replace(PAGE_RE, ""), {
        ADD_TAGS: ["iframe", "audio"],
        ADD_ATTR: [
          "target", "allowfullscreen", "data-youtube-video", "controls", "preload",
          "data-align", "data-box-width", "data-aspect", "data-fit",
        ],
      }),
    [item]
  );

  if (error) return <div className={styles.error}>{error}</div>;
  if (!item) return <p className={styles.state}>Loading…</p>;

  const go = (d) => setSlide((s) => (s + d + images.length) % images.length);

  return (
    <div className={styles.page}>
      <div className={styles.topbar}>
        <Link href={listPath} className={styles.back}>← Back to {isBlog ? "Blogs" : "Case Studies"}</Link>
        <span />
        <Link href={`${listPath}/${id}/edit`} className={styles.primary}>Edit</Link>
      </div>

      <article className={`${styles.article} ${pageBg ? styles.articleTinted : ""}`} style={pageVars}>
        {images.length > 0 && (
          <div className={styles.carousel}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[slide]} alt={`${item.title} – image ${slide + 1}`} />
            {images.length > 1 && (
              <>
                <button className={`${styles.nav} ${styles.prev}`} onClick={() => go(-1)} aria-label="Previous">‹</button>
                <button className={`${styles.nav} ${styles.next}`} onClick={() => go(1)} aria-label="Next">›</button>
                <div className={styles.dots}>
                  {images.map((_, i) => (
                    <button
                      key={i}
                      className={i === slide ? styles.dotOn : styles.dot}
                      onClick={() => setSlide(i)}
                      aria-label={`Go to image ${i + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        <h1 className={styles.articleTitle}>{item.title}</h1>
              {item.created_at && (
        <p className={styles.muted} style={{ margin: "0 0 28px" }}>
          Published on {formatDateTime(item.created_at)}
        </p>
      )}
        <div className={styles.prose} dangerouslySetInnerHTML={{ __html: safeHtml }} />
      </article>
    </div>
  );
}