# NEDA ↔ Nedwork Köprüsü

NEDA ilan ve değerlendirme verisinin kaynak sistemidir. Nedwork bu verilerin
adaylara gösterilen bir kopyasını tutar. İki uygulama aynı parolayı veya aynı
oturum çerezini paylaşmaz.

## Veri akışları

1. NEDA'da ilan yayınlama, duraklatma veya kapatma işlemi
   `POST /api/v1/internal/listings/upsert` ile Nedwork'e yansıtılır.
2. Nedwork'te oturum açmış aday "Başvur" dediğinde Nedwork kısa ömürlü,
   HMAC-imzalı bir kimlik belirteci üretir. NEDA
   `/api/neda-apply/start` rotasında imzayı doğrular, URL'deki belirteci
   temizler ve iki saatlik `httpOnly` aktarım çerezi oluşturur.
3. NEDA başvuruyu kaydederken Nedwork kullanıcı kimliğini hem aday profilinde
   hem başvuruda saklar. Başvurunun `submitted` ve `evaluated` durumları
   Nedwork'e geri gönderilir.
4. NEDA'da doğrudan yeni aday hesabı oluşursa aday
   `/api/v1/internal/candidates/transfer` ile Nedwork'e aktarılır. Nedwork
   hesabı pasif oluşturur ve adaya kendi parolasını belirlemesi için aktivasyon
   akışı uygular. Parola hiçbir zaman iki sistem arasında taşınmaz.

## Eşleştirme kuralları

- Birincil kişi eşleştirme anahtarı normalize edilmiş e-postadır.
- Kalıcı dış kimlik `CandidateProfile.nedworkUserId` alanında tutulur.
- Başvuru geçmişinin değişmez bağlantısı
  `CandidateApplication.nedworkUserId` alanıdır.
- İmzalı aktarım e-postası ile form e-postası farklıysa başvuru reddedilir.
- Bir NEDA profili farklı bir Nedwork kullanıcı kimliğine otomatik bağlanmaz;
  bu durum manuel inceleme gerektirir.
- Köprü çağrıları iş akışını durdurmaz. Ağ hatası loglanır ve backfill komutu
  ile tekrar denenebilir.

## Yerel yapılandırma

NEDA `.env`:

```dotenv
NEDWORK_INTERNAL_BASE_URL="http://127.0.0.1:3000/api/v1/internal"
NEDWORK_BRIDGE_HMAC_SECRET="<Nedwork config.json ile aynı paylaşılan sır>"
NEDA_PUBLIC_BASE_URL="http://localhost:3002"
```

Nedwork `apps/api/config.json` içindeki `neda.internalHMACSecret` aynı olmalı,
`neda.appBaseURL` ise NEDA'nın aday tarafından erişilen adresini göstermelidir.
HMAC sözleşmesi tek taraflı değiştirilemez.

## Operasyon

Mevcut yayınlanmış ve duraklatılmış ilanları yeniden eşitlemek:

```bash
npm run bridge:backfill
```

Yeni ilanlarda ayrıca backfill gerekmez; yayınlama ve yayından kaldırma
rotaları köprüyü otomatik çağırır.
