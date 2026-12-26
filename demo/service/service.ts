import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import {
  credentials,
  jobDetail,
  jobs,
  metrics,
  projects,
  settings,
} from "./data.ts";

// The invented service behind the demo, answered by Vite itself (the dev
// server and the preview of the build), so the demo needs nothing else
// running. It speaks as a real one does: JSON under /api/v1, {"error"} when
// it refuses, a CSRF token on every write, Prometheus text at /metrics.

const CSRF = "demo-csrf-token";
const started = Date.now();

// A session lasts so long that whoever looks at the demo never sees it end.
// To see the warning, the Components page asks for one that ends in a minute
// (session/shorten, which no real service has): its end is in a cookie, so it
// is that browser's alone.
const LASTS = 12 * 60 * 60;
const SHORT = 60;
const ENDS = "demo-session-ends";
const endsCookie = (value: string, age: number) =>
  `${ENDS}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax`;

function answer(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url ?? "/", "http://demo");
  const send = (status: number, type: string, body: string) => {
    res.statusCode = status;
    res.setHeader("Content-Type", type);
    res.end(body);
  };
  const json = (body: unknown, status = 200) =>
    send(status, "application/json", JSON.stringify(body));

  // /metrics is a page for a browser and the numbers for everything else.
  if (url.pathname === "/metrics") {
    if (req.headers.accept?.includes("text/html")) return next();
    return send(200, "text/plain", metrics((Date.now() - started) / 60_000));
  }
  if (url.pathname.startsWith("/swagger-ui"))
    return send(200, "text/plain", "A real service shows its API here.");
  if (!url.pathname.startsWith("/api/v1/")) return next();

  const path = url.pathname.slice("/api/v1/".length);
  // Signing in or out starts over, with a session as long as any.
  if (path === "login" || path === "logout")
    res.setHeader("Set-Cookie", endsCookie("", 0));
  if (path === "login")
    return send(200, "text/plain", "A real service asks who you are here.");
  if (path === "logout") {
    res.setHeader("Location", "/");
    return send(303, "text/plain", "");
  }

  // Every answer says how many seconds the session has left.
  const left = (seconds: number) =>
    res.setHeader("X-Session-Expires-In", String(seconds));
  const ends = new RegExp(`\\b${ENDS}=(\\d+)`).exec(req.headers.cookie ?? "");
  const seconds = ends
    ? Math.floor((Number(ends[1]) - Date.now()) / 1000)
    : LASTS;
  if (seconds <= 0) return json({ error: "The session is over" }, 401);
  left(seconds);

  const [kind, id, action] = path.split("/").map(decodeURIComponent);
  if (req.method === "POST") {
    if (req.headers["x-csrf-token"] !== CSRF)
      return json({ error: "The CSRF token is missing or old" }, 403);
    if (kind === "session" && id === "extend") {
      left(LASTS);
      res.setHeader("Set-Cookie", endsCookie("", 0));
      return send(204, "text/plain", "");
    }
    if (kind === "session" && id === "shorten") {
      left(SHORT);
      const end = String(Date.now() + SHORT * 1000);
      // Kept past its end: without it the session would be a long one again.
      res.setHeader("Set-Cookie", endsCookie(end, 24 * 60 * 60));
      return send(204, "text/plain", "");
    }
    if (kind === "jobs" && action === "run")
      return json({ success: id !== "backup-report" });
    if (kind === "projects" && action === "pull")
      return json({ success: id !== "templates" });
    return json({ error: "Not found" }, 404);
  }

  const lists: Record<string, unknown> = {
    "": { version: "1.2.3" },
    auth: { me: { role: "admin", method: "ldap", csrf_token: CSRF } },
    settings,
    jobs,
    projects,
    credentials,
  };
  if (id === undefined)
    return kind in lists
      ? json(lists[kind])
      : json({ error: "Not found" }, 404);
  const found =
    kind === "jobs"
      ? jobDetail(id)
      : kind === "projects"
        ? projects.find((p) => p.id === id)
        : kind === "credentials"
          ? credentials.find((c) => c.id === id)
          : undefined;
  return found
    ? json(found)
    : json({ error: `'${id}' is not configured` }, 404);
}

export function service(): Plugin {
  return {
    name: "demo-service",
    configureServer: (server) => void server.middlewares.use(answer),
    configurePreviewServer: (server) => void server.middlewares.use(answer),
  };
}
