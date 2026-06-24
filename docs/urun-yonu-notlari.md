# NEDWORK / NEDA — Ürün Yönü Notları (Yaşayan Doküman)

> Bu doküman, ürün yönü tartışmalarımızın ve alınan kararların kaydıdır.
> Her konuştuğumuz konu buraya işlenir, sonra sırayla koda dökülür.
> Implementation detayı değil; **karar ve gerekçe** tutar.

Son güncelleme: 2026-06-22

---

## 0. Çerçeve

İki ana iş kolu var ve aralarında bir gerilim mevcut:

- **A) Motor kalitesi** — düzgün soru sorma + tutarlı, geçerli, "insan gibi" değerlendirme.
- **B) UI/UX** — yorucu ekranları sadeleştirme (hem aday hem firma tarafı).

Merkezdeki gerilim: **tutarlılık (determinizm) ↔ insan gibi değerlendirme (nüans).**
Mimari çözüm doğru: **deterministik çekirdek + üstte AI anlatım katmanı.** Hedef bu ayrımı keskinleştirmek.

---

## A) Motor — 3 ayrı problem (karıştırma)

1. **İyi soru sormak** — anchor zorunluluğu zaten dokümante (`neda-candidate-specific-interview-engine-v1.md`). Risk: LLM'in cevapta olmayan anchor'ı uydurması → çözüm: birebir alıntıya bağlama (evidence-binding).
2. **Tutarlı + geçerli değerlendirmek** — tek gerçek araç **altın set (golden set):** uzmanın elle puanladığı 15-20 referans cevap. Her motor değişikliğinde buna karşı ölç. Mevcut regression testleri *tutarlılığı* ölçüyor; *geçerliliği* (uzmanla uyum) ölçmüyor → eksik.
3. **İnsan gibi konuşmak** — `neda-human-report-layer-v1.md` halletmiş; mesele uygulamanın dokümana sadakati.

**Mimari ilke:** LLM'e "kaç puan?" sordurma. Önce yapılandırılmış **sinyal çıkarımı** (sinyal var mı? + alıntı), sonra puanı sinyallerden **deterministik kuralla** hesapla. LLM ne kadar az yargı verirse o kadar tutarlı.

### Yapılacaklar (öncelik sırası)
- [x] Altın set + tutarlılık ölçüm aracı — `scripts/neda-golden-set.test.ts` (2026-06-20).
      Self-consistency + ordering hard-assert; validity için `expertBand` uzman etiketi bekliyor.
- [ ] Geçerlilik (validity): golden-set'e uzman puanları ekle
- [ ] Sinyal-çıkarım → deterministik puan ayrımının netleştirilmesi (LLM PoC)
- [ ] Soru üretiminde evidence-binding güvencesi

---

## B) UI/UX

### Tespit edilen yorgunluk kaynakları (2026-06-19)

**Aday tarafı**
- Başvuru akışı **8 ayrı tam-sayfa adım**: profile → skills → scenario → follow-up → github → motivation → workstyle → complete. En büyük algılanan efor kaynağı bu.
- Bazı ekranlarda açıklama metni fazla (uzun description + info callout yığını).

**Firma tarafı**
- İlanlar tablosu **8 sütun** (İlan, Firma, Başvurular, Segment, Doğrulama, Modül, Son başvuru, Aksiyon) → taranması zor.
- "Firma" sütunu firmanın kendi panelinde gereksiz tekrar.
- Aksiyon hücresinde 4'e kadar buton → karar yükü.

### Yapılan iyileştirmeler
- [x] **Aday akış göstergesi → faz gruplaması** (8 adım yerine 3 faz: "Tanışalım", "Teknik senaryo", "Seni tanıyalım"). 8 adımlık koşu, 3 faz gibi hissettiriliyor. — `components/candidate/flow-progress.tsx`
- [x] **Firma ilan tablosu sadeleştirme** — gereksiz "Firma" sütunu kaldırıldı, ikincil bilgiler birleştirildi. — `app/company/jobs/page.tsx`

- [x] **Aday akışı 8 → 6 adım** — github + motivation + workstyle tek `/apply/about-you`
  sayfasında birleşti. Eski 3 route redirect'e çevrildi (derin linkler kırılmasın).
  Faz göstergesi ve FLOW_STEPS güncellendi. — `app/apply/about-you/page.tsx`

### Sıradaki UX adayları (henüz yapılmadı)
- [ ] Kaydet-devam et (yarıda bırakıp dönebilme)
- [ ] Açıklama metinlerinin sadeleştirilmesi / aşamalı gösterim
- [ ] Firma aday raporunda "hızlı görünüm" varsayılan, detay isteğe bağlı (zaten dokümante)

---

## Karar günlüğü

| Tarih | Karar | Gerekçe |
|-------|-------|---------|
| 2026-06-19 | UX'ten başla (en düşük risk, görünür etki) | Motor değişikliği önce altın set ister; UX hızlı kazanç |
| 2026-06-19 | Aday akış göstergesi faz gruplamasına geçti | 8 adım algısını 3 faza indirip sürtünmeyi azaltmak |
| 2026-06-20 | Aday akışı 8 → 6 adıma indirildi | github+motivation+workstyle tek "Seni tanıyalım" sayfasında birleşti |
| 2026-06-20 | Güvenlik: Next 14.2.35, OpenAI endpoint flag-gated, .env untracked | Kritik açıklar + maliyet/sızıntı vektörleri kapatıldı |

---

## Motor Analizi (2026-06-20) — kod okumasına dayalı

> Senin 1 numaralı derdin: "motor tutarlı mı, insan gibi mi değerlendiriyor?"
> Kodu okudum; cevap net.

### Mimari (doğrulandı)
- Çekirdek değerlendirme `lib/evaluation/draft-engine.ts` + `run-draft-evaluation.ts`
  **saf/deterministik**: harici AI çağırmaz, kayıtlı Evaluation okumaz, persist etmez.
- Skorlama parçalı alt-skorlayıcılara bölünmüş: `scoreTechnicalScenario`,
  `scoreSkillConsistency`, `scoreGithubEvidence`, `scoreMotivation`, `scoreWorkStyle`,
  ownership vb. Her biri `ScoreResult` (score + hits + misses + caps) döndürür.
- `overallFit` = ağırlıklı birleşim → `clampScore` → `applyEvidenceCaps`;
  `segment = segmentForScore(overallFit)`.
- AI yalnızca üstte **anlatım** katmanı (Human Report); skoru **değiştirmez**.

### Sonuç 1: Tutarlılık zaten çözülmüş ✅
Skorlama yolunda hiç `Math.random` / `Date.now` yok → aynı girdi her zaman aynı çıktı.
"Her seferinde aynı puanı veriyor mu?" sorusunun cevabı **evet, inşa gereği.**
Yani asıl problem tutarlılık DEĞİL.

### Sonuç 2: Asıl risk → keyword kırılganlığı (geçerlilik)
Sinyal dedektörleri substring eşleştirici. Örnek (`draft-engine.ts:2989`):
`hasDeepAsyncReasoning` = metinde "race condition", "stale", "timing", "abort"...
geçiyor mu? İki yönlü hata doğurur:
- **Paraphrase körlüğü (false negative):** "yeni istek eskisinden sonra dönüp UI'ı
  eziyor" → kusursuz anlayış ama keyword yok → 0 puan.
- **Keyword gaming (false positive):** "race condition stale idempotency" yazıp hiç
  anlamadan puan toplama.
- **Dil bağımlılığı:** dedektörler belirli TR/EN kalıplara bağlı.

Bu tam olarak "insan gibi değerlendirme" hedefinin keyword ile karşılanamayan kısmı.
İnsan değerlendirici anlamı okur; substring eşleştirici kelimeyi okur.

### Sonuç 3: Geçerlilik ölçülmüyor
Mevcut regression testleri *tutarlılığı* ve *belirli senaryo skorlarını* kilitliyor
ama "bu skorlar uzman yargısıyla örtüşüyor mu?" sorusunu ölçmüyor.

### Önerilen yön: mimariyi koru, dedektörü yükselt
Deterministik skorlama KABUĞUNU koru; kırılgan keyword dedektörlerini kademeli olarak
**LLM tabanlı yapılandırılmış sinyal çıkarımı** ile değiştir:
1. LLM cevabı okur → her sinyal için `{ present: bool, evidenceQuote: string, confidence }`.
2. Bu boolean'lar AYNI deterministik puan sistemine girer (mevcut `add(...)` / `clampScore`).
3. `evidenceQuote` zorunlu → alıntı cevapta yoksa sinyal geçersiz (gaming + halüsinasyon kırılır).
4. `hits`/`misses` denetlenebilirliği korunur.
- Kazanç: anlam-temelli okuma (insan gibi) + deterministik puan (tutarlı) + evidence binding.
- Dikkat: LLM non-deterministik → `temperature=0` + structured output + golden set ile sınırla.
- **Shadow mode önerisi:** önce LLM sinyalleri ÜRETİR ama puanı keyword ile karşılaştırır,
  sapmaları loglar; canlıya almadan kalibre edilir.

### İlk somut adım: Altın set (golden set)
- 15-20 referans cevap (zayıf/orta/güçlü/edge), uzman elle puanı + sinyal işaretlemesi.
- Harness her motor sürümünü sete karşı çalıştırır → (a) self-consistency,
  (b) uzmanla MAE/korelasyon, (c) sinyal precision/recall.
- Aynı ölçütle hem keyword hem LLM dedektörünü karşılaştırmayı sağlar — kanıtlı ilerleme.

### Dosya işaretleri
- Orkestratör: `lib/evaluation/run-draft-evaluation.ts`
- Skorlayıcı: `lib/evaluation/draft-engine.ts` (teknik skor ~387, dedektörler ~2970+)
- Senaryo motoru: `lib/scenario-engine.ts` (2736 satır)
- Senior değerlendirme: `lib/evaluation/senior-review-engine.ts`

---

## Test tabanı (2026-06-20)
- `scripts/*.test.ts` → **36/39 geçiyor.**
- 3 önceden-kırık (benim değişikliklerimden değil; metin/kategori drift'i):
  `neda-candidate-application-experience`, `neda-candidate-report-polish`,
  `senior-review-polish-copy`. Hepsi belirli Türkçe metin/kategori sayısı bekleyen
  brittle "polish" testleri. Düzeltmek için ürün metnini mi yoksa test beklentisini
  mi değiştireceğimiz **ürün kararı** → sana bırakıldı.
- Yapılan tüm değişiklikler sonrası tekrar çalıştırıldı: hâlâ 36/39, **yeni kırık yok.**

---

## Sabah görevi durumu (2026-06-20)

> Zamanlanmış görev 08:30'da çalıştı; 4 iş kolunu sırayla işledi. Hiçbir şey
> commit/push edilmedi. **Test durumu: 37/40 geçiyor, typecheck temiz, yeni
> kırık yok** (golden-set harness eklendi → +1 geçen; aynı 3 brittle test kaldı).

### ✅ Task 1 — Motor: golden-set + keyword iyileştirme
- **Yeni harness:** `scripts/neda-golden-set.test.ts`. Deterministik sabit motoru
  6 referans cevaba (boş/zayıf/orta/güçlü/paraphrase/gaming) karşı çalıştırır;
  self-consistency + ordering hard-assert eder, paraphrase & gaming açıklarını
  raporlar. `expertBand` alanı boş — uzman elle puanı eklenince validity de ölçülür.
- **Ampirik bulgu (harness çıktısı):**
  - PARAPHRASE GAP = **32 puan** (düzeltme öncesi): keyword'lü güçlü cevap
    technical=58, aynı derinlikte keyword'süz cevap=26. Motor analizini KANITLADI.
  - GAMING: anlamsız keyword yığını technical=44 > gerçek zayıf cevap=42.
- **Düzeltme:** `draft-engine.ts` içinde `hasDeepAsyncReasoning` ve
  `hasConcreteStalePrevention` dedektörlerine **co-occurrence regex** eklendi
  (düz Türkçe paraphrase'leri yakalar, tek-keyword gaming'i artırmaz). Sonuç:
  paraphrase gap **32 → 26'ya** indi; gaming sabit (44); ordering korundu.
- **Not:** Bu kademeli bir kazanım. Asıl çözüm hâlâ LLM-sinyal-çıkarımı
  (yukarıdaki "Önerilen yön"). Gaming sorunu (44>42) ancak evidence-binding ile çözülür.

### ◑ Task 2 — Brittle testler (1 düzeltildi, 2 raporlandı)
- **`neda-candidate-application-experience`** — kısmen düzeltildi:
  - Motivasyon "miss" mesajı yeniden yazılmış (copy drift) → test regex'i esnetildi (3 yer).
  - GitHub/çalışma-tarzı içeriği gece birleştirmesiyle `about-you`'ya taşınmıştı;
    test dosya yolları `app/apply/about-you/page.tsx`'e güncellendi (meşru hizalama).
  - **KALAN (dokunulmadı):** `dynamic-scenario-application.tsx` için
    `doesNotMatch(/...isScored|Required|Scored.../i)` guard'ı tetikleniyor. Bu
    kopya değil, adaya skill-internals sızdırmama **semantik kuralı**; `/i`
    bayrağı alan adlarını da yakalıyor. Gerçek kural ihlali mi yoksa fazla geniş
    regex mi → **ürün kararı gerek.**
- **`neda-candidate-report-polish`** — DOKUNULMADI (belirsiz): `buildQuestionCards`
  artık 3 yerine **5 soru** dönüyor (primary+deepDive). Spec "ilk 3 soru farklı
  kategori" diyor, yani 5 tasarım gereği olabilir; ama test `length===3` bekliyor.
  Karar: testi `>=3 + ilk 3 çeşitli`e mi güncelleyelim, yoksa 5 bir regresyon mu?
- **`senior-review-polish-copy`** — DOKUNULMADI (belirsiz): test,
  `dynamic-scenario-application.tsx`'te "Problemi kendi cümlelerimle çerçeveledim"
  gibi **birinci-tekil self-checklist** metni arıyor; dosyada bu metin yok
  (yeniden yazılmış/kaldırılmış). Kasıtlı kaldırma mı regresyon mu belirsiz.

### ✅ Task 3 — UX
- **3a (rapor hızlı görünüm):** İncelendi — rapor **zaten** `DetailsPanel` ile
  hızlı-görünüm-varsayılan + detay-açılır yapısında ("Kanıt detaylarını aç",
  "Teknik cevap detaylarını aç" varsayılan kapalı). Ek riskli değişiklik
  GEREKMEDİ; mevcut tasarım amacı karşılıyor.
- **3b (metin sadeleştirme):** ERTELENDİ. Kopya değişiklikleri brittle
  copy-assertion testlerini (yukarıdaki 3 test) kırma riski taşıyor; ekran-ekran
  dikkatli yapılmalı. Denetimli oturumda yapılması daha güvenli.

### 📋 Task 4 — İlan-import kök-neden analizi ("bazen yanlış okuyor")
> Kod test-kilitli (7 import test dosyası `confidence`/`needsHumanReview`/`value`
> beklentilerini sabitliyor). Denetimsiz değişiklik "yeni kırık" riski taşıdığı
> için sınıflandırıcı KODU değiştirilmedi; aşağıda kök-neden + somut öneri.

**Sorun 1 — `classifyRoleFamily` eşik + sıra kırılganlığı** (`analyze-job-post.ts`):
- Karar saf sayım eşiklerine dayanıyor: `backendScore>=4 && frontendScore>=3 → Full-stack`,
  `backendScore>=3 && >=frontendScore → Backend`, `frontendScore>=2 && >backend → Frontend`...
- **Tek bir fazladan keyword kategoriyi çevirebiliyor.** Örn. "dashboard" + "metrik"
  geçen bir frontend ilanı dataScore alır; "REST API"+"SQL"+"backend" geçen bir
  frontend ilanı backendScore eşiğini aşıp **yanlışlıkla Backend** olabilir.
- **Yakın-beraberlikte sessiz karar:** backend=3, frontend=3 ise ilk eşleşen `if`
  kazanıyor; kullanıcıya "belirsiz" sinyali VERİLMİYOR — yanlış tahmin kendinden
  emin görünüyor. ("bazen yanlış okuyor"un ana kaynağı bu.)

**Sorun 2 — `inferSeniority` çok dar** (`analyze-job-post.ts`):
- Yalnızca açık keyword: `senior`/`mid`/`junior`/`intern`/`stajyer`.
- **Türkçe ve sayısal deneyim ifadelerini KAÇIRIYOR:** "5+ yıl deneyim",
  "en az 3 yıl", "kıdemli", "uzman", "yeni mezun", "0-2 yıl" → hepsi `null` (MISSING).
- **İlk-eşleşme önceliği hatası:** "senior bir ekiple çalışacak junior geliştirici"
  → metinde "senior" geçtiği için yanlışlıkla **Senior** dönüyor.

**Önerilen somut iyileştirmeler (denetimli oturumda, test'lerle):**
1. **Belirsizlik sinyali:** `classifyRoleFamily`'yi skor haritasını da dönecek
   şekilde refactor et; en yüksek iki skor farkı küçükse (örn. ≤1)
   `importContext`'e `roleClassificationAmbiguous: true` + `runnerUpRole` ekle
   ve UI'da "rol belirsiz, doğrulayın" göster. roleFamily DEĞİŞMEZ → düşük risk.
2. **Seniority sözlüğünü genişlet:** sayısal deneyim regex'i (`/(\d+)\s*\+?\s*y[ıi]l/`)
   → 0-2=Junior, 3-5=Mid, 6+=Senior; Türkçe terimler ("kıdemli"→Senior,
   "yeni mezun/stajyer"→Junior/Intern). Yalnızca `null` dönen vakalarda fallback
   olarak ekle (mevcut eşleşmeleri ezme) → dar risk.
3. **Bağlam-yakınlığı:** seniority kelimesini başlık/pozisyon bölümüne yakın ara,
   serbest metinde her yerde değil.
- Her değişiklikten sonra `neda-job-post-import-*.test.ts` (7 dosya) çalıştırılmalı.

### Kullanıcı kararı bekleyenler
1. **Brittle test #2 ve #3:** 5-soru tasarım gereği mi (testi güncelleyelim) ve
   senior self-checklist kasıtlı mı kaldırıldı (testi güncelleyelim) — yoksa regresyon mu?
2. **Brittle test #1 kalan guard:** skill-internals `doesNotMatch` regex'i fazla
   geniş mi, yoksa gerçek bir sızıntıyı mı yakalıyor?
3. **İlan-import:** yukarıdaki 3 iyileştirmeyi uygulayalım mı? (somut örnek ilan
   metni verirsen kalibrasyonu netleşir.)
4. **Motor:** golden-set'e gerçek uzman puanları (`expertBand`) eklersen validity
   ölçümü açılır; LLM-sinyal-çıkarımı PoC'una başlayalım mı?

---

## Oturum Özeti (2026-06-21)

> Bu gün: aday başvuru raporu tasarımı (Design A), dev rapor dosyasının
> modüllere bölünmesi, ve app geneli karanlık/aydınlık tema. Test durumu tüm gün
> **37/40** (3 önceden-kırık brittle test, yeni kırık eklenmedi); typecheck temiz.

### 1. Aday raporu tasarımı — "Design A: Yönetici Özeti"
3 farklı yön mockup'landı; **A (Yönetici Özeti)** seçildi. Uygulananlar
(`components/company/report/candidate-report-redesign.tsx`):
- **Hero:** segment-renkli "verdict bandı" + segment mührü + **5'li KPI ızgarası**
  (Segment / Teknik sinyal / Rol uyumu / Görüşme önceliği / Kanıt durumu),
  her KPI ayrık kategori renginde (mor/mavi/teal/amber/yeşil).
- **30 saniye özeti:** soluk satırlardan göze çarpan **ikon-kartına** dönüştü
  (Neden=yeşil, Risk=amber, İlk soru=mavi, Dayanak=mor).
- **Bölüm başlıkları:** her bölüm ikon + renkli başlık şeridiyle ayrışıyor
  (Mülakat=mavi, Scorecard=teal, Sinyaller=mor, Kanıt Kasası=amber).
- **Scorecard:** skorlara renkli seviye etiketi (güçlü/orta/doğrulanmalı) + renkli çubuk.
- **Beyaz azaltma:** canvas %97→%94 koyulaştı, kart/bölüm gövdeleri soft tonlandı.
- **ÖNEMLİ:** Bu redesign `NEXT_PUBLIC_ENABLE_NEDA_CANDIDATE_REPORT_REDESIGN=true`
  flag'i ile aktif. `.env`'de bu satır olmalı (yoksa eski sade rapor görünür).

### 2. Dev rapor dosyası bölündü (5453 → 4880 satır)
`candidate-report-redesign.tsx` hairball'undan **leaf modüller** çıkarıldı
(döngüsel import'u önlemek için tek yönlü bağımlılık):
- `report-theme.ts` — renk/tone/segment/kategori sistemi
- `report-format.ts` — etiket/tone/variant (listPriorityLabel, scoreTone…)
- `report-text.ts` — saf metin yardımcıları (compactSummary, dedupeStrings…)
- `report-types.ts` — tüm model tipleri + sabitler
- `report-ui.tsx` — paylaşılan yaprak bileşenler (SimpleList, CompactFact…)
- Ölü kod temizliği: ~290 satır + 2 ölü dosya (scenario-summary, verify-voice-section) silindi.
- **Kalan (yarım):** view bileşenleri (TechnicalReviewView, DecisionHeader vb.) hâlâ
  ana dosyada — tightly-coupled web; leaf'ler hazır olduğu için sonra güvenle ayrılabilir.

### 3. Karanlık / Aydınlık tema (app geneli) — YENİ
- **Altyapı:** Tailwind `darkMode: "class"` + CSS değişkenli token sistemi
  (`globals.css` `:root` + `.dark`), tema toggle (`components/theme-toggle.tsx`,
  firma header'ında 🌙), localStorage kalıcılık, flash önleme (layout inline script).
- **App geneli güvenli dönüşüm (ışık modu birebir korundu):**
  `bg-white→bg-card`, `border-slate-*→border-border`, `bg-slate-50/100`+dark,
  `text-slate-500..950`+dark, `bg-foreground text-white→text-background`,
  kategori tintleri (emerald/amber/sky/…-50/100 + text + border) +dark.
- **Bileşenler:** Button, Badge, Input, Select, Textarea, Disclosure vb. token/dark'a çevrildi.
- **Sabit-renk accent'ler korundu:** `bg-emerald-500`/`bg-slate-900` + `text-white` (doğru olanlar).
- Kapsam: firma paneli, rapor, ilan listesi/wizard, başvuru akışı, auth, aday/admin.

### Kurulum / demo (clear sonrası hatırlatma)
- Çalıştırma: `npm install && npm run prisma:sync && npx prisma db seed && npm run dev` (port 3000).
- `.env`: `DATABASE_URL="file:./dev.db"` + `NEXT_PUBLIC_ENABLE_NEDA_CANDIDATE_REPORT_REDESIGN=true` + (varsa) `OPENAI_API_KEY`.
- Demo giriş: `admin@neda.local`/`admin1234` (sen değiştirmiş olabilirsin), `company@neda.local`/`company1234` (PixelForge Games, yayında ilan + 12 aday), `candidate@neda.local`/`candidate1234`.
- **Uyarı:** test paketini çalıştırmak `dev.db`'yi mutasyona uğratıyor (demo kullanıcıları silebiliyor) — testler ayrı DB'ye taşınmalı.

### Sıradakiler
- ~~Rapor: hero içi ProfileFit/Insight kartları + kalan bölümlerin Design-A'ya tam çevrimi; yazdırma düzeltmesi.~~ ✅ (2026-06-22, aşağıya bak)
- Bölme: view bileşenlerini (TechnicalReviewView, DecisionHeader…) ayrı dosyalara taşımak.
- Dark mode: gözden kaçan tek tük ton olursa düzelt (bugün 600→950 + kategori tintleri kapsandı).
- Motor: golden-set'e uzman etiketi (validity), LLM-sinyal-çıkarımı PoC.
- İlan-import sağlamlaştırma (root-cause analizi yukarıda).

---

## Oturum Özeti (2026-06-22) — Rapor Design-A tamamlama + yazdırma

> "Bitmemiş işlerden sırayla" → İş 1 (Rapor) bitti. Tek dosya değişti (rapor +
> globals.css + layout.tsx). Typecheck temiz; dev derleme temiz; **rapor her iki
> görünümde de 200 render** (özet + teknik), error-boundary yok.

### 1. Yazdırma düzeltmesi (dark mode bug'ı) ✅
- **Bug:** Dark mode aktifken yazdırınca `@media print` zemini beyaza zorluyordu
  ama `--foreground` (ve `bg-card`/`bg-muted`/`border` token'ları) dark değerde
  kalıyordu → beyaz kâğıda açık metin = okunmaz; kartlar koyu basıyordu.
- **Çözüm (iki katman):**
  1. `globals.css` `@media print` içine `:root, .dark { ...light paleti... }`
     override → token tabanlı tüm sınıflar yazdırmada açık moda döner.
  2. `layout.tsx` inline script'e `beforeprint`/`afterprint` → `<html>`'den `dark`
     sınıfını geçici kaldırır (CSS değişkeniyle yakalanamayan `dark:` önekli
     utility'ler de — ör. `dark:bg-emerald-950` — açık bassın), sonra geri koyar.

### 2. Hero içi ProfileFit/Insight kartları → Design-A ✅
- `ProfileFitSummaryCard` ("Profil ve Uyum") ve `CandidateInsightCards` ("Sinyal
  Özeti") hero'daki tek sade öğelerdi (düz `border-t`, ikonsuz). Her ikisine
  **renkli ikon çipi + renkli eyebrow + soft kategori tinti** (bordürlü kart):
  ProfileFit → indigo + `Fingerprint`, Insight → teal + `Radar`.

### 3. Teknik İnceleme sekmesi → Design-A tam çevrim ✅
- Özet sekmesi zaten `ReportDetailGroup` (renkli başlık şeridi+ikon) kullanıyordu;
  **Teknik sekmesinin 9 bölümü** hâlâ eski sade `border-border/70 bg-card` kalıbındaydı.
  Hepsi `ReportDetailGroup`'a çevrildi, her birine ayrık kategori rengi + ikon:
  Teknik Özet(blue/Brain), Görüşme Paketi(indigo/MessageSquareText),
  Ham Cevaplar(teal/FileText), Sahiplenme(amber/HelpCircle),
  Ek Rol Sinyali(violet/Languages), Proje Kanıtı(green/Github),
  Alan Skorları(teal/BarChart3), Kanıt Haritası(indigo/Layers),
  Sinyaller(violet/Radar), Doğrulama(green/ShieldCheck).
- `TechnicalReviewHeader` kasıtlı bırakıldı (sayfa hero'su, content-group değil).
- `ReportDetailGroup`'a additive `headerActions?: ReactNode` prop'u eklendi →
  renkli badge/mini-metrik sağ üstte korunur (ownership skoru, English metrikleri).
- İç kartların arka planı `bg-muted/10` → `bg-card` (slate tint gövdesinde belirgin).

### Kalan (İş 1 dışı, sıradaki işler)
- Bölme: view bileşenlerini ayrı dosyalara taşımak (İş 2).
- Motor / İlan-import (yukarıdaki maddeler).
