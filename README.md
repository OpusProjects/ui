# UI

[![ui CI](https://github.com/OpusProjects/ui/actions/workflows/ci.yaml/badge.svg)](https://github.com/OpusProjects/ui/actions/workflows/ci.yaml)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/react-19-61dafb.svg?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/typescript-7.0-3178c6.svg?logo=typescript)](https://www.typescriptlang.org/)

A web UI library for React apps, written in TypeScript.

Two packages: `@opusprojects/ui` is the look any app can take, and `@opusprojects/console` is what an app that
administers a service needs on top of it. Each release carries both as files that another repository installs.

---

## ✨ Features

- **One look, every app**: the shell, menu, search, tables, dialogs and charts live in one package
- **Admin apps, ready made**: list pages, health, projects, credentials and metrics in the other
- **Thin apps**: an app passes only its own words and data; the shared pieces do the rest
- **Typed calls**: one API client, checked against the types of the app's own OpenAPI document
- **Signs in through the service**: sessions, sign-in redirects and CSRF on every write
- **Permissions respected**: admin pages leave the menu of whoever may not open them
- **Light and dark**: follows the system, or a choice remembered in this browser
- **Search anywhere**: `/` or Ctrl+K finds configured items by name, then what the app adds
- **Live metrics**: charts sampled from `/metrics` while the app is open, the last half hour
- **Pinned per release**: an app installs one version by its address, with its hash in the lockfile
- **Tested in a browser**: Playwright against a demo built from the packages, on every pull request

---

## 📚 Documentation

| Document                           | What it covers                                                         |
| ---------------------------------- | ---------------------------------------------------------------------- |
| [Layout](docs/layout.md)           | The two packages, where new code goes, and how an app uses them        |
| [Development](docs/development.md) | Commands, trying a change in an app, tests and CI                      |
| [Demo](docs/demo.md)               | A small app with every component, and the service it invents           |
| [Sign-in](docs/sign-in.md)         | How an app signs in, sessions and CSRF on writes                       |
| [Design tokens](docs/design.md)    | The `--uu-*` variables, light and dark, and the four health states     |
| [Releasing](docs/releasing.md)     | release-please, versions, the CHANGELOG, how an app picks up a release |

---

## 🤝 Contributing

Contributions are welcome: [CONTRIBUTING.md](CONTRIBUTING.md) covers the PR workflow, commit style, CI gates and design rules.

Security issues: see [SECURITY.md](SECURITY.md) for private reporting.

---

## 👥 Authors

- [Fernando Roca](https://github.com/fernandorocagonzalez)
- [Blai Peidro](https://github.com/blaipr)

---

## ⚖️ License

[Apache 2.0](LICENSE)
