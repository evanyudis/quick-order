// Abuse guard for /api/order. The Groq key lives only in the server environment, so a clone or fork never has it.
// What is left to protect is the deployed domain: only the app's own pages may call the endpoint, and each client
// gets a small budget. The limiter lives in memory per serverless instance, so it is a speed bump, not a guarantee.

const WINDOW_MS = 10 * 60 * 1000;
export const LIMIT = 30; // sentences per client per 10 minutes; a full demo take is about 6
const hits = new Map<string, number[]>();

/** Browsers send Origin on every POST, including from an installed PWA; it must name the host being called. */
export function fromOwnSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function clientId(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "anonymous";
}

/** Records one request for `id` and reports whether it is over budget. */
export function overLimit(id: string, now = Date.now()): boolean {
  const recent = (hits.get(id) ?? []).filter((t) => now - t < WINDOW_MS);
  const over = recent.length >= LIMIT;
  if (!over) recent.push(now);
  hits.set(id, recent);
  if (hits.size > 5000) hits.clear(); // keep a long-lived instance's memory bounded
  return over;
}

export function resetLimits() {
  hits.clear();
}
