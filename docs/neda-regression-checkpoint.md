# NEDA — Evaluation & Scenario Engine Regression Checkpoint

## Amaç

NEDA’nın temel prensibi:
“NEDA karar vermez; karar vericilere açıklanabilir aday kanıtı sunar.”

Bu dokümanın amacı, NEDA değerlendirme motorunda ve Senaryo Motoru v2’de doğrulanan kritik davranışların korunmasını sağlamaktır.

## Doğrulanan Kalibrasyon Davranışları

### Kısa ama güçlü cevap

Beklenen:
- Kısa ama bağlamsal teknik cevap cezalandırılmaz.
- Evidence density yüksek olabilir.
- Segment A veya güçlü B olabilir.
- Overall Fit 85+ olabilir.
- scoreCapsApplied false kalabilir.

Güçlü sinyal örnekleri:
- source of truth
- idempotency
- audit/correlation id
- reconciliation
- rollback
- API contract
- production readiness
- somut kanıt sırası

### Kısa ve genel cevap

Beklenen:
- Düşük skor.
- Segment D veya düşük C.
- evidenceDensityOverall low.
- followUpSeverity required.
- scoreCapsApplied true.
- Overall Fit yaklaşık 40–55.

### Uzun ama boş cevap

Beklenen:
- overallAnswerClass long_generic.
- longButGenericDetected true.
- evidenceDensityOverall low veya medium-low.
- followUpSeverity required.
- scoreCapsApplied true.
- Overall Fit 50–60.
- Segment C veya D.
- Uzunluk skoru şişirmemeli.

### Weak / Mixed Generic Senior Answer Cap

Beklenen:
- evidenceDensityOverall low.
- shortAnswerRisk true.
- followUpSeverity required.
- Cevapların çoğu generic/evidence none-low ise overall skor 60 üstüne çıkmamalı.
- weakMixedGenericCapApplied true.
- ownership/workStyle/öz-beyan teknik zayıflığı kurtarmamalı.

## Senior Fullstack / SaaS Güçlü-Zayıf Ayrımı

### Güçlü aday

Beklenen güçlü sinyaller:
- billing plan / permission source of truth
- API permission contract
- feature flag etkisi
- migration / backward compatibility
- rollback
- audit/correlation id
- reconciliation
- observability / monitoring
- idempotency
- production rollout
- ekip standardı / guardrail
- junior/mid feedback kalitesi

Beklenen sonuç:
- Overall Fit 85+
- Segment A
- evidenceDensityOverall high
- overallAnswerClass long_strong
- weakMixedGenericCapApplied false
- scoreCapsApplied false

Doğrulanmış örnek sonuç:
- Güçlü Senior Fullstack/SaaS aday 91/A aldı.

### Zayıf/yüzeysel aday

Zayıf sinyal örnekleri:
- “Cache temizliği işe yarayabilir.”
- “Frontend ve backend birlikte kontrol edilmeli.”
- “Test ortamında denenmeli.”
- “Ekiple birlikte review yapılmalı.”
- source of truth, rollback, audit, reconciliation, migration yok.

Beklenen sonuç:
- Overall Fit 45–60
- Segment C/D
- Düşük güven
- Manuel inceleme gerekir
- weakMixedGenericCapApplied true

Doğrulanmış örnek sonuç:
- Zayıf Senior Fullstack/SaaS aday 57/C aldı.

## Senaryo Motoru v2 Kuralları

Scenario Engine v2 şu üç değişkeni birlikte dikkate almalıdır:
- roleFamily
- sector
- seniority

Aşağıdaki ekranlar aynı templateId/version’dan beslenmelidir:
- scenario suggestion card
- Detayı gör ekranı
- Kanıt beklentileri
- Aday önizlemesi
- Adaya hazır paket
- Candidate apply screen
- Evaluation metadata

Kart doğru ama detay yanlış olmamalıdır.

## Senior / Mid / Junior Ayrımı

### Senior aday

Senior adaya junior/mid task verilmemelidir.
Beklenen format:
- review simulation
- decision simulation
- incident reasoning
- architecture / production readiness değerlendirmesi
- junior/mid çözümünü teknik lider gibi inceleme

Senior cevap alanları:
- Çözümde doğru bulduğun noktalar
- Eksik/riskli gördüğün noktalar
- Production’a almadan önce ne isterdin?
- Junior/Mid geliştiriciye nasıl feedback verirdin?
- Kalıcı çözüm veya ekip standardı önerin nedir?

### Junior/Mid aday

Junior/Mid adaylara senior review alanları verilmemelidir.
Beklenen cevap alanları:
- Problem analizi
- Debugging / inceleme yaklaşımı
- Önerilen çözüm
- Opsiyonel kod / pseudo-code

## Doğrulanan Senaryo Motoru Testleri

### Frontend / Gaming / Mid

Beklenen:
- canlı oyuncu metrikleri
- gaming dashboard
- stale response
- cache
- async API
- state management
- metric freshness
- loading/error state

Görünmemesi gerekenler:
- CRM
- abonelik
- ödeme webhook
- backend subscription state

Durum: Geçti.

### Fullstack / E-commerce / Mid

Beklenen:
- ödeme sonrası order status
- customer UI
- admin panel
- API
- DB
- sipariş / ödeme state tutarlılığı
- fullstack debugging

Görünmemesi gerekenler:
- sadece frontend senaryosu
- sadece backend senaryosu
- senior review alanları

Durum: Geçti.

### Fullstack / SaaS / Senior

Beklenen:
- billing plan
- permission contract
- feature flag
- API permission endpoint
- source of truth
- migration
- rollback
- observability
- team standard
- Senior Review Simulation

Durum: Geçti.

### Backend / Fintech / Senior

Beklenen:
- payment callback
- transaction state
- ledger consistency
- duplicate webhook
- idempotency
- audit trail
- reconciliation
- rollback / compensating action

Görünmemesi gerekenler:
- CRM
- mobil uygulama yeni paket
- abonelik tablosu
- subscription_package_id
- CRM webhook
- Telecom

Durum: İlk testte sızıntı vardı, düzeltme sonrası geçti.

### Backend / Logistics / Mid

Beklenen:
- shipment status
- carrier API
- route update event
- ETA
- delayed tracking
- operation panel
- customer tracking screen
- event ordering
- stale event / retry
- background job

Görünmemesi gerekenler:
- CRM
- abonelik
- subscription
- payment success
- billing plan
- permission contract
- ledger

Durum: İlk testte sızıntı vardı, düzeltme sonrası geçti.

### Frontend / SaaS / Junior

Beklenen:
- Junior frontend state/debugging
- filtre değişiminde eski veri
- dashboard kartları / liste-tablosu
- API response sırası
- loading/error state
- component state
- form validation

Görünmemesi gerekenler:
- Senior Review
- rollback
- reconciliation
- ledger
- CRM
- transaction state
- production rollout

Durum: Geçti.

## UX / Copy Kararları

### Senior step label değişiklikleri

Senior aday akışında:
- “Liderlik” yerine “Kararı Sahiplenme”
- “Liderlik Tarzı” yerine “Teknik Karar Eğilimi”

### Teknik Karar Eğilimi

Bu bölüm kesin liderlik kanıtı değildir.
Öz-beyan / eğilim sinyalidir.
Overall skoru tek başına kurtarmamalıdır.

### Senior cevap kontrolü checklist

Senior Review Simulation’da checklist:
- Problemi kendi cümlelerimle çerçeveledim
- Hangi teknik kanıta bakacağımı belirttim
- En az bir production riskini açıkladım
- Hızlı fix / kalıcı çözüm ayrımını yaptım
- Ekip standardı veya guardrail önerdim

Senior checklist’te görünmemesi gereken:
- Kod/pseudo-code opsiyonel olarak eklendi

## Rapor Dili Kuralları

### Güçlü aday dili

Gerçekten güçlü adaylarda kullanılabilir:
- Teknik sinyal güçlü
- Sistematik düşünüyor
- Teknik veri akışı güçlü
- Bağlamsal senior anchor sinyalleri güçlü
- Hemen görüşülmeli

### Zayıf/generic aday dili

Zayıf/generic adaylarda kullanılmalı:
- Teknik derinlik sınırlı
- Test kanıtı sınırlı
- Manuel inceleme gerekir
- Görüşmede doğrulanmalı
- Genel farkındalık var; senior teknik kanıt sınırlı

Zayıf adaylarda kullanılmamalı:
- Hemen görüşülmeli
- Teknik sinyal güçlü
- Kısa ama nokta atışı teknik sinyal
- Bağlamsal senior anchor sinyalleri güçlü

## Anchor / Follow-up Display Normalization

Internal anchor id aynı kalabilir; ancak raporda kullanıcıya görünen label sektör bağlamına göre normalize edilmelidir.

### SaaS / Fullstack

Yanlış:
- subscription state and CRM webhook check

Doğru:
- billing plan / permission state consistency

### Fintech / Backend

Doğru:
- transaction / ledger state consistency
- payment callback / transaction event

### Logistics / Backend

Doğru:
- shipment / carrier status consistency
- shipment status / route event

### Telecom / Backend

CRM / subscription label’ları kalabilir.

## Kritik Regression Test Listesi

Her büyük değişiklikten sonra şu testler yeniden çalıştırılmalıdır:

### Kalibrasyon testleri

- Kısa güçlü senior cevap → A / yüksek skor
- Kısa genel senior cevap → D / düşük skor
- Uzun ama boş cevap → C / capped
- Weak mixed generic senior cevap → C / capped
- Güçlü Senior Fullstack/SaaS → A / yüksek skor
- Zayıf Senior Fullstack/SaaS → C / capped

### Senaryo motoru testleri

- Frontend / Gaming / Mid
- Fullstack / E-commerce / Mid
- Fullstack / SaaS / Senior
- Backend / Fintech / Senior
- Backend / Logistics / Mid
- Frontend / SaaS / Junior

### UX/copy testleri

- Senior step labels doğru mu?
- Senior checklist doğru mu?
- Junior/Mid pseudo-code alanı bozulmadı mı?
- Weak/generic rapor dili temkinli mi?
- Güçlü aday rapor dili güçlü kalıyor mu?
- Sector-specific anchor/follow-up label sızıntısı var mı?

## Şu Anki Checkpoint Kararı

Başarılı kabul edilen modüller:
1. Kısa Cevap Kalibrasyonu v1
2. Long Generic Cap
3. Weak / Mixed Generic Senior Cap
4. Senior Review Simulation v1
5. Senior Fullstack / SaaS güçlü-zayıf ayrımı
6. Scenario Engine v2 role / sector / seniority foundation
7. Template binding fix
8. Senior aday formu mini polish
9. Rapor dili temel polish

## Kalan TODO’lar

- Zayıf aday raporunda “En güçlü sinyal” başlığı yumuşatılabilir.
- 1–5 Teknik Karar Eğilimi ileride trade-off bazlı, daha az manipüle edilebilir bir forma dönüştürülebilir.
- Çözümü sahiplenme / dinamik follow-up fikri ayrı ürün başlığı olarak konuşulacak.
- Senaryo Motoru v2 için daha fazla sektör/rol template’i ileride genişletilecek.
- Bu regression checklist ileride otomatik test suite’e bağlanmalı.
