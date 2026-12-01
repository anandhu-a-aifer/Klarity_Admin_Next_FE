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
  const [loadFailed, setLoadFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const data = await apiGet("/auth/session/");
        if (!active) return;
        setUser(data);
        setLoadFailed(false);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/admin/login");
        } else {
          setLoadFailed(true);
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
    setUser(null); // don't keep the previous user's details
    setLoggingOut(false); // reset the button for the next login
    router.replace("/admin/login");
  } catch {
    setMessage("Logout failed. Please try again.");
    setLoggingOut(false);
  }
}

  if (!user) {
    return (
      <p className={`${styles.loading} ${fontClasses}`}>
        {loadFailed
          ? "Can't load your session. Retrying every 30 seconds."
          : "Loading..."}
      </p>
    );
  }

  return (
    <div className={`${styles.shell} ${fontClasses}`}>
      <div className={styles.body}>
        <aside className={styles.sidebar}>
          <strong className={styles.brand}>Klarity Engine</strong>

          <nav className={styles.navLinks}>
            {links.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className={pathname === href ? styles.current : undefined}
                aria-current={pathname === href ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className={styles.sidebarFooter}>
            <div className={styles.userInfo}>
              <span>
                {user.name} ({user.roles})
              </span>
              <small>{user.email_id}</small>
            </div>
            {message && <p role="alert">{message}</p>}
            <button
              type="button"
              className={styles.sidebarLogout}
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </aside>

        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}