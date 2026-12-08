// lib/contentApi.js
// Thin wrappers over your existing lib/api.js helpers (they already handle CSRF,
// credentials and FormData), so nothing about auth is duplicated here.
import { apiGet, apiPost, apiPatch } from "./api";

export const getContent = (id) => apiGet(`/content/${id}/`);

// id undefined -> create, otherwise update. `form` is a FormData with the same
// fields your old modal sent: title, description, is_blog, images, remove_images.
export const saveContent = (id, form) =>
  id ? apiPatch(`/content/${id}/`, form) : apiPost("/content/", form);

// Uploads one image used inside the blog body and returns its public URL.
export async function uploadInlineImage(file) {
  const fd = new FormData();
  fd.append("image", file);
  const data = await apiPost("/content/upload-image/", fd);
  return data.url;
}

// Uploads one audio file used inside the blog body and returns its public URL.
export async function uploadInlineAudio(file) {
  const fd = new FormData();
  fd.append("audio", file);
  const data = await apiPost("/content/upload-audio/", fd);
  return data.url;
}