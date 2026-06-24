# NEDA AI Scenario Generation v1

## 1. Problem

Yeni İlan Analizi ekranında firma bağlamı, rol, sektör ve teknik beklentiler giriliyor.
Mevcut senaryo üretimi kullanılabilir ama hâlâ template/deterministic kokusu taşıyor.

Örnek:
NovaRetail / E-commerce / Mid Backend rolü için order/payment/inventory bağlamı girildi.
Ancak üretilen senaryoda CRM/paket/mobil uygulama gibi daha genel veya eski template hissi veren ifadeler görüldü.

Bu, firmanın kişisel deneyimini zayıflatır.
Firma kendi iş problemine özel bir test bekler.

## 2. Ürün kararı

Senaryo sorusu oluşturma motoru AI destekli hale getirilecek.

Amaç:
- Firma bağlamını daha iyi anlamak
- Rol/kıdem/sektör özelinde daha gerçekçi senaryo üretmek
- Aynı role farklı firmalar için farklı senaryolar üretmek
- Template kokusunu azaltmak
- Adaya daha gerçek iş problemi sunmak
- Mülakat ve rapor kalitesini artırmak

## 3. AI ne üretecek?

AI şu alanları üretebilir:

1. Firma bağlamı özeti
2. Gerçek iş problemi
3. Senaryo başlığı
4. Bildirilen problem
5. Adaydan beklenen görev
6. Güçlü cevap sinyalleri
7. Zayıf cevap sinyalleri
8. Ölçülecek ana yetenekler
9. Destekleyici yetenek önerileri
10. Follow-up / doğrulama soruları
11. Scenario engine brief
12. Zorluk seviyesi varyasyonları:
    - hızlı
    - dengeli
    - ayırt edici

## 4. NovaRetail örneği

Mevcut bağlam:
- E-commerce / Retail Tech
- Mid Backend Developer
- Sipariş, ödeme, stok servisleri
- Ödeme başarılı ama stok/sipariş state güncellenmiyor
- Retry/idempotency/veri tutarlılığı önemli

AI destekli senaryo başlıkları:

Hızlı:
"Ödeme başarılı ama sipariş beklemede: İlk kanıt kontrolü"

Dengeli:
"Payment success sonrası inventory update gecikiyor: Order/payment/inventory state tutarsızlığı analizi"

Ayırt edici:
"Duplicate payment callback stokun iki kez düşmesine neden oluyor: idempotency ve event consistency tasarımı"

## 5. AI ile daha iyi bildirilen problem örneği

"Bir müşteri ödeme işlemini başarıyla tamamlıyor. Payment servisinde transaction status = success görünüyor. Ancak order servisinde sipariş bazı kullanıcılarda pending kalıyor ve inventory servisinde stok düşümü gerçekleşmemiş görünüyor. Operasyon panelinde aynı sipariş için ödeme başarılı, stok güncellenmemiş ve sipariş beklemede görünüyor."

Bu problem, CRM/paket gibi bağlam dışı ifadelerden daha role/firma özel olur.

## 6. Güçlü cevap sinyalleri

AI güçlü cevap sinyallerini role/firma özel üretmeli.

NovaRetail örneği:
- Payment transaction status, order state ve inventory movement kayıtlarını aynı orderId/transactionId üzerinden karşılaştırır.
- Payment success kaydını tek başına yeterli görmez; order ve inventory state ile tutarlılık arar.
- Duplicate callback veya retry durumunda stokun iki kez düşmesini engellemek için idempotency key veya processed event kontrolü önerir.
- Geçici çözüm olarak etkilenen siparişleri reconcile eder; kalıcı çözüm olarak event processing, retry policy, idempotent handler ve monitoring önerir.
- Hangi verinin doğru kaynak kabul edileceğini gerekçelendirir.

## 7. Zayıf cevap sinyalleri

NovaRetail örneği:
- "Loglara bakarım" deyip hangi log/API/DB kaydını kontrol edeceğini söylemez.
- Payment success gördüğü anda siparişi başarılı kabul eder, order/inventory state tutarsızlığını sorgulamaz.
- Duplicate callback veya retry riskini düşünmez.
- Geçici manuel düzeltme ile kalıcı sistem çözümünü ayırmaz.
- Stokun iki kez düşmesi veya hiç düşmemesi gibi production risklerini fark etmez.

## 8. Guardrails

AI senaryo üretirken:
- Role/sector dışına çıkmamalı.
- Firma bağlamında olmayan domain entity icat etmemeli.
- E-commerce senaryosunda gereksiz CRM/subscription dili kullanmamalı; input'ta varsa kullanabilir.
- Fintech'te ledger/payment/transaction uygundur.
- SaaS'ta permission/feature flag/billing uygundur.
- Gaming'de game state/session/latency/telemetry uygundur.
- Logistics'te shipment/carrier/ETA uygundur.
- Healthcare'de patient record/privacy/audit uygundur.
- Adayı hukuki/kişisel hassas alanlarla değerlendirmemeli.
- Scoring kararını AI vermemeli; AI scenario brief üretir.
- Deterministic scenario engine validator/guardrail korumalı.

## 9. AI output schema önerisi

Önerilen JSON:

```json
{
  "companyContextSummary": "string",
  "roleContextSummary": "string",
  "scenarioOptions": [
    {
      "level": "fast | balanced | differentiating",
      "title": "string",
      "reportedProblem": "string",
      "candidateTask": "string",
      "expectedStrongSignals": ["string"],
      "expectedWeakSignals": ["string"],
      "testedSkills": ["string"],
      "supportingSkills": ["string"],
      "followUpSeeds": ["string"],
      "scenarioEngineBrief": "string"
    }
  ],
  "guardrailWarnings": ["string"]
}
```

## 10. Validation

AI output validator olmalı.

Kontroller:
- JSON parse edilebilir mi?
- scenarioOptions 3 seçenek mi?
- roleFamily/seniority/sector ile uyumlu mu?
- domain leakage var mı?
- testedSkills boş mu?
- güçlü/zayıf sinyaller ölçülebilir mi?
- candidateTask aday tarafından anlaşılır mı?
- içerik çok uzun mu?
- bias/hassas alan var mı?
- fallback deterministic scenario engine'e dönebiliyor mu?

## 11. Cache

AI scenario generation cache'lenmeli.

Cache key:
- jobAnalysisId
- company context hash
- role context hash
- model
- prompt version
- schema version

Aynı ilan analizinde tekrar tekrar OpenAI çağrısı yapılmamalı.

## 12. Ürün etkisi

AI scenario generation:
- firmaya daha kişisel deneyim verir
- aday testlerini daha gerçekçi yapar
- Human Report kalitesini artırır
- mülakat sorularını daha iyi besler
- NEDA'nın otomasyon hissini güçlendirir

## 13. Kapsam dışı

Bu doküman implementation değildir.
Bu doküman:
- OpenAI entegrasyonunu hemen eklemez
- scoring değiştirmez
- Human Report AI değiştirmez
- Verify Voice değiştirmez
- UI redesign yapmaz
