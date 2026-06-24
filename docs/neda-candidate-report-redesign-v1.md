# NEDA Candidate Report Redesign v1

## 1. Amaç

NEDA aday raporu ekranı, firma kullanıcısının bir adayı hızlıca anlamasını, karar vermesini ve görüşmede hangi konuları doğrulaması gerektiğini görmesini sağlamalıdır.

Mevcut ekran çok metin yoğun ve parçalı görünmektedir. Yeni ekran, NEDA'nın ürettiği teknik değerlendirme, Human Report, aday özel doğrulama soruları ve aksiyon önerilerini daha profesyonel bir karar paneli olarak sunmalıdır.

Ana hedef:

"İlk 30 saniyede karar, sonraki 3 dakikada kanıt, görüşme öncesi kullanılabilir mülakat rehberi."

## 2. Tasarım problemi

Mevcut aday raporu ekranında görülen temel sorunlar:

- Çok fazla uzun metin aynı anda gösteriliyor.
- Firma hızlıca "bu adayla ne yapmalıyım?" sorusunun cevabını almakta zorlanabilir.
- Teknik performans ve genel uygunluk ayrımı yeterince net değil.
- Segment, liste önceliği ve görüşme aksiyonu aynı bilgi gibi algılanabiliyor.
- Human Report alanları değerli ama görsel hiyerarşi zayıf.
- Adaya özel doğrulama soruları daha görünür ve aksiyon odaklı sunulmalı.
- "Neden Bu Segment?" ve "Neden Bu Aday Seçildi?" bölümleri varsayılan olarak fazla yer kaplayabiliyor.
- Debug/AI/cache bilgileri geliştirme ortamı için gerekli olsa da ürün ekranı hissini bozabiliyor.
- Ekran PDF/print çıktısı için doğal olarak hazırlanmış görünmüyor.

## 3. Hedef kullanıcılar

### 3.1 Recruiter / HR

Recruiter hızlı karar ister:

- Bu aday görüşmeye değer mi?
- Hangi sırada değerlendirilmeli?
- Risk veya belirsizlik nerede?
- Hiring manager'a nasıl özetlenmeli?

Recruiter için önemli alanlar:

- Liste Önceliği
- Görüşme Aksiyonu
- Kısa NEDA özeti
- Rapor hazır durumu
- PDF/Paylaş

### 3.2 Hiring Manager / Teknik Lider

Teknik lider kanıt ister:

- Aday hangi teknik kararları verdi?
- Hangi alanlar eksik?
- Senior seviyede mi?
- Görüşmede ne sorulmalı?

Teknik lider için önemli alanlar:

- Teknik Performans
- Yetkinlik haritası
- Güçlü sinyaller
- Açık kalan teknik noktalar
- Adaya özel doğrulama soruları
- Kanıt güveni

### 3.3 Startup Founder / Küçük ekip yöneticisi

Founder kısa ve aksiyon odaklı karar ister:

- Kimi görüşmeliyim?
- Niye görüşmeliyim?
- Zaman kaybı olur mu?
- Aday potansiyelli mi?

Founder için önemli alanlar:

- Öncelik etiketi
- 3 cümlelik NEDA yorumu
- İlk görüşme sorusu
- PDF/Paylaş

### 3.4 Kurumsal firma / Enterprise

Kurumsal firma açıklanabilirlik ister:

- Değerlendirme tutarlı mı?
- Adaylar aynı kriterlerle mi değerlendirildi?
- Karar savunulabilir mi?
- Rubrik ve kanıt bağlantısı açık mı?

Kurumsal firma için önemli alanlar:

- Neden Bu Segment?
- Kanıt kaynakları
- Değerlendirme boyutları
- Görüşmede doğrulanacak noktalar
- Audit-friendly açıklama

## 4. Ana tasarım prensipleri

### 4.1 Karar önce, detay sonra

Sayfanın en üstü adaya dair hızlı karar vermeyi sağlamalıdır.

Önce:
- Liste Önceliği
- Görüşme Aksiyonu
- Teknik Performans
- Genel Uygunluk
- Kanıt Güveni

Sonra:
- Detaylı açıklamalar
- Segment gerekçesi
- Kanıt listeleri
- Verify Voice bağlamı

### 4.2 Metin azaltılmalı, görsel hiyerarşi artırılmalı

Uzun paragraflar yerine:

- kartlar
- rozetler
- horizontal score bars
- kısa açıklamalar
- collapsible detaylar
- küçük uyarı etiketleri

kullanılmalıdır.

### 4.3 Teknik Performans ve Genel Uygunluk ayrı okunmalı

NEDA'da iki farklı puan ayrımı net görünmelidir:

Teknik Performans:
- adayın teknik senaryo cevabı
- senior review performansı
- problem framing
- technical diagnosis
- architecture trade-off
- production readiness

Genel Uygunluk:
- teknik performans
- GitHub/proje kanıtı
- motivasyon
- çalışma tarzı
- ownership/follow-up
- evidence confidence

Örnek:

Teknik Performans: 95  
Genel Uygunluk: 86  
Kanıt Güveni: Orta

Bu ayrım güçlü teknik adayın neden genel uygunlukta daha temkinli sunulduğunu açıklar.

### 4.4 Firma ekranı "rapor" değil "karar paneli" gibi olmalı

Aday ekranı Hiring Decision Cockpit gibi tasarlanmalıdır.

Firma şu 5 soruya hızlı cevap almalıdır:

1. Bu aday ne kadar güçlü?
2. Teknik olarak ne kadar iyi?
3. Risk veya belirsizlik nerede?
4. Görüşmede ne doğrulanmalı?
5. Sıradaki aksiyon ne?

### 4.5 Detaylar kaybolmamalı ama varsayılan açık olmamalı

NEDA'nın açıklayıcı gücü korunmalıdır. Ancak tüm detaylar ilk ekranda açık olmamalıdır.

Detaylar accordion/collapsible yapıda sunulabilir:

- Adayın Düşünme Biçimi
- Neden Bu Segment?
- Neden Bu Aday Seçildi?
- Teknik Kanıtlar
- Açık Kalan Noktalar
- Verify Voice Bağlamı

### 4.6 Debug ve internal bilgiler üründen ayrılmalı

Geliştirme ortamında AI/cache debug paneli kalabilir. Ancak:

- production'da görünmemeli
- print/PDF çıktısına girmemeli
- firma ekranının ana tasarım hissini bozmamalı

## 5. Yeni bilgi mimarisi

Yeni aday raporu ekranı şu ana bloklardan oluşmalıdır:

1. Üst karar özeti
2. Teknik ve genel skor metrikleri
3. Teknik yetkinlik haritası
4. NEDA kısa yorumu
5. Güçlü sinyal / açık kalan nokta / ilk görüşme sorusu kartları
6. Adaya özel doğrulama soruları
7. Segment ve seçim gerekçesi
8. Kanıt güveni paneli
9. Verify Voice alanı
10. Detaylı Human Report alanları
11. PDF / Yazdır / Paylaş uyumlu çıktı yapısı

## 6. Üst karar özeti

Sayfanın üstünde tek bakışta karar verdiren alan olmalıdır.

Önerilen yapı:

- Aday adı
- Rol
- Firma / ilan bağlamı
- Segment badge
- Liste Önceliği
- Görüşme Aksiyonu

Örnek:

Aday: Sefa Özel  
Rol: Senior Fullstack Developer  
Segment: A  
Liste Önceliği: Öncelikli Aday  
Görüşme Aksiyonu: Görüşmede Doğrula

Kısa açıklama:

"Teknik performans güçlü; karar sahiplenme ve proje kanıtı görüşmede doğrulanmalı."

## 7. Üç ana metrik kartı

Üst alanda 3 net metrik kartı olmalıdır:

### Teknik Performans

Adayın teknik senaryo cevabındaki performansı.

Örnek:
95 / 100  
Güçlü

### Genel Uygunluk

Adayın teknik performans + destekleyici kanıt setiyle genel uygunluğu.

Örnek:
86 / 100  
Orta-yüksek

### Kanıt Güveni

Adayın değerlendirmesinin ne kadar doğrulanmış kanıta dayandığı.

Örnek:
Orta  
GitHub/proje kanıtı ve ownership görüşmede doğrulanmalı.

## 8. Teknik yetkinlik haritası

Radar chart yerine v1'de horizontal bar scorecard önerilir. Bar chart, firma kullanıcıları için daha hızlı okunabilir ve daha az kafa karıştırır.

Örnek:

```text
Problem Framing             100
Technical Diagnosis         100
Architecture Trade-off      100
Production Readiness        100
Feedback Quality             67
Team Guardrail              100
Communication Clarity       100
```

Bu alan:

- seniorScoreBreakdown
- skillAreaScores
- measuredSkillAreas

gibi mevcut output'lardan beslenmelidir.

## 9. Rozetler

Üst özet veya teknik harita altında kısa rozetler olmalıdır.

Örnek rozetler:

- Short but precise
- High evidence
- Verify in interview
- Project proof missing
- Long but low evidence
- Hidden potential
- Low confidence
- Strong production signal
- Source of truth missing
- Follow-up needed

Rozetler teknik ama firma için okunabilir olmalıdır.

Internal terimler görünmemelidir:
- anchor
- weak mixed generic
- cap applied
- evidence density

Bunlar firma diliyle çevrilmelidir.

## 10. NEDA kısa yorumu

Üstte NEDA'nın 3 cümlelik kısa yorumu görünmelidir.

Kural:
- 3 cümle civarında
- kısa ve net
- aday özelinde
- metin bloğu ağır olmamalı
- detaylar aşağıdaki collapsible alanlara bırakılmalı

Örnek:

"Aday, permission state, feature flag ve billing plan ilişkisini birlikte ele alıyor. Teknik cevap güçlü; özellikle source of truth ve production risk farkındalığı olumlu. GitHub/proje kanıtı ve karar sahiplenme görüşmede doğrulanmalıdır."

## 11. Üçlü karar kartı

NEDA kısa yorumunun altında üç kısa kart olmalıdır:

### Güçlü Sinyal

Adaydaki en güçlü aday özelindeki olumlu sinyal.

Örnek:
"Permission state, feature flag ve kullanıcı etkisini birlikte değerlendiriyor."

### Açık Kalan Nokta

Görüşmede doğrulanması gereken ana belirsizlik.

Örnek:
"Hangi kaydı source of truth kabul edeceği gerçek örnekle doğrulanmalı."

### İlk Görüşme Sorusu

Firma görüşmede ilk soruyu doğrudan kullanabilmeli.

Örnek:
"Bu üç kayıt çeliştiğinde hangisini doğru kabul edersin ve neden?"

Bu üç kart firma için hızlı aksiyon üretir.

## 12. Adaya Özel Doğrulama Soruları

Bu bölüm mevcut "Adaya Özel Doğrulama Soruları" alanını daha profesyonel hale getirmelidir.

Her soru kart şeklinde gösterilmelidir.

Her soru kartında:

- soru başlığı
- soru metni
- neden soruluyor?
- hangi sinyali doğruluyor?

Örnek:

Soru 1 - Source of truth  
"Permission state, feature flag ve billing plan çeliştiğinde hangi kaydı doğru kabul edersin?"

Neden soruluyor?  
"Aday yazılı cevabında bu üç ilişkiyi kurdu; ancak karar önceliği görüşmede doğrulanmalı."

Bu bölüm firma mülakatına doğrudan taşınabilir olmalıdır.

## 13. Segment gerekçesi

"Neden Bu Segment?" bölümü daha görsel olmalıdır.

Önerilen yapı:

Segment: A

Bu segmenti destekleyenler:
- Teknik kanıt yüksek
- Production risk farkındalığı var
- Trade-off açıklanmış

Segmenti sınırlayanlar:
- Proje/GitHub otomatik doğrulanmadı
- Karar sahiplenme görüşmede teyit edilmeli

Kısa yorum:
"Aday teknik olarak güçlü; ancak kanıt seti tamamlanmadığı için görüşmede doğrulama önerilir."

Bu bölüm varsayılan olarak collapsed olabilir veya hızlı özet + "Detayı aç" şeklinde gösterilebilir.

## 14. Kanıt güveni paneli

Kanıt Güveni ayrı bir panel olarak gösterilmelidir.

Örnek:

Kanıt Güveni: Orta

Doğrulanan:
- Teknik senaryo cevabı
- Kanıt yoğunluğu
- Problem framing

Doğrulanacak:
- GitHub/proje katkısı
- Karar sahiplenme
- Gerçek incident örneği

Bu panel, "neden teknik yüksek ama genel uygunluk daha düşük?" sorusuna cevap verir.

## 15. Rapor modu ve mülakat modu ayrımı

Aday raporunda iki kullanım modu düşünülebilir:

### Rapor Özeti

Firma adayı hızlı tarar.

İçerik:
- karar özeti
- skorlar
- sinyaller
- açık kalan noktalar
- segment gerekçesi

### Mülakat Rehberi

Firma görüşmeye girmeden açar.

İçerik:
- adaya özel doğrulama soruları
- neden soruluyor?
- hangi sinyali doğruluyor?
- beklenen güçlü cevapta ne aranır?
- Verify Voice bağlamı

V1'de bu iki mod sekme olarak yapılabilir veya sayfa içinde ayrı bölümler olarak sunulabilir.

## 16. Verify Voice alanı

Verify Voice varsa ayrı kart olarak görünmelidir.

Durumlar:
- Verify Voice gerekli
- Verify Voice bekleniyor
- Verify Voice tamamlandı
- Verify Voice başarısız/fallback
- Verify Voice devre dışı

Verify Voice alanı şunları göstermelidir:

- cevap sahiplenme durumu
- yazılı/sözlü tutarlılık
- doğrulanan noktalar
- açık kalan noktalar
- sonraki görüşmede sorulacak alanlar

Verify Voice yoksa:
"Bu aday için sesli doğrulama önerilir" veya "Bu adayda sesli doğrulama gerekli görülmedi" gibi kısa açıklama olabilir.

## 17. Detaylı Human Report alanları

Detaylı metinler korunmalıdır ancak varsayılan olarak daha alt bölümde yer almalıdır.

Bölümler:
- Adayın Düşünme Biçimi
- Neden Bu Segment?
- Neden Bu Aday Seçildi?
- Açık Kalan Noktalar
- Olumlu / Sınırlı Olumlu Sinyaller
- Verify Voice Doğrulama Bağlamı
- Evidence details

Bu alanlar accordion/collapsible olarak tasarlanabilir.

## 18. PDF / Yazdır / Paylaş uyumu

Yeni tasarım PDF/print çıktısına uygun olmalıdır.

Print/PDF çıktısında görünmeli:
- aday bilgisi
- teknik performans
- genel uygunluk
- liste önceliği
- görüşme aksiyonu
- NEDA kısa yorumu
- güçlü sinyal
- açık kalan nokta
- aday özel doğrulama soruları
- segment gerekçesi

Print/PDF çıktısında görünmemeli:
- debug panel
- cache status
- provider/model
- internal IDs
- raw JSON
- prompt
- navigation
- butonlar

## 19. Ekranda azaltılacak şeyler

Yeni tasarımda azaltılmalı:

- uzun paragraflar
- aynı bilginin tekrarı
- bütün detayların aynı anda açık görünmesi
- iç sistem dili
- debug görünümü
- score/cap/rubric internal ifadeleri
- çok yoğun metin listeleri

## 20. Ekranda artırılacak şeyler

Yeni tasarımda artırılmalı:

- rozetler
- bar chart / score bars
- kısa karar kartları
- adaya özel soru kartları
- güçlü / açık kalan / ilk soru üçlüsü
- kanıt güveni ayrımı
- collapsible detaylar
- PDF/print uyumu
- karar aksiyonu görünürlüğü

## 21. Veri kaynakları

Yeni ekran mevcut backend/data kaynaklarını kullanmalıdır.

Önemli alanlar:

- overallFit
- technicalScenarioScore / dynamicTechnicalScenarioScore
- seniorScoreBreakdown
- skillAreaScores
- segment
- evidenceConfidence
- listPriority
- interviewAction
- humanSummary
- thinkingStyle
- positiveSignals
- mainRisks
- firstVerificationPoint
- recommendedInterviewQuestions
- segmentReasoning
- selectionReasoning
- voiceInterviewContext
- verifyVoiceResult
- aiNarrative/cache debug only dev

Yeni UI redesign scoring veya evaluation değiştirmemelidir.

## 22. Riskler

Redesign sırasında dikkat edilmesi gerekenler:

- Skor/segment mantığı değişmemeli.
- Human Report output değiştirilmemeli.
- AI cache etkilenmemeli.
- Debug bilgisi production/printte görünmemeli.
- Çok fazla grafik eklenip ekran karmaşıklaştırılmamalı.
- Metin tamamen yok edilmemeli; açıklanabilirlik korunmalı.
- Mobil veya dar ekranlarda kartlar kırılmamalı.

## 23. İlk implementation önerisi

V1 implementation aşaması şu sırayla yapılabilir:

1. Aday raporu data mapping'i korunur.
2. Yeni CandidateReportDecisionHeader component oluşturulur.
3. Teknik Performans / Genel Uygunluk / Kanıt Güveni kartları oluşturulur.
4. Senior score breakdown için horizontal bar scorecard oluşturulur.
5. NEDA kısa yorumu üstte gösterilir.
6. Güçlü Sinyal / Açık Kalan Nokta / İlk Görüşme Sorusu kartları eklenir.
7. Adaya Özel Doğrulama Soruları kart formatına taşınır.
8. Segment gerekçesi ve seçim gerekçesi collapsible hale getirilir.
9. Verify Voice alanı daha kompakt hale getirilir.
10. Print/PDF uyumlu class yapısı eklenir.
11. Debug panel no-print/dev-only kalır.

## 24. Acceptance Criteria

Yeni aday raporu ekranı başarılı sayılmak için:

- Firma ilk 30 saniyede adayın durumunu anlayabilmeli.
- Teknik Performans ve Genel Uygunluk ayrı görünmeli.
- Liste Önceliği ve Görüşme Aksiyonu net görünmeli.
- NEDA kısa yorumu 3 cümle civarında olmalı.
- Uzun metinler varsayılan görünümde ekranı boğmamalı.
- Teknik skor boyutları görsel barlarla okunabilmeli.
- Adaya özel doğrulama soruları kart formatında görünmeli.
- Her soru için neden sorulduğu anlaşılmalı.
- Segment gerekçesi daha görsel ve kısa olmalı.
- Kanıt güveni paneli teknik/kanıt ayrımını açıklamalı.
- Debug panel firma/print görünümüne karışmamalı.
- Scoring/evaluation/Human Report logic değişmemeli.
- PDF/print çıktısı için temel yapı desteklenmeli.

## 25. Kapsam dışı

Bu doküman implementasyon değildir.

Bu doküman:
- UI kodu değiştirmez
- scoring değiştirmez
- Human Report AI değiştirmez
- Prisma cache değiştirmez
- Verify Voice logic değiştirmez
- PDF export implementasyonu yapmaz
- grafik kütüphanesi seçmez

Bu doküman, ileride yapılacak Candidate Report Redesign v1 implementasyonu için ürün ve UX karar kaydıdır.
