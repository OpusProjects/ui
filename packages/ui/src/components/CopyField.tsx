import { useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { copyText } from "../lib/clipboard";
import styles from "./CopyField.module.css";

const WORDS = { copied: "Copied", failed: "Copy failed" };

// One value to take somewhere else (an address, an id), in the grey field of
// the code views, with the icon that copies it inside, at its end. The icon
// alone: beside the value, it needs no word.
export function CopyField({
  value,
  label,
}: {
  value: string;
  // What the value is, for screen readers and for the button's name:
  // "Address" makes it "Copy the address".
  label: string;
}) {
  // How the last copy went, for a moment, in place of the icon.
  const [outcome, setOutcome] = useState<"copied" | "failed" | null>(null);
  useEffect(() => {
    if (!outcome) return;
    const timer = window.setTimeout(() => setOutcome(null), 1500);
    return () => window.clearTimeout(timer);
  }, [outcome]);

  // In the middle of a sentence: "the address", but "the URL".
  const noun = /^[A-Z]{2}/.test(label) ? label : label.toLowerCase();
  const says = outcome ? WORDS[outcome] : `Copy the ${noun}`;
  const Icon = outcome ? { copied: Check, failed: X }[outcome] : Copy;
  return (
    <div className={styles.field}>
      <code aria-label={label}>{value}</code>
      <button
        type="button"
        data-outcome={outcome ?? undefined}
        aria-label={says}
        title={says}
        onClick={() =>
          void copyText(value).then((ok) =>
            setOutcome(ok ? "copied" : "failed"),
          )
        }
      >
        <Icon aria-hidden />
      </button>
      <span className={styles.said} role="status">
        {outcome && WORDS[outcome]}
      </span>
    </div>
  );
}
