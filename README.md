# Neda Pilot MVP

Local SQLite-backed pilot for the Product Frontend Developer application flow,
admin evaluation workflow, and company shortlist dashboard.

## Local setup

```bash
npm install
npm run prisma:sync
npx prisma db seed
npm run dev
```

The local database uses SQLite:

```bash
DATABASE_URL="file:./dev.db"
```

If Prisma schema changes locally, run:

```bash
npm run prisma:sync
```

This applies pending local migrations and regenerates Prisma Client before
starting the app. You can also start development with:

```bash
npm run dev:safe
```

If you see an error such as `column does not exist`, run:

```bash
npx prisma migrate dev
npx prisma generate
```

If local data is disposable and the database needs a clean reset:

```bash
npx prisma migrate reset
```

Migration files should be committed. The local SQLite database
`prisma/dev.db` should not be committed.

Routes to verify:

- `/`
- `/apply/product-frontend-developer`
- `/apply/complete`
- `/admin`
- `/company`
- `/company/demo`

Candidate submissions are stored as `CandidateApplication` records. Admin
evaluations can be created or updated from `/admin`, and evaluated candidates
appear in the company shortlist.
