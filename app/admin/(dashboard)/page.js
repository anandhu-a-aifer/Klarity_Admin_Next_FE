"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { apiGet } from "../../../lib/api";
import { listOf } from "../../../lib/helpers";
import styles from "./admin.module.css";
import overview from "./overview.module.css";

// Keep in the same order as PLACEHOLDERS in ContentManager.js
const PLACEHOLDERS = [
  "linear-gradient(135deg, #0b3d91 0%, #3b82c4 100%)",
  "linear-gradient(135deg, #6a1b9a 0%, #d81b60 100%)",
  "linear-gradient(135deg, #00796b 0%, #4db6ac 100%)",
  "linear-gradient(135deg, #e65100 0%, #ffb74d 100%)",
  "linear-gradient(135deg, #283593 0%, #7986cb 100%)",
  "linear-gradient(135deg, #1b5e20 0%, #81c784 100%)",
];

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

// First image of the post, or the same gradient the Blogs page shows
function Thumb({ item }) {
  const image = Array.isArray(item.image) ? item.image[0] : null;

  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={overview.thumb} src={image} alt="" />;
  }

  return (
    <span
      className={overview.thumb}
      style={{
        display: "grid",
        placeItems: "center",
        color: "#fff",
        background:
          PLACEHOLDERS[Math.abs(Number(item.id) || 0) % PLACEHOLDERS.length],
      }}
      aria-hidden="true"
    >
      <FileText size={22} strokeWidth={1.5} />
    </span>
  );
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
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`${href}/${item.id}`} className={overview.item}>
                <Thumb item={item} />
                <span className={overview.text}>
                  <strong>{item.title}</strong>
                </span>
              </Link>
            </li>
          ))}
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