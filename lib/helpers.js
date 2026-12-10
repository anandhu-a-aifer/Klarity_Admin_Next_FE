import { ApiError } from "./api";

// Pulls every message out of whatever shape the API sent back. Django REST nests
// errors for multiple files, e.g. {"images": {"1": ["Each image must be 5 MB or smaller."]}}
function collectMessages(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectMessages(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectMessages(v, out));
  return out;
}

export function errorText(err) {
  if (err instanceof ApiError) {
    if (err.status === 403) return "You don't have permission to do that.";
    if (err.status === 404) return "That item no longer exists.";
    if (err.status === 413) return "Those files are too large for the server. Try smaller files.";
    if (err.status === 400 || err.status === 422) {
      const msgs = [...new Set(collectMessages(err.data))]; // same message for several files shows once
      if (msgs.length) return msgs.join(" ");
    }
  }
  // fetch gives up with a TimeoutError when an upload takes too long
  if (err?.name === "TimeoutError") return "The upload took too long. Try fewer or smaller images.";
  // a network failure (server down, or the connection was cut) is a TypeError
  if (err instanceof TypeError) return "Couldn't reach the server. Check your connection and try again.";
  return "Something went wrong. Please try again.";
}

export function listOf(data) {
  return Array.isArray(data) ? data : (data?.results ?? []);
}