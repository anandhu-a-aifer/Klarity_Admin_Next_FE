"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet, apiPost, apiPatch, apiDelete, ApiError } from "../../../../lib/api";
import styles from "../admin.module.css";
import ConfirmDialog, { useDeleteConfirm } from "../_components/ConfirmDialog";
import useScrollToError from "../_components/useScrollToError";
import Pagination, { usePagination, useFitPageSize } from "../_components/Pagination";
import ListTools, { useListTools } from "../_components/ListTools";

const emptyForm = {
  name: "",
  email_id: "",
  phone_number: "",
  password: "",
  roles: "admin",
};

const ROLE_LABELS = { admin: "Admin", owner: "Owner" };

// search / sort / filter setup (kept outside the component so it stays stable)
const SEARCH_KEYS = ["name", "email_id", "phone_number", "roles"];
const SORTS = [
  { id: "", label: "Default order" },
  { id: "az", label: "Name A → Z", key: "name", type: "text", dir: 1 },
  { id: "za", label: "Name Z → A", key: "name", type: "text", dir: -1 },
];
const ROLE_FILTER = { key: "roles", label: "Role", format: (r) => ROLE_LABELS[r] ?? r };

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const PHONE_ERROR =
  "Enter a valid phone number (7-15 digits, optional leading +).";

// keeps digits, plus a "+" only at the start
const cleanPhone = (value) =>
  value.replace(/[^0-9+]/g, "").replace(/(?!^)\+/g, "");

// Style for fields that can't be changed
const lockedStyle = { opacity: 0.6, cursor: "not-allowed" };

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
  const errorRef = useScrollToError(error);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const tableRef = useRef(null);
  const tools = useListTools(users, { searchKeys: SEARCH_KEYS, sorts: SORTS, select: ROLE_FILTER });
  const fit = useFitPageSize(tableRef, tools.filtered.length > 0, { watch: showForm });
  const pager = usePagination(tools.filtered, fit.size, tools.key);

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
  const isCurrentUser = (user) =>
    me?.id != null ? user.id === me.id : user.email_id === me?.email_id;
  const editingSelf = users.some((u) => u.id === editingId && isCurrentUser(u));
  // When editing: admins can't change emails, and nobody changes their own
  const emailLocked = Boolean(editingId) && (!isOwner || editingSelf);
  // When editing: admins can't change passwords, and nobody changes their own
  const passwordLocked = Boolean(editingId) && (!isOwner || editingSelf);
  // Only owners can choose a role, and never their own
  const roleLocked = !isOwner || editingSelf;

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  function openCreate() {
    closeForm();
    setNotice("");
    setShowForm(true);
  }

  function openEdit(user) {
    setError("");
    setNotice("");
    setEditingId(user.id);
    setForm({
      name: user.name ?? "",
      email_id: user.email_id ?? "",
      phone_number: cleanPhone(user.phone_number ?? ""),
      password: "",
      roles: user.roles,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!PHONE_REGEX.test(form.phone_number)) {
      setError(PHONE_ERROR);
      return;
    }

    setSaving(true);
    setNotice("");

    const payload = {
      name: form.name.trim(),
      phone_number: form.phone_number.trim(),
    };
    // A locked email is never sent
    if (!emailLocked) payload.email_id = form.email_id.trim();
    // On edit, a blank password keeps the current one
    if (form.password && !passwordLocked) payload.password = form.password;

    try {
      if (editingId) {
        // A locked role is never sent on edit
        if (!roleLocked) payload.roles = form.roles;
        await apiPatch(`/users/${editingId}/`, payload);
      } else {
        await apiPost("/users/", { ...payload, roles: form.roles });
      }
      closeForm();
      setNotice(editingId ? "User updated." : "User created.");
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  // Delete only runs after the person confirms in the dialog below.
  // (The Delete button is still hidden for your own row, as before.)
  const del = useDeleteConfirm(async (user) => {
    setError("");
    setNotice("");
    try {
      await apiDelete(`/users/${user.id}/`);
      if (editingId === user.id) closeForm();
      setNotice("User deleted.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  });

  return (
    <>
      <div className={styles.toolbar}>
        <h1>Users</h1>
        <button
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={showForm ? closeForm : openCreate}
          disabled={saving}
        >
          {showForm ? "Cancel" : "Add user"}
        </button>
      </div>

      {error && (
        <p className={`${styles.notice} ${styles.noticeError}`} role="alert" ref={errorRef} style={{ scrollMarginTop: 90 }}>
          {error}
        </p>
      )}
      {notice && <p className={styles.notice}>{notice}</p>}

      {showForm && (
        <form className={styles.formCard} onSubmit={handleSubmit}>
          <h2>{editingId ? "Edit user" : "Add user"}</h2>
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
              <label htmlFor="u-email">
                Email{emailLocked ? " (can't be changed)" : ""}
              </label>
              <input
                id="u-email"
                type="email"
                value={form.email_id}
                onChange={update("email_id")}
                readOnly={emailLocked}
                style={emailLocked ? lockedStyle : undefined}
                maxLength={254}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="u-phone">Phone number</label>
              <input
                id="u-phone"
                type="tel"
                inputMode="tel"
                value={form.phone_number}
                onChange={(e) => {
                  const phone = cleanPhone(e.target.value);
                  setForm((f) => ({ ...f, phone_number: phone }));
                }}
                pattern="\+?[0-9]{7,15}"
                title={PHONE_ERROR}
                maxLength={20}
                required
              />
            </div>
            {!passwordLocked && (
              <div className={styles.field}>
                <label htmlFor="u-password">
                  {editingId ? "New password (leave blank to keep)" : "Password"}
                </label>
                <input
                  id="u-password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={update("password")}
                  required={!editingId}
                />
              </div>
            )}
            <div className={styles.field}>
              <label htmlFor="u-role">
                Role{roleLocked && editingId ? " (can't be changed)" : ""}
              </label>
              {roleLocked ? (
                <input
                  id="u-role"
                  type="text"
                  value={ROLE_LABELS[form.roles] ?? form.roles}
                  readOnly
                  style={lockedStyle}
                />
              ) : (
                <select
                  id="u-role"
                  value={form.roles}
                  onChange={update("roles")}
                >
                  <option value="admin">Admin</option>
                  <option value="owner">Owner</option>
                </select>
              )}
            </div>
          </div>
          <div className={styles.formActions}>
            <button
              type="submit"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={saving}
            >
              {saving ? "Saving..." : editingId ? "Save changes" : "Create user"}
            </button>
          </div>
        </form>
      )}

      {!loading && users.length > 0 && <ListTools tools={tools} placeholder="Search name, email, phone or role…" />}

      {loading ? (
        <p className={styles.empty}>Loading...</p>
      ) : users.length === 0 ? (
        <p className={styles.empty}>No users yet.</p>
      ) : tools.filtered.length === 0 ? (
        <p className={styles.empty}>No users match your search or filters.</p>
      ) : (
        <div style={{ minHeight: fit.minHeight || undefined }}>
          <div className={styles.tableWrap} ref={tableRef}>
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
              {pager.pageItems.map((u) => {
                const isSelf = isCurrentUser(u);
                // Owners edit everyone, including themselves.
                // Admins edit themselves and other admins.
                const canEdit =
                  isOwner ||
                  (me?.roles === "admin" && (isSelf || u.roles === "admin"));
                const canDelete = !isSelf && canEdit;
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
                    <td>
                      {canEdit && (
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.btn}
                            onClick={() => openEdit(u)}
                            disabled={saving}
                          >
                            Edit
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              className={`${styles.btn} ${styles.btnDanger}`}
                              onClick={() => del.ask(u)}
                              disabled={saving}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}
      {!loading && <Pagination pager={pager} />}

      <ConfirmDialog
        open={Boolean(del.target)}
        busy={del.busy}
        title="Delete this user?"
        message={`${del.target?.name ?? ""} (${del.target?.email_id ?? ""}) will be permanently deleted and can no longer sign in. This can't be undone.`}
        onConfirm={del.confirm}
        onCancel={del.cancel}
      />
    </>
  );
}