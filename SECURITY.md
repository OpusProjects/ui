# Security Policy

## Supported versions

Only the latest release line receives security fixes.

| Version              | Supported |
| -------------------- | --------- |
| 0.x (latest release) | Yes       |
| older tags           | No        |

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Use GitHub's private vulnerability reporting instead:
[Report a vulnerability](https://github.com/OpusProjects/ui/security/advisories/new)
— it opens a private thread with the maintainers.

Include what you can: affected page or component, reproduction steps, and
impact. You should hear back within a week. Once a fix ships, the advisory is
published and credited unless you prefer otherwise.

## Scope notes

- The packages hold **no credentials**. An app built with them signs in through
  the API it is served by, whose session cookie the browser sends with every
  call. Writes carry the session's CSRF token.
- What a signed-in person may see or do is the API's decision: a page left out
  of the menu is a convenience, not a guard.
- The **demo** talks to a service it invents, inside its own container, and is
  bound to this machine only.
