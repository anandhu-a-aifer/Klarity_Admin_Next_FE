"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet } from "../../../lib/api";
import { listOf } from "../../../lib/helpers";
import styles from "./admin.module.css";
import overview from "./overview.module.css";

const cards = [
  { key: "users", label: "Users", href: "/admin/users" },
  { key: "enquiries", label: "Enquiries", href: "/admin/enquiries" },
  { key: "blogs", label: "Blogs", href: "/admin/blogs" },
  { key: "case_studies", label: "Case Studies", href: "/admin/case-studies" },
  { key: "team_members", label: "Team Members", href: "/admin/team-members" },
];

const sections = [
  { key: "blogs", label: "Recent Blogs", flag: 1, href: "/admin/blogs" },
  {
    key: "case_studies",
    label: "Recent Case Studies",
    flag: 0,
    href: "/admin/case-studies",
  },
];

// The API returns content newest first (ordered by -id)
async function fetchRecent(flag) {
  return listOf(await apiGet(`/content/?is_blog=${flag}`)).slice(0, 3);
}

// Descriptions are HTML now; the dashboard needs a plain-text snippet.
function plainText(html) {
  if (typeof DOMParser === "undefined") return (html || "").replace(/<[^>]*>/g, " ");
  const text = new DOMParser().parseFromString(html || "", "text/html").body.textContent;
  return text.replace(/\s+/g, " ").trim();
}

function RecentList({ label, href, items, failed }) {
  return (
    <section className={overview.panel}>
      <div className={overview.panelHeader}>
        <h2>{label}</h2>
        <Link href={href}>View all</Link>
      </div>

      {failed && (
        <p className={overview.state} role="alert">
          Couldn&apos;t load the latest list. Retrying every 30 seconds.
        </p>
      )}

      {!items ? (
        !failed && <p className={overview.state}>Loading...</p>
      ) : items.length === 0 ? (
        <p className={overview.state}>Nothing here yet.</p>
      ) : (
        <ul className={overview.list}>
          {items.map((item) => {
            const images = Array.isArray(item.image) ? item.image : [];
            return (
              <li key={item.id}>
                <Link href={`${href}/${item.id}`} className={overview.item}>
                  {images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className={overview.thumb} src={images[0]} alt="" />
                  ) : (
                    <span className={overview.thumb} />
                  )}
                  <span className={overview.text}>
                    <strong>{item.title}</strong>
                    {/* <small>{plainText(item.description)}</small> */}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function OverviewPage() {
  const [counts, setCounts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [recent, setRecent] = useState({});
  const [recentFailed, setRecentFailed] = useState({});

  useEffect(() => {
    let active = true;

    async function loadCounts() {
      try {
        const data = await apiGet("/dashboard-counts/");
        if (!active) return;
        setCounts(data);
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      }
    }

    // Each list loads on its own, so one failure doesn't hide the other
    async function loadRecent({ key, flag }) {
      try {
        const items = await fetchRecent(flag);
        if (!active) return;
        setRecent((r) => ({ ...r, [key]: items }));
        setRecentFailed((f) => ({ ...f, [key]: false }));
      } catch {
        if (active) setRecentFailed((f) => ({ ...f, [key]: true }));
      }
    }

    function loadAll() {
      loadCounts();
      sections.forEach(loadRecent);
    }

    loadAll();
    const timer = setInterval(loadAll, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className={overview.page}>
      <h1>Overview Dashboard</h1>
      {failed && (
        <p role="alert">Couldn&apos;t refresh the totals. Retrying shortly.</p>
      )}
      <div className={`${styles.cards} ${overview.cards}`}>
        {cards.map((card) => (
          <Link
            key={card.key}
            href={card.href}
            className={`${styles.card} ${overview.card}`}
          >
            <span>{card.label}</span>
            <strong>{counts?.[card.key]?.toLocaleString() ?? "—"}</strong>
          </Link>
        ))}
      </div>

      <div className={overview.grid}>
        {sections.map((s) => (
          <RecentList
            key={s.key}
            label={s.label}
            href={s.href}
            items={recent[s.key]}
            failed={recentFailed[s.key]}
          />
        ))}
      </div>
    </div>
  );
}