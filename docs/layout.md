# Layout

An npm workspace: two packages that apps in other repositories install, and a demo built from them.

- [The packages](#the-packages)
- [The tree](#the-tree)
- [Where code goes](#where-code-goes)
- [Using them in an app](#using-them-in-an-app)

---

## The packages

`@opusprojects/ui` is for every app; `@opusprojects/console` is for the ones that administer a service.

| Package                 | What it is                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `@opusprojects/ui`      | The look: components, theme, and how counts, ages and sizes are written               |
| `@opusprojects/console` | The app shell, list pages, health, projects, credentials, metrics and the API session |

`console` depends on `ui`, never the reverse. Both always have the same version (see [releasing](releasing.md)).

---

## The tree

Each package is built to `dist/`: one JavaScript file, its types and one stylesheet.

```
packages/
├── ui/               @opusprojects/ui
│   └── src/
│       ├── components/     AppShell, Page, Charts, Tree, Pagination, ListTable,
│       │                   ColumnMenu (the menu of a column of ListTable),
│       │                   Modal, InfoHint, Skeleton, ThemeSwitch, CodeView,
│       │                   CopyField, DiffView, Detail, QuickSearch, SiteSearch,
│       │                   RunButton
│       ├── lib/            count.ts and format.ts (counts, ages, sizes,
│       │                   schedules), theme.ts (light / dark / system choice),
│       │                   clipboard.ts (copying a text)
│       └── theme.css       design tokens (--uu-*)
└── console/          @opusprojects/console
    └── src/
        ├── components/     App (startApp), Overview, ListPage, ListToolbar,
        │                   OrderMenu, Health, Projects, Credentials, Metrics,
        │                   RunHistory, RunAllButton, SignIn, SignOutForm,
        │                   SessionDialog
        └── lib/
            ├── http.ts         openapi-fetch session middleware and unwrap()
            ├── sessionEnd.ts   when the session ends, and the seconds left
            ├── health.ts       sync_health → fresh / stale / failing / pending
            ├── prometheus.ts   exposition parser, rates, histogram quantiles
            ├── metrics.ts      in-browser /metrics sampler (10 s, last 30 min)
            ├── listFilter.ts   useListFilter: search + state filter for card lists
            ├── git.ts          git URLs without credentials, names and pages
            └── credentials.ts  credential labels, health and "read from" text
demo/                 an app built from both, with a service it invents
tests/                unit/ for functions, e2e/ for the demo in a browser
docker/, compose.yaml the demo as an image
```

---

## Where code goes

The question is who needs it, and whether it knows about a service.

- Anything any app could use goes into `ui`: it knows nothing about a service, only how things look
- What only an app that administers a service needs goes into `console`
- A page, a label or a rule of one app stays in that app's repository
- What a package offers is what its `src/index.ts` exports; the rest can change without notice

---

## Using them in an app

An app installs both packages from a release, and imports their stylesheets before anything else.

```tsx
import "@opusprojects/ui/style.css";
import "@opusprojects/console/style.css";
import { startApp } from "@opusprojects/console";
```

- The stylesheets go first, so the app's own styles can override them
- React, React Router and TanStack Query are the app's own: both packages ask for them as peers
- An app that only wants the look installs `@opusprojects/ui` alone
