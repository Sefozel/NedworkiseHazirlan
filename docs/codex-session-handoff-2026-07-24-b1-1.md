# Codex Oturum Devri — 2026-07-24 — B1.1 Sonrası

Bu dosya yeni ve bağımsız bir Codex sohbetinin mevcut çalışma durumunu kayıpsız
devralabilmesi için oluşturuldu. Kaynak kod, migration, test, veritabanı ve
config dosyaları bu devir işlemi sırasında değiştirilmedi.

## Yeni sohbetin ilk mesajı

Yeni sohbette aşağıdaki talimat kullanılabilir:

> Önce `AGENTS.md`, `ORTAK-REHBER.md` ve
> `neda/docs/codex-session-handoff-2026-07-24-b1-1.md` dosyalarını eksiksiz oku.
> Çalışma ağacı başlangıçtan beri çok kirli; hiçbir şeyi resetleme, clean etme,
> revert etme veya sahiplenme. İki ayrı Git kökü olduğunu unutma. B1.1 bağımsız
> salt-okunur denetimi GO ile tamamlandı. Sıradaki önerilen iş merge-gate
> validation; geniş testleri ancak benim açık talimatımla çalıştır.

## Workspace ve sahiplik sınırları

Repository:

`/Users/sefaozel/Desktop/ortak depo/nedwork-platform`

İki ayrı Git kökü vardır:

1. Dış kök: `/Users/sefaozel/Desktop/ortak depo/nedwork-platform`
2. İç kök: `/Users/sefaozel/Desktop/ortak depo/nedwork-platform/neda`

Geçerli ortak çalışma kuralı:

- Kullanıcının çalışma alanı `neda/`.
- Ortağın çalışma alanı `nedwork/`.
- `nedwork/` açık kullanıcı talimatı olmadan değiştirilmemeli.
- Mevcut dirty worktree korunmalı.
- `git reset`, `git clean`, geniş revert ve kullanıcı değişikliklerini silen
  işlemler yapılmamalı.
- İşe başlamadan önce `AGENTS.md`, `ORTAK-REHBER.md` ve konuya ilişkin Markdown
  dosyaları okunmalı.
- Commit veya push bu devir sırasında yapılmadı.

İlgili mimari/ürün belgeleri:

- `neda/docs/work-pack-architecture-audit-handoff.md`
- `neda/docs/neda-nedwork-bridge.md`
- `neda/docs/neda-regression-checkpoint.md`
- `neda/docs/urun-yonu-notlari.md`
- `ORTAK-REHBER.md`

## Güncel servis durumu

2026-07-24 tarihinde devir dosyası hazırlanırken gözlenen listener’lar:

| Port | PID | CWD / servis | HTTP gözlemi |
|---:|---:|---|---|
| 3000 | 8734 | `nedwork/apps/api` | `/` ve `/api/health` `404`; process dinliyor |
| 3001 | 18320 | `nedwork/apps/site` | `/` `200` |
| 3002 | 8815 | `neda` | `/` `500`; `/company/job-analysis` `307` |
| 3003 | 18686 | `nedwork/apps/admin` | `/` `200` |

PID değerleri geçicidir. Her kill/restart öncesi `lsof` ile yeniden
doğrulanmalıdır.

Neda process’i ayakta fakat kök URL’nin `500` dönmesi çözülmüş kabul
edilmemelidir. Bu B1.1 denetiminin parçası değildi. Yeni sohbet runtime
stabilizasyonuyla ilgilenecekse önce server log’u ve root route hatası
incelenmelidir.

Kayıtlı geliştirme scriptleri:

- Neda: `npm run dev`, `npm run dev:full`, `npm run dev:safe`
- Nedwork API: `npm run dev:api`
- Nedwork site: `npm run dev:site`
- Nedwork admin: `npm run dev:admin`

## Son bağımsız denetim

Görev:

`INDEPENDENT READ-ONLY B1.1 POST-FIX AUDIT`

Sonuç:

- `B1.1 TECHNICAL ACCEPTANCE: GO`
- `READY FOR MERGE-GATE VALIDATION: YES`
- P0: yok
- P1: yok
- P2: yok
- P3: yok
- Acceptance matrix: 16/16 PASS

Denetim salt okunur yürütüldü. Repository dosyası oluşturulmadı,
değiştirilmedi veya silinmedi; yalnız `/tmp` disposable SQLite veritabanları
kullanıldı ve testler sonunda temizlendi.

## B1.1 kapsamında doğrulanan teknik davranışlar

### Ownership ve publication

- Authoritative assertion:
  `lib/scenario-packages-db.ts::assertScenarioPackagePublicationGenerationLineage`
- Snapshot `jobAnalysisId`, `companyProfileId`, `selectedScenarioId` değerleri
  durable package/job/staging sahipliğiyle mekanik olarak karşılaştırılıyor.
- `generationContractSemanticHash`, `generationContractSnapshotHash`,
  `generationExecutionIdentityHash`, `workPackAttemptId`, committed staging,
  `caseId`, `caseHash` ve `packHash` tam eşleşiyor.
- Committed staging `preparedPackageJson` parse edilip snapshot/execution ve
  final package alanlarıyla yeniden karşılaştırılıyor.
- Public/evaluator package alanları
  `assertScenarioPackagePreparedPublicationFields` içinde doğrulanıyor.
- Already-PUBLISHED erken dönüşünden önce lineage assertion çalışıyor.
- Public detail/apply/package ve scenario application yolları fail-closed.
- Lifecycle testi iki şirket, iki iş ve iki selected scenario ile coordinated
  rebind, prepared payload swap, scenario mismatch ve owner-column/JSON
  disagreement vakalarını çalıştırıyor.

### Database immutability

- `GenerationContractSnapshotRecord` first-class owner alanları:
  `jobAnalysisId`, `companyProfileId`, `selectedScenarioId`.
- B1.1 migration:
  `prisma/migrations/20260724120000_generation_contract_integrity_remediation/migration.sql`
- Snapshot UPDATE trigger seviyesinde reddediliyor.
- Package generated content, committed staging payload ve flight lineage
  rebind trigger seviyesinde reddediliyor.
- Snapshot FK’ları `ON DELETE RESTRICT ON UPDATE RESTRICT`.
- Repository persistence create-only:
  `lib/generation-contract-snapshot-db.ts::persistImmutableGenerationContractSnapshot`
- Duplicate hash reuse canonical byte, owner ve identity eşleşmesi olmadan
  kabul edilmiyor.
- Production snapshot update/upsert/delete/rebind helper’ı bulunmadı.

### Legacy cutover ve old writer

- Yeni package/staging/flight varsayılanı `SNAPSHOT_BOUND`.
- Pre-cutover all-null kayıtlar `LEGACY_PRE_SNAPSHOT` olarak açıkça taşınıyor.
- Post-cutover all-null ve partial lineage fail-closed.
- Explicit legacy insert ve legacy generated-content/publication update
  trigger’larla reddediliyor.
- Historical legacy kayıtlar internal okunabilir fakat public/candidate trusted
  snapshot content olarak sunulmuyor.
- `prisma/seed.cjs` publishable `ScenarioPackage` oluşturmuyor.
- Production-reachable package create yolu complete snapshot lineage yazıyor.

### Schema ownership

- Runtime `AiDebugEvent.workPackAttemptId` için `ALTER TABLE` veya
  `CREATE TABLE` çalıştırmıyor.
- Runtime yalnız `assertAiDebugEventStorageSchemaReady` ile readiness
  doğruluyor.
- Unmigrated schema typed `AI_DEBUG_DATABASE_MIGRATION_REQUIRED` hatası veriyor.
- Prisma migration şemanın tek sahibi.

### Execution identity

- `STORY_FIRST_SCENARIO_CONTRACT_VERSION` execution identity config/hash’e
  dahil.
- Snapshot/semantic hash’ten bağımsız olarak execution identity, staging key ve
  flight key’i değiştiriyor.
- Recovered context version uyuşmazlığı fail-closed.
- Aynı generation yolunda kimliğe eklenmemiş başka bariz aktif version sabiti
  bulunmadı.

### Repair

- `assertNoGenerationContractMutationPayload` path/envelope-aware.
- Generic recursive field-name blacklist authoritative değil.
- Meşru artifact content içinde şu alanlar production parse/merge yolundan
  geçiyor:
  - `generationContractVersion`
  - `contractIdentity`
  - `sourceIdentities`
  - `conflicts`
- Snapshot identity, source fact, policy/version ve conflict owner replacement
  typed `GENERATION_CONTRACT_SNAPSHOT_MUTATION_ATTEMPTED` ile reddediliyor.
- Constrained patch, issued olmayan target/path için
  `REPAIR_PATCH_REFERENCE_NOT_ALLOWED` ailesinde fail-closed.

### Attempt ve diagnostics

- Joined follower için leader flight `workPackAttemptId` authoritative.
- Failed follower leader attempt ID’sini typed error içinde alıyor.
- Provider, repair, flight failure, route failure ve final diagnostics aynı
  attempt kimliğinde birleşiyor.
- Exact attempt sorgusu link filtreleriyle başka attempt’i OR-add edemiyor.
- Admin API exact `workPackAttemptId` kabul ediyor.
- Company view önce son attempt’i seçip exact-attempt re-query yapıyor.
- Sanitizer attempt ve contract hash metadata’sını koruyor.

### Concurrency

- Persistence testi aynı `/tmp` SQLite DB’sine bağlı iki ayrı Prisma client,
  WAL, busy timeout, gerçek barrier ve concurrent `Promise.all` kullanıyor.
- Same hash/same payload: bir create, bir verified reuse, tek durable row.
- Same hash/different payload: tek payload kalıyor; mismatch typed integrity
  error ile fail-closed.

## Çalıştırılan testler

Hepsi `neda/` dizininden çalıştırıldı:

| Komut | Sonuç | Not |
|---|---|---|
| `npm run test:generation-contract-snapshot` | PASS | Pure identity test |
| `npm run test:generation-contract-snapshot-persistence` | PASS | `/tmp`, iki Prisma client |
| `npm run test:generation-contract-snapshot-migration` | PASS | 3 reported test case |
| `npm run test:scenario-work-pack-repair` | PASS | `/tmp`, injected provider |
| `npm run test:job-draft-publication-lifecycle` | PASS | 11 reported test case |
| `npm run test:published-job-presentation` | PASS | DB yok |
| `npm run test:failed-follower-diagnostics` | PASS | İki named failure case |
| `npm run test:ai-debug-payloads` | PASS | `/tmp` |
| `npm run test:ai-debug-events-route` | PASS | İlk sandbox denemesi `EPERM`; loopback izniyle geçti |
| `npm run test:scenario-package-staging` | PASS | `/tmp` |
| `npm run test:scenario-package-generation-flight` | PASS | Full flight suite |
| `npm run typecheck` | PASS | `tsc --noEmit` |
| `npx --no-install prisma validate --schema prisma/schema.prisma` | PASS | Schema valid |
| `git diff --check` | PASS | Her iki Git kökü |

Beklenen test logları:

- `[WORK_PACK_CACHE_DISABLED]`
- `[AI_DEBUG_EVENT_FETCH_EMPTY]`
- `[SCENARIO_PACKAGE_GENERATION_FLIGHT_DEBUG_EVENT_FAILED]`

Alias deduplication:

- `test:generation-contract-snapshot-concurrency` persistence testiyle aynı
  dosya; tekrar çalıştırılmadı.
- `test:seed-old-writer-cutover` migration testiyle aynı dosya; tekrar
  çalıştırılmadı.
- `test:publication-generation-lineage-security` lifecycle testiyle aynı dosya;
  tekrar çalıştırılmadı.
- Ayrı story-first test dosyası yok.
- `test:failed-follower-diagnostics` aynı flight dosyasındaki zorunlu iki-case
  focus branch olduğu için full suite’ten ayrıca çalıştırıldı.

## Acceptance matrix

1. Snapshot owner/job/company/scenario binding: PASS
2. Committed prepared payload binding: PASS
3. Coordinated cross-tenant/job/scenario rebind rejection: PASS
4. DB-level snapshot immutability: PASS
5. Explicit legacy cutover: PASS
6. Post-cutover all-null/partial rejection: PASS
7. Old-writer CREATE/UPDATE ve seed bypass closure: PASS
8. Runtime DDL removal: PASS
9. Story-first execution/staging/flight identity: PASS
10. Legitimate identity-like domain fields repairability: PASS
11. Snapshot-envelope mutation rejection: PASS
12. Leader/follower authoritative attempt: PASS
13. Exact-attempt isolation: PASS
14. Two-client concurrency: PASS
15. Registered publication/lifecycle assertions: PASS
16. Worktree safety: PASS

## Git/worktree checkpoint

Bu bölümdeki 32/10 ve 104/137 sayıları B1.1 auditinin bitiş anını gösterir.
Bu devir belgesinin oluşturulmasıyla her iki görünümde bir yeni untracked dosya
eklenmiştir:

`neda/docs/codex-session-handoff-2026-07-24-b1-1.md`

Belge oluşturulduktan sonraki güncel sayılar:

- Dış kök: 32 modified, 11 untracked, staged 0
- İç `neda` kökü: 104 modified, 138 untracked, staged 0

### Dış Git kökü

- HEAD: `c9989722933f1b8c518a18ae4800ba6505d4486b`
- Branch: `main`
- Denetim başlangıcı/finali: 32 modified, 10 untracked
- Staged: 0
- Tracked diff SHA-256:
  `4c6b6e6a1a57bdd67ccbfd5baa27a32eb37940b022a82f58faa13d83eb65722a`

### İç `neda` Git kökü

- HEAD: `b5523eea52ca22919570aa04a39d0ae7f6985ae0`
- Branch: `main`
- Denetim başlangıcı/finali: 104 modified, 137 untracked
- Staged: 0
- Tracked diff SHA-256:
  `a2e6eaead8333e89cf0ab1a0d309d94010cf06c7a2fa637348879cb83c1386e6`

### Hassas dosyalar

- `neda/prisma/dev.db`
  - Boyut: `291045376`
  - SHA-256:
    `47966dfbddcdf25e7a851faf95070614a1528e9e9b1cffcc92c0a48080926a0e`
- `nedwork/package-lock.json`
  - Boyut: `4462744`
  - SHA-256:
    `8479f3eb978cc82e97dc3275d827ec47e9dccf8dbec99998045e60cbc71b61af`

Bu iki dosya B1.1 denetimi boyunca byte-identical kaldı.

### Untracked B1/B1.1 parmak izleri

- `lib/generation-contract-snapshot-db.ts`
  `69584bd48750c33222d1d4d4ae9b038a08dee41e3da8c06712fa8aa6cef3be7a`
- `lib/generation-contract-snapshot.ts`
  `1ac4149b0034f016d59fc8d7fd3255241170d22a2c1e0e0b7ef135979450fa44`
- `prisma/migrations/20260723143000_add_generation_contract_snapshot/migration.sql`
  `a1861f63bfdae13bce8d3298e092c534a7b454bc74735621f679dbefb6185e45`
- `prisma/migrations/20260724120000_generation_contract_integrity_remediation/migration.sql`
  `1b90c50473b00e65b6cbb3ad4952e3307ba20289dcb1a86b08ecb06fc24b9fa6`
- `scripts/ai-debug-events-route.test.ts`
  `029ba38b7738460c6aaf8f68af311e8260e87865a3f2e9c03f3b94b20bc9a94c`
- `scripts/ai-debug-schema-probe.ts`
  `175ae2497548c2aab9dcfda885ef5019833102be5e513314d0bd036451bf52fa`
- `scripts/generation-contract-snapshot-migration.test.ts`
  `547cede8314d16dfc8990aaab45f068d0246e422055553ccc690d28a532bc825`
- `scripts/generation-contract-snapshot-persistence.test.ts`
  `4eb9d5dc7563b4d6acb110c12faac3364d41bd1fef4ce5f2a8e282d750551c81`
- `scripts/generation-contract-snapshot.test.ts`
  `392f454590e6394a1c45e905ff3e5c56ae4c050f80af808bcfdf37953107bc30`
- `scripts/run-disposable-db-test.ts`
  `c3b99d0b0d9ebcff55476aa00a44f0d27c5b4d54a01f3d9e9d6e4a40f92676e8`

## Bilerek çalıştırılmayan merge-gate kontrolleri

- `npm run build`
- P21/P22/P23 suite’leri
- Work-pack stabilization
- Candidate artifact policy/content suite’leri
- Logical evidence suite’leri
- Evaluation/scoring suite’leri
- Broad full regression komutları

Bu kontroller B1.1 auditinde maliyet disiplini gereği ertelendi; teknik blocker
olduğu için değil.

## Kapsam dışında ve deferred kalan ürün/mimari konular

- Snapshot retention ve tenant erasure
- Neda → Nedwork bridge retry/outbox/reconciliation
- Mutable `JobAnalysis` ile immutable package field-authority politikası
- AI planner
- AI material judges
- Semantic validator redesign
- Golden-set promotion
- Scoring
- Revision/regeneration architecture
- Full evaluator-pack hash
- Broad blueprint renaming

Bridge teslimat ve performans konusu B1.1 kabulünün parçası değildir.
`neda/docs/neda-nedwork-bridge.md` ayrıca okunmalıdır.

## Yeni sohbet için önerilen sıra

1. `AGENTS.md`, `ORTAK-REHBER.md` ve bu dosyayı eksiksiz oku.
2. İki Git kökünde HEAD, branch, status, staged count ve diff hash’lerini yeniden
   kaydet.
3. `neda/prisma/dev.db` ve `nedwork/package-lock.json` hash’lerini karşılaştır.
4. Kullanıcının hedefi merge-gate ise önce kaynak state’i dondur; yalnız
   ertelenen merge-gate testlerini çalıştır.
5. Kullanıcının hedefi runtime ise önce Neda `:3002/` kök `500` hatasını server
   loglarından teşhis et.
6. Kullanıcı açıkça istemeden commit, push, reset, clean veya `nedwork/`
   değişikliği yapma.

Önerilen teknik sonraki adım:

`Accept B1.1 and run merge-gate validation`
