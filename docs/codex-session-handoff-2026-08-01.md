# NEDA / N-EDWORK — Codex Oturum Devri (2026-08-01)

Bu belge, 2026-08-01 tarihinde yeni Codex sohbetine eksiksiz geçiş için
hazırlanmıştır. Yeni oturum bu dosyayı, dış Git kökündeki `AGENTS.md` ve
`ORTAK-REHBER.md` dosyalarını **tamamen okumadan işlem yapmamalıdır**.

## 1. Yetkili çalışma alanı ve sert sınırlar

- Dış/tek yetkili Git kökü:
  `/Users/sefaozel/Desktop/ortak depo/nedwork-platform`
- GitHub remote:
  `https://github.com/AtakanAKKAN/nedwork-platform.git`
- Branch: `main`
- Kullanıcının geliştirme alanı yalnızca `neda/**`.
- `nedwork/**` Atakan'ın alanıdır: okumak serbest, değiştirmek/stage etmek/
  commit etmek/silmek yasaktır.
- Kök dosyalar ortak alandır; açık koordinasyon olmadan değiştirilmemelidir.
- `neda/` içinde eski/arşiv niteliğinde ayrı bir `.git` dizini hâlâ bulunuyor.
  Git işlemleri **daima dış Git kökünden** yapılmalıdır; eski NEDA reposuna
  push yapılmamalıdır.
- Force push yasaktır.

## 2. Doğrulanmış Git durumu

Devir anındaki dış repo durumu:

```text
HEAD:        155b6ce2256ca636292ba299b7528ad348a98da1
origin/main: 155b6ce2256ca636292ba299b7528ad348a98da1
branch:      main (origin/main ile eşit)
```

Son commitler:

```text
155b6ce NEDA inceleme J+K turlari: app/api %100 kapandi, F2 bulgusu geri cekildi
20ac48b NEDA UI yeniden tasarimi: Faz 0-3 + firma yuzu + aday akisi + emniyet agi
4753039 NEDA inceleme: kapsam ve durum raporu (kodun %12'si okundu)
5f8f763 NEDA: artifact sözleşmeleri ve model yönlendirmesini tamamla
8bc1acf CI: npm ci + npm onbellegi + HUSKY=0
```

2026-08-01'de yapılan son pull:

- `5f8f763 -> 155b6ce` fast-forward olarak tamamlandı.
- 144 dosya, yaklaşık 12.379 ekleme / 1.963 silme geldi.
- Güncelleme ağırlıklı olarak `neda/**`, NEDA CI ve iki kök inceleme belgesiydi.
- Bu pull aralığında yeni `nedwork/**` değişikliği yoktu. `git pull` yine de
  monoreponun tamamını çekti; uzakta Nedwork değişikliği olsaydı o da gelecekti.

Önceki NEDA geliştirmeleri `5f8f763` commit'iyle GitHub'a pushlandı. Push
fast-forward yapıldı ve `neda/prisma/dev.db` LFS üzerinden yüklendi.

## 3. Korunacak yerel dosyalar — kritik

Devir anında çalışma ağacı temiz değildir:

```text
M  neda/prisma/dev.db
M  nedwork/package-lock.json
?? neda/prisma/dev.db.backup-20260727-1244-pre-migration
?? neda/docs/codex-session-handoff-2026-08-01.md   (bu belge)
```

Kurallar:

1. `neda/prisma/dev.db` yaklaşık 289 MB ve Git LFS ile izleniyor. Sunucular
   başladıktan sonra değişti. İçeriğini incelemeden silme, restore etme veya
   stage etme. Yeni pull öncesi korunmalı; push istenirse NEDA veri politikası
   çerçevesinde ayrıca değerlendirilmelidir.
2. `nedwork/package-lock.json` daha önceden mevcut, commitlenmemiş ve yetki
   alanı dışındaki bir değişikliktir. Stage/commit/revert etme. Pull sırasında
   gerekirse geçici stash'e al ve **aynı hash ile geri yükle**.
   Devir anındaki çalışma dosyası Git hash'i:
   `cebdc5ab5bebcaf56dd9cb9572d40c7f6d2a515c`.
3. `neda/prisma/dev.db.backup-20260727-1244-pre-migration` yaklaşık 278 MB yerel
   yedektir. Stage/commit/push etme, silme.
4. Bu devir belgesi kullanıcı isteğiyle yerelde oluşturuldu; henüz commit veya
   push edilmedi.

## 4. Çalışan servisler

2026-08-01 devir anında aşağıdaki servisler gerçek HTTP istekleriyle `200`
olarak doğrulandı:

| Servis | Adres | Devir anındaki PID | Durum |
|---|---|---:|---|
| N-EDWORK API | `http://127.0.0.1:3000` | 7973 | açık |
| N-EDWORK site | `http://127.0.0.1:3001` | 8317 | açık |
| NEDA | `http://127.0.0.1:3002` | 8710 | açık |
| N-EDWORK admin | `http://127.0.0.1:3003` | 8667 | açık |

Yeni sohbet başladığında süreçler kapanmış olabilir; portlar yeniden kontrol
edilmelidir. Sağlık kontrollerinde kullanılan adresler:

```text
http://127.0.0.1:3000/api/v1/public/skills
http://127.0.0.1:3001
http://127.0.0.1:3002
http://127.0.0.1:3003
```

Başlatma komutları:

```bash
# N-EDWORK API
cd "/Users/sefaozel/Desktop/ortak depo/nedwork-platform/nedwork/apps/api"
go run . -command server -config config.json

# N-EDWORK site — Node 25 uyumluluk bayrağı gerekli
cd "/Users/sefaozel/Desktop/ortak depo/nedwork-platform/nedwork"
env NODE_OPTIONS=--no-experimental-webstorage npm run dev:site

# N-EDWORK admin
cd "/Users/sefaozel/Desktop/ortak depo/nedwork-platform/nedwork"
npm run dev:admin

# NEDA
cd "/Users/sefaozel/Desktop/ortak depo/nedwork-platform/neda"
npm run dev -- --port 3002
```

### Node 25 / N-EDWORK site notu

Makinede Node `v25.9.0` çalışıyor. Node 25'in deneysel Web Storage API'si,
Nedwork sunucu tarafındaki eski `LocalStorageUtils` kontrolünün `localStorage`
var sanmasına ve ana sayfanın `500` dönmesine yol açıyor. Nedwork koduna
dokunma yetkimiz olmadığı için kaynak değişikliği yapılmadı. Site yalnız süreç
seviyesinde şu bayrakla çalıştırıldı:

```bash
NODE_OPTIONS=--no-experimental-webstorage
```

Bu bayrakla site ana sayfası `200` dönüyor.

## 5. NEDA worker durumu ve veri çıkışı sınırı

NEDA senaryo worker'ı devir anında **kapalıdır**.

Worker açıldığında kuyruktaki NEDA iş/başvuru verileri OpenAI'a gönderilebilir.
Bu nedenle yeni sohbet, kullanıcıya bu veri çıkışı riskini açıkça söylemeli ve
o sohbet için açık onay almadan worker'ı başlatmamalıdır.

Onaydan sonra kullanılan komut:

```bash
cd "/Users/sefaozel/Desktop/ortak depo/nedwork-platform/neda"
node --env-file=.env --conditions=react-server --import tsx scripts/scenario-worker-dev.ts
```

Beklenen başlangıç logu:

```text
scenario-worker:dev started; polling due scenario jobs every 5000ms
provider=openai
model=gpt-5.4-mini-2026-03-17
hasOpenAiKey=true
```

## 6. NEDA bağımlılık durumu

Son pull; Radix UI bileşenleri ve `motion` dahil yeni NEDA bağımlılıkları
getirdi. `neda/` içinde `npm install` çalıştırıldı:

```text
added 54 packages
audited 179 packages
```

- Yeni bağımlılıklar `node_modules` içine kuruldu.
- Yerel npm sürümünün `neda/package-lock.json` içinde oluşturduğu 12 satırlık
  salt metadata farkı geri alındı; GitHub'dan gelen lock dosyası aynen korundu.
- Kurulum çıktısı 3 güvenlik bildirimi verdi: 1 düşük, 2 yüksek.
- `npm audit fix` veya `npm audit fix --force` çalıştırılmadı.
- Audit/fix ayrı ve kullanıcı onaylı bir çalışma olmalıdır; breaking değişiklik
  riski nedeniyle otomatik uygulanmamalıdır.

## 7. Son gelen NEDA/UI kapsamı

Son pull ile öne çıkanlar:

- NEDA UI yeniden tasarımı Faz 0-3.
- Firma yüzü ve aday akışı düzenlemeleri.
- Pazarlama sayfaları: çözümler, fiyatlandırma, güven, hakkımızda, iletişim,
  nasıl çalışır, örnek rapor, rehber ve SSS.
- Yeni NEDA tasarım sistemi, animasyonlar, site/panel navigasyonu ve UI
  bileşenleri.
- NEDA CI ve UI sözleşme/kontrast/design-token testleri.
- İnceleme J+K turları ve app/api kapsam raporları.

Devam ederken ayrıca okunması gereken güncel belgeler:

```text
/Users/sefaozel/Desktop/ortak depo/nedwork-platform/NEDA-INCELEME-2026-07-31-DEVIR.md
/Users/sefaozel/Desktop/ortak depo/nedwork-platform/NEDA-INCELEME-KAPSAM-2026-07-29.md
/Users/sefaozel/Desktop/ortak depo/nedwork-platform/neda/docs/design/ui-redesign-progress.md
```

## 8. Daha önce tamamlanan NEDA altyapısı

`5f8f763` ile pushlanan ana kapsam:

- B2.1 Artifact Contract Registry ve alan politikaları.
- B2.4 Candidate Exposure Bundle ve aday sunum modelleri.
- B2.5 Judge reference case harness.
- B3.1 semantic judge sözleşmeleri, promptları ve execution katmanı.
- Lane bazlı sabit OpenAI model politikası.
- Job Intelligence deterministic facts ve output contract iyileştirmeleri.
- Work Pack üretim/repair/presentation güvenlikleri.
- Candidate question UI sadeleştirmeleri ve geniş regresyon test seti.
- Disposable DB guard ve test-provider güvenliği.

Mimari kaynaklar:

```text
neda/docs/architecture/artifact-contract-registry-b2.1.md
neda/docs/architecture/candidate-exposure-bundle-b2.4.md
neda/docs/architecture/judge-reference-case-harness-b2.5.md
neda/docs/architecture/semantic-judges-b3.1.md
```

## 9. Açık kalan Türkçe materyal kalitesi problemi

Son salt-okunur incelemede, senaryo metninin doğal Türkçe olmasına rağmen
yardımcı materyallerde kötü Türkçe/code-switching görüldü. Örnekler:

- `Level 18 yıldız`
- `Bekleyen level`
- `completion isteğinin level kimliği`
- `levels_finished günlük görev sayısı`

Doğrulanmış bulgular:

- Sorun UI/compiler kaynaklı değil; raw ve normalize `candidateDescription`
  aynıydı ve compiler metni doğrudan taşıyordu.
- Son Work Pack `gpt-5.6-terra` ile üretilmiş olsa da kök neden model değişimi
  değil.
- Veritabanında `gpt-5.4-mini` ile üretilmiş 46 eski paket bulundu ve aynı
  code-switching örnekleri (`erken completion`, `event akışı`, `state
  yönetimi`, `trade-offları`) onlarda da vardı.
- Senaryo üretimi kısa/anlatı odaklı Türkçe şemaya sahip; Work Pack ise büyük,
  İngilizce ağırlıklı teknik JSON/kanıt sözleşmesiyle çalışıyor.
- Mevcut validation yapısal doğruluk, çözülebilirlik, güvenlik ve answer-leakage
  kontrol ediyor; Türkçe akıcılığını değerlendirmiyor.
- Bu problem için henüz kod değişikliği yapılmadı.

Önerilen çözüm sırası:

1. Adaya görünen alanlar ile ham teknik alanlar arasında açık dil sınırı.
2. Aday-facing metinler için doğal Türkçe prompt sözleşmesi ve örnekler.
3. Exact identifier allowlist kullanan deterministik dil kalite doğrulayıcısı.
4. Yalnız aday metinlerini değiştiren bounded repair lane.
5. Ham kod/log/API/JSON tanımlayıcılarının değişmediğini kanıtlayan regresyon
   testleri.

Model değiştirmek tek başına çözüm değildir.

## 10. Yeni oturum için güvenli başlangıç sırası

1. Bu dosyayı, dış kökteki `AGENTS.md` ve `ORTAK-REHBER.md` dosyalarını tamamen
   oku.
2. Dış Git kökünde `git status --short --branch` çalıştır.
3. Yukarıdaki üç kritik yerel dosyayı kaybetmeden koru.
4. Port `3000-3003` ve worker süreçlerini salt-okunur kontrol et.
5. Yeni pull istenirse tracked yerel değişiklikleri güvenli stash'e al;
   fast-forward/rebase sonrası hash doğrulayarak geri yükle.
6. Push istenirse yalnız `neda/**` dosyalarını kapsa; `nedwork/package-lock.json`
   ve yerel DB yedeğini dışarıda bırak. `dev.db` değişikliğini ayrıca incele.
7. Worker için OpenAI veri çıkışı onayı al.
8. Kullanıcı yeni bir geliştirme görevi vermeden test, audit fix, refactor veya
   ortak/Nedwork alanında değişiklik başlatma.

## 11. Bu oturumda yapılmayanlar

- Worker başlatılmadı.
- `npm audit fix` çalıştırılmadı.
- Yeni UI için test paketi çalıştırılmadı; yalnız servislerin gerçek HTTP
  yanıtları doğrulandı.
- Türkçe materyal kalitesi çözümü uygulanmadı.
- Bu devir dosyası commit/push edilmedi.
