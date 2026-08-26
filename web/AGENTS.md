# Web Application Guidelines

## Scope

- This file applies to everything under `web/` and extends the root `AGENTS.md`.

## Architecture

- Keep `src/catalog` framework-free: parsing, validation, normalization, filtering, sorting, statistics, and URL-state conversion must remain plain TypeScript.
- Keep page entry modules and page-level composition directly under `src`; put reusable React
  components under `src/ui` and genuinely shared controls under `src/ui/shared`.
- Maintain one canonical state representation. Derive results, counts, and statistics instead of storing parallel state.
- Keep effects limited to external synchronization such as network access, document metadata, and browser history.

## TypeScript and React

- Avoid `any`; accept `unknown` at open boundaries and validate it before constructing application types.
- Prefer `undefined` locally and use `null` only when an external contract requires it.
- Rely on inference unless an explicit type improves the interface.
- Use type aliases for closed unions and interfaces for extendable object shapes.
- Prefer direct typed parameters, plain control flow, and named intermediate values over casts, overloads, nested ternaries, or clever helper types.
- Use functional components and hooks only.
- Add `useMemo`, `useCallback`, or `memo` only for a demonstrated need.
- Avoid one-use wrappers, helper files, option objects, and abstractions that increase ceremony.
- Keep comments rare and explain intent rather than mechanics.

## Tailwind

- Use Tailwind CSS 4 through `@tailwindcss/vite`.
- Use complete static utility names or typed maps of complete alternatives; never construct partial class names dynamically.
- Prefer semantic native controls and add component abstractions only for genuinely shared behavior and styling.
- Keep bespoke CSS limited to document defaults and behavior that utilities cannot express clearly.
- Never load Tailwind, fonts, icons, or application scripts from a runtime CDN.

## Tooling and Checks

- Use `pnpm` exclusively and keep the exact package-manager version pinned in `package.json`.
- Test non-obvious catalog behavior, not static JSX, literal maps, or framework wiring.
- Format touched files with Prettier.
- Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` for complete frontend validation.
