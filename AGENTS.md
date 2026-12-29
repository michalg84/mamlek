# Rules for AI

Setup, scripts, CI and deployment: see `README.md`. Details live next to the code, in `src/AGENTS.md` (auth flow), `tests/AGENTS.md` (test suites), `scripts/AGENTS.md` (tooling) and `supabase/AGENTS.md` (migration and rollout notes). Read the matching file before changing that area or running its commands.

## Key conventions

- **Tailwind class merging**: use the `cn()` helper from `@/lib/utils` (clsx + tailwind-merge) for conditional/merged class names. Do not concatenate class strings manually.
- **API routes**: use uppercase `GET`, `POST` exports; validate input with zod imported from `astro/zod` (zod is not a direct dependency). The existing auth routes predate this rule and cast `formData` values without validation.
- **React**: no Next.js directives ("use client" etc.). Extract hooks to `src/components/hooks/`.
- **Services/helpers** go in `src/lib/` (or `src/lib/services/` for extracted business logic).
- **Shared types** (entities, DTOs) go in `src/types.ts`.
- **Protected `main`**: the ruleset in `.github/rulesets/main.json` requires a PR (merge commits only) with the `ci` and `smoke` checks green, with no bypass. Never push to `main` directly or work around a rejected merge; renaming a CI job requires updating the ruleset. Skills that commit on the current branch (e.g. `/10x-archive`, which never branches or pushes itself) must not commit on `main`: switch to `chore/archive-<change-id>` (or another `<type>/<name>` branch) first, then ship the commit with `/ship-pr`. `/ship-pr` turns on GitHub auto-merge and does not wait for CI: an open PR with a red check is a signal to fix, never to bypass.
- **Supabase migrations**: `supabase/migrations/`, named `YYYYMMDDHHmmss_short_description.sql`. Always enable RLS on new tables with granular per-operation, per-role policies. Production migrations are pushed by hand (`npx supabase db push`), after the merge when the merged code works on the old database; read `supabase/AGENTS.md` for the order and rollback before pushing.

## UI

- **Tokens**: the design tokens are the `:root` values in `src/styles/global.css` (theme: light clinical teal; the palette is recorded in `context/archive/2026-10-07-search-view-tokens/palette.md`), including `success` / `warning` (with `-foreground`) for the medicine-check verdicts. Change a colour there, not in a view.
- **Role classes only**: in views use `bg-background`, `bg-card`, `text-muted-foreground`, `text-destructive`, `ring-ring` and the other role classes. Never palette classes (`text-blue-100`, `bg-slate-900`), colour functions (`rgb()`, `oklch()`, hex) or `bg-cosmic`.
- **Components**: check `src/components/ui/` before writing a control; add missing ones with `npx shadcn@latest add <name>`. Style links/buttons in `.astro` files with `buttonVariants`.
- **Guards**: `npm run ui:scan` checks the cleaned views for literal values (add a view to its list when its change cleans it); `npm run ui:shots` captures the `/szukaj` states.

## Auth gotchas (details: `src/AGENTS.md`)

- `createClient()` returns `null` when `SUPABASE_URL` / `SUPABASE_KEY` are unset; every caller must handle it.
- Never import `src/lib/services/password-check.ts` or its blocklist from a component (server-only). The server checks the password rule before calling Supabase.
- The `password_change_required` marker is advice, not a security gate (the user can clear it).
- Password reset: before changing it read `src/AGENTS.md` (never `signOut` on the recovery client after the session move; no `verifyOtp` on `GET`); `supabase/templates/` changes do not reach production by themselves.
- `@supabase/ssr` ignores `cookieOptions.maxAge` (capped in `setAll`); an access token without `amr` counts as an expired session.

## Command tripwires

- `npx astro check` — type-check `.astro`/`.ts` files (not in `package.json` scripts; CI runs it after `npx astro sync`).
- `npm test` — Vitest, no database. Run it after changing a hook or `.claude/settings.json`. Never put test files under `src/pages/` (Astro would build them as routes). Expected values in registry tests are copied by hand from the XML, never produced by the parser under test.
- `npm run test:db` — local database only (`npx supabase db reset` first). Run after changing the `medicine_check` migration, `src/lib/medicine-check-verdict.ts`, `scripts/registry-import.mjs`, `scripts/lib/rpl-parser.mjs` or the `registry_*` / `kit_items` tables. A new registry migration that does not touch `auth.` or `kit_items`, or one that redefines a function the importer calls, must be added to `REGISTRY_MIGRATIONS` in `tests/db/registry-import-fixtures.ts` (the second case is not enforced by any test).
- `npm run test:api` — running local server, local database and Mailpit, fixtures imported; one run per 5 minutes (auth rate limit). Run after changing `src/pages/api/kit*`, the auth flow (`src/pages/api/auth/`, `src/pages/auth/`, `src/lib/supabase.ts`, `src/lib/password-reset.ts`, `supabase/config.toml`, `supabase/templates/`), `src/middleware.ts`, `src/lib/services/kit.ts`, `src/lib/kit-format.ts`, `src/lib/kit-request.ts`, `src/pages/apteczka.astro`, `src/pages/apteczka/import.astro` or the `kit_items` migration.
- `npm run smoke` — auth-flow test against a running server; needs email confirmation off and registry fixtures imported. Run after dependency upgrades.
- `npm run registry:import` — writes to `DATABASE_URL`. After changing the import, parser or a `registry_*` migration, verify locally as described in `scripts/AGENTS.md`. In `.github/workflows/registry-import.yml`, don't remove the `keepalive` job and don't give `import` `actions: write`.
- `npm run roadmap:sync` — run after any change to `context/foundation/roadmap.md`.
- `npm run perf` — never put real credentials in commands an agent runs; serve the build with `wrangler dev`, not `astro preview`.
- `npm run search:check` — run `-- --save` before changing `src/lib/registry-search.ts` or how the list is built, then compare.
- `npm run ui:scan` — add a view to `GUARDED` when its change cleans it; never list `src/components/ui/` or `global.css`. `npm run ui:shots` screenshots `/szukaj`.
- `/lesson-get <m#l#>` — use it instead of `10x-cli get`. Change 10x skill models in `.claude/skill-models.json`, never in `.claude/skills/10x-*/SKILL.md`.

Mutation testing (Stryker) was tried and does not work with Vitest 5 yet: see `context/foundation/test-plan.md` §6.6.

## Product context

The PRD and stack decisions live in `context/foundation/` (`prd.md`, `tech-stack.md`). Read them before implementing features. Ignore `context/foundation/archive/` — it holds superseded versions.
