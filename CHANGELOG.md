# Changelog

## Unreleased

### Changed

- CI uses Bun 1.5.0 built-in lint and format commands and TypeScript 7.1.2 (`tsc --noEmit`). Vitest collects tests under both `src` and `test`.
- Refresh jsdom to 31.3.0, turndown to 7.2.5, undici to 8.14.1 and the Pi development packages to 1.10.0. Keep wildcard peer ranges for host compatibility.
- Declare the Node range required by jsdom and w3c-xmlserializer: `^22.22.2 || ^24.15.0 || >=26.0.0`.
- Limit the npm package to runtime TypeScript sources, package metadata and documentation.

## 0.1.3 - 2026-09-24

### Fixed

- Drain response bodies that lack `dump()`, attach a no-op stream error listener before teardown, and abort the drain when the fetch signal fires so discard cannot crash the host or hang (`#7`, Indosaram).

### Changed

- Require Node `>=22.19.0`.
- Move CI to Bun `1.4.2` (`oven-sh/setup-bun@v2`) with a Node 22/24 matrix on Ubuntu and macOS, plus an `npm ci` consumer job.
- Add `@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent`, and `@earendil-works/pi-tui` as exact `0.87.1` devDependencies. Peer range for `@earendil-works/pi-*` stays `*` so date-versioned downstream runtimes still resolve.
- Refresh runtime and toolchain dependencies (see version table in the release notes). Majors: `jsdom` 29.1.1 → 30.1.1 (`@types/jsdom` 30.0.0), `undici` 7.28.0 → 8.11.0, `vitest` 4 → 5.0.1.

### CI

- `actions/checkout@v7`, `actions/setup-node@v7`.
- Jobs: `test` (`bun install --frozen-lockfile`, `bun run check`, `bun run test`, `npm pack --dry-run`) and `npm-consumer` (`npm ci`, `npm test`).
