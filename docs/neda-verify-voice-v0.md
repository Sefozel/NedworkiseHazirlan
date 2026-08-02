# NEDA Verify Voice v0 — Product & Technical Spike Specification

## 1. Ürün amacı

NEDA Verify Voice, adayın yazılı senaryo cevabında verdiği teknik kararları kısa bir sesli doğrulama görüşmesinde kendi cümleleriyle açıklayıp açıklayamadığını ölçen bir doğrulama katmanıdır.

Bu modülün amacı adayın AI kullanıp kullanmadığını tespit etmek değildir.

Amaç:
- Aday yazılı cevabını gerçekten sahiplenebiliyor mu?
- Teknik kararlarını sözlü olarak açıklayabiliyor mu?
- Yazılı cevap ile sözlü cevap tutarlı mı?
- Firma görüşmesinde hangi alanlar tekrar doğrulanmalı?

Ana ürün vaadi:
NEDA sadece adayın yazdığı cevabı analiz etmez; adayın bu cevabı sözlü olarak ne kadar sahiplendiğini de doğrular.

## 2. MVP kararı

Verify Voice v0 için karar:
MVP’de gerçek zamanlı konuşan AI deneyimi hedeflenecek.

Aday deneyimi düz bir ses kaydı ekranı gibi değil, kısa ve akıcı bir NEDA doğrulama görüşmesi gibi hissettirmelidir.

Kapsam içinde:
- Web içi gerçek zamanlı sesli görüşme
- 3–5 dakika görüşme süresi
- 2 ana soru + 1 opsiyonel derinleştirme sorusu
- Adayın verdiği cevaptan yeni follow-up üretebilme
- Soruyu tekrar ettirme
- Soruyu daha basit açıklatma
- Soruyu geçme
- Toplam sürenin sabit kalması
- Transkript üretimi
- Yazılı cevap / sözlü cevap karşılaştırması
- Firma raporunda Verify Voice bölümü
- Provider bağımsız mimari

Kapsam dışında:
- Kamera
- Ekran kaydı
- Yüz analizi
- Duygu analizi
- Ses tonundan güvenilirlik çıkarımı
- Telefon araması
- Otomatik eleme
- “AI kullandı” iddiası

## 3. Provider stratejisi

NEDA Verify Voice provider bağımsız tasarlanacaktır.

Başlangıçta iki ayrı PoC yapılabilir:
- OpenAI Realtime PoC
- Gemini Live PoC

Ancak ürün mimarisi tek bir provider’a kilitlenmemelidir.

Önerilen mimari:

```text
NEDA Verify Voice UI
→ Verify Session Orchestrator
→ Voice Provider Adapter
→ OpenAI Realtime Adapter / Gemini Live Adapter / Future Provider Adapter
→ Transcript + Session Event Log
→ Verify Analyzer
→ Firma Verify Voice Raporu
```

Interviewer davranış kuralları provider içine gömülmemelidir.

Şu kurallar NEDA’nın kendi orchestrator katmanında yönetilmelidir:
- Kaç soru sorulacak?
- Aday bocalarsa ne yapılacak?
- Ne zaman follow-up üretilecek?
- Ne zaman konu geçilecek?
- Süre nasıl yönetilecek?
- Aday “soruyu geç” derse ne olacak?
- Görüşme ne zaman tamamlanacak?

Provider sadece şunları sağlamalıdır:
- Sesli konuşma
- Ses input/output
- Transkript
- Session event
- Gerekirse tool call altyapısı

## 4. Adaya ne zaman açılacak?

Verify Voice başvuru tamamlanır tamamlanmaz doğrudan açılmayacaktır.
Önce NEDA yazılı cevabı analiz edecektir.

Akış:
1. Aday yazılı başvuruyu tamamlar.
2. NEDA yazılı cevabı analiz eder.
3. 1–3 dakika içinde adayın Verify Voice kapsamına girip girmediği belirlenir.
4. Kapsama girerse aday ister hemen, ister 24 saat içinde Verify Voice’u tamamlar.
5. İlk 20 shortlist aday için firma ayarına göre toplu Verify Voice daveti gönderilebilir.

Verify Voice şu adaylara açılabilir:
- Senior adaylarda daha sık
- Junior/Mid adaylarda doğrulama gerekiyorsa
- İlk 20 shortlist adaya
- Firma ayarı aktifse tüm shortlist’e
- Yazılı cevabı güçlü ama güven seviyesi düşük adaylara
- Gri alandaki adaylara

## 5. Firma ayarları

Firma Verify Voice kullanımını paket veya ayar üzerinden yönetebilmelidir.

Olası ayarlar:
1. Kapalı
2. Sadece doğrulama gereken adaylar
3. İlk 20 shortlist aday
4. İlk 50 shortlist aday
5. Senior adaylarda zorunlu
6. Tüm shortlist
7. Tüm adaylar

Firma panelinde bunun ek maliyet oluşturduğu açık gösterilmelidir.

Örnek paketleme:
- Basic: yazılı NEDA raporu
- Plus: ilk 20 aday için Verify Voice
- Pro / Enterprise: geniş Verify Voice + Phone Screen opsiyonu

## 6. Aday deneyimi

Aday deneyimi şu duyguyu vermelidir:
“Bu bir sorgu değil; yazılı cevabımı daha iyi açıklamam için kısa bir doğrulama görüşmesi.”

Aday akışı:
1. Başvuru tamamlandı
2. NEDA yazılı cevabı analiz ediyor
3. Verify Voice açıldı bildirimi
4. Kısa görüşme bilgilendirme kartı
5. Mikrofon testi
6. Gerçek zamanlı görüşme
7. Tamamlama ekranı

## 7. Bilgilendirme kartı

Uzun ve sistemi ele veren bir onay ekranı olmayacaktır.
Kısa ve net bir görüşme bilgilendirme kartı olacaktır.

Önerilen metin:

“Bu görüşmede ses kaydı alınır ve yazıya çevrilir. Cevapların başvuru raporunda teknik içerik ve yazılı cevabınla tutarlılık açısından değerlendirilir. Kamera ve ekran kaydı alınmaz.”

Altında:
“Devam ederek sesli doğrulama görüşmesine katılmayı kabul ediyorum.”

Adaya algoritma detayları anlatılmayacaktır.
Aday şunları görmemelidir:
- Hangi anchor sinyalleri aranıyor?
- Ne puan kazandırır?
- Kaçamak cevap nasıl anlaşılır?
- Hard/soft sinyal mantığı
- Scoring kuralları

## 8. Mikrofon testi

Mikrofon testi olmalıdır.

Ekran:
“Mikrofonunu test edelim. ‘Sesim geliyor mu?’ diyerek kısa bir deneme yap.”

Sistem:
- Ses algılandı
- Mikrofon seçimi
- Tekrar dene
- Devam et

## 9. Görüşme ekranı

Ekranda şunlar bulunmalıdır:
- NEDA konuşuyor / dinliyor durumu
- Ses dalgası veya sade avatar
- Soru metni
- AI konuşurken metnin senkron akması
- Kayıt aktif göstergesi
- Kalan süre
- Soru numarası
- Soruyu tekrar et
- Daha basit açıkla
- Bu soruyu geç

Butonlar süreyi uzatmaz.

Adaya şu not gösterilebilir:
“Bu seçenekler toplam süreyi uzatmaz.”

## 10. Tamamlama ekranı

Aday skor görmemelidir.

Metin:
“Doğrulama görüşmesi tamamlandı. Cevapların yazılı başvurunla birlikte değerlendirilecek.”

## 11. Interviewer davranış kuralları

AI interviewer şu kurallara uymalıdır:
- Tek seferde tek soru sorar.
- Kısa konuşur.
- Adayı yargılamaz.
- “Yanlış” demez.
- Puan söylemez.
- Adayın kişiliğini yorumlamaz.
- Adayın yazılı cevabına referans verir.
- Aday bocalarsa bir kez soruyu sadeleştirir.
- Aday hâlâ cevaplayamazsa konuyu kapatıp sonraki soruya geçer.
- Aday genel/ezber cevap verirse bir opsiyonel follow-up üretir.
- Follow-up, yazılı cevapta zaten geçen ifadeyi tekrar ettirmez; adayın sözlü cevabından yeni bir açı yakalar.
- Süreyi aşmaz.
- Görüşmeyi sakin kapatır.

Örnek:
“Yazılı cevabında rollback planından bahsettin. Bu senaryoda hangi koşul oluşursa rollback yapardın?”

Aday bocalarsa:
“Daha somut sorayım: Permission endpoint eski planı gösteriyor ama frontend feature flag açılmış. Bu durumda hangi adımı durdurur veya geri alırdın?”

Aday hâlâ bocalarsa:
“Tamam, bu noktayı görüşmede doğrulanacak alan olarak not alıyorum. Bir sonraki soruya geçelim.”

## 12. Soru yapısı

Varsayılan:
- 2 ana soru
- 1 opsiyonel derinleştirme
- Toplam 3–5 dakika

Soru türleri:

### Sahiplenme sorusu

Adayın yazılı cevabındaki bir iddiayı açtırır.

Örnek:
“Yazılı cevabında source of truth’tan bahsettin. Bu senaryoda hangi servis veya veri kaydı source of truth olmalı?”

### Kanıt sorusu

Adayın gerçekten neye bakacağını ölçer.

Örnek:
“Bu problemi ilk doğrulamak için hangi iki teknik kanıta bakardın?”

### Trade-off / derinleştirme sorusu

Gerekirse sorulur.

Örnek:
“Deadline baskısı varsa hızlı fix ile kalıcı çözüm arasında nasıl karar verirdin?”

### Kaçamak/genel cevap follow-up’ı

Aday genel konuşursa üretilir.

Örnek:
Aday: “Genel olarak sistemi test eder, ekiplerle birlikte kontrol ederdim.”

AI:
“Daha somutlaştıralım. Bu senaryoda ilk kontrol edeceğin teknik kayıt hangisi olurdu ve ne görürsen çözümün güvenli olduğuna karar verirdin?”

## 13. Genel / ezber cevap sinyali

Sistem şu davranışları dikkat sinyali olarak yorumlar:
- Aday aynı genel ifadeleri tekrar ediyor.
- Soruya doğrudan cevap vermiyor.
- Yazılı cevaptaki kavramı sözlü olarak açamıyor.
- “Test ederim / kontrol ederim / ekiplerle konuşurum” düzeyinde kalıyor.
- Kanıt sorulduğunda log, event, API response, DB state gibi somut kanıt söylemiyor.
- Trade-off sorulduğunda karar kriteri vermiyor.
- Yazılı cevapta geçen teknik kavramları yeni bağlama uygulayamıyor.

Rapor dili yargılayıcı olmamalıdır.

Yanlış:
“Aday kaçamak cevap verdi.”

Doğru:
“Aday bazı sorularda genel ifadeleri tekrar etti; yeni teknik kanıt veya karar kriteri eklemekte zorlandı.”

## 14. Firma raporu

Verify Voice firma tarafında ikinci bir teknik skor gibi sunulmayacaktır.

Üstte üç kart olacaktır:

### Kart 1 — Yazılı Teknik Performans

Örnek:
“91 / A — Aday yazılı senaryoda güçlü teknik kanıt üretti.”

### Kart 2 — Verify Voice Doğrulaması

Örnek:
“Sahiplenme kısmi — Aday bazı kararları sözlü olarak açıklayabildi; rollback ve reconciliation görüşmede doğrulanmalı.”

### Kart 3 — Final Öneri

Etiketler:
- Hemen görüşülmeli
- Görüşmede doğrula
- Gizli potansiyel
- Yedek havuz
- Düşük öncelik

Alt bölümde detaylı doğrulama dokümanı olacaktır:
1. Kısa doğrulama özeti
2. Yazılı cevap / sözlü cevap karşılaştırması
3. Doğrulanan güçlü noktalar
4. Açık kalan noktalar
5. Görüşmede sorulacak önerilen sorular

## 15. Verify Voice teknik skoru değiştirecek mi?

Verify Voice ana yazılı teknik skoru doğrudan değiştirmez.

Ancak şunları etkiler:
- Final güven
- Final öneri
- Görüşmede doğrulanacak alanlar
- Firma önceliklendirmesi
- Sahiplenme raporu

Örnek:
Yazılı 91/A + Verify zayıf:
“Teknik skor korunur; fakat karar sahiplenme görüşmede doğrulanmalı.”

Yazılı 62/C + Verify güçlü:
“Gizli potansiyel. Yazılı cevap sınırlı, sözlü doğrulamada daha iyi sinyal verdi.”

## 16. Veri modeli taslağı

Verify Voice session için saklanacak ana bilgiler:

- verifySessionId
- candidateId
- applicationId
- scenarioId
- templateId
- roleFamily
- sector
- seniority
- writtenAnswerSnapshot
- writtenEvaluationSnapshot
- triggerReason
- verifyStatus
- dueAt
- startedAt
- completedAt
- provider
- providerSessionId
- generatedQuestions
- askedQuestions
- skippedQuestions
- clarificationRequests
- followUpQuestions
- transcript
- audioRecordingRef
- verifyAnalysis
- reportSummary
- acceptedVoiceNoticeAt

Ses kaydı için ayrı saklama politikası gerekecektir.

Öneri:
- Transkript daha uzun saklanabilir.
- Ses kaydı daha kısa süre saklanmalıdır.
- Firma ayarına göre ses kaydı saklama açık/kapalı olabilir.
- Aday ve firma bilgilendirme metinlerinde bu açık yazmalıdır.

## 17. OpenAI vs Gemini PoC karşılaştırma planı

İki provider aynı test senaryosuyla denenmelidir.

Test senaryosu:
- Senior Fullstack / SaaS
- Yazılı cevapta source of truth, rollback, reconciliation geçiyor
- Verify Voice 3 soru soruyor
- Aday bir soruda güçlü cevap veriyor
- Bir soruda bocalıyor
- Bir soruda genel cevap veriyor

Karşılaştırma kriterleri:
- Türkçe doğallık
- Gecikme
- Dinleme kalitesi
- Adayı kesmeden dinleme
- Barge-in / adayın araya girmesi
- Prompt kontrolü
- Tek seferde tek soru disiplini
- Follow-up kalitesi
- Transkript kalitesi
- Maliyet
- Rapor entegrasyonu
- Hata toleransı
- Mikrofon kesilmesi / bağlantı kopması yönetimi

PoC sonucu bir karar raporu çıkarılmalıdır:
- MVP provider önerisi
- fallback provider
- riskler
- maliyet notu
- teknik borçlar

## 18. Fallback stratejisi

Gerçek zamanlı oturum başarısız olursa sistem şu moda düşer:

Soru kartı + ses kaydı + transkript modu

Yani:
- Soru ekranda görünür.
- Aday cevap kaydeder.
- Transkript çıkar.
- Sistem bir sonraki soruya geçer.

Fallback durumları:
- Provider session açılmadı.
- Mikrofon bağlantısı koptu.
- Latency çok yükseldi.
- Model yanıt vermedi.
- Transkript başarısız oldu.

Firma raporunda fallback ayrı bir problem gibi görünmez; sadece session metadata’da saklanır.

## 19. Phone Screen ilişkisi

NEDA Verify Voice web içi kısa doğrulama modülüdür.

NEDA Phone Screen ayrı ama bağlantılı bir modüldür:
- Shortlist adaylar için
- 5–8 dakikalık AI telefon görüşmesi
- Demo/pilot kabiliyeti olarak MVP döneminde araştırılacak
- Core MVP akışını bloke etmeyecek

Karar:
Verify Voice MVP’nin çekirdek deneyimi olacaktır. Phone Screen aynı mimari üzerine ileride veya paralel demo olarak kurulacaktır.

## 20. Başarı kriterleri

Verify Voice v0 başarılı sayılmak için:

1. Aday web içinde 3–5 dakikalık gerçek zamanlı sesli görüşmeye girebilmeli.
2. AI adayın yazılı cevabına referans vererek soru sorabilmeli.
3. Aday bocaladığında soru bir kez sadeleştirilebilmeli.
4. Aday “soruyu geç” diyebilmeli.
5. Sistem süreyi aşmamalı.
6. Transkript yeterli kalitede çıkmalı.
7. Yazılı / sözlü karşılaştırma raporu anlamlı olmalı.
8. Firma raporunda üç kart + detaylı doğrulama dokümanı oluşmalı.
9. Provider başarısız olursa fallback akış çalışmalı.
10. Adaya kamera/ekran kaydı veya duygu analizi yapılmamalı.
11. Rapor dili suçlayıcı olmamalı.
12. Ürün “AI kullandı” iddiasında bulunmamalı.

## 21. İlk uygulama sırası

Önerilen sıra:

### Adım 1 — Dokümantasyon

Bu dosyanın eklenmesi.

### Adım 2 — Provider adapter spike

- OpenAI Realtime adapter denemesi
- Gemini Live adapter denemesi
- Ortak session event schema

### Adım 3 — Verify Voice UI prototype

- Mikrofon testi
- Görüşme ekranı
- Süre göstergesi
- Soru metni
- Butonlar

### Adım 4 — Interviewer Orchestrator

- Soru üretimi
- Follow-up mantığı
- Geçme / açıklatma / tekrar ettirme
- Süre yönetimi

### Adım 5 — Verify Analyzer

- Transkript analizi
- Yazılı/sözlü karşılaştırma
- Doğrulanan/açık kalan noktalar
- Firma raporu

### Adım 6 — Pilot test

- 3 güçlü aday
- 3 zayıf/generic aday
- 3 gri alan aday
- Senior/Mid/Junior örnekleri

## 22. Net ürün kararı

NEDA Verify Voice v0 için ürün kararı:

MVP’de gerçek zamanlı konuşan AI interviewer deneyimi hedeflenecek. Sistem provider bağımsız kurulacak; OpenAI Realtime ve Gemini Live ayrı PoC’lerle test edilecek. İlk kapsam web içi sesli doğrulama olacak; kamera, ekran kaydı, video ve telefon araması çekirdek MVP’de olmayacak. Görüşme 3–5 dakika sürecek, adayın yazılı cevabından türeyen 2 ana soru ve gerekirse 1 derinleştirme sorusu sorulacak. Verify Voice ana teknik skoru değiştirmeyecek; adayın yazılı cevabını ne kadar sahiplendiğini açıklayan ayrı bir doğrulama raporu üretecek.

## 23. OpenAI Realtime PoC notes

OpenAI Realtime PoC production feature değildir; provider adapter spike’ıdır.

Env notları:
- `OPENAI_API_KEY` yalnızca server tarafında okunmalıdır.
- `ENABLE_VERIFY_VOICE_REALTIME=true` veya `NEXT_PUBLIC_ENABLE_VERIFY_VOICE_REALTIME=true` olmadan Realtime PoC görünmemelidir.
- `NEXT_PUBLIC_VERIFY_VOICE_PROVIDER=openai_realtime` sadece PoC UI’da varsayılan provider seçimi için kullanılabilir.
- Realtime Voice lane modeli sabit `gpt-realtime-2.1-mini`; legacy
  `OPENAI_REALTIME_MODEL` production routing'i değiştirmez.
- `OPENAI_REALTIME_VOICE` varsayılanı `marin`.

PoC davranışı:
- WebRTC audio-only kullanır.
- Kamera, ekran kaydı, duygu analizi veya ses tonundan güvenilirlik çıkarımı yoktur.
- Browser standart API key almaz; server kısa ömürlü Realtime client secret üretir.
- Mock provider varsayılan fallback olarak kalır.
- Gemini Live adapter ayrı bir sonraki spike olarak ele alınacaktır.
