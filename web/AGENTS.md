# Web

- Generate static pages with Astro. Only the gallery hydrates React. Package pages must work without JavaScript and never load the search index.
- Keep catalog parsing, filtering, statistics, and URL conversion in framework-free TypeScript under `src/catalog`. Derive results from the applied controls; keep shared links and browser history in sync.
- Validate external data as `unknown`. Prefer `undefined` over `null` unless an external API requires `null`.
- Keep assets local. Use complete Tailwind class names so the production build includes them.
- Load GA4 only on production and respect the Privacy opt-out before loading the tag. Keep ads off, use canonical page URLs and fixed event names, and never send search terms or user IDs.
- Use the pinned pnpm version in `web/`. Format touched files with Prettier and run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
