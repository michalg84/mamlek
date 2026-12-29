<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Reset zapomnianego hasła

- **Plan**: context/changes/password-reset/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-12-27
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Success criteria: `npm test` (1073 passed), `npm run lint`, `npx astro check`, `npm run ui:scan`, `npm run build` and `prettier --check` were run on 91bf3b7 and passed. `npm run test:api`, `npm run smoke` and the local Mailpit checks (1.1-1.3) were not rerun (Docker was off); CI `smoke` run 51979764240 passed on f3ec1b7, whose tree is identical to 91bf3b7. Manual items 4.4-4.6 are confirmed by the author.

After triage (2026-12-29, fixes uncommitted): `npm test` passed (1078). `npm run test:api` on the local stack exited 1: 223 of 224 passed, and "is open to the marked session, and removes the marker" hit the 30 s timeout in a run of over 7 minutes; it passed when rerun alone. F1 blind spot, local only: with the mail server stopped, `/recover` answered 500 for an existing account and 200 for an unknown address, so both got the neutral answer. Hosted Supabase is still not observed.

## Findings

### F1 — A gateway-level auth outage reads as "check your inbox"

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/password-reset.ts:20
- **Detail**: Only status 0 (or none) counts as unreachable. A 502/503/52x answer or a 401 from a wrong `SUPABASE_KEY` gives the neutral answer, so the user waits for a mail that never comes. These do not depend on the address. The plan chose neutral for all 5xx and a unit test pins 503; `src/AGENTS.md:17` says an unreachable auth server shows an error. The cause is logged. That hosted Supabase answers with these statuses was not observed.
- **Fix A ⭐ Recommended**: Map 502, 503, 520-523, 525-530 and 401 to `unknown`; keep 500, 504, 524 neutral; update the plan decision and the unit test.
  - Strength: The user learns the request failed; reveals nothing about accounts.
  - Tradeoff: Changes a planned decision; a mail-provider failure reported as 502/503 would expose that the account exists.
  - Confidence: MED — which status Supabase returns for a failed send is not verified.
  - Blind spot: Production behaviour of hosted Supabase behind its gateway.
- **Fix B**: Keep the behaviour; correct the code comment and the `src/AGENTS.md` sentence.
  - Strength: No behaviour change, no enumeration risk.
  - Tradeoff: The dead end during an outage stays.
  - Confidence: HIGH — text only.
  - Blind spot: None significant.
- **Decision**: FIXED via Fix A

### F2 — "Password changed, sign-in failed" message is lost when another account is signed in

- **Severity**: 🔭 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/auth/reset-password.ts:104
- **Detail**: If `setSession` fails while account A is signed in and account B was reset, the middleware redirects `/auth/signin` to `/szukaj`: the person lands in A's app with no message. Needs a transient failure and a second account.
- **Fix**: In `signInFailed`, sign the normal client out locally before redirecting.
- **Decision**: FIXED

### F3 — The test does not prove the rate-limited branch ran

- **Severity**: 🔭 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: tests/api/auth-reset.test.ts:122
- **Detail**: Two requests in a row are compared, but nothing asserts the second hit the mail limit; on a slow run both mails are sent and the test still passes.
- **Fix**: Assert that exactly one reset mail reached the address.
- **Decision**: FIXED

### F4 — Root AGENTS.md lost auth triggers for test:api

- **Severity**: 🔭 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: AGENTS.md (Command tripwires, test:api)
- **Detail**: After merging the AGENTS.md split, the root line names only `src/pages/api/auth/`. `src/pages/auth/*`, `src/lib/supabase.ts`, `src/lib/password-reset.ts`, `supabase/config.toml`, `supabase/templates/` and the Mailpit requirement are only in `tests/AGENTS.md`.
- **Fix**: Add the auth paths and Mailpit to the root line.
- **Decision**: FIXED

### F5 — E-mail budget in docs is understated

- **Severity**: 🔭 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: tests/AGENTS.md:7, context/foundation/test-plan.md
- **Detail**: "At most 6 e-mails per run" ignores the notification mails from `auth-password.test.ts`; by static count up to 8. Harmless against the limit of 100.
- **Fix**: Change the figure to 8 in both places.
- **Decision**: FIXED
