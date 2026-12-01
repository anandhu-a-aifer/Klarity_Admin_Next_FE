"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { apiGet, ApiError, login } from "../../../lib/api";
import styles from "./login.module.css";
// import styles from "./auth.module.css";

// console.log("styles:", JSON.stringify(styles));

const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Skip the form if already signed in
  useEffect(() => {
    let active = true;
    apiGet("/auth/session/")
      .then(() => {
        if (active) router.replace("/admin");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      router.replace("/admin");
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError("Incorrect email or password.");
      } else if (err instanceof ApiError && err.status === 403) {
        setError("Security check failed. Refresh the page and try again.");
      } else {
        setError("Couldn't sign in. Check your connection and try again.");
      }
      setSubmitting(false);
    }
  }

  return (
    <main className={`${styles.page} ${inter.variable} ${jakarta.variable}`}>
      <form className={styles.card} method="post" onSubmit={handleSubmit}>
        <p className={styles.eyebrow}>Klarity Engine</p>
        <h1>Admin Login</h1>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <label className={styles.show}>
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(e) => setShowPassword(e.target.checked)}
          />
          Show password
        </label>

        <Link href="/admin/forgot-password" className={styles.forgot}>
          Forgot password?
        </Link>

        <button type="submit" disabled={submitting}>
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}