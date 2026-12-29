import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ListFilter,
  Search,
} from "lucide-react";
import { formatCount } from "../lib/format";
import styles from "./ColumnMenu.module.css";

// What a column's rows are narrowed to: those that contain a text, or those
// whose value is one of the chosen. Nothing written or chosen is no filter.
export interface ColumnFilter {
  text?: string;
  chosen?: string[];
}

export const isFiltered = (filter: ColumnFilter | undefined) =>
  Boolean(filter?.text?.trim() || filter?.chosen?.length);

// One value of a column, and how many rows have it.
export interface ColumnChoice {
  value: string;
  count: number;
}

// The menu's width, and the least it keeps to the edges of the window.
const WIDTH = 248;
const MARGIN = 8;
// The least height it opens with: with less room under the header, it moves up.
const LEAST = 280;

// A column's header as a button, with the menu it opens: the two orders and,
// for a column that offers it, a filter. An order closes the menu, a filter
// applies at once and leaves it open, to choose more.
//
// The menu is a popover of the browser: drawn above the page, so that the
// table never cuts it, and closed by Escape or a click anywhere else, with
// the focus back on the header.
export function ColumnMenu({
  label,
  title,
  orders,
  down,
  onOrder,
  filter,
  choices,
  onFilter,
}: {
  label: string;
  // The whole label, on hover, where the header may be cut short.
  title?: string;
  // What the two orders are called: from the first, and from the last.
  orders: [string, string];
  // The order in use: from the last to the first. Null: another column's.
  down: boolean | null;
  onOrder: (down: boolean) => void;
  filter: ColumnFilter | undefined;
  // The values to choose from; null: the filter is a text to look for.
  // Undefined: the column has no filter.
  choices: ColumnChoice[] | null | undefined;
  onFilter: (filter: ColumnFilter) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // Under its header, inside the window whatever the header's place.
  const place = () => {
    const header = button.current?.getBoundingClientRect();
    const el = menu.current;
    if (!header || !el) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const left = Math.min(header.left, clientWidth - WIDTH - MARGIN);
    const top = Math.min(header.bottom + 6, clientHeight - LEAST - MARGIN);
    el.style.width = `${WIDTH}px`;
    el.style.left = `${Math.max(MARGIN, left)}px`;
    el.style.top = `${Math.max(MARGIN, top)}px`;
    el.style.maxHeight = `${clientHeight - Math.max(MARGIN, top) - MARGIN}px`;
  };

  // It follows its header when the page moves under it.
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  const chosen = filter?.chosen ?? [];
  const toggle = (value: string) =>
    onFilter({
      chosen: chosen.includes(value)
        ? chosen.filter((v) => v !== value)
        : [...chosen, value],
    });
  const order = (last: boolean, icon: ReactNode) => (
    <button
      type="button"
      className={styles.item}
      aria-pressed={down === last}
      onClick={() => {
        onOrder(last);
        menu.current?.hidePopover();
      }}
    >
      {icon}
      {orders[last ? 1 : 0]}
    </button>
  );

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.header}
        title={title}
        popoverTarget={id}
        aria-haspopup="dialog"
      >
        {label}
        {down === null ? (
          <ChevronDown aria-hidden data-idle />
        ) : down ? (
          <ArrowDown aria-hidden />
        ) : (
          <ArrowUp aria-hidden />
        )}
        {isFiltered(filter) && (
          <ListFilter role="img" aria-label="Filtered" className={styles.on} />
        )}
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={`Order${choices === undefined ? "" : " and filter"}: ${label}`}
        className={styles.menu}
        onBeforeToggle={(event) => {
          if (event.newState !== "open") return;
          // What it holds has to be there when the browser shows it.
          flushSync(() => setOpen(true));
          place();
        }}
        onToggle={(event) => {
          if (event.newState !== "open") {
            // The browser gives the focus back after Escape, but not after a
            // click on nothing: the keyboard would start the page again, and
            // a dialog around the table would no longer hear its keys.
            const at = document.activeElement;
            if (!at || at === document.body || menu.current?.contains(at))
              button.current?.focus({ preventScroll: true });
            return setOpen(false);
          }
          // The order in use takes the focus, as in a native menu.
          const first =
            menu.current?.querySelector<HTMLElement>("[aria-pressed=true]") ??
            menu.current?.querySelector<HTMLElement>("button");
          first?.focus({ preventScroll: true });
        }}
      >
        {open && (
          <>
            {order(false, <ArrowUp aria-hidden />)}
            {order(true, <ArrowDown aria-hidden />)}
            {choices !== undefined && <hr className={styles.line} />}
            {choices === null && (
              <label className={styles.search}>
                <Search aria-hidden />
                <input
                  type="text"
                  aria-label={`${label} contains`}
                  placeholder="Contains…"
                  autoComplete="off"
                  spellCheck={false}
                  value={filter?.text ?? ""}
                  onChange={(e) => onFilter({ text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    // Or the same key would press the header, which has the
                    // focus once the menu is closed, and open it again.
                    e.preventDefault();
                    menu.current?.hidePopover();
                  }}
                />
              </label>
            )}
            {choices && (
              <div
                className={styles.choices}
                role="group"
                aria-label={`Show only, by ${label}`}
              >
                {choices.map(({ value, count }) => (
                  <label key={value} className={styles.choice}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(value)}
                      onChange={() => toggle(value)}
                    />
                    <span className={styles.value}>{value}</span>
                    <span className={styles.count}>{formatCount(count)}</span>
                  </label>
                ))}
              </div>
            )}
            {isFiltered(filter) && (
              <button
                type="button"
                className={styles.clear}
                onClick={() => {
                  onFilter({});
                  menu.current?.hidePopover();
                }}
              >
                Clear this filter
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
