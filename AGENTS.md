# EventCalendar for coding agents

## Branches
- `master` is version 5, written in Svelte 5. `v6` is the beta of version 6, written with lowrender.
- Fix bugs that exist in both versions in `master`. The maintainer ports them to `v6`.

## Code
- `packages/core/src/lib` has the helpers, `plugins` the views and the interaction, `storage` the options and the state.
- Use the helpers from `#lib` (`assign`, `keys`, `max`, ...) instead of the native functions.
- `packages/react`, `vue`, `angular` and `svelte` (`v6` only) are thin wrappers around the core.
- In `v6`, read `node_modules/lowrender/AGENTS.md` before changing the core.

## Tests
- `npm ci`, then `npm test` for the unit tests.
- `npx playwright install chromium` once, then `npm run test:e2e` for the browser tests.
- A fix needs a test that fails without it.

## Before you open a pull request
- A change of the public API also needs `packages/core/types/index.d.ts` and `README.md`.
- Do not change versions, `CHANGELOG.md` or the generated pages in `docs/`. This is done with the release.
- Discuss new features in an issue first.
