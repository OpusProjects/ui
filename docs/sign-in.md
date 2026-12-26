# Sign-in

How an app built with `@opusprojects/console` signs in: through its service, which it never does itself.

- [The sign-in page](#the-sign-in-page)
- [Sessions and CSRF](#sessions-and-csrf)
- [Before a session ends](#before-a-session-ends)

---

## The sign-in page

The app has no login form and never sees a password: signing in is the service's own page at `/api/v1/login`.

- Any API call answered `401` sends the browser to `/api/v1/login?next=<current page>`
- After sign-in the service returns the browser to `next`
- Sign out posts to `/api/v1/logout` with `next=/`, so signing in again returns to the app

What a person sees is what the service lets them: a section marked `admin` in `startApp` is left out of the menu for
anyone whose role is not `admin`, and the service refuses the rest.

---

## Sessions and CSRF

A signed-in browser authenticates by cookie, so every write carries the session's CSRF token.

The `session` middleware in `@opusprojects/console` (already in every client made with `createApi`) fetches it from
`GET /api/v1/auth` on the first write, and retries a write once if it was refused for CSRF (the session changed in
another tab). Reads never carry it.

---

## Before a session ends

In its last minute, an app started with `startApp` asks "Still there?" and counts the seconds; it has nothing to set up.

The service takes part with two things. Without the header the dialog never shows, so an older service or an open one
works as before.

| What                          | Meaning                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------- |
| `X-Session-Expires-In`        | On every answer to a signed-in browser: the whole seconds the session has left  |
| `POST /api/v1/session/extend` | A write like any other. `204` with the header and the new time, `401` when over |

- Stay signed in extends the session, and so does closing the dialog: somebody is there
- When the service gives no more than the last minute again, its maximum was reached, and the dialog says so
- At the end the app asks `GET /api/v1/auth`: another tab may have extended the session, and only a `401` leads to the sign-in page
- The `session` middleware reads the header, so only calls made with it (or with `createApi`) move the end
