// Shared helper for talking to the backend (section 8 of API_REFERENCE.md).
// Every screen uses api() instead of calling fetch() directly.
import { API_URL } from "./config.js";

export class ApiError extends Error {
  constructor(status, detail) {
    // detail is a string (409/404/422 from our rules) or a list (422 from FastAPI's checks)
    const message = Array.isArray(detail)
      ? detail.map(d => `${d.loc.filter(p => p !== "body" && p !== "query").join(".")}: ${d.msg}`).join("; ")
      : detail;
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export async function api(path, { method = "GET", body, params } = {}) {
  const url = new URL(path, API_URL);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    }
  }
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.detail ?? res.statusText);
  return data;
}

// Formatting helpers (display only; the backend does all the calculations).
export const money = n =>
  `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Dates are "YYYY-MM-DD". Add T00:00 so the browser doesn't shift it a day for time zones.
export const niceDate = s => s && new Date(`${s}T00:00`).toLocaleDateString();
