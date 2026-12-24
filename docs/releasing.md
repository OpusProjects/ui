# Releasing

Releases are cut by [release-please](https://github.com/googleapis/release-please) in GitHub Actions: no version number,
changelog line or tag is ever typed by hand, and nothing is built or published from a laptop.

- [How a release happens](#how-a-release-happens)
- [Versions](#versions)
- [What goes in the CHANGELOG](#what-goes-in-the-changelog)
- [Changing the wording before a release](#changing-the-wording-before-a-release)
- [Correcting a merged title](#correcting-a-merged-title)
- [Forcing a specific version](#forcing-a-specific-version)
- [When the release PR has no checks](#when-the-release-pr-has-no-checks)
- [The packages of a release](#the-packages-of-a-release)
- [When a release has no packages](#when-a-release-has-no-packages)
- [How an app picks up a release](#how-an-app-picks-up-a-release)

---

## How a release happens

Every merge into `main` updates one open pull request, and merging that pull request is the release.

```
feature PR ──squash──▶ main ──▶ release-please updates the open "chore: release vX.Y.Z" PR
                                              │
                           you merge it ──────┘
                                              ▼
                     tag vX.Y.Z + GitHub Release ──▶ both packages attached
```

1. Every pull request merged into `main` has a Conventional Commit title
   (`feat: ...`, `fix: ...`); see [CONTRIBUTING.md](../CONTRIBUTING.md).
2. After each merge, the **Release** workflow (`.github/workflows/release.yml`)
   runs release-please. It keeps **one** pull request open, titled
   `chore: release vX.Y.Z`, that bumps both packages and `package-lock.json`, adds the
   section for that version at the top of `CHANGELOG.md`, and updates
   `.release-please-manifest.json`.
3. That open pull request is the "unreleased" list: its diff shows exactly what
   the next release contains. It is opened by `github-actions[bot]`, and the
   same workflow then runs CI on it (see [below](#when-the-release-pr-has-no-checks)).
4. **Merging it is the release.** Squash-merge it once its checks are green; the
   workflow then creates the tag `vX.Y.Z` and the GitHub Release titled `vX.Y.Z`, with the CHANGELOG
   section as its notes, and attaches the two packages to it.

Never create a tag or a GitHub Release by hand: the next release PR would not
know about it, and a hand-made release is authored by a person rather than the
bot, which cannot be corrected later without deleting it.

---

## Versions

Versions follow [Semantic Versioning](https://semver.org/) with a `v` on the tag, and the project is pre-1.0.

| Merged title                                             | Next version          | Example           |
| -------------------------------------------------------- | --------------------- | ----------------- |
| `fix:` or `perf:`                                        | PATCH                 | `0.6.0` → `0.6.1` |
| `feat:`                                                  | MINOR                 | `0.6.0` → `0.7.0` |
| `feat!:`, `fix!:`, or a `BREAKING CHANGE:` footer        | MINOR while pre-1.0   | `0.6.0` → `0.7.0` |
| `refactor:`, `docs:`, `test:`, `build:`, `ci:`, `chore:` | no release on its own | —                 |

A pull request with only hidden types merged since the last release opens no
release PR; it ships with the next `feat:` or `fix:`.

---

## What goes in the CHANGELOG

The CHANGELOG is written from the squashed titles, so a pull request's title is its changelog line.

| Type                                                        | CHANGELOG section  |
| ----------------------------------------------------------- | ------------------ |
| `feat`                                                      | Added              |
| `fix`                                                       | Fixed              |
| `perf`                                                      | Changed            |
| `revert`                                                    | Reverted           |
| a `!` or `BREAKING CHANGE:`                                 | ⚠ BREAKING CHANGES |
| `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style` | not listed         |

Write the title for the person reading the release notes: what changes for them,
not how the code got there. `fix: a sync that times out keeps the last good
data` is a changelog line; `fix: review findings` is not.

---

## Changing the wording before a release

The release PR's CHANGELOG section can be edited like any other file before it is merged.

Edit `CHANGELOG.md` on its branch (`release-please--branches--main`) and push.
That edit is lost when release-please rebuilds the branch after the next merge
into `main`, so make it just before merging the release. Once the release exists,
its GitHub Release notes can also be edited directly.

---

## Correcting a merged title

A merged pull request with the wrong title is corrected at its source, in its description.

A `feat:` that should have been a `fix:` (which would bump MINOR instead of
PATCH), or a title that reads badly in the CHANGELOG, is fixed by adding this to
the merged pull request's description; the next run of the Release workflow
reads it instead of the title:

```
BEGIN_COMMIT_OVERRIDE
fix: the title it should have had
END_COMMIT_OVERRIDE
```

Re-run the Release workflow from the Actions tab to apply it without waiting for the next merge.

---

## Forcing a specific version

A version other than the computed one, such as `1.0.0`, is set in `release-please-config.json`.

Set `"release-as"` at the top level in a pull request with a `feat:` or `fix:`
title and merge it; release-please then proposes exactly that version. Remove
the setting again in the next pull request after the release, or every later
release is proposed as that same version.

```json
  "release-type": "simple",
  "release-as": "1.0.0",
```

---

## When the release PR has no checks

The release PR is pushed with `GITHUB_TOKEN`, and GitHub starts no workflow from such a push.

`release.yml` therefore dispatches the CI workflow (`ci.yaml`) on the release
branch right after release-please updates it, and those runs report on the PR's
head commit, which is what branch protection requires. If the checks are ever
missing, open Actions → the CI workflow → **Run workflow** on the
`release-please--branches--main` branch, or run:

```bash
gh workflow run ci.yaml --ref release-please--branches--main
```

---

## The packages of a release

Each release carries `@opusprojects/ui` and `@opusprojects/console` as files, both with the version of the tag.

| File                             | Package                 |
| -------------------------------- | ----------------------- |
| `opusprojects-ui-X.Y.Z.tgz`      | `@opusprojects/ui`      |
| `opusprojects-console-X.Y.Z.tgz` | `@opusprojects/console` |

- The `packages` job of `release.yml` builds them from the tag, once the release exists
- `@opusprojects/console` asks for exactly the `@opusprojects/ui` of its own version, so an app has one copy
- A file that is already in the release is never replaced: lockfiles hold its hash

`npm run build:packages && npm run pack:packages` writes the same two files to `release/`, to try a change in
an app before releasing it.

---

## When a release has no packages

A failed `packages` job leaves the release without one file or both, and running it again adds what is missing.

Re-run the failed job from the Actions tab (**Re-run failed jobs**). Re-running every job does not do it,
since the release then already exists and the job is skipped; in that case name the release:

```bash
gh workflow run release.yml --ref main -f tag=vX.Y.Z
```

---

## How an app picks up a release

An app installs both files by their address, always at the same version, and its lockfile pins their content.

```json
"dependencies": {
  "@opusprojects/console": "https://github.com/OpusProjects/ui/releases/download/vX.Y.Z/opusprojects-console-X.Y.Z.tgz",
  "@opusprojects/ui": "https://github.com/OpusProjects/ui/releases/download/vX.Y.Z/opusprojects-ui-X.Y.Z.tgz"
}
```

Each product opens the pull request that changes them by itself, `build: move to ui vX.Y.Z`, within a day of the
release and once both files are in it. Its **Shared libraries** workflow changes both addresses and refreshes only
those packages in the lockfile. To not wait, run it by hand:

```bash
gh workflow run shared-libraries.yml --repo OpusProjects/unified-api   # and unified-gitops, unified-pass
```

It never merges, and a commit that somebody adds to its branch is left alone. How it works is written in
[the workflow](https://github.com/OpusProjects/.github/blob/main/.github/workflows/shared-libraries.yml). In any
other app, change the version in both addresses and run `npm install`.

A new release reaches users when a release of the app does, so a change here that needs a newer API route ships
together with the API that has it.
