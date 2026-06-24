# NEDA Company Candidate Report Audience Modes v1

## 1. Amaç

NEDA firma aday raporu farklı kullanıcı tiplerine göre farklı bilgi yoğunluğunda sunulmalıdır.

Kullanıcı kararı:
- En az iki mod şart:
  1. İK İnceleme Modu
  2. Teknik Ekip İnceleme Modu
- Üçüncü mod opsiyonel:
  3. Üst Düzey Yönetici / Executive Modu

Bu modlar firmaya açıkça "mod" olarak söylenmeyebilir.
Ancak ürün içinde farklı kullanıcı ihtiyacına göre rapor görünümü sunulmalıdır.

## 2. Neden gerekli?

İK, teknik ekip ve üst yönetici aynı rapordan farklı şeyler bekler.

İK:
- hızlı karar ister
- adayın görüşmeye değer olup olmadığını anlamak ister
- risk ve aksiyonu görmek ister

Teknik ekip:
- teknik kanıt ister
- cevap detaylarını ve doğrulama sorularını görmek ister
- adayın hangi teknik kararı neden verdiğini anlamak ister

Üst yönetici:
- kısa özet ister
- karar ve risk görmek ister
- detaylı teknik bilgi istemez

## 3. İK İnceleme Modu

Bu mod şu anki ekranımıza en yakın moddur.

Amaç:
Aday hakkında hızlı karar vermek.

İçerik:
- Aday adı / rol / firma
- Genel Uygunluk
- Teknik Performans
- Segment
- Liste Önceliği
- Görüşme Aksiyonu
- Kanıt Güveni
- NEDA kısa yorumu
- karar rozetleri
- ilk doğrulama noktası
- ilk 2-3 mülakat sorusu
- kısa riskler

Detaylı teknik cevaplar varsayılan kapalı olmalıdır.

## 4. Teknik Ekip İnceleme Modu

Bu mod teknik lider/hiring manager içindir.

Amaç:
Adayın gerçekten teknik olarak ne düşündüğünü anlamak.

İçerik:
- Teknik skor breakdown
- seniorScoreBreakdown veya dynamicScenario breakdown
- problem framing
- investigation approach
- solution design
- scenarioSpecificSignalMatch
- technicalCommunication
- selected core skills ve hidden match sonucu
- selected supporting skills, puansız profil bağlamı
- answer coverage
- strong/weak/missing signals
- adayın teknik cevapları
- follow-up/ownership cevapları
- GitHub/proje notu
- adaya özel mülakat soruları
- güçlü cevapta aranacak şey
- zayıf cevapta dikkat edilecek şey
- Verify Voice bağlamı

Bu modda detaylar daha açık olabilir.
Teknik ekip için "neden bu aday?" sorusundan çok "bu aday ne biliyor ve neresi doğrulanmalı?" sorusu cevaplanmalıdır.

## 5. Executive / Üst Düzey Yönetici Modu

Opsiyonel moddur.

Amaç:
Yöneticiye çok kısa karar özeti vermek.

İçerik:
- Ana öneri
- Genel uygunluk
- risk seviyesi
- görüşme önerisi
- 3 cümlelik özet
- karar gerekçesi
- maliyet/zaman açısından öneri

Detaylı teknik içerik gösterilmez.

## 6. Modlar arası veri ortaklığı

Aynı underlying evaluation data kullanılmalıdır.
Modlar sadece sunum biçimini değiştirir.

Değişmeyecekler:
- scoring
- segment
- finalRecommendation
- Human Report output
- AI Narrative cache
- Verify Voice result

Değişecekler:
- hangi alanlar üstte gösteriliyor
- hangi detaylar collapsed
- hangi açıklama dili kullanılıyor
- hangi kullanıcı tipi için hangi bölüm öne çıkarılıyor

## 7. UI önerisi

V1'de mod seçimi internal feature olarak yapılabilir.

Seçenekler:
- Query param: ?view=hr veya ?view=technical
- internal toggle
- role-based user permission ileride
- tab yapısı:
  - İK Özeti
  - Teknik İnceleme
  - Yönetici Özeti

Firma kullanıcısına açıkça mod adı gösterilebilir veya gösterilmeyebilir.

Öneri:
İlk v1'de aday raporu içinde küçük tab:
- Özet
- Teknik İnceleme

## 8. İK modu acceptance criteria

- İlk 30 saniyede adayın durumu anlaşılmalı.
- Uzun teknik detaylar varsayılan kapalı olmalı.
- Mülakat soruları hızlı ulaşılabilir olmalı.
- Puanın neden yüksek/düşük olduğu kısa açıklanmalı.

## 9. Teknik mod acceptance criteria

- Teknik lider adayın cevabını ve breakdown'ı görebilmeli.
- Güçlü/zayıf/missing signal açık görünmeli.
- Mülakat soruları aday cevabına bağlanmalı.
- GitHub/proje/AI/follow-up doğrulama noktaları net olmalı.
- Teknik cevaplar ve kanıtlar erişilebilir olmalı.

## 10. Kapsam dışı

Bu doküman implementation değildir.
Bu doküman:
- yeni scoring yapmaz
- UI kodu yazmaz
- permission sistemi eklemez
- PDF export yapmaz
