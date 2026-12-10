const API = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
  constructor(status, data = null) {
    super(`Request failed (${status})`);
    this.status = status;
    this.data = data;
  }
}

async function readBody(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function apiGet(path) {
  const res = await fetch(`${API}${path}`, {
    credentials: "include",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new ApiError(res.status, await readBody(res));
  return res.json();
}

async function apiSend(method, path, body) {
  // Get the CSRF cookie before each write
  await apiGet("/auth/csrf/");
  const token = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1];

  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = { "X-CSRFToken": token ?? "" };
  let payload;

  if (isForm) {
    payload = body; // the browser sets the multipart boundary itself
  } else if (method !== "DELETE") {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body ?? {});
  }

  const res = await fetch(`${API}${path}`, {
    method,
    credentials: "include",
    headers,
    body: payload,
    signal: AbortSignal.timeout(isForm ? 60000 : 10000),
  });
  if (!res.ok) throw new ApiError(res.status, await readBody(res));
  if (res.status === 204) return null;
  return readBody(res);
}

export const apiPost = (path, body) => apiSend("POST", path, body);
export const apiPut = (path, body) => apiSend("PUT", path, body);
export const apiPatch = (path, body) => apiSend("PATCH", path, body);
export const apiDelete = (path) => apiSend("DELETE", path);

export function login(email, password) {
  return apiPost("/auth/login/", { email_id: email, password });
}

export async function logout() {
  try {
    await apiPost("/auth/logout/");
  } catch (error) {
    // 401 means the session has already ended
    if (!(error instanceof ApiError && error.status === 401)) throw error;
  }
}

export async function apiDownload(path, filename) {
  const res = await fetch(`${API}${path}`, {
    credentials: "include",
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new ApiError(res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


export async function apiDownloadPost(path, body, filename) {
  // Get the CSRF cookie before each write, like apiSend does
  await apiGet("/auth/csrf/");
  const token = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1];

  const res = await fetch(`${API}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRFToken": token ?? "", "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new ApiError(res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}