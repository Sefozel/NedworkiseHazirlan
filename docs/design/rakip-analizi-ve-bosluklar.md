# Rakip analizi ve halka açık yüzey boşlukları

**Tarih:** 2026-07-31 · **Kapsam:** NEDA'nın firma (B2B) yüzü

Bu doküman "NEDA'nın sitesinde ne eksik?" sorusunu tahminle değil, aynı işi
yapan ürünlerin bilgi mimarisine bakarak cevaplıyor. Kaynak: Canditech ve
Vervoe'nun kendi sitelerinden çekilen menü/altbilgi yapısı (2026-07-31),
TestGorilla karşılaştırma yazıları.

---

## 1. Rakiplerin bilgi mimarisi (gözlem)

| Rakip | Üst menü omurgası |
|---|---|
| **Canditech** | Product · Pricing · Use Cases (sektör / ihtiyaç / firma tipi) · Resources (blog, test kütüphanesi, geçerlilik, webinar, trust center, SSS) · Log In · Book a Demo |
| **Vervoe** | Product · Solutions · Pricing · Customers · Resources (blog, rehberler, işveren desteği, aday desteği, API) · Login · Book a Demo |

Ortak desen — her ikisinde de **beş sabit blok** var:

1. **Ürün / nasıl çalışır** (mekanizmayı anlatan sayfa)
2. **Çözümler** (aynı ürünü farklı ihtiyaca/role bağlayan sayfa)
3. **Fiyatlandırma** (rakam olmasa bile paketleme)
4. **Kaynaklar** (rehber içeriği + SSS + örnek çıktı)
5. **Güven** (veri, uyum, YZ şeffaflığı — Canditech'te "Trust Center", Vervoe'da
   altbilgide GDPR/ISO/AI rozetleri)

Ve iki sabit çağrı: **Log In** + **Book a Demo**.

### Bizim almadıklarımız (bilinçli)

| Rakipte var | NEDA'da neden yok |
|---|---|
| Müşteri logoları, referanslar, G2/Capterra puanı | Pilot aşamadayız. Uydurma sosyal kanıt ilk demoda fark edilir; dürüstlük kuralı ([[ana sayfa yorum bloğu]]) bunu yasaklıyor. |
| Aylık fiyat listesi | Fiyat modeli sabitlenmedi. Bugün liste yayımlayıp yarın istisna yazmak yerine paketleme + "neye göre değişir" anlatılıyor. |
| ISO 27001 / SOC2 rozetleri | Denetim yok. Rozet basmak yanlış beyan olur; `/guven` bunu açıkça yazıyor. |
| Test kütüphanesi (400+ hazır test) | NEDA'nın modeli hazır bankadan seçim değil, ilandan üretim. Kütüphane sayısı bizim için övünülecek bir metrik değil, karşıt konumlanma. |

---

## 2. Boşluk tablosu — 2026-07-31 öncesi durum

NEDA'nın halka açık yüzeyi şunlardan ibaretti: `/` (ince landing), `/jobs`,
`/jobs/[id]`, `/auth/*`. Yani yukarıdaki **beş bloğun hiçbiri yoktu.**

Üstelik landing hâlâ eski marka hiyerarşisini anlatıyordu ("NEDWORK çatı
markası · İşeHazır ana ürün · NEDA motor") — kullanıcının "NEDA ayrı marka"
kararıyla çelişiyordu.

## 3. Bu turda kapatılanlar

| Blok | Sayfa | Not |
|---|---|---|
| Ürün | `/nasil-calisir` | 5 adım + **"NEDA neyi yapmaz"** bölümü (rakiplerde yok; bizim en güçlü ayrımımız) |
| Çözümler | `/cozumler` | İhtiyaca göre · rol ailelerine göre (gerçek taksonomiden) · ekip büyüklüğüne göre |
| Fiyatlandırma | `/fiyatlandirma` | 3 paket + "neden rakam yok" açıklaması + fiyat SSS'i |
| Kaynaklar | `/rehber`, `/rehber/[slug]` | 6 işveren rehberi (aday içeriği DEĞİL — bkz. §4) |
| Kaynaklar | `/sss` | 8 soru, 4 grup |
| Kaynaklar | `/ornek-rapor` | Raporun yapısını gösteren temsili örnek |
| Güven | `/guven` | Veri · saklama · YZ şeffaflığı · karar kimde · güvenlik (denetim eksiğini de yazıyor) |
| Kurumsal | `/hakkimizda` | Marka anlatısı + Nedwork iş ortaklığı |
| Dönüşüm | `/iletisim` | Demo talep formu |

Ayrıca: firma yüzü kabuğu (`MarketingShell` — yapışkan nav + mobil çekmece +
gruplu altbilgi) ve ana sayfanın B2B konumlandırmayla yeniden yazımı.

## 4. Rehber içeriği neden firma odaklı?

Kullanıcının açık talimatı: *"Neda firma bazlı bir site, rehber sayfaları
olacaksa ona dikkat et."*

Bu kural `lib/marketing/guides.ts` başına yazıldı: "CV nasıl yazılır",
"mülakatta nasıl davranmalı" türü **aday içeriği buraya girmez** — o Nedwork'ün
işi. Buradaki her yazı bir işe alım ekibinin ertesi gün uygulayabileceği bir
karar veya kontrol listesi bırakır.

Yayımlanan altı yazı: iş örneği tasarımı · YZ değerlendirmede KVKK · rapordan
mülakat sorusu çıkarma · ilan metninin değerlendirmeye etkisi · teknik olmayan
roller · aday terk oranı.

## 5. Kapatılmayanlar (bilinçli sıradaki tur)

| Boşluk | Neden bugün değil |
|---|---|
| **Blog / webinar** | Rehber merkezi bu ihtiyacın çekirdeğini karşılıyor. Düzenli yayın taahhüdü olmadan açılan blog, ölü bir "son yazı: 8 ay önce" bölümü olur. |
| **ATS entegrasyonları sayfası** | Entegrasyon yok. Sayfa açmak vaat etmek olur. |
| **Müşteri hikâyeleri** | Pilot firmalarla anlaşma gerekir; uydurulamaz. |
| **Karşılaştırma sayfaları** ("NEDA vs …") | Rakip adı geçen sayfa, ürün olgunlaşmadan savunulamaz. |
| **Demo formunun sunucuya yazması** | Depoda hız sınırlama ve CSRF katmanı yok (`neda/CLAUDE.md` → Known issues). Halka açık, kimliksiz bir POST uç noktası ilk gün spam/maliyet riski. Form şimdilik hazır taslakla e-posta istemcisi açıyor; sunucu tarafı hazır olduğunda alan adları değişmeden bir server action'a bağlanır. |
| **Aday destek sayfası** | Adayın destek ihtiyacı başvuru akışının içinde; ayrı sayfa Faz 5 (aday yüzeyi) işi. |
