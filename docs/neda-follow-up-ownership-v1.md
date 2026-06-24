# NEDA Follow-up & Ownership v1

## 1. Amaç

Follow-up sistemi, adayın ana teknik senaryo cevabını gerçekten sahiplenip sahiplenmediğini anlamak için kullanılan doğrulama katmanıdır.

Follow-up'ın amacı yalnızca ikinci bir yazılı sınav yapmak değildir.

Amaç:
- Aday ana cevabındaki teknik kararı açıklayabiliyor mu?
- Ana cevap ile follow-up cevabı tutarlı mı?
- Aday somut teknik kanıt verebiliyor mu?
- Aday kararının riskini ve alternatiflerini anlayabiliyor mu?
- Adayın cevabı gerçekten kendisine ait bir düşünme sürecini gösteriyor mu?
- Firma görüşmesinde hangi noktalar doğrulanmalı?

## 2. Ownership nedir?

Ownership, adayın teknik kararını sahiplenme düzeyidir.

Aday sadece "şunu yaparım" demekle kalmamalı; neden öyle yaptığını, hangi riski aldığını, hangi kanıtla karar vereceğini ve karar bozulursa ne yapacağını açıklayabilmelidir.

Ownership sinyalleri:
- Hangi kaydı veya servisi source of truth kabul edeceğini açıklamak
- Rollback veya reconciliation kararını hangi koşulda vereceğini ayırmak
- Hangi log/API/DB/event kaydına bakacağını söylemek
- Hızlı fix ile kalıcı çözüm arasındaki trade-off'u açıklamak
- Production riski, observability, monitoring veya guardrail düşünmek
- Junior/mid geliştiriciye kararı nasıl aktaracağını göstermek

Firma ekranında "ownership" teknik terimi yerine şu başlıklar kullanılabilir:
- Kararı Sahiplenme
- Teknik Karar Güveni
- Cevabı Sahiplenme Güveni

## 3. Follow-up neden hassas?

Aday ana senaryo cevabını yapay zeka ile doldurabilir.
Aynı şekilde follow-up cevabını da yapay zeka ile doldurabilir.

Bu nedenle her follow-up cevabı doğrudan yüksek puan artırıcı olarak kullanılmamalıdır.

Follow-up'ın değeri, sorunun adayın önceki cevabına ne kadar bağlı olduğuna göre değişir.

## 4. Follow-up türleri

### 4.1 Genel follow-up

Genel bilgi veya genel problem çözme sorularıdır.

Örnek:
- Bu problemi nasıl çözersin?
- Hangi testleri yazarsın?
- Hızlı çözüm ile kalıcı çözüm arasındaki fark nedir?

Bu sorular yapay zeka ile kolay cevaplanabilir.

Etkisi:
- Teknik puana doğrudan etkisi düşük veya yok
- Evidence confidence / ownership confidence üzerinde orta etki
- Görüşmede doğrulama ihtiyacını etkileyebilir

### 4.2 Cevaba bağlı follow-up

Adayın ana cevabında söylediği teknik kararı açtırır.

Örnek:
- Cevabında rollback ve reconciliation'dan bahsettin. Bu senaryoda hangi durumda rollback, hangi durumda reconciliation tercih ederdin?
- Source of truth olarak backend endpoint'i söyledin. DB state ile endpoint cevabı çelişirse hangisini önce doğrularsın?

Bu sorular adayın kendi cevabına bağlı olduğu için daha değerlidir.

Etkisi:
- Teknik puana sınırlı ama anlamlı etki edebilir
- Ownership confidence üzerinde yüksek etki
- Görüşme aksiyonunu etkiler

### 4.3 Çelişki / sahiplenme follow-up'ı

Adayın önceki cevabındaki kararı zorlayan veya çelişkiyi açtıran sorulardır.

Örnek:
- Feature flag yeni değeri gösteriyor ama backend endpoint eski değeri dönüyor. Bu durumda önce hangi kaydı doğru kabul edersin?
- Cevabında rollback planı gerektiğini söyledin. Bu senaryoda rollback yapmak kullanıcı verisi açısından hangi riski doğurur?

Bu sorular en güçlü sahiplenme sinyalini üretir.

Etkisi:
- Teknik puana orta düzeyde etki edebilir
- Ownership confidence üzerinde çok yüksek etki
- Verify Voice veya canlı görüşme gerekliliğini belirgin etkiler

## 5. Follow-up Derinliği nasıl ölçülür?

Follow-up Derinliği 5 alt sinyalden oluşur.

### 5.1 Ana cevaba bağlılık

Aday follow-up'ta kendi ana cevabındaki teknik kararı sürdürüyor mu?

- 0: Ana cevaptan kopuk
- 5: Ana cevaba genel bağlı
- 10: Ana cevabındaki teknik kararı doğrudan açıklıyor

### 5.2 Somut teknik kanıt

Aday log, API response, DB state, event, audit, request id gibi somut kanıt veriyor mu?

- 0: "kontrol ederim" düzeyi
- 5: genel log/API ifadesi var
- 10: hangi log/API/DB/event kaydına bakacağını söylüyor

### 5.3 Karar kriteri

Aday hangi durumda hangi kararı vereceğini ayırıyor mu?

- 0: "duruma göre bakarım"
- 5: hızlı fix / kalıcı çözüm ayrımı var ama yüzeysel
- 10: rollback, reconciliation, idempotency, retry gibi kararları koşula bağlayabiliyor

### 5.4 Trade-off farkındalığı

Aday çözümün riskini, maliyetini, kullanıcı etkisini veya production etkisini görüyor mu?

- 0: trade-off yok
- 5: riskten genel bahsediyor
- 10: risk, hız, güvenilirlik ve kullanıcı etkisini birlikte değerlendiriyor

### 5.5 Sahiplenme dili

Aday cevabı ezber gibi mi, kendi kararı gibi mi anlatıyor?

- 0: genel/kaçamak
- 5: kısmen kendi cümleleriyle
- 10: kısa, net, kararını savunuyor

## 6. Follow-up sınıfları

Follow-up cevabı şu sınıflardan birine yerleştirilir:

### strong_ownership

Aday kararını somut kanıtla savunur.

Etkisi:
- scoreImpact: +3 / +5 arası
- ownershipConfidence: high
- verificationNeed: azalabilir

### partial_ownership

Aday bazı kararları açıklar ama kritik noktalar belirsiz kalır.

Etkisi:
- scoreImpact: 0 / +2 arası
- ownershipConfidence: medium
- verificationNeed: devam eder

### generic_repetition

Aday ana cevaptaki genel ifadeleri tekrar eder.

Etkisi:
- scoreImpact: 0 veya -2
- ownershipConfidence: low/medium
- verificationNeed: artar

### contradiction

Aday follow-up'ta ana cevabıyla çelişir.

Etkisi:
- scoreImpact: -3 / -5 arası
- ownershipConfidence: low
- verificationNeed: yüksek

### not_answered

Aday cevaplamaz veya cevap çok belirsiz kalır.

Etkisi:
- scoreImpact: düşük/negatif
- ownershipConfidence: low
- verificationNeed: yüksek

## 7. Puana etkisi

Follow-up ana teknik skoru ezip geçmemelidir.

Ana teknik skor, adayın ana senaryo cevabından gelir.

Follow-up:
- teknik skora sınırlı etki eder
- evidence confidence etkiler
- ownership confidence etkiler
- final recommendation ve interview action etkiler
- Verify Voice ihtiyacını etkiler

Önerilen sınırlar:

Yazılı follow-up:
- Teknik Performans etkisi: maksimum +/-5
- Genel Uygunluk etkisi: maksimum +/-8
- Evidence/Ownership Confidence etkisi: güçlü

Verify Voice follow-up:
- Teknik Performansı doğrudan değiştirmez veya çok sınırlı etkiler
- Ownership Confidence'ı belirgin etkiler
- Görüşme Aksiyonu'nu etkiler
- Firma raporunda doğrulama notu üretir

## 8. Ownership ölçülmediyse ne olacak?

Ownership ölçülmediyse 0 puan sayılmamalıdır.

"0" değeri adayın sahiplenemediği anlamına gelebilir. Eğer sistem ownership alanını gerçekten ölçmediyse bu "not_measured" olmalıdır.

Kural:
- Ownership ölçüldüyse puana sınırlı dahil edilebilir.
- Ownership ölçülmediyse 0 ile sert ceza verilmez.
- Ownership ölçülmediyse "Görüşmede Doğrula" veya "Verify Voice ile doğrula" sinyaline dönüşür.

## 9. Teknik Performans ve Genel Uygunluk ayrımı

NEDA'da Teknik Performans ve Genel Uygunluk ayrı okunmalıdır.

Teknik Performans:
- ana teknik senaryo cevabı
- senior review puanı
- problem framing
- technical diagnosis
- architecture trade-off
- production readiness
- kanıt akışı

Genel Uygunluk:
- teknik performans
- GitHub/proje kanıtı
- motivasyon
- çalışma tarzı
- ownership/follow-up
- evidence confidence
- Verify Voice sonucu

Güçlü teknik aday, GitHub veya ownership henüz otomatik doğrulanmadığı için sert biçimde düşürülmemelidir.
Bu eksikler "Görüşmede Doğrula" veya "Verify Voice ile Doğrula" sinyaline dönüşmelidir.

## 10. Segment davranışı

GitHub incelemesi veya ownership doğrulaması aktif değilse, güçlü teknik aday gereksiz yere A segmentinden düşürülmemelidir.

Örnek güçlü senior aday:
- Teknik Performans: 95
- Genel Uygunluk: 85-88
- Segment: A
- Liste Önceliği: Öncelikli Aday
- Görüşme Aksiyonu: Görüşmede Doğrula
- Güven: Orta

## 11. Verify Voice bağlantısı

Verify Voice, follow-up sahiplenmesini ölçmek için güçlü bir katmandır.

Verify Voice:
- adayın yazılı cevabını sözlü olarak sahiplenip sahiplenemediğini ölçer
- ana teknik skoru doğrudan yeniden yazmaz
- ownership confidence, evidence confidence ve görüşme aksiyonunu etkiler
- firma raporunda doğrulama notu üretir

## 12. Firma raporunda görünüm

Firma şu ayrımı net görmelidir:

- Teknik Senaryo Performansı
- Genel Uygunluk
- Kararı Sahiplenme Güveni
- Görüşme Aksiyonu
- Verify Voice ihtiyacı

Örnek:
"Teknik cevap güçlü; ancak karar sahiplenme sinyali henüz yazılı follow-up veya Verify Voice ile tam doğrulanmadı. Bu nedenle aday A segmentte kalır, fakat görüşmede source of truth ve rollback kararları doğrulanmalıdır."

## 13. Kapsam dışı

Bu doküman kod implementasyonu değildir.
Bu doküman:
- scoring motorunu doğrudan değiştirmez
- Verify Voice teknik entegrasyonu yapmaz
- Human Report UI değişikliği yapmaz
- Prisma migration içermez
- follow-up sorularını hemen üretmez

Bu doküman, ileride yapılacak Follow-up Ownership Calibration implementasyonu için ürün karar kaydıdır.

## 14. İlk uygulama önerisi

İlk implementasyon aşaması şu şekilde olabilir:

1. Ownership alanında "not_measured" desteği eklenir.
2. Follow-up türleri sınıflandırılır:
   - generic
   - answer_bound
   - contradiction_probe
   - voice_ownership
3. Follow-up depth alt sinyalleri hesaplanır.
4. Follow-up scoreImpact sınırlı tutulur.
5. OwnershipConfidence ve EvidenceConfidence ayrıştırılır.
6. Genel Uygunluk ve Teknik Performans ayrı gösterilir.
7. Güçlü teknik adaylar ownership ölçülmediği için sert cezalandırılmaz.
8. Verify Voice, puandan çok güven ve aksiyon katmanı olarak bağlanır.
