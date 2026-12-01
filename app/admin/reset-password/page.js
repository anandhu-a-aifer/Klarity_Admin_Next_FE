"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { apiPost, ApiError } from "@/lib/api";
import styles from "../login/login.module.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

// Reads the message from `detail` or from field validation errors
function getErrorMessage(err) {
  if (err instanceof ApiError && err.data) {
    const { detail, password, token, non_field_errors } = err.data;
    const found = detail || password || token || non_field_errors;
    if (found) return Array.isArray(found) ? found.join(" ") : String(found);
  }
  return "Something went wrong.";
}

function ResetForm() {
  const token = useSearchParams().get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiPost("/auth/reset-password/", { token, password });
      setMessage(data?.detail || "Your password has been updated.");
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.card} method="post" onSubmit={handleSubmit}>
      <p className={styles.eyebrow}>Klarity Engine</p>
      <h1>Set New Password</h1>

      {!token ? (
        <p className={styles.error} role="alert">
          This reset link is incomplete.
        </p>
      ) : message ? (
        <p className={styles.success} role="status">
          {message}
        </p>
      ) : (
        <>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <label htmlFor="password">New password</label>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <label htmlFor="confirm">Confirm password</label>
          <input
            id="confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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

          <button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Update password"}
          </button>
        </>
      )}

      {!message && (
        <Link href="/admin/forgot-password" className={styles.forgot}>
          Request a new link
        </Link>
      )}
      <Link href="/admin/login" className={styles.forgot}>
        Back to login
      </Link>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className={`${styles.page} ${inter.variable} ${jakarta.variable}`}>
      <Suspense fallback={<p>Loading...</p>}>
        <ResetForm />
      </Suspense>
    </main>
  );
}