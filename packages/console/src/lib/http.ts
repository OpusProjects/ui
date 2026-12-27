import createClient, { type Middleware } from "openapi-fetch";
import { noteSession } from "./sessionEnd";

// The session rules every service API shares, as one openapi-fetch
// middleware and one result helper: a client made with openapi-fetch for any
// of them calls `client.use(session)` and wraps its results in `unwrap`.

// A signed-in browser authenticates by cookie, and the service API refuses a
// cookie-authenticated write without the session's CSRF token (otherwise any
// page could make the browser sync or reload on the user's behalf). The
// token comes from GET /auth, asked only when a write needs it; reads never
// carry it. Only a token is kept: a failed lookup is asked again next time
// rather than remembered, or one network blip would break every write until
// a reload.
let csrfToken: Promise<string | undefined> | undefined;

interface AuthInfo {
  me?: { csrf_token?: string | null } | null;
}

function csrf() {
  csrfToken ??= askAuth()
    .then((r) => (r.ok ? r.json() : undefined))
    .then((auth: AuthInfo | undefined) => auth?.me?.csrf_token ?? undefined)
    .catch(() => undefined)
    .then((token) => {
      if (!token) csrfToken = undefined;
      return token;
    });
  return csrfToken;
}

// Who is signed in, asked directly: the answer also says how long the
// session has left, as every other does.
export async function askAuth(signal?: AbortSignal): Promise<Response> {
  const sentAt = Date.now();
  const response = await fetch("/api/v1/auth", {
    credentials: "same-origin",
    signal,
  });
  noteSession(response, sentAt);
  return response;
}

const isWrite = (method: string) => method !== "GET" && method !== "HEAD";

// A copy of each write as it was before sending, for the one retry below:
// sending consumes a request's body, so the original cannot be sent twice.
const unsent = new WeakMap<Request, Request>();

// When each request was sent, to tell an answer that is out of date about
// the end of the session from a newer one (noteSession).
const sent = new WeakMap<Request, number>();

export const session: Middleware = {
  async onRequest({ request }) {
    if (isWrite(request.method)) {
      const token = await csrf();
      if (token) request.headers.set("X-CSRF-Token", token);
      unsent.set(request, request.clone());
    }
    sent.set(request, Date.now());
    return request;
  },
  // The session changed under this page (signed out and in again in another
  // tab): the token it holds belongs to the old session, and the write is
  // refused for CSRF. Forget the token, ask for the current one, and send the
  // write once more; any other refusal is the caller's to show.
  async onResponse({ request, response }) {
    noteSession(response, sent.get(request));
    if (response.status !== 403 || !isWrite(request.method)) return;
    const copy = unsent.get(request);
    if (!copy) return;
    const body = await response.clone().text();
    if (!/csrf/i.test(body)) return;
    csrfToken = undefined;
    const token = await csrf();
    if (!token) return;
    copy.headers.set("X-CSRF-Token", token);
    const sentAt = Date.now();
    const again = await fetch(copy);
    noteSession(again, sentAt);
    return again;
  },
};

// A failed call: the API's own sentence, and its HTTP status, for a page
// that must tell "not there" (404) from "could not ask" without matching on
// the wording, which is meant to be read, not parsed.
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// To the API's own sign-in page, which sends the browser back to this page
// afterwards.
export function goToSignIn() {
  const next = window.location.pathname + window.location.search;
  window.location.assign(`/api/v1/login?next=${encodeURIComponent(next)}`);
}

// Every failure of the service carries {"error": "..."}; surface that sentence
// rather than a bare status code.
export function unwrap<T>(result: {
  data?: T;
  error?: unknown;
  response: Response;
}): T {
  if (result.data !== undefined) return result.data;
  // No session, or it expired.
  if (result.response.status === 401) goToSignIn();
  const message =
    typeof result.error === "object" && result.error && "error" in result.error
      ? String((result.error as { error: unknown }).error)
      : `${result.response.status} ${result.response.statusText}`;
  throw new ApiError(message, result.response.status);
}

// An app's API client: same origin as the page (in production the binary
// serves both; in development Vite's proxy, or the demo container's nginx,
// forwards /api), with the session rules above. `Paths` is the app's
// generated OpenAPI type, so every call is checked against its own API.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export function createApi<Paths extends {}>() {
  const api = createClient<Paths>({ baseUrl: "" });
  api.use(session);
  return api;
}
