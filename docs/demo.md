# Demo

A small app built from the two packages, against a service it invents: for working on the packages, and for looking at
every component without a real service.

- [Running it](#running-it)
- [What it is made of](#what-it-is-made-of)

---

## Running it

The demo runs from the packages' source while working on them, or as an image on its own.

```bash
npm run dev                     # Vite on :5173, a change in a package shows at once
docker compose up -d --build    # the image, on http://localhost:18190
```

Set `UI_PORT` to use another port for the image. It is bound to `127.0.0.1` only, and holds nothing real.

---

## What it is made of

The demo is a workspace of its own in `demo/`, private and never released.

| Path                | What it holds                                                                     |
| ------------------- | --------------------------------------------------------------------------------- |
| `demo/src/`         | The app: `startApp` with its menu, and one file for each page                     |
| `demo/service/`     | The invented service: its data, and a Vite plugin that answers the API            |
| `docker/Dockerfile` | The image, which builds the demo from the packed files as another repository does |

The service answers the way a real one does: JSON under `/api/v1`, `{"error": "..."}` when it refuses, a CSRF token on
every write, and Prometheus text at `/metrics`. Its data never changes, so a page always looks the same.

Its sessions last twelve hours. To see the warning before one ends, press "End it in a minute" on the Components page:
only that browser's session is cut short.
