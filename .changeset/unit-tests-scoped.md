---
---

Tooling only, no package changes: `npm run test:unit` now runs the package tests alone; `npm run test:e2e` and the new `npm run test:smoke` run the rest, and CI runs all three. Dev dependency `vitest` moves from 3 to 4.1.12, and `semver` (transitive, dev) to 7.8.6, for the open `npm audit` advisories.
