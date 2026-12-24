# Development

How to work on the packages: the commands, the tests and what CI checks.

- [Commands](#commands)
- [Trying a change in an app](#trying-a-change-in-an-app)
- [Tests](#tests)
- [CI](#ci)

---

## Commands

Everything runs from the root of the repository, after `npm install`.

```bash
npm run dev              # the demo on :5173, from the packages' source
npm run typecheck        # every workspace, plus the tests
npm run build            # ui, console, then the demo
npm run test:e2e         # Playwright: the functions, and the demo in a browser
npx prettier --check .   # formatting, as CI runs it
```

---

## Trying a change in an app

An app in another repository can install the packages before they are released, from the files a release would carry.

```bash
npm run build:packages && npm run pack:packages            # writes release/*.tgz
cd ../my-app && npm install ../ui/release/*.tgz            # and back to the release's address afterwards
```

---

## Tests

`npm run test:e2e` runs two groups of tests, and needs no real service for either.

| Project | Where             | What it covers                                                        |
| ------- | ----------------- | --------------------------------------------------------------------- |
| `unit`  | `tests/unit/`     | Formats, git addresses, health rules and metrics, without a page      |
| `demo`  | `tests/e2e/demo/` | Both packages in Chromium, on the [demo](demo.md) and its own service |

- The demo is built first, and takes what the packages export: a missing export or stylesheet fails here
- A test that needs the service to refuse or fail answers in its place with `page.route`
- Run `npx playwright install chromium` once before the first run, and `--project unit` for the quick ones
- The tests of an app's own screens live with the app

---

## CI

`.github/workflows/ci.yaml` runs on every pull request, on pushes to `main`, and when dispatched on the release PR.

- `test`: `prettier --check .`, typecheck, build, and the Playwright suite
- `build-image`: packs both packages, builds the demo's image from the packed files, and starts it

Releases run from `.github/workflows/release.yml` instead (see [releasing](releasing.md)).
