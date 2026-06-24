# NEDA Candidate Skill Selection v3

## Amaç

Aday başvuru akışındaki yetenek seçimi iki ayrı katman olarak okunur:

1. Ana yetenekler
2. Destekleyici yetenekler

Ana yetenekler rol, ilan ve senaryo için kritik alanları temsil eder. Adayın bu alandaki seçimi teknik cevabın yerine geçmez; yalnızca sınırlı bir rol uyumu sinyali üretir.

Destekleyici yetenekler profil bağlamı sağlar. Doğrudan puanlamaya dahil edilmez.

## Public UI Kararı

Adaya şu ifadeler gösterilmez:

- Test ediliyor
- Kilitli
- Zorunlu
- Puan kazandırır
- Required
- Scored
- mapsToTestedSkill
- isScored
- isRequired

UI’da yalnızca iki bölüm görünür:

- Ana yetenekler
- Destekleyici yetenekler

Buton dili:

- Seç
- Seçildi

## Ana Yetenekler

Ana yetenekler roleFamily, seniority, sector, productType, jobTitle, scenarioTitle, scenarioType ve testedSkills verilerinden türetilir.

Kurallar:

- En az 6, en fazla 8 seçenek gösterilir.
- Aday en fazla 4 ana yetenek seçer.
- Scenario testedSkills alanlarına karşılık gelen public seçenekler coreOptions içinde yer alır.
- Public UI hangi seçeneğin hangi tested skill ile eşleştiğini göstermez.
- Ana yetenek match ratio genel uygunluk/profil uyumu için bounded sinyal üretir.
- Teknik senaryo skoru veya senior review teknik skoru değiştirilmez.

## Destekleyici Yetenekler

Destekleyici yetenekler roleFamily ve sector/product bağlamına göre seçilir.

Kurallar:

- En az 8, en fazla 12 seçenek gösterilir.
- Aday en fazla 8 destekleyici alan seçebilir.
- Bu limit yalnızca UX içindir.
- Destekleyici yetenekler puanlamaya dahil edilmez.
- Evaluation metadata içinde `supportingSkillsScored: false` kalır.

## RoleFamily Taxonomy

V3 taxonomy şu roleFamily gruplarını destekler:

- Backend
- Frontend
- Fullstack
- QA
- DevOps
- Data
- Fallback

Her roleFamily için ayrı core/supporting option havuzu vardır.

Örnek Backend core:

- API entegrasyonu
- Endpoint davranışı
- SQL sorgu ve veri modeli
- Log inceleme
- Hata analizi
- Veri tutarlılığı
- Idempotency
- Retry mekanizması

Örnek Frontend supporting:

- Design system
- Storybook
- UI performance
- Form yönetimi
- Browser compatibility
- Testing Library
- Component documentation
- Visual regression

## Sector Modifier

Aynı roleFamily farklı sektörde farklı seçenekler üretir.

Desteklenen modifier örnekleri:

- E-commerce
- SaaS
- Gaming
- Fintech
- Telecom
- Healthcare
- EdTech
- HR/Recruitment
- Default

Örnek:

Backend + E-commerce senaryosunda destekleyici seçeneklerde payment, inventory, queue/event ve data reconciliation alanları öne çıkabilir.

Frontend + Gaming senaryosunda game state, client-server sync, latency ve telemetry/liveops bağlamı görünebilir.

## Metadata

Başvuru snapshot içinde şu yapı saklanır:

```ts
candidateSkillProfile: {
  displayedCoreSkillOptions: [{ id, label }],
  displayedSupportingSkillOptions: [{ id, label }],
  selectedCoreSkillOptionIds: string[],
  selectedSupportingSkillOptionIds: string[],
  testedSkills: string[],
  selectedMappedTestedSkills: string[],
  coreSkillMatchRatio: number | null,
  coreSkillMatchScore: number | null,
  coreSkillScoreImpact?: number,
  selectedSupportingSkills: string[],
  supportingSkillsScored: false
}
```

Legacy v2 alanları geriye uyumluluk için alias olarak korunabilir:

- displayedSkillOptions
- selectedSkillOptionIds
- selectedCandidateSkillOptionIds
- testedSkillMatchRatio
- requiredSkillMatchScore

## Scoring Etkisi

Core skill match ratio:

```ts
coreSkillMatchRatio =
  selectedMappedTestedSkills.length / testedSkills.length
```

Bounded score impact:

- ratio >= 0.75: küçük pozitif sinyal
- ratio >= 0.5: nötr veya çok küçük pozitif sinyal
- ratio < 0.5: küçük negatif/uyarı sinyali
- ratio null: etkisiz

Bu sinyal:

- dynamicTechnicalScenarioScore değiştirmez
- senior review technical score değiştirmez
- technical answer değerlendirmesinin yerine geçmez
- yalnızca overall/profile fit tarafında sınırlı kalır

Destekleyici yetenekler:

- scoreImpact üretmez
- technical score artırmaz
- `supportingSkillsScored: false` olarak saklanır

## AI Entegrasyonu

Bu doküman OpenAI entegrasyonu içermez.

İleride AI şu alanlarda kullanılabilir:

- JobAnalysis üzerinden role/sector skill taxonomy önerisi
- Scenario brief’e göre core/supporting seçenekleri zenginleştirme
- Firma bağlamına göre ek supporting skill önerisi
- Aday cevabına bağlı follow-up sahiplenme soruları

V3 implementasyonu deterministic helper ile çalışır.

