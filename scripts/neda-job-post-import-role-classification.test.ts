import assert from "node:assert/strict";
import { analyzeJobPostText } from "../lib/job-post-import/analyze-job-post";
import { canUseImportedCompanyContextOverride } from "../lib/job-post-import/context-override";
import { deriveScenarioTaxonomy } from "../lib/scenario-taxonomy";

const infonalJobPost = `İş ilanı hakkında

Infonal, yazılım yaşam döngüsünün her aşamasında uzmanlık gerektiren roller için teknoloji hizmetleri sunan bir IT danışmanlık şirketidir.

Bankacılık, e-ticaret ve ödeme sistemleri gibi alanlarda sektöre özel, ölçeklenebilir ve güvenli çözümler üreterek müşterilerine katma değerli IT danışmanlık hizmetleri sağlamaktadır.

Sektör tecrübemizle, müşteriye özel ihtiyaçlara uygun çözümler geliştiriyor; güncel teknolojilerle sürdürülebilir, esnek ve kaliteli yazılımlar tasarlıyoruz.

Pozisyon Hakkında

Yazılım geliştirme ekibimize katılacak, modern teknolojilerle çözüm üretebilecek, öğrenmeye ve gelişmeye açık takım arkadaşları arıyoruz.

Aranan Nitelikler

* Üniversitelerin Bilgisayar, Yazılım veya Bilişim Mühendisliği bölümlerinden mezun,
* Java 11+ veya tercihen Java 17+ ile yazılım geliştirme konusunda deneyimli veya kendini geliştirmeye istekli,
* Spring Boot, Spring Data JPA, REST API teknolojilerinde bilgi sahibi,
* SQL (PostgreSQL, MySQL) veya NoSQL (MongoDB) veritabanlarıyla çalışmış,
* Tercihen Docker, Git, CI/CD süreçleri hakkında temel bilgi sahibi,
* React, Angular veya Vue.js gibi modern frontend teknolojilerinden en az biriyle çalışmaya istekli,
* Yazılım geliştirme ilkeleri (OOP, Clean Code, Design Patterns, Unit Testing) hakkında farkındalığı olan,
* İyi derecede İngilizce teknik doküman okuma ve araştırma becerisine sahip,
* Problem çözme, analiz ve iletişim yönü güçlü,
* Öğrenmeye ve sürekli gelişime açık.

Tercihen

* Microservice mimarisi,
* Cloud (AWS, Azure) teknolojileri,
* Test otomasyonu (JUnit, Mockito) konularında deneyim sahibi olmak avantajdır.`;

function assertIncludes(values: readonly string[] | null | undefined, expected: string, message?: string) {
  assert.ok(values?.includes(expected), message ?? `Expected ${expected}`);
}

function assertExcludes(values: readonly string[] | null | undefined, forbidden: RegExp, message: string) {
  assert.ok(
    !(values ?? []).some((value) => forbidden.test(value)),
    message
  );
}

function collectSourceSnippets(value: unknown, snippets: string[] = []) {
  if (!value || typeof value !== "object") return snippets;
  const record = value as Record<string, unknown>;
  if (typeof record.sourceSnippet === "string") {
    snippets.push(record.sourceSnippet);
  }
  for (const child of Object.values(record)) {
    collectSourceSnippets(child, snippets);
  }
  return snippets;
}

function normalizeSourceText(value: string) {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr-TR");
}

const infonal = analyzeJobPostText(infonalJobPost, {
  currentCompanyName: "nedwork",
});

assert.equal(infonal.company.name.value, "Infonal");
assert.equal(infonal.company.sector.value, "IT danışmanlık / yazılım hizmetleri");
assert.equal(infonal.importContext.canonicalSector, "Other");
assert.equal(infonal.importContext.originalSectorLabel, "IT danışmanlık / yazılım hizmetleri");
assert.match(infonal.importContext.sectorMappingReason ?? "", /original label korunarak Other/i);
assertIncludes(infonal.company.servedIndustries.value, "Bankacılık");
assertIncludes(infonal.company.servedIndustries.value, "E-ticaret");
assertIncludes(infonal.company.servedIndustries.value, "Ödeme sistemleri");
assert.equal(infonal.company.productContext.value, "Müşteriye özel kurumsal yazılım ve IT danışmanlık hizmetleri");

assert.equal(infonal.role.family.value, "Backend");
assert.equal(infonal.prefill.roleFamily, "Backend");
assert.equal(infonal.role.specialization.value, "Java / Spring Backend");
assert.equal(infonal.role.title.value, "Java Backend Developer");
assert.equal(infonal.role.title.needsHumanReview, true);
assert.equal(infonal.role.title.confidence, "LOW");
assert.equal(infonal.role.seniority.value, "Junior");
assert.equal(infonal.role.seniority.needsHumanReview, true);
assert.notEqual(infonal.role.seniority.confidence, "HIGH");

for (const technology of [
  "Java 11+",
  "Java 17+",
  "Spring Boot",
  "Spring Data JPA",
  "REST API",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
]) {
  assertIncludes(infonal.technologyGroups.primaryTechnologies.value, technology);
}
for (const tool of ["Docker", "Git", "CI/CD"]) {
  assertIncludes(infonal.technologyGroups.supportingTools.value, tool);
}
for (const adjacent of ["React", "Angular", "Vue.js"]) {
  assertIncludes(infonal.technologyGroups.adjacentTechnologies.value, adjacent);
}
for (const preferred of ["Microservices", "Cloud", "AWS", "Azure", "JUnit", "Mockito"]) {
  assertIncludes(infonal.technologyGroups.preferredTechnologies.value, preferred);
}

assertExcludes(
  infonal.technologyGroups.primaryTechnologies.value,
  /React|Angular|Vue/i,
  "Adjacent frontend technologies should not become primary stack"
);

for (const skill of [
  "Java ile yazılım geliştirme",
  "Spring Boot",
  "Spring Data JPA",
  "REST API",
  "SQL veya NoSQL veri tabanı kullanımı",
  "OOP farkındalığı",
  "Clean Code farkındalığı",
  "Unit Testing farkındalığı",
  "Problem çözme",
  "Teknik dokümantasyon okuyabilme",
]) {
  assertIncludes(infonal.requiredQualifications.value, skill);
}
assertExcludes(
  infonal.requiredQualifications.value,
  /PostgreSQL administration/i,
  "Backend software role should not be upgraded to database administration"
);

for (const skill of [
  "Docker",
  "Git",
  "CI/CD",
  "Microservice mimarisi",
  "Cloud",
  "Test otomasyonu",
  "Frontend teknolojilerine temel aşinalık veya çalışma isteği",
]) {
  assertIncludes(infonal.preferredQualifications.value, skill);
}

assert.equal(infonal.language.englishRequired.value, true);
assert.match(infonal.language.englishRequired.reason ?? "", /teknik doküman/i);
assert.equal(infonal.practical.location.value, null);
assert.equal(infonal.practical.workModel.value, null);
assert.equal(infonal.practical.salaryRange.value, null);

const infonalScenarioTerms = [
  ...(infonal.nedaSuggestions.scenarioDomains.value ?? []),
  ...(infonal.nedaSuggestions.scenarioTypes.value ?? []),
  ...(infonal.nedaSuggestions.interviewFocus.value ?? []),
].join(" ");
assert.match(infonalScenarioTerms, /Java/i);
assert.match(infonalScenarioTerms, /Spring Boot/i);
assert.match(infonalScenarioTerms, /REST API/i);
assert.match(infonalScenarioTerms, /Spring Data JPA/i);
assert.doesNotMatch(infonalScenarioTerms, /React component|Browser UI|CSS|Responsive|Marketplace ürün listeleme/i);

const taxonomy = deriveScenarioTaxonomy({
  roleFamily: infonal.prefill.roleFamily,
  jobTitle: infonal.prefill.jobTitle,
  scenarioType: infonal.prefill.scenarioPreference,
  testedSkills: [
    ...(infonal.requiredQualifications.value ?? []),
    ...(infonal.technologyGroups.primaryTechnologies.value ?? []),
    "React",
  ],
  measuredSkillAreas: infonal.nedaSuggestions.measuredAreas.value ?? [],
  supportingSkills: infonal.preferredQualifications.value ?? [],
});
assert.equal(taxonomy.formatLabel, "Kod okuma ve debugging");
assert.doesNotMatch(taxonomy.domainTags.join(" "), /Component state|Loading \/ error/i);
assert.match(taxonomy.domainTags.join(" "), /Service logic|Data access/i);

const normalizedInfonalPost = normalizeSourceText(infonalJobPost);
for (const snippet of collectSourceSnippets(infonal)) {
  assert.ok(
    normalizedInfonalPost.includes(normalizeSourceText(snippet.replace(/\.\.\.$/, ""))),
    `sourceSnippet must be copied from original job post: ${snippet}`
  );
  assert.doesNotMatch(snippet, /PLEASE IMPLEMENT|İlan metniyle hızlı başla|Kısa yazmak yeterli/i);
}

assert.equal(
  canUseImportedCompanyContextOverride({
    companyProfileId: "normal-company",
    companyName: "NormalCo",
  }),
  false
);
assert.equal(
  canUseImportedCompanyContextOverride({
    companyProfileId: "nedwork-demo",
    companyName: "Nedwork",
  }),
  true
);

const pureFrontend = analyzeJobPostText(`
Firma hakkında
Acme Design Systems, B2B SaaS ekiplerinin web arayüzlerini daha hızlı ve tutarlı kurması için ürün geliştiren bir teknoloji şirketidir.

Pozisyon Hakkında
React ve TypeScript ile kullanıcı arayüzü geliştirecek Frontend Developer arıyoruz. Günlük işin önemli kısmı component geliştirme, responsive ekran davranışı, browser render akışı, form state ve loading/error state yönetimi olacak.

Aranan Nitelikler
* React ve TypeScript ile modern frontend geliştirme deneyimi.
* Component mimarisi, design system kullanımı ve CSS düzeni.
* API response verisini UI state ile tutarlı şekilde bağlama.
* Unit test ve erişilebilirlik farkındalığı.

Tercihen
* Next.js deneyimi.
* Storybook kullanımı.
`);
assert.equal(pureFrontend.role.family.value, "Frontend");
assert.notEqual(pureFrontend.role.family.value, "Backend");

const fullStack = analyzeJobPostText(`
Firma hakkında
CoreTrade, kurumsal satın alma ekipleri için sipariş ve tedarik süreçlerini yöneten bir yazılım platformudur.

Pozisyon Hakkında
Java/Spring servisleri ve React ekranları üzerinde günlük üretim geliştirmesi yapacak Full Stack Developer arıyoruz. Rol hem backend servis mantığı hem de frontend kullanıcı akışı için sorumluluk alacaktır.

Sorumluluklar
* Spring Boot REST API servislerinde iş kurallarını geliştirmek.
* PostgreSQL veri erişimi ve servis katmanında hata yönetimi yapmak.
* React ve TypeScript ile kullanıcı ekranları, component state ve responsive davranış geliştirmek.
* API response ile UI state arasındaki tutarlılığı test etmek.

Aranan Nitelikler
* Java, Spring Boot, REST API ve PostgreSQL deneyimi.
* React, TypeScript, component ve CSS bilgisi.
* Unit test ve problem çözme becerisi.
`);
assert.equal(fullStack.role.family.value, "Full-stack");

const dba = analyzeJobPostText(`
Firma hakkında
DataOpsCo, finans ve perakende şirketleri için veri platformu operasyon hizmetleri sunan bir teknoloji şirketidir.

Position: Junior Database Administrator

Responsibilities
- Monitor PostgreSQL database health, Prometheus alerts and Grafana dashboards.
- Review database logs and investigate slow queries, locks and replication lag.
- Support backup and recovery checks with the senior DBA team.
- Help maintain Patroni, PgBouncer and HAProxy based high availability setups.

Requirements
- Basic PostgreSQL and SQL knowledge.
- Familiarity with Linux command line and Git.
- Ability to read technical documentation in English.

Preferred
- Oracle Database, Patroni, PgBouncer, HAProxy, Prometheus or Grafana awareness.
`);
assert.equal(dba.role.family.value, "DevOps/Platform");
assert.notEqual(dba.role.family.value, "Frontend");

const dataRole = analyzeJobPostText(`
Firma hakkında
MetricLab, abonelik tabanlı ürün ekiplerine veri modelleme ve büyüme analitiği hizmeti sağlayan bir teknoloji şirketidir.

Pozisyon Hakkında
SQL ve Python ile metrik tanımı, dashboard doğrulama ve ürün analitiği yapacak Data Analyst arıyoruz. Dashboard kelimesi bu rolde frontend geliştirme değil, metrik ve raporlama çıktısı anlamında kullanılmaktadır.

Sorumluluklar
* SQL sorguları ile funnel ve retention metriklerini doğrulamak.
* Python ile veri temizleme ve analiz yapmak.
* Dashboard metriklerinin veri kalitesini kontrol etmek.

Aranan Nitelikler
* SQL, temel Python ve analitik düşünme.
* Ürün metrikleri ve veri kalitesi farkındalığı.
`);
assert.equal(dataRole.role.family.value, "Data/Analytics");
assert.notEqual(dataRole.role.family.value, "Frontend");

const supportRole = analyzeJobPostText(`
Firma hakkında
SupportFlow, B2B yazılım müşterileri için teknik destek ve uygulama danışmanlığı sağlayan bir teknoloji hizmetleri şirketidir.

Pozisyon Hakkında
Technical Support Specialist rolünde müşteri ticket kayıtlarını inceleyecek, SQL sorgularını yalnız teşhis aracı olarak kullanacak ve gerektiğinde ürün ekibine açık eskalasyon notu yazacak ekip arkadaşı arıyoruz.

Sorumluluklar
* Müşteri destek taleplerini önceliklendirmek.
* Log ve basit SQL kontrolleriyle problemi sınıflandırmak.
* Konfigürasyon hatalarını doğrulamak ve ürün ekibine kanıtlı eskalasyon yapmak.

Aranan Nitelikler
* Müşteri iletişimi, problem çözme ve temel SQL okuryazarlığı.
* Teknik dokümantasyon takip edebilme.
`);
assert.notEqual(supportRole.role.family.value, "Backend");
assert.notEqual(supportRole.role.family.value, "Frontend");

console.log("neda-job-post-import-role-classification.test.ts PASS");
