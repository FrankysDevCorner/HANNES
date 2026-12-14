# Private review · Script consent R1

Based on HANNES 1.5.1 build 42.1.0.35. This is a private working copy for the next maintenance release. Version labels and project format remain unchanged. No deployment.

## Scope

- Preview and single-node ZIP export use a shared in-memory set of grants. SHA-256 covers the expanded node ID, exact source, API version and trusted worker mode. Project replacement clears the set and cancels pending requests and script work.
- Only dependencies of requested outputs are considered. The preview uses a private graph snapshot and export uses its cloned plan. The dialog lists missing approvals with expandable source text. The initial focus stays on denial.
- A new source or a different expanded node ID requires a new decision. Restoring an already approved source on the same ID in the same project reuses its grant. Numeric adjustments alone do not trigger approval. When Web Crypto is unavailable the decision applies only to the current request.
- Grants do not authenticate authors or check provenance. Identical code with a reused ID in the same session is treated as the same code. Trusted scripts retain their existing worker privileges. This change does not isolate network, assets or recovery data. Continue to reject unfamiliar code.

## Local validation

Node 24.24.0, Python Playwright 1.62.0, Chromium 158.0.8127.0 headless on Linux. See tests/README.md for commands.

| Suite | Passed |
| --- | ---: |
| Engine and naming | 97/97 |
| Browser smoke | 17/17 |
| Naming migration | 2/2 |
| Script permissions | 9/9 |

The additional suite exercises real editor modules in an isolated HTML document, including a real worker and local ZIP download. It covers denial, project reset, exact source changes, parameter edits, parser import, undo, groups, disconnected scripts, competing requests, snapshots, missing Web Crypto and a long-source layout check. The layout check loads the relevant panel stylesheet. A full desktop visual review and Firefox, Windows, GitHub Actions and hosted runs remain unverified.

## Manual acceptance

Use a separate browser profile. Start with a simple trusted heightmap script. Reject once and verify no script output. Allow it, adjust a numeric control and export the same node. Apply a different source and verify the prompt lists the new code. Close and reopen the project and verify approval is requested again.

## Deferred work

S1 isolation, D1 Butler pinning, P1 graph scheduling/cache and P2 script costs/timeouts are separate work items. No CI, deployment, engine, CSS or mascot changes in R1.
