# Sign-in

How an app built with `@opusprojects/console` signs in: through its service, which it never does itself.

- [The sign-in page](#the-sign-in-page)
- [Sessions and CSRF](#sessions-and-csrf)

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
