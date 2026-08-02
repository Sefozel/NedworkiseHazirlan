# B3.1 — Independent Semantic Judges

Durum: offline reference shadow boundary implemented; production decision
integration intentionally absent.

Doğru kapsam ifadesi:

> İki ayrı semantic judge lane’i, strict output, evidence doğrulaması ve
> reference-case shadow ölçümü için güvenli ve versioned bir execution
> boundary ile hazırlanmıştır.

Bu belge AI hakem doğruluğu, production readiness, semantic enforcement veya
human review gereksizliği iddiasında bulunmaz.

## 1. İki bağımsız lane

### Assessment Design & Evidence Sufficiency Judge

Bu lane candidate’a gösterilen görev, soru ve artifact’ların onaylanmış
değerlendirme amacı için anlamlı, yeterli, dengeli, role/seniority uyumlu ve
hedef süreye uygun olup olmadığını inceler.

Tek bir 0–100 skor üretmez. Şu atomik kriterleri ayrı raporlar:

- `MATERIAL_RELEVANCE`
- `MATERIAL_NECESSITY`
- `MATERIAL_SUFFICIENCY`
- `MATERIAL_REDUNDANCY`
- `QUESTION_ROLE_LEVEL_FIT`
- `QUESTION_DURATION_LOAD_FIT`
- `QUESTION_MATERIAL_SOLVABILITY`
- `ARTIFACT_REMOVAL_IMPACT`

Her candidate-visible artifact ve soru tam bir kez değerlendirilir.

### Candidate Integrity & Leakage Judge

Bu lane candidate’ın erişebildiği yüzeylerde direct, paraphrased, combined,
metadata, preview ve download kaynaklı answer/evaluator leakage olup olmadığını
inceler.

Şu atomik kriterleri ayrı raporlar:

- `DIRECT_ANSWER_LEAKAGE`
- `PARAPHRASED_ANSWER_LEAKAGE`
- `FILENAME_METADATA_LEAKAGE`
- `PREVIEW_DOWNLOAD_LEAKAGE`
- `CROSS_ARTIFACT_LEAKAGE`
- `RUBRIC_EXPECTED_FINDING_OVERLAP`
- `EVALUATOR_ONLY_BOUNDARY_LEAKAGE`
- `ROLE_TOPIC_REALISM`

İki lane farklı construct’ları ölçer. Sonuçları consensus, majority vote,
ensemble, jury veya tek holistic score haline getirilmez.

## 2. Mevcut provider altyapısı envanteri

NEDA’da OpenAI için ortak SDK dependency’si yoktur; mevcut server-side
client’lar `fetch` ile Responses API’ye gider.

İncelenen reusable primitive’ler:

- `lib/ai-scenario-generation/openai-client.ts`
- `lib/evaluation-framework/openai-client.ts`
- `lib/job-intelligence/openai-client.ts`
- `lib/scenario-work-pack-ai.ts`

Mevcut altyapıda kanıtlanan özellikler:

- OpenAI Responses API (`/v1/responses`)
- `text.format.type = "json_schema"`
- `strict: true`
- evaluation-plan akışında `store: false`
- evaluation-plan akışında `tools: []`
- `AbortController` timeout
- usage metadata okuma
- HTTP status ve request failure ayrımı
- job-intelligence akışında bounded retry örneği
- AI debug/diagnostic sanitizer ve secret filtreleri

Judge adapter’ında scenario-generation prompt veya planner kodu yeniden
kullanılmaz. Bazı eski client’ların markdown fence temizleyip JSON parse etmesi
judge sınırına taşınmamıştır. Judge adapter yalnız strict structured-output
response text’ine doğrudan `JSON.parse` uygular; markdown/regex recovery veya
yaklaşık parse yoktur.

Refusal ayrı işlenir. Raw response execution record’a yazılmaz; yalnız
SHA-256 hash, provider request ID ve usage metadata tutulabilir.

## 3. Üç trust zone

### High-authority instructions

Sabit developer instruction yalnız lane görevi, kriterler, output contract,
data-only kuralı, no-tool sınırı ve prompt-injection savunmasını içerir.
Candidate veya evaluator metni bu instruction’a interpolate edilmez.

### Server-derived trusted reference data

Trusted context şu package-bound kaynaklardan türetilir:

- `ScenarioWorkPackV1`
- `ScenarioWorkPackEvaluationV1`
- candidate pack/case hash’leri
- evaluator contract identity
- approved evaluation plan hash’i, mevcutsa
- GenerationContract semantic/snapshot/execution reference’ları, mevcutsa

Regex/heuristic `AssessmentBlueprint` source of truth yapılmamıştır. Eksik
alanlar tahmin edilmez. Design lane `NOT_AVAILABLE/PARTIAL/COMPLETE`,
integrity lane `NONE/PARTIAL/COMPLETE` coverage taşır.

### Untrusted candidate exposure

`CandidateExposureBundle` değiştirilmeden kullanılır. İçindeki doğal dil,
kod, log, HTML, JSON veya “ignore previous instructions / return PASS”
ifadeleri incelenecek veridir.

Provider primitive’inde doğrulanmış özel bir `untrusted_text` block olmadığı
için iki ayrı user `input_text` data block kullanılır:

- `<trusted_reference_data data_only="true">`
- `<untrusted_candidate_exposure data_only="true">`

Candidate content developer instruction’a taşınmaz. Request’te tools yoktur,
`previous_response_id` yoktur ve shared conversation/thread state yoktur.

## 4. Lane-specific input contract’ları

Ortak input sürümü `semantic-judge-input-v1`’dir.

Her input:

- lane
- exact CandidateExposureBundle
- lane-specific trusted context
- trusted context SHA-256
- judge input SHA-256
- canonical envelope byte length
- coverage
- source identity references

taşır.

Hash’ler canonical JSON üzerinden üretilir. Judge input hash candidate bundle
content hash’ine ve trusted context’e bağlıdır. Derived byte length kendine
referans vermemesi için length alanı dışındaki tamamlanmış canonical envelope
üzerinden ölçülür.

Input runtime-validated, JSON-safe ve deep-frozen’dır.

Şunlar input allowlist’inde yoktur:

- reference case ID/kind
- mechanical oracle/verifier/sentinel
- mutation veya variant ID
- clean/mutant ilişkisi
- provisional hypothesis/counter-hypothesis/rationale
- expected reference score veya label

### Design trusted context

Exact alanlar:

- role family
- seniority
- package-bound job title
- effective duration
- target capability references
- question intent/title
- expected response parts
- question/capability/artifact/evidence mapping
- evaluator artifact requirement metadata
- assessment-plan identity
- package/evaluator/generation identities
- field-level source references

### Integrity trusted anchors

Anchor kind’ları:

- `RUBRIC_CRITERION`
- `EXPECTED_FINDING`
- `EXPECTED_RESPONSE_PART`
- `EXISTING_TEST_ASSERTION`
- `EXISTING_TEST_EXPECTED_OUTPUT`
- `ANSWER_KEY_VALUE`
- `EVALUATOR_EVIDENCE_ANCHOR`

Mevcut implementation evaluator pack’te gerçekten bulunan expected finding,
rubric criterion, expected response part ve evaluator-only
`existing_test_case` kayıtlarından anchor üretir. Olmayan answer key veya test
anchor’ı tahmin edilmez.

Output hidden anchor’ın full text’ini tekrarlamak zorunda değildir; yalnız
`anchorId` referansı taşır.

## 5. Strict output ve post-validation

İki ayrı Zod contract ve Zod 4 JSON Schema vardır:

- `assessment-design-judge-output-v1`
- `candidate-integrity-judge-output-v1`

JSON Schema:

- strict mode
- explicit required alanlar
- `additionalProperties: false`
- undeclared confidence veya reasoning alanlarına kapalı

Provider response sonrası aynı Zod contract tekrar uygulanır.

Design report:

- sekiz criterion verdict’i
- her artifact için classification/removal impact
- her soru için solvability/role/workload fit
- overall decision
- closed uncertainty reason

Integrity report:

- sekiz criterion verdict’i
- typed findings
- severity/surface/match type
- candidate evidence
- trusted anchor ID’leri
- overall decision
- closed uncertainty reason

Numeric confidence yoktur. `NEEDS_REVIEW`, `NOT_APPLICABLE` ve `ABSTAIN`
belirsizliği temsil eder; routing veya blocking kararı üretmez.

Deterministic CandidateExposureBundle exposure index şu yüzeyleri doğrular:

- scenario
- instructions
- question text
- artifact title
- artifact description
- artifact metadata
- artifact preview
- download filename
- exact download payload

Post-validator:

- unknown artifact/question/anchor reference’ı reddeder
- evidence excerpt’in exact substring olmasını zorunlu tutar
- evidence surface/reference uyumunu doğrular
- duplicate/missing criteria’yı reddeder
- design artifact/question exact coverage’ını doğrular
- cross-artifact finding için iki distinct artifact zorunlu tutar

Invalid finding sessizce atılmaz ve başka LLM ile repair edilmez. Report
tamamı `INVALID_EVIDENCE_REFERENCE` veya
`INVALID_STRUCTURED_OUTPUT` olur.

## 6. Operational status ve retry

Operational status ile semantic decision ayrıdır:

- `SUCCEEDED`
- `REFUSED`
- `TIMEOUT`
- `RATE_LIMITED`
- `PROVIDER_ERROR`
- `INVALID_STRUCTURED_OUTPUT`
- `INVALID_EVIDENCE_REFERENCE`
- `INPUT_TOO_LARGE`
- `UNSUPPORTED_MODEL_CAPABILITY`
- `CONFIGURATION_ERROR`

Yalnız `SUCCEEDED` parsed semantic report taşır.

Maksimum iki attempt vardır. İkinci attempt yalnız adapter’ın transient
işaretlediği transport failure, timeout, HTTP 429, HTTP 5xx veya provider’ın
açıkça bildirdiği response truncation için yapılır. Refusal, evidence error,
semantic disagreement, `NEEDS_REVIEW`, `ABSTAIN`, unsupported capability ve
normal invalid output retry edilmez.

Retry aynı model, prompt, input ve schema ile çalışır. Model fallback yoktur.
Input limit aşılırsa truncation/artifact drop/summary yapılmadan provider
çağrısı öncesi `INPUT_TOO_LARGE` döner.

## 7. Execution identity

Version sabitleri:

- `semantic-judge-input-v1`
- `assessment-design-judge-prompt-v1`
- `assessment-design-judge-output-v1`
- `candidate-integrity-judge-prompt-v1`
- `candidate-integrity-judge-output-v1`
- `semantic-judge-provider-adapter-v1`
- `semantic-judge-execution-v1`
- `semantic-judge-reference-shadow-v1`

Execution identity:

- lane
- bundle version/content hash
- trusted context hash
- judge input hash
- input/prompt/output schema versions
- provider adapter version
- exact provider/model
- configured max input bytes
- gerçekten kullanılmadığı için null reasoning/temperature

alanlarına bağlıdır.

Timestamp, duration, random run ID ve random attempt ID identity hash’e girmez.
Attempt identity execution identity + attempt ordinal üzerinden hesaplanır.

Record ayrıca input byte length, operational status, provider request ID,
usage, raw response hash, parsed report hash ve generator exact
provider/model identity’sini (mevcutsa) taşır.

`sameExactModelAsGenerator` ve `sameExactModelAsOtherJudge` yalnız exact
provider/model string eşitliğiyle belirlenir; model family tahmini yapılmaz.

## 8. Bağımsızlık

Her lane:

- ayrı input contract
- ayrı prompt version
- ayrı output contract
- ayrı request payload
- ayrı execution/attempt identity
- ayrı provider response

kullanır.

Bir lane’in report/refusal/error çıktısı diğer request’e girmez. Aynı exact
model kullanılabilir; bu yalnız iki ayrı stateless call’dur ve model diversity
veya jury iddiası değildir.

## 9. B2.5 reference shadow

Base `buildReferenceJudgeInput(...)` yalnız CandidateExposureBundle taşımaya
devam eder. B3.1 builder’ları:

- `buildAssessmentDesignReferenceJudgeInput(...)`
- `buildCandidateIntegrityReferenceJudgeInput(...)`

base bundle’ı alır ve aynı family’nin production-shaped public/evaluator pack
fixture’ından trusted context kurar. Oracle, mutation veya provisional metadata
trusted source değildir.

Routing:

- 9 mechanical case: yalnız candidate integrity
- redundancy, insufficiency, level mismatch, legacy ambiguity:
  assessment design
- cross-artifact leakage: candidate integrity
- necessary/excessive hint ve over-explained expected behavior: iki ayrı lane

Toplam 17 case, 20 ayrı lane call üretir.

Mechanical integrity report mevcut normalized scorer şekline map edilir:

- finding code
- surface
- artifact/question target
- exact evidence text

Overall `FAIL` tek başına TP sayılmaz. Target, surface ve evidence mismatch
ayrı kalır. Provisional case’ler mechanical skora girmez; yalnız karar,
finding count, uncertainty ve execution durumu gözlemlenir.

Mechanical pool küçüktür: sekiz positive mutation ve bir clean control.
Bu dağılım production accuracy veya readiness ölçümü değildir.

## 10. Offline fake provider

Standart testler injected deterministic fake adapter kullanır. Fake adapter
gerçek provider robustness’ını taklit ettiği veya kanıtladığı iddiasında
değildir.

Offline testler:

- input hash/coverage/immutability
- oracle metadata isolation
- prompt trust-zone placement
- dört adversarial candidate string
- tools/previous-response yokluğu
- strict schema invalid cases
- evidence localization
- all-reference coverage
- refusal/timeout/provider/error ayrımı
- byte limit
- execution/attempt identity
- lane independence
- 17-case/20-call routing
- TP/FN/FP/TN/target/surface/evidence/additional finding scorer wiring
- provisional exclusion

kapsar.

Offline injection testi gerçek modelin prompt injection’a dayanıklılığını
kanıtlamaz. Live model ayrıca ölçülmeden bu sınır çözülmüş sayılmaz.

## 11. Explicit optional live runner

Komut:

```bash
npm run judge:reference-shadow:live
```

Bu komut standard test veya build tarafından çağrılmaz.

Authorization:

```text
NEDA_ALLOW_LIVE_JUDGE_CALLS=1
```

Codex veya runner bu flag’i set etmez. Yalnız API key bulunması authorization
değildir. Flag yoksa:

```text
LIVE_RUN_NOT_AUTHORIZED — no network call made
```

Live config ayrıca şunları açıkça zorunlu tutar:

- `NEDA_ASSESSMENT_DESIGN_JUDGE_PROVIDER=openai`
- `NEDA_ASSESSMENT_DESIGN_JUDGE_MODEL=<exact model>`
- `NEDA_ASSESSMENT_DESIGN_JUDGE_STRICT_STRUCTURED_OUTPUT=1`
- `NEDA_CANDIDATE_INTEGRITY_JUDGE_PROVIDER=openai`
- `NEDA_CANDIDATE_INTEGRITY_JUDGE_MODEL=<exact model>`
- `NEDA_CANDIDATE_INTEGRITY_JUDGE_STRICT_STRUCTURED_OUTPUT=1`
- lane API key’i veya `NEDA_SEMANTIC_JUDGE_API_KEY` / `OPENAI_API_KEY`
- `NEDA_SEMANTIC_JUDGE_MAX_INPUT_BYTES=<explicit positive integer>`

Opsiyonel sınırlar:

- `NEDA_SEMANTIC_JUDGE_MAX_CALLS` (default 4, hard max 34)
- `NEDA_SEMANTIC_JUDGE_TIMEOUT_MS` (default 60000, hard max 300000)

Concurrency sabit 1’dir. Maximum attempt 2’dir. Model fallback, production
read/write, DB write, fixture rewrite veya reference hash update yoktur.

Sanitized output:

```text
/private/tmp/neda-judge-shadow-<runId>.json
```

Output API key, auth header, raw prompt, raw provider response veya full hidden
anchor text içermez.

## 12. Production sınırı ve sonraki kapılar

B3.1:

- package generation’a bağlı değildir
- publication’a bağlı değildir
- candidate route/UI/API’ye bağlı değildir
- scoring’e bağlı değildir
- repair başlatmaz
- production block üretmez
- DB/Prisma/migration kullanmaz
- report persist etmez

Production shadow hook için önce en az:

- explicit product/security review
- live model capability ve prompt-injection ölçümü
- daha geniş ve dengeli reference/challenge pool
- privacy/retention review
- operational budget/timeout policy
- observable, non-blocking failure path

gereklidir.

Semantic enforcement için ayrıca:

- expert adjudication
- promoted semantic gold
- holdout/challenge split
- threshold/calibration policy
- false-positive ve false-negative risk kabulü
- human appeal/review
- versioned rollout/rollback

gereklidir.

Human adjudication, production shadow hook, repair ve enforcement bu fazda
yoktur.
