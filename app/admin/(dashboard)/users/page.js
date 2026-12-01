"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost, apiDelete, ApiError } from "../../../../lib/api";
import styles from "../admin.module.css";

const emptyForm = {
  name: "",
  email_id: "",
  phone_number: "",
  password: "",
  roles: "admin",
};

function errorText(err) {
  if (err instanceof ApiError) {
    if (err.status === 403) return "You don't have permission to do that.";
    if (err.status === 400 && err.data && typeof err.data === "object") {
      const msgs = Object.values(err.data)
        .flat()
        .filter((m) => typeof m === "string");
      if (msgs.length) return msgs.join(" ");
    }
  }
  return "Something went wrong. Please try again.";
}

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, session] = await Promise.all([
        apiGet("/users/"),
        apiGet("/auth/session/"),
      ]);
      setUsers(Array.isArray(list) ? list : (list.results ?? []));
      setMe(session);
      setError("");
    } catch {
      setError("Couldn't load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

   useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const isOwner = me?.roles === "owner";

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiPost("/users/", {
        ...form,
        name: form.name.trim(),
        email_id: form.email_id.trim(),
        phone_number: form.phone_number.trim(),
      });
      setForm(emptyForm);
      setShowForm(false);
      setNotice("User created.");
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(user) {
    if (!window.confirm(`Delete ${user.name}? This can't be undone.`)) return;
    setError("");
    setNotice("");
    try {
      await apiDelete(`/users/${user.id}/`);
      setNotice("User deleted.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <div className={styles.toolbar}>
        <h1>Users</h1>
        <button
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={() => setShowForm((s) => !s)}
        >
          {showForm ? "Cancel" : "Add user"}
        </button>
      </div>

      {error && (
        <p className={`${styles.notice} ${styles.noticeError}`} role="alert">
          {error}
        </p>
      )}
      {notice && <p className={styles.notice}>{notice}</p>}

      {showForm && (
        <form className={styles.formCard} onSubmit={handleCreate}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="u-name">Name</label>
              <input
                id="u-name"
                value={form.name}
                onChange={update("name")}
                maxLength={150}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="u-email">Email</label>
              <input
                id="u-email"
                type="email"
                value={form.email_id}
                onChange={update("email_id")}
                maxLength={254}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="u-phone">Phone number</label>
              <input
                id="u-phone"
                value={form.phone_number}
                onChange={update("phone_number")}
                maxLength={20}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="u-password">Password</label>
              <input
                id="u-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={update("password")}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="u-role">Role</label>
              <select
                id="u-role"
                value={form.roles}
                onChange={update("roles")}
              >
                <option value="admin">Admin</option>
                {isOwner && <option value="owner">Owner</option>}
              </select>
            </div>
          </div>
          <div className={styles.formActions}>
            <button
              type="submit"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={saving}
            >
              {saving ? "Saving..." : "Create user"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : users.length === 0 ? (
        <p className={styles.empty}>No users yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = me && u.email_id === me.email_id;
                const canDelete = isOwner && !isSelf && u.roles !== "owner";
                return (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email_id}</td>
                    <td>{u.phone_number}</td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          u.roles === "owner" ? styles.badgeOwner : ""
                        }`}
                      >
                        {u.roles}
                      </span>
                    </td>
                    <td className={styles.actions}>
                      {canDelete && (
                        <button
                          className={`${styles.btn} ${styles.btnDanger}`}
                          onClick={() => handleDelete(u)}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}