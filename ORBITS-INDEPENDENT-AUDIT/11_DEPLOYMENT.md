# Deployment

| Capability | Status | Finding |
|---|---|---|
| Windows installation | UNTESTED | No Windows machine. B24. |
| Cloudflare packaging | VERIFIED | Dry runs pass for review_loops and the argument_lab Worker. Nothing was deployed. |
| Research Studio on Cloudflare | MISSING | It uses Node SQLite and file access. Its own documentation says a port is needed. |

| Check | Result |
|---|---|
| Clean clone, guided page | Opens; nothing to install |
| Clean clone, guided build | index.html rebuilt, then fails (B12) |
| Clean clone, review_loops server | Fails until built (B10) |
| Clean clone, dual_review and variants | Run with standard Python |
| Research Studio | Type check, lint, 7 tests and build pass; server starts and stores runs |
| Wrangler dry run | review_loops and argument_lab pass |
| Windows, Firefox, Safari | Not tested |

**Security.** Local servers listen on this computer only. dual_review rejected a request from another origin. Keys are read from the environment, and none were found in the files read. The Research Studio has no login, so it must not be exposed as it is.

**Before publishing argument_lab:** its Worker bundles the registry and corpus. The corpus is licensed for noncommercial use.

- **B10 (medium)** A clean checkout cannot run review_loops locally. `apps/review_loops/desktop.py:16`
- **B11 (medium)** Rebuilding without the private registry changes the public page. `apps/review_loops/build.py:30`
- **B12 (medium)** The guided build writes to a hardcoded /workspace folder. `apps/guided/build.py:38`
- **B21 (low)** The "offline" page contacts Google Fonts. `apps/guided/build.py:7`
- **B24 (medium)** Windows launchers use Unix line endings. `apps/review_loops/Publish.cmd:1`
