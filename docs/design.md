# Design tokens

The colours, sizes and states every app shares, and where they are defined.

- [The variables](#the-variables)
- [The four health states](#the-four-health-states)

---

## The variables

Components and apps use the CSS variables in `packages/ui/src/theme.css` (`--uu-*`) rather than literal colors.

Light and dark follow the system setting; `data-theme="light"` or `"dark"` on `<html>` forces one, which is what the
theme switch does (`chooseTheme` in `@opusprojects/ui`, remembered in the browser).

---

## The four health states

Every periodic task is shown in one of four states, from `packages/console/src/lib/health.ts`.

| State   | Meaning                                                      |
| ------- | ------------------------------------------------------------ |
| Fresh   | Has data inside its freshness window, last attempt worked    |
| Stale   | Has data, but older than its TTL                             |
| Failing | The last attempt failed (it may still serve older data)      |
| Pending | Has never completed a run, shown as "Waiting for first sync" |

A failure outranks freshness: data can still be fresh while every new attempt fails, and that is
the moment someone should look.
