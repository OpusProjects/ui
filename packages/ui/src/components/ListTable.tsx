import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Pagination, usePagination } from "./Pagination";
import styles from "./ListTable.module.css";

// The one look for a list of things in a panel, in every app: full width,
// hairlines, the name first on a fixed share, every fact column an equal
// step after it, and the state last, as wide as its widest pill, so the
// pills line up on the right edge whatever they say.
export interface ListColumn<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  // "name": the row's header (36%; at most one, and first). "state": a
  // pill, last, sized to its content. Anything else is a fact.
  role?: "name" | "state";
  // Tabular numerals, so digits line up down the column.
  numeric?: boolean;
  // A cell's text when it is cut short: the whole of it, on hover.
  title?: (row: T) => string | undefined;
  // What the rows are ordered by when the header is clicked: text A to Z,
  // numbers (a time too) from the least. Absent, the header is plain text.
  sort?: (row: T) => string | number | null | undefined;
}

// The column the rows are ordered by, and whether from the last to the first.
export interface ListSort {
  key: string;
  down: boolean;
}

// The rows in the order of one column. Text is compared as people read it
// (web2 before web10, whatever the case), and a row with nothing there goes
// last both ways. Equal rows keep the order they came in.
function ordered<T>(rows: T[], columns: ListColumn<T>[], by: ListSort | null) {
  const value = columns.find((c) => c.key === by?.key)?.sort;
  if (!by || !value) return rows;
  const missing = (v: unknown) => v == null || v === "";
  return [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    if (missing(x) || missing(y))
      return Number(missing(x)) - Number(missing(y));
    const order =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), undefined, {
            numeric: true,
            sensitivity: "base",
          });
    return by.down ? -order : order;
  });
}

// The columns that cut their text short when it is too long: the name, and
// a fact with a title (the whole value on hover). Every cell of such a column
// clips, also one that has no title (a sync that worked, beside the long
// error of one that failed), which is cut short like the rest rather than
// spilling into the next column. Never a state: its pills are always whole.
const clips = <T,>(column: ListColumn<T>) =>
  column.role === "name" || (column.title != null && column.role !== "state");

// The name's least share: a table of a name and three facts (36%, then
// 21% each) is the reference every list follows.
const NAME_SHARE = 36;

// The least space between one column's content and the next. Below it the
// table cannot give every column room to breathe, and falls back to even
// shares (`widths`).
const MIN_GAP = 24;
// How far the lines and the lit row go past the text, at each end of the
// table: the padding of the first and the last cells (ListTable.module.css).
const EDGE = 10;

// What a page has under the last row of its table: the pager, the panel's
// edge and the page's own margin.
const BELOW = 92;

// The least a column that cuts its text short is cut to: below it there is
// too little left to read, and the table falls back to even shares instead.
const MIN_CLIP = 48;

// The widest each clip column may be so that, all together, they take no
// more than `room`: the narrow ones keep their width, and the widest are
// cut to one level, the most that fits.
function level(clips: number[], room: number) {
  const sorted = [...clips].sort((a, b) => a - b);
  let left = room;
  for (let i = 0; i < sorted.length; i++) {
    const share = left / (sorted.length - i);
    if (sorted[i] > share) return share;
    left -= sorted[i];
  }
  return Infinity;
}

// Width of each column, in percent, from what the cells hold: each column
// as wide as its widest cell (header included) plus one gap, the same gap
// after every column, so the space between columns reads even whatever
// their contents. The columns that cut their text short (the name, and any
// with a title: the whole value is on hover) give way: the name counts for
// at most its 36%, and when the rest still do not fit with MIN_GAP between
// them, the widest of them are cut to what does. The last column ends at the
// right edge. Null only when the other columns alone leave no room, whatever
// the clip columns hold: then the even shares below.
function fitted(
  content: number[],
  clip: boolean[],
  nameAt: number,
  total: number,
) {
  const gaps = content.length - 1;
  if (gaps === 0 || total === 0) return null;
  // What the cells have for their text, without the table's own edges.
  const inner = total - 2 * EDGE;
  let capped = content.map((width, i) =>
    i === nameAt ? Math.min(width, (inner * NAME_SHARE) / 100) : width,
  );
  const clipped = capped.filter((_, i) => clip[i]);
  const room =
    inner -
    gaps * MIN_GAP -
    capped.filter((_, i) => !clip[i]).reduce((a, b) => a + b, 0);
  if (room < clipped.length * MIN_CLIP) return null;
  const most = level(clipped, room);
  capped = capped.map((width, i) => (clip[i] ? Math.min(width, most) : width));
  const gap = (inner - capped.reduce((a, b) => a + b, 0)) / gaps;
  // Rounding only: the cut above leaves exactly MIN_GAP.
  if (gap < MIN_GAP - 0.01) return null;
  return capped.map((width, i) => {
    const edge = i === 0 || i === gaps ? EDGE : 0;
    const whole = edge + width + (i === gaps ? 0 : gap);
    return `${Number(((whole / total) * 100).toFixed(4))}%`;
  });
}

// Width of each column, in percent, before the cells are measured, and when
// the content is too wide for even gaps. The name and the facts share the width
// evenly, so every column starts the same distance after the one before;
// the name never gets less than its 36% (its text is the longest), and the
// facts then share what is left. The state takes 1%, which the table grows
// to fit its pills, so they end at the right edge.
function widths<T>(columns: ListColumn<T>[]): string[] {
  const hasName = columns.some((c) => c.role === "name");
  const state = columns.some((c) => c.role === "state") ? 1 : 0;
  const facts = columns.filter((c) => !c.role).length;
  const shared = 100 - state;
  const name = hasName ? Math.max(NAME_SHARE, shared / (facts + 1)) : 0;
  const each = facts === 0 ? 0 : (shared - name) / facts;
  const pct = (n: number) => `${Number(n.toFixed(4))}%`;
  return columns.map((c) =>
    c.role === "name" ? pct(name) : c.role === "state" ? "1%" : pct(each),
  );
}

// The width a cell's content can take: its column, less its padding.
const room = (cell: Element) => {
  const column = cell.parentElement;
  if (!column) return Infinity;
  const style = getComputedStyle(column);
  return (
    column.getBoundingClientRect().width -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight)
  );
};

// A cell's children that keep their own width (a pill, a link), not the
// blocks that take the column's.
const inline = (cell: Element) =>
  [...cell.children].filter((c) =>
    getComputedStyle(c).display.startsWith("inline"),
  );

// The width a cell's content takes, whole: what its column is sized to.
// Rounded up, from the fractional width: scrollWidth is a whole number that
// can round down, so a 121.4px pill got a 121px column, the table grew by the
// difference and a sub-pixel horizontal scrollbar appeared wherever
// scrollbars take space (Windows). Only widths that do not depend on the
// column count, or each pass would widen it a little more: a cell's own width
// while it leaves room in its column (one that fills it is capped, or
// stretches to it); else its scrollWidth, as before; and an inline child that
// overflows the cell (a pill whose text widened after the measure), which
// stops counting once the column holds it. DataTable measures the same way.
export function naturalWidth(cell: HTMLElement) {
  const own = cell.getBoundingClientRect().width;
  return Math.ceil(
    Math.max(
      cell.scrollWidth,
      own < room(cell) - 0.5 ? own : 0,
      ...inline(cell)
        .map((c) => c.getBoundingClientRect().width)
        .filter((w) => w > own),
    ),
  );
}

// Whether a cell's content asks for more than its column gives it: it fills
// the column, or something in it passes its edge. Only then does a cell that
// changed size need the columns measured again. One that still leaves room
// (an age ticking from "9s ago" to "10s ago", inside the gap after it)
// does not, or every column moved a little each time an age grew a digit.
const cramped = (cell: Element) => {
  const own = cell.getBoundingClientRect().width;
  return (
    own >= room(cell) - 0.5 ||
    cell.scrollWidth > cell.clientWidth ||
    inline(cell).some((c) => c.getBoundingClientRect().width > own)
  );
};

export function ListTable<T>({
  columns,
  rows,
  rowKey,
  empty,
  noun = "rows",
  name = noun,
  sorted = null,
}: {
  columns: ListColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  // Said instead of the table when there are no rows.
  empty: ReactNode;
  // What the rows are: the pager's button labels ("Next runs") and the key
  // the viewer's rows-per-page choice is kept under.
  noun?: string;
  // The table's key in the address (?history-page=2): its title, lowercase,
  // which is the noun unless the title says something else ("History").
  name?: string;
  // The order the table opens in, until a header is clicked. Absent, the
  // rows keep the order they are given in.
  sorted?: ListSort | null;
}) {
  const [by, setBy] = useState(sorted);
  // How many rows fit in the window, from where this table starts on its page:
  // measured once, when its first rows are there, before they are painted.
  const [fitting, setFitting] = useState<number>();
  // Every table pages, inside its panel, once it has more rows than the
  // smallest page; below that the pager does not show at all.
  const { shown, pager } = usePagination(
    ordered(rows, columns, by),
    `table:${noun}`,
    { url: name, fitting },
  );
  // A to Z first, the other way around on the next click, and always from
  // the first page: the rows on this one are others now.
  const sortBy = (key: string) => {
    setBy({ key, down: by?.key === key && !by.down });
    pager.onPage(0);
  };

  // Measured after every render (the rows, a page, a refetch change what the
  // cells hold) and whenever the panel resizes; the widths only change when
  // the measurement does, so measuring again settles at once.
  const table = useRef<HTMLTableElement>(null);
  const none = rows.length === 0;
  useLayoutEffect(() => {
    const body = table.current?.tBodies[0];
    const row = body?.rows[0];
    if (!body || !row) return;
    const top = body.getBoundingClientRect().top + window.scrollY;
    setFitting(
      Math.floor(
        (window.innerHeight - top - BELOW) / row.getBoundingClientRect().height,
      ),
    );
  }, [none]);
  const [measured, setMeasured] = useState<string[] | null>(null);
  useLayoutEffect(() => {
    const el = table.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const measure = () => {
      const content = columns.map(() => 0);
      el.querySelectorAll<HTMLElement>("[data-col]").forEach((cell) => {
        const i = Number(cell.dataset.col);
        content[i] = Math.max(content[i], naturalWidth(cell));
      });
      const nameAt = columns.findIndex((c) => c.role === "name");
      // And the table's width rounded down, for the same reason.
      const total = Math.floor(box.getBoundingClientRect().width);
      const next = fitted(content, columns.map(clips), nameAt, total);
      setMeasured((prev) =>
        JSON.stringify(prev) === JSON.stringify(next) ? prev : next,
      );
    };
    measure();
    const observer = new ResizeObserver((entries) => {
      const changed = entries.some(({ target }) => {
        if (target === box) return true;
        const cell = target.closest("[data-col]");
        return cell != null && cramped(cell);
      });
      if (changed) measure();
    });
    observer.observe(box);
    // What the cells hold too: text that widens after the first measure (a
    // pill whose label changed) does not resize the box, and a cell is capped
    // at its column, so its content is what grows. Measured again only when
    // it no longer fits (`cramped`).
    el.querySelectorAll("[data-col]").forEach((cell) => {
      observer.observe(cell);
      for (const child of inline(cell)) observer.observe(child);
    });
    // And a font arriving late, which widens every cell at once.
    const fonts = document.fonts;
    fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener("loadingdone", measure);
    };
  });

  if (none) return <p className={styles.empty}>{empty}</p>;
  const width = measured ?? widths(columns);
  // Every cell's content in one measurable box: its natural width is what
  // the column is sized to (scrollWidth, so a clipped one still counts whole).
  const fit = (i: number, content: ReactNode, clip = false) => (
    <span
      className={clip ? `${styles.fit} ${styles.clip}` : styles.fit}
      data-col={i}
    >
      {content}
    </span>
  );
  return (
    <div>
      <div className={styles.wrap}>
        <table
          className={styles.table}
          ref={table}
          data-fitted={measured ? "" : undefined}
        >
          <colgroup>
            {columns.map((column, i) => (
              <col key={column.key} style={{ width: width[i] }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((column, i) => (
                <th
                  key={column.key}
                  scope="col"
                  data-role={column.role}
                  title={clips(column) ? column.label : undefined}
                  aria-sort={
                    column.sort && by?.key === column.key
                      ? by.down
                        ? "descending"
                        : "ascending"
                      : undefined
                  }
                >
                  {fit(
                    i,
                    column.sort ? (
                      <button
                        type="button"
                        className={styles.sort}
                        onClick={() => sortBy(column.key)}
                      >
                        {column.label}
                        {by?.key === column.key && by.down ? (
                          <ArrowDown aria-hidden />
                        ) : (
                          <ArrowUp aria-hidden />
                        )}
                      </button>
                    ) : (
                      column.label
                    ),
                    clips(column),
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column, i) => {
                  const content = column.render(row);
                  const className = column.numeric ? styles.number : undefined;
                  const title = column.title?.(row);
                  return column.role === "name" ? (
                    <th
                      key={column.key}
                      scope="row"
                      title={title}
                      data-role="name"
                    >
                      {fit(i, content, true)}
                    </th>
                  ) : (
                    <td
                      key={column.key}
                      className={className}
                      data-role={column.role}
                      title={title}
                    >
                      {fit(i, content, clips(column))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.footer}>
        <Pagination {...pager} noun={noun} />
      </div>
    </div>
  );
}

// A name cell, as a card's title: the id first (a link, when the thing has
// a page) with an optional tag beside it, and its description under it.
export function ListName({
  name,
  link,
  id,
  tag,
}: {
  // The label (a description); shown under the id, when it says more.
  name: ReactNode;
  // Renders the first line as a link with the class it is given; absent,
  // plain.
  link?: (className: string, children: ReactNode) => ReactNode;
  // The identity: what the row is called everywhere, first, as on a card's
  // title.
  id?: string;
  tag?: ReactNode;
}) {
  const title = id ?? name;
  return (
    <>
      <span className={styles.nameLine}>
        {link ? (
          link(styles.name, title)
        ) : (
          <span className={styles.name}>{title}</span>
        )}
        {tag}
      </span>
      {id && name !== id && <span className={styles.label}>{name}</span>}
    </>
  );
}

// A label beside a name ("limits hosts"), explained on hover and focus.
export function ListTag({ label, hint }: { label: string; hint: string }) {
  return (
    <span
      className={styles.tag}
      title={hint}
      tabIndex={0}
      aria-label={`${label.charAt(0).toUpperCase()}${label.slice(1)}: ${hint}`}
    >
      {label}
    </span>
  );
}

// The soft text a cell shows when it has nothing ("Not visible", "None").
export function ListSoft({ children }: { children: ReactNode }) {
  return <span className={styles.soft}>{children}</span>;
}
