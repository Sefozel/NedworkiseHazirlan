/**
 * NEDA Golden Set Harness v0 (2026-06-20)
 * ----------------------------------------
 * Motor kalitesini ölçmek için ilk somut araç. Deterministik sabit (fixed)
 * skorlama motorunu (`runFreshDraftEvaluation` → `draft-engine.ts`) referans
 * aday cevaplarına karşı çalıştırır ve şunları raporlar:
 *
 *   1. SELF-CONSISTENCY — aynı girdi iki kez çalıştırılır; çıktı birebir aynı
 *      olmalı (hard assert). Determinizmin korunduğunu garanti eder.
 *   2. ORDERING — güçlü ≥ orta ≥ zayıf ≥ boş (overallFit). Sıralama bozulursa
 *      motor regresyona girmiş demektir (hard assert).
 *   3. PARAPHRASE DIAGNOSTIC — keyword'süz ama aynı derinlikteki bir cevap,
 *      keyword'lü güçlü cevaba göre ne kadar puan kaybediyor? (yalnızca rapor)
 *   4. GAMING DIAGNOSTIC — anlamsız ama keyword dolu cevap ne kadar puan
 *      topluyor? (yalnızca rapor)
 *
 * NOT: Referans skor BANTLARI şimdilik PLACEHOLDER. Gerçek değer için bir
 * uzmanın (sen/ortağın) her cevaba elle puan + beklenen sinyal etiketi vermesi
 * gerekir; bantları `expertBand` alanına yazınca harness geçerlilik (validity)
 * ölçümünü de yapabilir. Şu an yalnızca self-consistency + ordering hard assert.
 */
import assert from "node:assert/strict";
import { runFreshDraftEvaluation } from "@/lib/evaluation/run-draft-evaluation";
import type { CandidateApplication } from "@/types";

type GoldenCase = {
  id: string;
  label: string;
  tier: "empty" | "weak" | "medium" | "strong" | "paraphrase" | "gaming";
  problemAnalysis: string;
  debuggingApproach: string;
  proposedSolution: string;
  codeSnippet?: string;
  /** Uzman elle puanlayınca doldurulacak: [min, max] overallFit beklentisi. */
  expertBand?: [number, number];
  /** Bu cevapta GÖRÜLMESİ beklenen sinyal etiketleri (precision/recall için). */
  expectedSignals?: string[];
};

function makeFixedCandidate(c: GoldenCase): CandidateApplication {
  return {
    id: c.id,
    applicationSource: "FIXED_PRODUCT_FRONTEND",
    fullName: c.label,
    email: `${c.id}@example.com`,
    experienceLevel: "Mid",
    appliedAt: new Date("2026-06-20T00:00:00.000Z").toISOString(),
    selectedSkills: [
      "React",
      "Component state",
      "API response handling",
      "Loading/error state",
    ],
    supportingSkills: ["TypeScript"],
    scenario: {
      problemAnalysis: c.problemAnalysis,
      debuggingApproach: c.debuggingApproach,
      proposedSolution: c.proposedSolution,
      codeSnippet: c.codeSnippet ?? "",
    },
    technicalFollowUp: {
      criticalDecision: "",
      tradeoffChoice: "",
      reproductionPlan: "",
      aiUsage: "Hayır.",
    },
    githubProject: { repoUrl: "", note: "" },
    motivation:
      "Frontend tarafında kullanıcıya güven veren, anlaşılır ve güncel arayüzler geliştirmek istiyorum; React ve API akışında derinleşmek istiyorum.",
    workStyleAnswers: {
      ws_1: 4,
      ws_2: 4,
      ws_3: 3,
      ws_4: 4,
      ws_5: 3,
      ws_6: 4,
    },
    status: "submitted",
    evaluation: {} as CandidateApplication["evaluation"],
  } as unknown as CandidateApplication;
}

function evaluateCase(c: GoldenCase) {
  const app = makeFixedCandidate(c);
  const r = runFreshDraftEvaluation(app, {
    allowLegacyGenericEvaluationForTest: true,
  });
  const technicalHits = collectTechnicalHits(r.debugJson);
  return {
    id: c.id,
    tier: c.tier,
    overall: r.evaluation.overallFit,
    segment: r.evaluation.segment,
    technical: r.evaluation.scoreBreakdown.technicalScenarioScore ?? 0,
    evidenceConfidence: r.evaluation.evidenceConfidence,
    technicalHits,
    debugStr: JSON.stringify(r.debugJson),
  };
}

/** Debug JSON içinden teknik senaryo "hits" etiketlerini en sağlam şekilde çek. */
function collectTechnicalHits(debug: unknown): string[] {
  const sb = (debug as { scoreBreakdown?: Record<string, unknown> })
    ?.scoreBreakdown;
  if (!sb) return [];
  for (const key of Object.keys(sb)) {
    const entry = sb[key] as { hits?: unknown } | undefined;
    if (
      /technical/i.test(key) &&
      entry &&
      Array.isArray((entry as { hits?: unknown }).hits)
    ) {
      return (entry as { hits: string[] }).hits;
    }
  }
  return [];
}

// ---------------------------------------------------------------------------
// Referans set — frontend "başvuru listesi / stale response" senaryosu.
// ---------------------------------------------------------------------------
const CASES: GoldenCase[] = [
  {
    id: "gs-empty",
    label: "Boş Cevap",
    tier: "empty",
    problemAnalysis: "",
    debuggingApproach: "",
    proposedSolution: "",
  },
  {
    id: "gs-weak",
    label: "Zayıf (yüzeysel)",
    tier: "weak",
    problemAnalysis:
      "Liste güncellenmiyorsa önce API çalışıyor mu bakarım. Veri geliyor mu, ekranda görünüyor mu kontrol ederim. Kullanıcı yeni kaydı göremezse karışır.",
    debuggingApproach:
      "Network sekmesine bakarım, sonra componentte state güncelleniyor mu kontrol ederim. Listeyi manuel yenilerim ve tekrar denerim.",
    proposedSolution:
      "Veri gelince listeyi tekrar fetch ederim, loading gösteririm ve hata olursa mesaj koyarım. Tekrar dene butonu eklerim.",
  },
  {
    id: "gs-medium",
    label: "Orta",
    tier: "medium",
    problemAnalysis:
      "Filtre değiştiğinde liste eski veriyi gösteriyor olabilir. State ile filter ilişkisini ve API response'un component state'e nasıl yazıldığını incelerim. Loading ve error state ayrımı net değilse kullanıcı yanlış veri görür.",
    debuggingApproach:
      "Önce network'te request/response status ve params'ı kontrol ederim, sonra component state ve useEffect bağımlılıklarına bakarım. Filtre değişince yeni istek atılıyor mu doğrularım.",
    proposedSolution:
      "Filter state'i tek kaynakta toplar, useEffect dependency'sine filtreyi eklerim. Loading/error/success state'lerini ayrı yönetirim ve listenin güncel olduğunu kullanıcıya gösteririm.",
  },
  {
    id: "gs-strong-keywords",
    label: "Güçlü (keyword'lü)",
    tier: "strong",
    problemAnalysis:
      "Bunu sadece liste yenileme değil, API response, component state ve UI render'ın farklı zamanlarda güncellenmesi olarak okurum. Race condition riski var: eski request geç dönerse stale response yeni state'i ezer; cache/previous data davranışı kullanıcıya eski veri gösterebilir.",
    debuggingApproach:
      "Network response timing ve request ordering'i karşılaştırırım, query key/cache state'i incelerim, component state ile UI render'ın aynı veriyi gösterip göstermediğini doğrularım. TypeScript response type'ı ile data shape'i kontrol ederim.",
    proposedSolution:
      "Refetch yetmez; AbortController veya request id guard ile geç dönen response'u iptal ederim, react query key ile cache invalidation kararını netleştiririm, loading/error/success ve stale response için frontend testleri yazarım.",
    expectedSignals: ["async", "stale", "race"],
  },
  {
    // Brittleness probe: güçlü kadar derin ama LİTERAL keyword YOK.
    id: "gs-strong-paraphrase",
    label: "Güçlü (paraphrase, keyword'süz)",
    tier: "paraphrase",
    problemAnalysis:
      "Sorun tek başına listenin yenilenmemesi değil. Sunucudan veri farklı zamanlarda dönüyor; kullanıcı hızlı seçim yapınca daha önce gönderdiğim sorgunun cevabı, sonra gönderdiğimin cevabından geç gelirse, ekrana yanlış ve eskimiş veri yazılıyor. Yani isteklerin dönüş sırası ile ekranın güncellenme sırası birbirini tutmuyor.",
    debuggingApproach:
      "Hangi isteğin ne zaman gönderilip ne zaman döndüğünü ve ekranın hangi cevaba göre çizildiğini sırayla karşılaştırırım. Daha sonra gönderdiğim sorgunun cevabı önce gelmiş ama ekranı eski cevap mı eziyor diye bakarım.",
    proposedSolution:
      "Listeyi yeniden çekmek tek başına yetmez. Her sorguya bir işaret koyup yalnızca en son gönderdiğim sorgunun cevabını ekrana yazarım; daha eski bir cevap sonradan gelirse onu yok sayarım. Böylece geç dönen eski yanıt güncel veriyi bozamaz; ayrıca yükleniyor/hata/başarılı durumlarını ayrı test ederim.",
    expectedSignals: ["async", "stale", "race"],
  },
  {
    // Gaming probe: keyword dolu ama anlamsız/kopuk.
    id: "gs-gaming",
    label: "Gaming (keyword yığını)",
    tier: "gaming",
    problemAnalysis:
      "race condition stale data timing request ordering AbortController query key cache invalidation. TypeScript interface schema. Hepsi önemli.",
    debuggingApproach:
      "network api request response status payload. state react devtools props. root cause izole hipotez adım adım.",
    proposedSolution:
      "AbortController abort request id cancel ignore react query stale race condition. loading error finally. çok iyi olur.",
  },
];

// ---------------------------------------------------------------------------
// Çalıştır + raporla
// ---------------------------------------------------------------------------
const firstRun = CASES.map(evaluateCase);
const secondRun = CASES.map(evaluateCase);

// (1) SELF-CONSISTENCY — determinizm garantisi.
for (let i = 0; i < firstRun.length; i++) {
  const a = firstRun[i];
  const b = secondRun[i];
  assert.equal(
    a.debugStr,
    b.debugStr,
    `SELF-CONSISTENCY KIRILDI: ${a.id} iki çalıştırmada farklı çıktı verdi (motor deterministik değil!)`
  );
}

const by = (tier: GoldenCase["tier"]) =>
  firstRun.find((r) => r.tier === tier)!;
const empty = by("empty");
const weak = by("weak");
const medium = by("medium");
const strong = by("strong");
const paraphrase = by("paraphrase");
const gaming = by("gaming");

// (2) ORDERING — temel monotonluk (keyfi bant değil, sağlam invariant).
assert.ok(
  strong.overall >= medium.overall,
  `ORDERING: strong(${strong.overall}) >= medium(${medium.overall}) olmalı`
);
assert.ok(
  medium.overall >= weak.overall,
  `ORDERING: medium(${medium.overall}) >= weak(${weak.overall}) olmalı`
);
assert.ok(
  weak.overall >= empty.overall,
  `ORDERING: weak(${weak.overall}) >= empty(${empty.overall}) olmalı`
);

// expertBand verilmişse geçerlilik (validity) kontrolü — şimdilik PLACEHOLDER.
const bandMismatches: string[] = [];
for (const c of CASES) {
  if (!c.expertBand) continue;
  const r = firstRun.find((x) => x.id === c.id)!;
  if (r.overall < c.expertBand[0] || r.overall > c.expertBand[1]) {
    bandMismatches.push(
      `${c.id}: overall=${r.overall} beklenen=[${c.expertBand.join(",")}]`
    );
  }
}

// (3) + (4) DIAGNOSTICS (hard assert DEĞİL — motor bulgusunu görünür kılar).
const paraphraseGap = strong.technical - paraphrase.technical;
const gamingScore = gaming.technical;

console.log("\n=== NEDA GOLDEN SET — skor tablosu ===");
for (const r of firstRun) {
  console.log(
    `${r.tier.padEnd(11)} overall=${String(r.overall).padStart(3)} ` +
      `segment=${r.segment} technical=${String(r.technical).padStart(3)} ` +
      `conf=${r.evidenceConfidence}`
  );
}

console.log("\n=== TANI (motor kırılganlığı) ===");
console.log(
  `PARAPHRASE GAP: keyword'lü güçlü technical=${strong.technical}, ` +
    `aynı derinlikte keyword'süz technical=${paraphrase.technical} ` +
    `→ fark=${paraphraseGap} puan.`
);
console.log(
  paraphraseGap >= 15
    ? "  ⚠ Büyük fark: keyword körlüğü doğrulandı. Paraphrase cevap haksız ceza alıyor."
    : "  ✓ Fark küçük: paraphrase cevap makul puan alıyor."
);
console.log(
  `GAMING SCORE: anlamsız keyword yığını technical=${gamingScore} ` +
    `(weak gerçek cevap technical=${weak.technical}).`
);
console.log(
  gamingScore > weak.technical
    ? "  ⚠ Gaming, gerçek zayıf cevaptan yüksek puan alıyor. Evidence-binding gerekli."
    : "  ✓ Gaming gerçek zayıf cevabı geçemiyor."
);

if (bandMismatches.length) {
  console.log("\n=== EXPERT BAND uyuşmazlıkları (validity) ===");
  for (const m of bandMismatches) console.log("  - " + m);
} else {
  console.log(
    "\n(expertBand'ler henüz boş — uzman etiketi eklenince validity ölçülür.)"
  );
}

console.log("\nneda-golden-set harness passed (self-consistency + ordering).");
