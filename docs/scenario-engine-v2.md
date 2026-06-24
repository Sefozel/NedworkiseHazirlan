# Scenario Engine v2 Foundation

Scenario Engine v2 selects scenario templates from role family, seniority, sector and Skill Atlas context. The goal is not to make a hiring decision, but to create the right evidence surface for decision makers.

## Selection Inputs

- `roleFamily`: Backend, Frontend, Fullstack
- `seniority`: Junior, Mid, Senior
- `sector`: SaaS, E-commerce, Telecom, Gaming, Fintech, Logistics
- Skill Atlas signals: tested skills, supporting skills and critical measured areas
- Scenario preference tags when provided by the company

## Seniority Rules

Junior scenarios stay small and concrete: one endpoint, one component, one form, or one visible debugging path. They measure basic problem understanding, first checks and simple test awareness.

Mid scenarios cover system boundaries: API/data flow/state/test relationships, edge cases and limited trade-off reasoning. They expect a few contextual technical signals and a coherent solution path.

Senior scenarios do not ask candidates to solve a junior task. Senior candidates review a junior/mid solution or reason through a production decision as a technical leader. The main signals are problem framing, technical diagnosis, architecture/trade-off reasoning, production readiness, feedback quality, team standards and communication clarity.

## Role Family Patterns

Backend templates focus on API/service state/database consistency, webhook/event flow, idempotency/retry/failure handling, data model/API contract, migration and production reliability.

Frontend templates focus on UI state, async data flow, stale response/cache/freshness, loading/error/empty state, validation, user journey, rendering boundaries and API contract effects.

Fullstack templates focus on UI/API/DB consistency, contract mismatch, payment/order/subscription status mismatch, authorization/tenancy, deployment/migration compatibility and cross-layer debugging.

## Sector Context

Sector is not only a label. It changes the problem context:

- Telecom: subscription/package changes, CRM/mobile/billing consistency, service state and customer operations.
- Gaming: live player metrics, dashboard freshness, cache/stale response and near-real-time UX.
- E-commerce: payment, order, stock, refund, admin/customer state consistency.
- Fintech: transaction state, provider callbacks, audit trail and compliance-sensitive consistency.
- SaaS: tenant/workspace/permission, billing plan, feature flag and usage limits.
- Logistics: shipment status, route/ETA update, carrier integration and delayed tracking state.

## Supporting Skills

Supporting skills remain profile context. They help the report explain background signals, but they must not directly boost scenario scoring. The evaluated evidence comes from tested skills, measured Skill Atlas areas and the candidate’s scenario answers.

## Adding A Template

Add templates in `lib/scenario-template-registry.ts`. Each template should include:

- `templateId` and `version`
- role family, seniority and supported sectors
- `scenarioMode`, `scenarioType`, difficulty and estimated duration
- company/problem context, candidate task and reported problems
- answer fields and follow-up questions
- tested/supporting skills and measured areas
- strong/weak answer signals
- `rubricProfile`, `evaluationConfigVersion` and `selectionTags`

Use `contentKey` only when the template should reuse an existing variant-content renderer.

## Fallback Rules

The selector first preserves role family and seniority. Sector can fall back to a generic template. Seniority fallback is intentionally strict: senior candidates must stay in `SENIOR_REVIEW_SIMULATION` and must not fall back to junior/mid implementation tasks.

## Test Expectations

Regression checks should cover:

- Backend + Telecom + Senior produces Senior Review Simulation.
- Backend + Telecom + Mid produces direct debugging/problem solving.
- Frontend + Gaming + Mid preserves stale response/cache/state context.
- Fullstack + E-commerce + Mid uses UI/API/DB status consistency.
- Unknown-sector Senior still produces senior review/decision simulation.
- Short Answer Calibration regressions remain unchanged.
