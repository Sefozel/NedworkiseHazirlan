# Neda Pilot MVP

Next.js 14 (App Router) + Prisma/SQLite pilot. Neda evaluates candidates against a job
by generating AI work-sample scenarios tailored to that job, having the candidate solve
them, then scoring the result and producing a report for the hiring company.

## Stack

Next.js 14, React 18, TypeScript, Tailwind, Prisma 4 (SQLite: `prisma/dev.db`,
`DATABASE_URL="file:./dev.db"`), Zod. No Jest/Vitest — tests are standalone
`tsx scripts/*.test.ts` files. Playwright for e2e. Cookie-based session auth
(`lib/auth/session.ts`) — no NextAuth, no middleware.ts, no CSRF layer.

## Commands

```bash
npm run prisma:sync        # migrate dev + generate — run after any schema change
npm run dev:safe            # prisma:sync then dev
npm run typecheck           # tsc --noEmit
npm run lint
npx prisma migrate reset    # nuke local db, disposable data only
```

## Testing

No catch-all `npm test`. Each `scripts/*.test.ts` has its own `npm run test:<name>`
entry in [package.json](package.json) — grep there for the one matching what you
touched (scenario generation, job intelligence, evaluation framework, ai-cache, etc.).
E2E: `e2e/*.spec.ts` via `npm run test:e2e:<admin|company|candidate>-smoke`,
`test:e2e:company-candidate-flow`. Fixtures: `seed:e2e` / `cleanup:e2e`
(needs `E2E_SEED_ENABLED=true`).

## The core flow

1. **Job analysis** (`app/company/job-analysis`, `lib/job-analysis*.ts`,
   `lib/job-intelligence/`, `lib/role-intelligence/`) — a job posting is parsed and
   enriched (role taxonomy, term pool) into a `JobAnalysis` record.
2. **Scenario suggestion + generation** (`lib/scenario-suggestions-db.ts`,
   `lib/ai-scenario-generation/`, `lib/scenario-engine.ts`,
   `lib/scenario-template-registry.ts`) — AI proposes and then builds work-sample
   scenarios/artifacts from the `JobAnalysis`, tracked as async
   `ScenarioGenerationJob` records (worker: `scripts/scenario-worker-dev.ts`) and
   persisted as `ScenarioPackage`.
3. **Candidate applies** (`app/apply/*`) — profile → skills → the generated scenario →
   workstyle → github → verify-voice → motivation → follow-up → complete. Answers land
   on `CandidateApplication`.
4. **Evaluation** (`lib/evaluation/`, `lib/evaluation-framework/`) — admin/AI scores the
   submission against the job's evaluation plan, producing `Evaluation` +
   `SkillAreaScore` rows.
5. **Report** (`lib/report.ts`, `lib/neda-human-report/`) — turns the evaluation into a
   company-facing report (`app/company/*`, `docs/neda-company-report-audience-modes-v1.md`).

## Where things live

- `app/apply/*`, `app/admin/*`, `app/company/*`, `app/candidate/*`, `app/jobs/*` — the
  four user-facing surfaces (candidate, admin, company, public listings)
- `app/api/*` — route handlers backing the above
- `lib/scenario-*.ts`, `lib/ai-scenario-generation/` — scenario engine (see "Core flow")
- `lib/evaluation/` — scoring engines, see **Known issues** below for the two-engine split
- `components/{admin,ai,candidate,company,ui}/` — mirrors the app surfaces
- `prisma/schema.prisma`, `prisma/migrations/` (commit these), `prisma/seed.cjs`
- `scripts/repair-*.ts` — one-off manual data-fix scripts, not run automatically
- `docs/neda-*-v*.md` — the "why" behind scenario engine, evaluation guardrails, report
  design; read before touching that logic, don't assume it's undocumented

## Known issues

- No rate limiting anywhere (API routes, auth, AI generation endpoints) — abuse/cost risk.
- No CSRF protection — session cookie only, no token check on mutating routes.
- `lib/evaluation/draft-engine.ts` (3.4k lines) and `dynamic-draft-engine.ts` (4.9k
  lines) are largely parallel/duplicated scoring logic that evolved separately — see
  **Rules** below.
- Most structured data (scenario snapshots, answers, evaluation plans, AI outputs) is
  stored as JSON-in-`String` Prisma columns, not typed relations — expect manual
  `JSON.parse`/`JSON.stringify` and no DB-level schema validation on that data.

## Rules

- Confirm with the user before any risky/hard-to-reverse operation (migrations against
  non-disposable data, force-push, deleting scripts, etc.) — see global instructions.
- Any change to scoring/evaluation logic must be applied to **both**
  `lib/evaluation/draft-engine.ts` and `lib/evaluation/dynamic-draft-engine.ts` (and
  check `senior-review-engine.ts` for downstream effects) — they are not unified yet,
  so a fix in one silently doesn't apply to the other.
