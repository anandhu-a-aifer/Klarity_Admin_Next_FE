"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { apiGet, ApiError, logout } from "../../../lib/api";
import styles from "./admin.module.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

const fontClasses = `${inter.variable} ${jakarta.variable}`;

const links = [
  ["/admin", "Overview"],
  ["/admin/users", "Users"],
  ["/admin/enquiries", "Enquiries"],
  ["/admin/blogs", "Blogs"],
  ["/admin/case-studies", "Case Studies"],
  ["/admin/team-members", "Team Members"],
];

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [online, setOnline] = useState(null);
  const [message, setMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const data = await apiGet("/auth/session/");
        if (!active) return;
        setUser(data);
        setOnline(true);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/admin/login");
        } else {
          setOnline(false);
        }
      }
    }

    checkSession();
    const timer = setInterval(checkSession, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pathname, router]);

  async function handleLogout() {
    setLoggingOut(true);
    setMessage("");
    try {
      await logout();
      router.replace("/admin/login");
    } catch {
      setMessage("Logout failed. Please try again.");
      setLoggingOut(false);
    }
  }

  if (!user) {
    return (
      <p className={`${styles.loading} ${fontClasses}`}>
        {online === false
          ? "Can't load your session. Retrying every 30 seconds."
          : "Loading..."}
      </p>
    );
  }

  return (
    <div className={`${styles.shell} ${fontClasses}`}>
      <header className={styles.header}>
        <strong>Klarity Engine</strong>
        <div className={styles.profile}>
          <span role="status">
            <span className={online ? styles.online : styles.offline}>●</span>{" "}
            {online ? "Connected" : "Connection problem"}
          </span>
          <span>
            {user.name} ({user.roles})<br />
            <small>{user.email_id}</small>
          </span>
          <button
            className={styles.logout}
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </header>

      {message && <p role="alert">{message}</p>}

      <div className={styles.body}>
        <nav className={styles.sidebar}>
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={pathname === href ? styles.current : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}