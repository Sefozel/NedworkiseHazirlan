# NEDA Evaluation Fixture Triage Notes

This file tracks known regression fixture failures that should remain visible until a production calibration pass addresses them. Do not loosen these expectations just to make the harness green.

## 2026-06-08 Fixture Expansion Triage

### Cleaned up in fixture/test data

- `medium_frontend_junior`: the fixture answer was simplified because it contained stronger-than-medium frontend signals around API/client state, disabled action, and test evidence.
- `medium_fullstack_junior`: phrase assertions were broadened to accept Turkish/English wording variants such as `API cevabı`, `backend kanıt`, `UI success`, and `integration`.

### Known likely calibration failures

#### `strong_frontend_junior`

Likely issue: the evaluator detects strong frontend signals such as server response vs client state, loading/error state, and duplicate click/early submit risk, but still keeps a weak signal that the candidate only suggests a visual button change.

Future fix: frontend strong junior signal conflict resolution and B-boundary calibration.

#### `strong_backend_junior`

Likely issue: technical and overall scores are in the expected strong-junior range, but the segment remains `C` despite idempotency, retry-safe behavior, and unique constraint/transaction evidence.

Future fix: backend strong junior B-boundary calibration.

#### `strong_fullstack_junior`

Likely issue: strong full-stack junior evidence around UI/API/DB flow, persistence confirmation, duplicate submit prevention, and integration/e2e testing is not yet enough to open the B boundary.

Future fix: full-stack strong junior signal recognition and B-boundary calibration.
