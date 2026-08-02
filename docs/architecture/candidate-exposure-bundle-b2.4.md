# B2.4 — First-Class CandidateExposureBundle

## Amaç

`CandidateExposureBundle`, adayın erişebildiği içerik taşıyan yüzeylerin
future semantic judge girdisi için tek, typed, deterministic ve hash'lenebilir
makine temsilidir. Bundle yalnız açıkça
`buildCandidateExposureBundle(source)` çağrıldığında, server-only ve side-effect
üretmeyen bir sınırda hazırlanır.

Bu sınır candidate route'larında otomatik çalışmaz; candidate DTO'ya eklenmez,
browser'a gönderilmez, DB'ye yazılmaz ve generation/package JSON'una
gömülmez. DB, Prisma, network, provider veya AI istemcisi kullanmaz.

Stabil sürüm:

`candidate-exposure-bundle-v1`

## Denetlenmiş candidate yüzeyleri

Üretim route'ları:

- `app/jobs/[jobAnalysisId]/apply/page.tsx`
- `app/apply/scenario/[packageId]/page.tsx`

İki route da server-side `buildCandidateScenarioPackageDto` sonucunu
`DynamicScenarioApplication` bileşenine verir. Profil, handoff ve session
bilgileri ayrı prop/boundary'lerde kalır; candidate scenario DTO'sunun parçası
değildir.

Bundle aşağıdaki üretim primitive'lerini yeniden kullanır:

1. `buildCandidateScenarioPackageDto` — exact browser transport projection.
2. `projectCandidateWorkPack` — candidate-safe artifact/question projection.
3. `ArtifactContractRegistry` — canonical type, availability ve strategy.
4. `buildCandidatePackagePresentationModel` — scenario, instruction, question,
   output ve UI order.
5. `buildCandidateArtifactPresentationModel` — display ve exact preview seçimi.
6. `candidateArtifactDownloadDescriptor` — serializer, filename ve media type.

Bundle kendi candidate field allowlist'ini, visibility tablosunu, renderer
switch'ini, download serializer'ını, filename sanitizer'ını veya historical
`testing` policy'sini oluşturmaz.

## Değişiklik öncesi davranış matrisi

| Yüzey | Kaynak | Adayın erişimi | B2.4 öncesi mekanik davranış |
| --- | --- | --- | --- |
| Transport | `buildCandidateScenarioPackageDto` | Browser DTO | Candidate projection uygulanıyor, hidden/evaluator artifact dışlanıyordu. |
| Scenario ve brief | Candidate DTO + React component | Ekran | DTO alanları ve work-pack candidate brief'i render ediliyordu. |
| Sorular | Work-pack answer/ownership, English ve work-style helpers | Ekran | Answer sections öncelikli, sonra persisted/fallback soru sırası kullanılıyordu. |
| Artifact order | `ScenarioDataPackSection` | Ekran | Core artifact'ler önce, supporting artifact'ler açılır bölümde sonra gösteriliyordu. |
| Preview | React içindeki shape helper'ları + registry | Ekran | Registry capability ve content shape'e göre typed preview; download-first ise suppression. |
| Download | `candidateArtifactDownloadDescriptor` | Dosya indirme | Registry strategy, production serializer ve filename sanitizer kullanılıyordu. |
| Hidden artifact | Candidate projection | Erişilemez | DTO, UI ve download yüzeyinden çıkarılıyordu. |
| `existing_test_case` | Registry + projection | Erişilemez | Candidate availability `forbidden`; evaluator-only tutuluyordu. |
| Historical `testing` | Registry legacy compatibility | Koşullu erişim | Canonical type rewrite edilmeden legacy projection/download davranışı korunuyordu. |
| Candidate profile/session | Ayrı route/session sınırı | Form/auth yüzeyi | Scenario DTO içinde değildi. |

B2.4 öncesi eksik olan katman, bu yüzeyleri tek first-class exposure
sözleşmesinde birleştiren deterministic identity idi.

## Contract

Bundle dört üst alan taşır:

- `version`: stabil bundle sözleşme sürümü.
- `references`: opaque internal hedef eşlemeleri.
- `exposure`: adayın erişebildiği içerik taşıyan yüzeyler.
- `candidateExposureContentHash`: yalnız `version + exposure` canonical
  JSON'ından SHA-256.

### References ve exposure ayrımı

`references` package/revision referansını, artifact/question eşlemesini ve
güvenle mevcut generation contract hash referanslarını taşır. Bunlar future
judge raporunun hedef gösterebilmesi içindir ve candidate-visible içerik kabul
edilmez.

`references` içinde artifact title/content, rubric, expected finding,
evaluator evidence, source facts, candidate PII veya session/signed token
bulunmaz. Reference değişikliği exposure aynı kaldığı sürece content hash'i
değiştirmez.

`exposure` şunları ayrı ve machine-readable olarak taşır:

- scenario;
- instructions;
- answer/ownership/English/work-style questions ve sıraları;
- candidate output/deliverable açıklamaları;
- artifact transport/display/preview/download temsilleri;
- content-bearing Candidate DTO transport;
- shared presentation model;
- artifact sırasındaki download temsilleri.

Candidate DTO'daki `scenarioPackageId` opaque internal reference olarak
`references.packageReference` tarafına alınır. Diğer content-bearing DTO
alanları exact production DTO builder sonucundan korunur. Candidate DTO'nun
üretim shape'i değiştirilmez.

## Shared presentation modeli

React HTML bundle'a serialize edilmez. İki nötr pure helper kullanılır:

- `candidate-package-presentation-model.ts`
- `candidate-artifact-presentation-model.ts`

React candidate component ve bundle aynı artifact helper'ını kullanır. Helper
display title, description, type label, metadata, typed preview data,
semantic preview label listesi, suppression reason ve production download
descriptor'ını üretir.

UI sırası candidate davranışıyla aynıdır: core artifact'ler mevcut sıralarında,
ardından supporting artifact'ler mevcut sıralarında. Answer, ownership,
English ve work-style soru sıraları da aday formundaki production seçimiyle
aynı helper'dan gelir.

Bundle explicit build sırasında download payload'larını hazırlar. Candidate
sayfa açılışında ise paket sunum helper'ı `includeArtifacts: false` ile
çalışır; artifact descriptor ancak ilgili card render edildiğinde üretilir.
Böylece bundle, normal candidate runtime'ına eager serialization yükü eklemez.

## Artifact ve download exposure

Her candidate-visible artifact için tek exposure item vardır:

- opaque `artifactId` + canonical registry type;
- UI presentation order;
- exact artifact DTO transport;
- display model;
- preview state/data/semantic labels;
- download representation.

Download temsilinde availability, reason, registry strategy, sanitized
filename, media type, format label, UTF-8 encoding, exact payload, byte length
ve payload SHA-256 bulunur. Payload, filename ve media type üretim
`candidateArtifactDownloadDescriptor` sonucundan gelir.

Download-first artifact'lerde preview:

- `state: "suppressed"`
- `reason: "download_first"`

olur. Downloadable olmayan artifact için explicit
`availability: "unavailable"` ve `reason: "artifact_not_downloadable"`
üretilir. Downloadable işaretli artifact için production serializer payload
üretemezse bundle sessizce omit etmez; fail-closed error üretir.

## Hash ve canonical JSON

Hash girdisi yalnız:

```text
{
  version,
  exposure
}
```

şeklindedir. Object key'leri lexical sıralanır, array sırası korunur, `null`
açık kalır, non-finite number ve JSON-safe olmayan değerler reddedilir.
Optional object alanlarındaki `undefined`, JSON boundary'sinde deterministic
alan yokluğu olarak normalize edilir; array içindeki `undefined` reddedilir.
Self hash girdiye girmez.

Hash; visible title/description/metadata, soru ve artifact order, transport,
presentation, preview suppression reason, download filename/media type/exact
payload ve bundle version değiştiğinde değişir.

Hash; opaque references, timestamps, request/session/signed token, candidate
PII, evaluator-only content, hidden artifact content, rubric ve expected
finding değiştiğinde exposure değişmiyorsa değişmez.

## Runtime validation ve immutability

`candidateExposureBundleSchema` Zod runtime validation uygular. En az:

- version ve hash formatı;
- JSON-safe payload;
- canonical known artifact type;
- unique artifact/question reference;
- unique non-negative artifact/question order;
- evaluator-only `existing_test_case` yasağı;
- download filename/media type alanlarının availability ile tutarlılığı;
- exact UTF-8 byte length;
- payload SHA-256;
- bundle content hash;
- strict top-level contract

doğrulanır.

Başarılı çıktı schema parse ile detached edilir ve recursive `Object.freeze`
uygulanır. Input DTO/source ve production download descriptor'ı mutate edilmez.

## Fail-closed durumları

Typed `CandidateExposureBundleError` aşağıdaki eksik/çelişkili durumlarda
üretilir:

- actual Candidate DTO projection başarısız;
- unknown veya non-canonical artifact type;
- candidate transport'a `existing_test_case`/forbidden artifact ulaşması;
- candidate-visible artifact için shared presentation bulunmaması;
- downloadable artifact için production serializer payload bulunmaması;
- duplicate artifact/question reference veya order;
- JSON-safe olmayan değer;
- runtime schema, byte length, payload hash veya bundle hash tutarsızlığı.

Bu fail-closed davranış candidate page runtime'ına zorunlu bağlanmaz; yalnız
explicit internal bundle build çağrısını durdurur.

## Historical compatibility

`testing`, registry'deki `legacy_read_only` generation eligibility ve mevcut
candidate projection/download davranışıyla kalır. Bundle canonical type'ı
`testing` olarak temsil eder; `repro_observation` veya `existing_test_case`
olarak yeniden etiketlemez. Package rewrite, planner, generation version,
prompt, snapshot, repair veya semantic risk kararı yapmaz.

`existing_test_case` ise evaluator-only olduğu için transport, presentation,
download, artifact/reference count ve dolaylı title/filename yüzeylerinin
hiçbirine girmez.

## Kapsam dışı

- Judge execution identity veya semantic risk kararı
- Candidate question planı değişikliği
- Generation planner/compiler/prompt/schema değişikliği
- Generation contract snapshot/version bump
- Public endpoint
- Candidate API shape değişikliği
- DB schema/migration/write
- Network/provider çağrısı
- Bundle persistence

Static navigation, genel form chrome ve içerik anlamı taşımayan buton metinleri
bundle'a dahil değildir. Artifact anlamını etkileyen preview label'ları shared
presentation modelinde bulunur.

## Test kanıtı

Hedefli komut:

```bash
npm run test:candidate-exposure-bundle
```

Suite standard multi-artifact, API, download-first data, inline document,
state cards, typed repro, hidden/existing-test exclusion, historical testing,
DTO/presentation/download parity, scenario/question/deliverable, order,
19 hash invariant'ı, sentinel absence, fail-closed, immutability, runtime schema,
PII/session absence, stable known hash ve candidate API shape invariance
senaryolarını doğrudan serialized bundle üzerinde doğrular.
