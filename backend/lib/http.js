// Small fetch helpers: timeout, User-Agent, and errors that never echo API keys.

const DEFAULT_TIMEOUT_MS = Number(process.env.HTTP_TIMEOUT_MS || 10000);
const USER_AGENT =
  process.env.HTTP_USER_AGENT ||
  "Mozilla/5.0 (compatible; StockNewsReader/2.0; RSS reader)";

// Strip the query string so keys passed as ?apikey=... never reach logs.
export function safeUrl(url) {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return "invalid-url";
  }
}

export class HttpError extends Error {
  constructor(status, url, body = "") {
    super(`HTTP ${status} from ${safeUrl(url)}`);
    this.status = status;
    this.body = body;
  }
}

export async function fetchWithTimeout(url, { timeoutMs = DEFAULT_TIMEOUT_MS, headers = {}, ...opts } = {}) {
  const res = await fetch(url, {
    redirect: "follow",
    ...opts,
    headers: { "User-Agent": USER_AGENT, ...headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new HttpError(res.status, url, body.slice(0, 500));
  }
  return res;
}

export async function fetchText(url, opts) {
  const res = await fetchWithTimeout(url, opts);
  return res.text();
}

export async function fetchJson(url, opts = {}) {
  const res = await fetchWithTimeout(url, {
    ...opts,
    headers: { Accept: "application/json", ...(opts.headers || {}) },
  });
  return res.json();
}
