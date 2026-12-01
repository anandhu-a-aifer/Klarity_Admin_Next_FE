"use client";

import { useState } from "react";
import Link from "next/link";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { apiPost, ApiError } from "@/lib/api";
import styles from "../login/login.module.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const data = await apiPost("/auth/forgot-password/", {
        email_id: email.trim(),
      });
      setMessage(
        data?.detail ||
          "If that email is registered, a reset link has been sent."
      );
    } catch (err) {
      console.error(err);
      setError(
        (err instanceof ApiError && err.data?.detail) ||
          "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={`${styles.page} ${inter.variable} ${jakarta.variable}`}>
      <form className={styles.card} method="post" onSubmit={handleSubmit}>
        <p className={styles.eyebrow}>Klarity Engine</p>
        <h1>Forgot Password</h1>
        <p>Enter your registered email to get a reset link.</p>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className={styles.success} role="status">
            {message}
          </p>
        )}

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Sending..." : "Send reset link"}
        </button>

        <Link href="/admin/login" className={styles.forgot}>
          Back to login
        </Link>
      </form>
    </main>
  );
}