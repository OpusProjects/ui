import { useSyncExternalStore } from "react";

// When the browser session ends, as the service last said it. Every answer to
// a signed-in browser says how long the session still has; the session
// middleware (http.ts) hands each one to `noteSession`, and the dialog that
// warns before the end (SessionDialog) reads the seconds left from here.
// Module level, as the metrics are: a session belongs to the browser, not to
// a component. A service that never says it leaves all of this asleep.

// Whole seconds left, as of the answer.
const HEADER = "X-Session-Expires-In";

// How long before the end the seconds are counted. Before that nobody
// needs them, and nothing on the page redraws for them.
export const WARN_SECONDS = 60;

// Answers that agree to within this much say the same end: whole seconds,
// and the time an answer takes, shift it a little each time, and the count
// would skip or repeat a second for nothing.
const SAME_END_MS = 2000;

let endsAt: number | null = null;
// When the answer that last moved the end arrived.
let movedAt = 0;
let left: number | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();

// The seconds left, read off the clock each time rather than counted down
// by one: a tab in the background runs its timers late, and a computer that
// slept runs none, and both must show the right number when they are back.
function tick() {
  window.clearTimeout(timer);
  const ms = endsAt === null ? Infinity : endsAt - Date.now();
  const next =
    ms > WARN_SECONDS * 1000 ? null : Math.max(0, Math.ceil(ms / 1000));
  if (next !== left) {
    left = next;
    listeners.forEach((listener) => listener());
  }
  if (listeners.size === 0 || endsAt === null || ms <= 0) return;
  // While counting, again just as the number changes. Until then once a
  // second, and not in one long wait: a timer does not count the time a
  // computer sleeps, and a long one would fire that much too late.
  const wait =
    next === null
      ? Math.min(1000, ms - WARN_SECONDS * 1000)
      : ms % 1000 || 1000;
  timer = window.setTimeout(tick, wait);
}

const onReturn = () => {
  if (document.visibilityState === "visible") tick();
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", onReturn);
    tick();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    document.removeEventListener("visibilitychange", onReturn);
    window.clearTimeout(timer);
  };
}

// The seconds an answer says are left; null when it says nothing.
export function sessionSeconds(response: Response): number | null {
  const value = response.headers.get(HEADER);
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

// Takes the end of the session from an answer, later or earlier than it was:
// another tab may have extended it. `sentAt` is when its request was sent:
// answers do not arrive in order, and one asked for before the end last
// moved may still tell the old one. Without it, the answer is believed.
export function noteSession(response: Response, sentAt = Infinity) {
  const seconds = sessionSeconds(response);
  if (seconds === null || sentAt < movedAt) return;
  const now = Date.now();
  const end = now + seconds * 1000;
  if (endsAt !== null && Math.abs(end - endsAt) < SAME_END_MS) return;
  endsAt = end;
  movedAt = now;
  tick();
}

// There is no session with an end any more: nothing left to warn about.
export function forgetSession() {
  endsAt = null;
  tick();
}

export const secondsLeft = () => left;

// The seconds left once there are WARN_SECONDS or less, down to 0; null
// before that, and when the service does not say.
export function useSecondsLeft(): number | null {
  return useSyncExternalStore(subscribe, secondsLeft, secondsLeft);
}
