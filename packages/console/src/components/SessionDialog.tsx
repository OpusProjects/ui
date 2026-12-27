import { useEffect, useId, useRef, useState } from "react";
import { Button, Modal } from "@opusprojects/ui";
import { askAuth, createApi, goToSignIn } from "../lib/http";
import {
  WARN_SECONDS,
  forgetSession,
  noteSession,
  secondsLeft,
  sessionSeconds,
  useSecondsLeft,
} from "../lib/sessionEnd";
import { SignOutForm } from "./SignOutForm";
import styles from "./SessionDialog.module.css";

// The one call every service answers the same way, whatever its own API.
interface SessionPaths {
  "/api/v1/session/extend": {
    post: { responses: { 204: { headers: object; content?: never } } };
  };
}
const api = createApi<SessionPaths>();

// At the end, how long until the service is asked again when it could not be
// reached, and how long it has to answer.
const RETRY_MS = 5000;
const ANSWER_MS = 10_000;

// Warns before the browser session ends, over any page of any app, and offers
// to go on. Drawn only for the last minute: each warning starts afresh.
export function SessionDialog() {
  const left = useSecondsLeft();
  return left === null ? null : <Ending left={left} />;
}

function Ending({ left }: { left: number }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Extended, and still about to end: the service lets no session last
  // longer than its maximum, so there is nothing more to ask for.
  const [last, setLast] = useState(false);
  const [hidden, setHidden] = useState(false);
  const sentence = useId();
  const body = useRef<HTMLDivElement>(null);
  const over = left === 0;

  // The end, by this page's clock. The service has the last word: another
  // tab may have extended the session, and then the answer says so and this
  // dialog goes (askAuth notes it). Only its 401 leaves the page: a network
  // that is down, or not back yet after a sleep, is asked again instead.
  // Done also when the dialog was closed, as it is still the end.
  useEffect(() => {
    if (!over) return;
    let timer: number | undefined;
    let gone = false;
    const ask = async () => {
      try {
        const response = await askAuth(AbortSignal.timeout(ANSWER_MS));
        if (gone) return;
        if (response.status === 401) return goToSignIn();
        // Answered without a session that ends (the service is open now).
        if (response.ok && sessionSeconds(response) === null)
          return forgetSession();
      } catch {
        // Not reached: again below.
      }
      if (!gone) timer = window.setTimeout(ask, RETRY_MS);
    };
    void ask();
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [over]);

  // A button that is disabled or goes away drops the focus on the page
  // behind, where Escape and Tab no longer reach the dialog: back to the
  // button when it can be pressed again, or else to the dialog itself.
  useEffect(() => {
    const dialog = body.current?.closest<HTMLElement>('[role="dialog"]');
    if (busy || !dialog || dialog.contains(document.activeElement)) return;
    const button = dialog.querySelector<HTMLElement>(
      "[data-autofocus]:not(:disabled)",
    );
    (button ?? dialog).focus();
  }, [busy, last, over]);

  const stay = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { response } = await api.POST("/api/v1/session/extend");
      if (response.status === 401) return goToSignIn();
      if (response.ok && sessionSeconds(response) !== null) {
        // Believed whatever else arrived meanwhile. With more than the last
        // minute left, this dialog is gone by the next line.
        noteSession(response);
        if (secondsLeft() !== null) setLast(true);
      } else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (hidden) return null;
  return (
    <Modal
      title="Still there?"
      size="narrow"
      // Whoever closes it is there, which is all it asks; once there is
      // nothing left to extend, closing it only puts it away.
      onClose={() => (last || over ? setHidden(true) : void stay())}
      footer={
        <>
          <SignOutForm>
            <Button type="submit">Sign out</Button>
          </SignOutForm>
          {!last && (
            <Button
              data-autofocus
              variant="primary"
              disabled={busy || over}
              // Read with the button, which has the focus: the number is not
              // announced as it counts, or it would talk every second.
              aria-describedby={sentence}
              onClick={() => void stay()}
            >
              Stay signed in
            </Button>
          )}
        </>
      }
    >
      <div ref={body} className={styles.body}>
        <p id={sentence} className={styles.sentence}>
          You will be signed out in{" "}
          <span className={styles.number} role="timer" aria-live="off">
            {left}
          </span>{" "}
          {left === 1 ? "second" : "seconds"}.
        </p>
        <div className={styles.bar} aria-hidden>
          <span style={{ transform: `scaleX(${left / WARN_SECONDS})` }} />
        </div>
        {/* Always there, empty or not: a screen reader announces what changes
            in a status, not one that appears with its text. */}
        <p className={styles.message} role="status">
          {over
            ? "Checking whether you are still signed in…"
            : last
              ? "This session can't last any longer. Sign in again to go on."
              : failed
                ? "Could not keep you signed in. Try again."
                : null}
        </p>
      </div>
    </Modal>
  );
}
