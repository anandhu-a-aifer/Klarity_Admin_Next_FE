"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet } from "../../../lib/api";
import styles from "./admin.module.css";

const cards = [
  { key: "users", label: "Users", href: "/admin/users" },
  { key: "enquiries", label: "Enquiries", href: "/admin/enquiries" },
  { key: "blogs", label: "Blogs", href: "/admin/blogs" },
  { key: "case_studies", label: "Case Studies", href: "/admin/case-studies" },
  { key: "team_members", label: "Team Members", href: "/admin/team-members" },
];

export default function OverviewPage() {
  const [counts, setCounts] = useState(null);
  const [failed, setFailed] = useState(false);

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

    loadCounts();
    const timer = setInterval(loadCounts, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <>
      <h1>Overview Dashboard</h1>
      {failed && (
        <p role="alert">Couldn&apos;t refresh the totals. Retrying shortly.</p>
      )}
      <div className={styles.cards}>
        {cards.map((card) => (
          <Link key={card.key} href={card.href} className={styles.card}>
            <span>{card.label}</span>
            <strong>{counts ? counts[card.key] : "—"}</strong>
          </Link>
        ))}
      </div>
    </>
  );
}