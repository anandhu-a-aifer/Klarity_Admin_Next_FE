import { ApiError } from "./api";

export function errorText(err) {
  if (err instanceof ApiError) {
    if (err.status === 403) return "You don't have permission to do that.";
    if (err.status === 404) return "That item no longer exists.";
    if (err.status === 400 && err.data && typeof err.data === "object") {
      const msgs = Object.values(err.data)
        .flat()
        .filter((m) => typeof m === "string");
      if (msgs.length) return msgs.join(" ");
    }
  }
  return "Something went wrong. Please try again.";
}

export function listOf(data) {
  return Array.isArray(data) ? data : (data?.results ?? []);
}