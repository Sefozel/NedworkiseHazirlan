# NEDA UI Yeniden Tasarımı — İlerleme ve Devir

**Son güncelleme:** 2026-07-31 · **Taban commit:** `5f8f763`
**Durum:** Faz 0 ✅ · Faz 1 ✅ · Hareket ✅ · Faz 2 ✅ · Firma yüzü ✅ ·
Faz 3 (kabuk/nav/tema) ✅ · Auth + ilan + token göçü ✅ ·
Aday gerçek akışı ✅ · Admin ortak desenler ✅ ·
Başvuru ekranı yeniden tasarımı ✅ · Koyu tema okunabilirlik ✅ ·
**Yüzey basamağı sistemi ✅ · Firma paneli iç sayfaları ✅**

### Plandaki fazlara göre nerede olduğumuz

| Faz | Plan | Durum |
|---|---|---|
| 0 | Emniyet ağı | ✅ |
| 1 | Token/tipografi/font/marka | ✅ |
| 2 | shadcn Dalga A | ✅ (CLI kullanılmadı — gerekçe aşağıda) |
| 3 | Kabuk/nav/mobil/tema | ✅ · **eksik: 15 `loading/error/not-found` dosyası — 0 tane var** |
| 4 | Dev dosya parçalama | ❌ hiç başlanmadı. Plan sırası "4 → (5,6,7)" diyordu, atlandı |
| 5 | Aday yüzeyleri | ~%75 · `/jobs` ✅ `/jobs/[id]/apply` ✅ `/auth` ✅ · `app/apply/*` silinmesi ortağın kararında |
| 6 | Firma yüzeyleri | ~%60 · kabuk + iç sayfalar ✅ · **wizard (7.619 satır) ve rapor (4.905 satır) el değmedi** |
| 7 | Admin | ~%30 · kabuk + 13 tablo normalize · `TableScroll` yok, dosya parçalama yok |
| 8 | Kapanış | kısmen · tasarım sistemi güncel · `tailwind-lint` 66 (hedef 0) |

**Plandaki ölçüm hatası:** plan `report-theme.ts` için "20 dosya okuyor" diyordu;
bugün ölçüldü, **tek dosya** okuyor (`candidate-report-redesign.tsx`). O maddenin
riski sanıldığından çok düşük.

> ⚠️ **Bu çalışmanın hiçbiri commit'lenmedi.** Kullanıcının açık kuralı: iş
> bitince topluca commit'lenecek. Aşağıdaki dosya envanteri o yüzden önemli.

Kurallar ve gerekçeler: **`neda-design-system.md`** (aynı klasör) — yeni bir
yüzeye başlamadan önce oku.

---

## Neden

Aday Nedwork'te `/is-olanaklari` → "Başvur" deyince, iki görünmez yönlendirmeyle
NEDA'nın `/jobs/[id]/apply` ekranına düşüyordu. O anda font Inter'den sistem
yığınına, ana renk maviden siyaha dönüyor; logo, footer, mobil alt bar ve tema
tercihi kayboluyordu. NEDA'da hiç marka işareti yoktu — `public/` klasörü bile.

Hedef: 50 sayfayı Nedwork'ün tasarım diliyle **akraba ama ayrı kimlikte** kurmak.

## Kullanıcının kararları (sabit)

1. **Aynı DNA, farklı aksan** — font, tipografi ölçeği, hareket dili, kart
   reçetesi, radius ortak; ayrışma aksan rengi + "çalışma tezgahı" yoğunluğu.
2. **Önce altyapı, sonra tüm yüzeyler.**
3. **NEDA ayrı marka** olarak görünür, "Nedwork iş ortağı" diye bağlanır.
4. **Tam shadcn/ui'ye geçiş.**

---

## Faz 0 — Emniyet ağı ✅

Stil turuna başlamadan önce, değişikliklerin neyi kırdığını gösteren mekanizma.

| Eklendi | Ne yapar |
|---|---|
| `.github/workflows/neda-ci.yml` | `paths: neda/**`; nedwork CI'ını tetiklemez |
| `npm run test:ui` | typecheck + tailwind-lint + design-tokens + contrast + ui-contract + ai-processing-panel |
| `scripts/tailwind-lint.test.ts` | geçersiz opaklık · ham palet cırcırı · **kaynakta var CSS'te yok** |
| `scripts/ui-contract.test.tsx` | `components/ui/*` sınıf dizgisi snapshot'ı (125 vaka) |

**Kurarken çıkan gizli kırıklar (hepsi düzeltildi):**
1. **20 geçersiz Tailwind sınıfı** (`dark:*-950/400`) — Tailwind bunlar için hiç
   CSS üretmiyordu. `components/ui/stepper.tsx`'te tamamlanmış adımın tiki beyaz
   metin + neredeyse beyaz zemin = görünmezdi; `components/ui/progress.tsx`'te
   dolgu barı arka planla aynı renkti.
2. `scripts/ai-processing-panel.test.ts` **aylardır sessizce kırıktı** — `scope`
   prop'u koşullu ifadeye çevrilmiş, testin birebir regex'i tutmuyordu. Toplu
   koşum komutu olmadığı için kimse görmemişti.
3. **`next build` main'de KIRIKTI** — `scripts/` altında 18 tip hatası vardı
   (Next tüm tsconfig kapsamını tip kontrolünden geçiriyor). Hepsi düzeltildi,
   CI tek bloke edici job'a indi.

## Faz 1 — Token, tipografi, font, marka ✅

- **Renk:** `primary` siyahtan **Neda Indigo `#3B2FD9`**'a (koyu temada bir
  kademe açık: `246 72% 62%`). Marka rampası `colors.neda`, Nedwork'e bağlayan
  köprü rengi `colors.bridge`.
- **Tipografi:** Nedwork'ün Figma ölçeği (`text-h1..h8`, `b1..b4`, `tiny`)
  `extend` içinde — varsayılanlar yerinde, mevcut kullanımlar kırılmadı.
  Gövde satır aralıkları bilinçli gevşetildi (NEDA yoğun bir çalışma aracı).
- **Font:** Inter + Bricolage Grotesque, `next/font` `.variable` ile.
- **CSS bölünmesi:** `globals.css` (token) · `print.css` (yazdırma, **birebir
  korundu** + hareket savunma katmanı) · `animations.css` (AI telemetrisi,
  **birebir korundu**).
- **Marka:** `components/brand/neda-logo.tsx` + `public/logo-mark.svg` +
  `app/icon.svg`. 9 yerde `<Sparkles/>` yer tutucusunun yerini aldı — en
  kritiği adayın düştüğü `/jobs/[id]/apply` ekranı (orada hiç marka yoktu).
- **Yeni kapılar:** `design-tokens.test.ts` (sözleşme + **Nedwork drift
  kontrolü**) · `contrast.test.ts` (WCAG, iki temada).

> `contrast` ilk koşumunda gerçek bulgu çıkardı: `--muted-foreground` zemin
> üzerinde 4.25:1 idi (AA altı) → `220 11% 42%` yapıldı, şimdi 5.00:1.

## Hareket katmanı ✅ (Faz 3'ten öne alındı)

Kullanıcı önceliğiyle sıradan çıkarıldı. `motion@12.42.2` (Nedwork ile aynı sürüm).

- `components/motion/reveal.tsx` — scroll-reveal. Nedwork `y=26/amount=0.2`;
  NEDA `y=18/amount=0.15` (yoğun ızgarada 26px zıplama gibi duruyordu).
  Süre ve easing **birebir**: 0.7s · `cubic-bezier(0.16, 1, 0.3, 1)`.
- `components/motion/spotlight-card.tsx` — imleç ışığı + hover kalkma.
  Nedwork `color-mix(in srgb, var(--primary) …)` kullanıyor çünkü token'ı düz
  hex; NEDA'nın token'ı HSL üçlüsü olduğu için `hsl(var(--primary) / 0.18)`
  doğrudan çalışıyor — color-mix bağımlılığı elendi.
- **Landing'e uygulandı:** hero kademeli giriş (0→80→170→240→320→400ms),
  bölüm scroll-reveal'ları, 6 kart 60ms aralıklı stagger, spotlight hover.

## Faz 2 — shadcn Dalga A ✅

**Plandan sapma: `npx shadcn` CLI KULLANILMADI.** CLI `init` sırasında
`tailwind.config.ts`'i ve `globals.css`'in token bloğunu kendi şablonuyla
yeniden yazıyor — yani Faz 1'in tamamını (Neda Indigo, tipografi ölçeği,
kontrast düzeltmesi) sessizce ezerdi. Bunun yerine Radix primitifleri `npm
install` ile kuruldu, bileşenler shadcn kaynağına sadık ama NEDA token'larıyla
elle yazıldı. Sonuç aynı, Faz 1 duruyor.

| Yükseltilen | Ne değişti |
|---|---|
| `button` | `asChild` (Slot) — CTA linkleri artık `buttonVariants()`'ı elle çağırmıyor |
| `label` | Radix Label — sarmaladığı kontrolü odaklar, çift tıklamada metin seçmez |
| `separator` | Radix Separator — `decorative` iken rolü DÜŞÜRÜR, ekran okuyucu süs çizgisini duyurmaz |
| `progress` | Radix Progress — `role="progressbar"` + `aria-valuenow` kendiliğinden; dolgu `width` yerine `translateX` (her karede layout tetiklemiyor). `tone` prop'u korundu (23 çağrı yeri) |

**Yeni:** `skeleton · alert · accordion · tabs · dialog · sheet · tooltip ·
dropdown-menu · avatar`. `select.tsx` native kaldı (server-action formları
gerçek `<select>` istiyor).

74 dosyanın hiçbirinde import/prop değişmedi — `typecheck` yeşil, `ui-contract`
diff'i yalnız iki kasıtlı satır gösterdi (Separator `shrink-0`, Progress Radix).

**Kurarken çıkan tuzak:** shadcn'in `slide-in-from-*` sınıfları
`tailwindcss-animate` eklentisine ait; o eklenti burada kurulu değil ve bu
sınıflar **hiç CSS üretmiyor**. Keyframe'ler `tailwind.config.ts`'e elle
yazıldı. Radix `Presence` çıkışı `animationend` ile beklediği için bunlar
`transition` ile yazılamaz — panel anında yok olurdu.

## Firma (B2B) yüzü ✅ — 2026-07-31

Kullanıcının üç talebi: NEDA'yı Nedwork kalitesine getir · rakip analizi yapıp
eksikleri tamamla · rehber sayfaları FİRMAYA konuşsun · Nedwork'teki yüzen
kartlar ve sonsuz dönen kemer burada da olsun.

**Rakip analizi ve boşluk tablosu ayrı dosyada:**
[`rakip-analizi-ve-bosluklar.md`](rakip-analizi-ve-bosluklar.md) — Canditech ve
Vervoe'nun bilgi mimarisinden çıkarılan beş sabit blok, bizim bilinçli
almadıklarımız (sahte sosyal kanıt, uydurma fiyat listesi, sahip olmadığımız
sertifika rozetleri) ve sıradaki tura bırakılanlar.

**Eklenen kabuk:** `components/site/` → `marketing-shell` (sunucu, oturumu
çözer) · `marketing-nav` (yapışkan, kaydırınca katılaşır, mobilde Sheet) ·
`marketing-footer` · `page-hero` · `hero-card-cluster` · `demo-request-form` ·
`nav-links.ts` (header + çekmece + footer'ın TEK kaynağı).

**Eklenen 9 sayfa:** `/nasil-calisir` · `/cozumler` · `/fiyatlandirma` ·
`/rehber` + `/rehber/[slug]` (6 yazı, SSG) · `/sss` · `/hakkimizda` ·
`/iletisim` · `/guven` · `/ornek-rapor`.

**Ana sayfa yeniden yazıldı.** Eski marka anlatısı ("NEDWORK çatı markası ·
İşeHazır ana ürün · NEDA motor") kullanıcının "NEDA ayrı marka" kararıyla
çelişiyordu — açık madde kapandı. Yeni hero + yüzen kart kümesi + **sonsuz rol
şeridi** (iki şerit, ters yönlerde) + 5 adım + 6 eksen + rehber vitrin + SSS.

**Şeritteki içerik uydurulmadı:** `lib/marketing/role-belt.ts` gerçek
taksonomiden (`NEDA_OCCUPATIONS`) türetiyor, Türkçe etiket id üzerinden
eşleniyor. Yeni rol eklenip etiketi unutulursa İngilizce başlık düşer —
sessizce kaybolmaz.

**Aday yüzeyi (`/jobs`, `/apply`) bilerek ELLENMEDİ:** oradaki sade
`SiteHeader` duruyor. Aday Nedwork'ten başvurmaya gelir, gezinmeye değil;
firma menüsünü oraya taşımak akışı bozardı. O yüzeyler Faz 5'in işi.

**Yeni token:** `--overlay` (modal perdesi, iki temada AYNI). Perde temayı
izleseydi koyu modda açık bir sis olurdu ve altındaki içerik perdeden koyu
kalırdı.

**Açıkta kalan:** demo formu sunucuya yazmıyor, hazır taslakla e-posta
istemcisi açıyor. Depoda hız sınırlama ve CSRF yok (`neda/CLAUDE.md` → Known
issues); halka açık kimliksiz POST uç noktası ilk gün spam/maliyet riski. Alan
adları server action'a bağlanacak biçimde yazıldı.

## Faz 3 — kabuk, navigasyon, tema ✅ — 2026-07-31

**Ortak `AppShell`** (`components/site/app-shell.tsx`): firma ve admin kabukları
neredeyse birebir aynıydı ama ayrı yazılmıştı — admin'de **tema düğmesi yoktu**,
kırıntıdaki aktif adım kalın değildi, `no-print` yalnız firma tarafındaydı.
Tek kaynağa çekildi; `data-density="work"` işareti de burada basılıyor.

**Ortak `PanelNav`** iki gerçek kırığı kapattı:
- **Mobilde panel menüsü HİÇ YOKTU.** Eski `CompanyNav` `hidden md:flex` idi;
  telefondan giren firma kullanıcısının tek bir gezinme bağlantısı bile
  görünmüyordu. Artık `md` altında çekmece açılıyor.
- **Admin'in 11 düz linki** dar ekranda iki satıra sarıyordu → dört gruba
  ayrıldı (Hesaplar · İşe alım · Yapay zekâ · Test), açılır menüyle.

`company-nav.tsx` silindi (yerini `PanelNav` aldı).

**Tema düğmesi** artık firma yüzü navigasyonunda ve tüm kabuklarda. `mounted`
beklemesi eklendi: sunucu hangi temanın açık olduğunu BİLEMEZ (tercih
`localStorage`'da, çerezde değil), beklenmezse hidrasyon uyuşmazlığı olur ve
düğme ilk tıklamada ters yöne gider.

**Auth üçlüsü yeniden kuruldu** (`components/site/auth-layout.tsx`): boş tuval
ortasında yüzen kart yerine iki sütun — solda form, sağda sabit-koyu marka
paneli. Panel metni sayfaya göre değişir; aday kaydında **adaya** konuşur
(firma vaadi orada ters düşer). E2E `data-testid`'leri korundu.

**`/jobs` yeniden yazıldı:** eski "İşeHazır iş ilanları" rozeti kalktı, elle
yazılmış butonlar `<Button asChild>`'a geçti (`bg-foreground` deseni `primary`
SİYAHKEN doğruydu; artık marka rengi), kartlara `Reveal` stagger'ı eklendi.

### Token göçü — ham palet 351 → 68

Depoda renkler `bg-slate-50 dark:bg-slate-800/50` gibi **elle eşlenmiş
çiftler** hâlindeydi: her yüzey için iki değer, ikisi de token'dan bağımsız.
Toplu olarak semantik token'a çevrildi (`bg-muted`, `text-foreground`,
`text-muted-foreground`, `bg-card`).

En büyük kazanç `job-analysis-wizard.tsx` (66 kullanım → 2) ve
`components/company/report/*` (17 `bg-white` → `bg-card`; rapor dark modda
beyaz kart basıyordu, `print.css` zaten light token'ları zorluyor, kâğıt
etkilenmedi).

Yeni `--overlay` token'ı modal perdelerine uygulandı (`bg-black/35`,
`bg-slate-950/40`, `bg-slate-950/20` → `bg-overlay/…`).

**Kalanlar bilinçli:** kod/konsol yüzeyleri (`bg-zinc-950`, `<pre>` blokları)
sabit koyu kalır — iki temada da kod bloğu koyu okunur; emerald/rose rozetlerde
`text-white` sabit renkli zemin üzerindedir.

**Metin oku ve tik işaretleri ikona çevrildi** (kullanıcı kuralı: emoji/simge
değil ikon). `← Geri` / `Devam →` / `✓` → lucide `ArrowLeft`, `ArrowRight`,
`Check`, `ChevronRight`. Ekran okuyucu "sol ok" diye okumaz, hizalama yazı
tipine bağlı kaymaz.

### Doğrulandı (tarayıcıda, oturum açarak)
Firma paneli: gruplu açılır menü açılıyor, kırıntı doğru, tema düğmesi var.
Admin: dört grup, dark temiz. Değerlendirme raporu dark modda **sıfır beyaz
sızıntı**. Auth üçlüsü: başlıklar, panel metinleri, `data-testid`'ler yerinde.

> ⚠ **Ortam tuzağı (iki kez yanılttı):** bu ortamda tarayıcı paneli
> görüntülenmediği için **sayfa kare üretmiyor** — CSS transition/animation
> ilerlemiyor. `getComputedStyle` bu yüzden geçişin BAŞLANGIÇ değerini
> döndürür: dark modda kartlar "beyaz", açılan menünün oku "dönmemiş" görünür.
> İkisi de sahte bulgu. Doğrulama yöntemi: geçişi geçici olarak kapat
> (`el.style.transition='none'`) veya temayı gerçek sayfa yüklemesiyle
> (`localStorage.theme` + reload) ölç.

## Aday gerçek akışı + admin ortak desenler ✅ — 2026-07-31

**Kullanıcı kararı (uykuya gitmeden önce sorularak alındı):**
1. **Commit yok** — kural aynen sürüyor, her şey commit'siz duruyor.
2. **Aday tarafında yalnız GERÇEK akış** yenilenir. `/apply/profile`,
   `/apply/scenario` gibi sabit mock veriyle çalışan demo sayfalara emek
   harcanmaz (yalnız kabuk/token tutarlılığı için dokunuldu) — ileride
   silinecekse boşa gitmesin.
3. **Admin: kabuk + ortak desen**, 19 sayfa tek tek yeniden tasarlanmaz.

### Gerçek akış: `/jobs/[id]/apply` → `DynamicScenarioApplication`

- **Beklenti şeridi eklendi** (süre · ezber soru yok · yazılı gerekçe). Bu,
  kendi rehberimizdeki terk oranı analizinin doğrudan uygulaması: aday ne kadar
  süreceğini bilmeden başlamak istemiyor.
- Marka bağı `partner="link"` (env'den; yoksa düz metne düşer), tema düğmesi,
  `data-density="reading"`, yapışkan başlık.
- **Adım gezinmesi yapışkanlaştı.** Senaryo adımı ekranlar boyu sürüyor ve aday
  her seferinde "Devam"ı aramak için sona kaydırıyordu. `-mx-6/px-6` ile
  container boşluğuna tam oturuyor (mobilde tam genişlik, taşma yok).
- Geri/Devam butonlarına yön ikonları (metin oku değil).
- **`StepTabs`'te sınıf hatası düzeltildi:** tamamlanmış adımda
  `hover:bg-emerald-100 dark:bg-emerald-900/30` yazılıydı — ikinci `dark:bg-*`
  ilkini eziyordu ve hover'ın koyu tema karşılığı hiç yoktu.
- `ScenarioPackageUnavailableState` açık temaya kilitliydi (`bg-slate-50`
  `text-slate-950` `bg-white`) → koyu modda beyaz sayfa basıyordu; token'landı.
- `ClosedJobState` çıkmaz sokaktı (tek cümle, bağlantı yok) → "Diğer açık
  ilanlar" eylemi eklendi. Aday buraya çoğu zaman Nedwork bağlantısından gelir.

### Admin: ortak desenler

13 tablo tek elden normalize edildi: gövde `text-b3`, başlık satırı
`text-b4-medium` (iki farklı `thead` varyantı vardı, birleşti), **tüm satırlara
hover** (`transition-colors hover:bg-muted/40`) — geniş tabloda gözün satırı
kaybetmemesi için.

`PageHeader` ölçeğe alındı (`text-2xl` → `font-display text-h5`, açıklama
`text-b3`); tek dosya, dört panel sayfasını birden kaldırdı.

> **Sıradaki adım olarak not:** tablolar hâlâ ham `<table>` işaretlemesi.
> Sınıflar artık aynı, ama `components/ui/table.tsx` primitifine çıkarmak
> doğru olan. Bu turda yapılmadı çünkü 13 tabloda JSX yapısını değiştirmek,
> görünür bir kazanç vermeden risk taşıyordu.

## Başvuru ekranı yeniden tasarımı ✅ — 2026-07-31

> Kullanıcı: *"Bizim ana kalbimiz burası. Buranın tasarımını nerdeyse tamamen
> değiştirmeni istiyorum."* — `/jobs/[id]/apply`.

Hedef kitle 18-30; hareket ve geçiş serbest, ama her hareketin bir işi var.

### 1. Genişlik — ekran ortada sıkışıyordu
`max-w-5xl` (1024) → sayfa `max-w-[1600px]`. Kazanılan yer **boş bırakılmadı**,
iki rayla dolduruldu: solda gezinme, sağda bağlam. Metin sütunu okunur
genişlikte kaldı — "geniş" demek "satırı uzat" demek değil.

### 2. "Neredeyim" — dikey adım rayı
Yatay şerit dokuz adımda 11px etiketlere düşüyordu ve aktif adım yalnızca
renkten okunuyordu. Yeni `StepRail` (lg+, yapışkan): her adımın **ikonu**, adı
ve tek cümlelik açıklaması var ("Sahiplenme / Kararının arkasında durman" —
adım adı tek başına ne yapılacağını söylemiyordu). Aktif adım sol kenardan
çıkan çubukla işaretli: renk tek kanal değil, **konum ikinci kanal**.
`lg` altında eski kompakt şerit kalıyor.

### 3. Kutucuk ayrımı — asıl şikâyet
Cevap bölümlerinin hepsi aynı `rounded-md border border-border` kutusuydu; tek
fark sağdaki küçük rozetti. Artık durum **üç kanaldan** okunuyor:
sol renkli çubuk (konum + renk) · durum ikonu (biçim: `CircleDashed` /
`PencilLine` / `CheckCircle2`) · rozet metni (kelime). Renk körlüğünde bile
ikon ve konum ayrımı taşır.

**"Sıradaki" kart** ayrıca halka + yükselti alıyor: tamamlanmamış ilk bölüm
işaretleniyor, aday sekiz kutuya bakıp "şimdi hangisi?" diye düşünmüyor.

### 4. Bağlam rayı — yaşayan ilerleme
`ScenarioProgressPanel` yeniden yazıldı: **animasyonlu ilerleme halkası**
(`stroke-dashoffset`, tamamlanınca yeşile döner), "kaç bölüm kaldı", ipucu ve
**dürüst bir uyarı**: form durumu yalnız bellekte (`useState`), hiçbir yere
yazılmıyor — adayın 45 dakikalık emeğini bir sayfa yenilemesi silebilir.
Bunu söylememek adayın aleyhineydi.

⚠ Panel eskiden `hidden lg:block` idi: **mobil aday o uyarıyı hiç görmüyordu.**
Artık `order-first`, dar ekranda kartların üstünde.

### 5. Pop-up animasyonları
`FocusedQuestionModal` ve `CodeModal` `motion/react` ile: perde solarak,
pencere aşağıdan yükselerek (`y:24 → 0`, `scale:0.98 → 1`, 0.32s ease-brand).
Çıkış animasyonu için `AnimatePresence` şart — koşullu render'da öğe DOM'dan
anında silinir, `exit` hiç çalışmaz. Perdeye `backdrop-blur-sm`, odak
penceresine soru ilerleme çubuğu eklendi. Yanıt önizlemesi de yükseklik
animasyonuyla açılıyor. Hepsi `useReducedMotion` korumalı.

### 6. Koyu tema okunabilirliği — 86 sınıf
Kullanıcı "bazı yazılar dark modda okunamıyor" dedi; tarama **66 nokta** buldu.
Desen tekti: `text-<aile>-700..950` yazılmış ama `dark:` karşılığı yok →
koyu zeminde neredeyse siyah yazı. Aynısı `bg-<aile>-50/100` için (koyu temada
bembeyaz ada).

Tek seferlik codemod ile 19 dosyaya 86 sınıf eklendi (700/800→300, 900/950→200;
`bg-*-50/100`→`dark:bg-*-950/40`). slate/zinc/gray **hariç** — onlar sabit koyu
kod yüzeylerinde bilerek kullanılıyor.

Ayrıca **üç gerçek sınıf hatası**: aynı dizgide iki `dark:bg-*` (ikincisi
ilkini eziyordu) ve hover'ın koyu tema karşılığının hiç olmaması —
`StepTabs`, yanıt önizleme düğmesi, "kod eklendi" rozeti.

**Ölçüldü:** sayfadaki her metin düğümü için WCAG oranı hesaplandı —
iki temada da **0 başarısızlık** (`main` + açık modal, AA eşikleri).

## Firma paneli iç sayfaları ✅ — 2026-07-31

Başvuru ekranında kurulan **yüzey basamağı + kimlik** dili firma tarafına
taşındı. Görsel dil dosyası bu yüzden `components/candidate/` altından
`components/site/visual-language.ts`'e alındı — artık iki yüzey de aynı
sözlüğü okuyor.

**`/company/jobs/[id]` (ilan detayı).** `RoleInfoCard` tasarım sisteminin
"derinlik nötr ton, anlam renk" kuralını ihlal ediyordu: kartın kenarlığı,
zemini **ve gövde metni** aynı anda tonluydu (`text-sky-900` gibi), üç kart
yan yana gelince sayfa renk yamasına dönüyor ve okuma yoruyordu. Artık nötr
`raised` yüzey + üstte aksan çubuğu + aksan ikon kutusu; gövde normal
`foreground`.

**Renk sözlüğü firma ve aday arasında ORTAK:** mavi = veri/bağlam,
yeşil = beklenen çıktı, kırmızı = problem, indigo = görev/senaryo. Firma
"Gerçek iş problemi" kartında gördüğü kırmızıyı, adayın brief'inde de aynı
anlamda görüyor.

Ayrıca: kokpit sayıları `text-h5` tabular-nums'a çıktı (eskiden etiketle aynı
ağırlıktaydı), sekiz satırlık künye ayırıcılı iki sütuna açıldı (firma orada
okumuyor, **arıyor**), "senaryo ayrıntısı" katlanır bölümü `sunken` kuyuya
alındı.

**`/company/jobs/[id]/applications` (başvuru listesi).** İstatistik kartları
`raised` yüzeye + `text-h5` sayıya geçti, aktif kart kenarlık yerine halkayla
işaretleniyor, tablo başlığı ölçeğe alındı.

**`job-analyses · job-analysis/[id] · candidate/[id] · applications/[id]`** —
kart yarıçapı, başlık ölçeği ve etiket tipografisi ortak desene çekildi.

**Doğrulandı** (firma hesabıyla, tarayıcıda): ilan detayı ve başvuru listesi,
iki temada da **sıfır kontrast hatası**, yatay taşma yok. Koyu temada merdiven
ölçüldü — canvas `rgb(7,12,23)` → panel `rgb(17,25,45)` → kart `rgb(24,35,58)`.

---

## Plandan sapmalar (ölçümle gerekçeli)

**Nedwork'ün skala inversiyonu ve `var()` rampaları ALINMADI.**

Ölçüm: rampaları `var()`'a çevirmek **155** `/alpha` kullanımını sessizce
öldürüyor (`bg-slate-800/50` gibi) + **125** `dark:` slate/neutral sınıfını çifte
ters çeviriyordu = **280 riskli düzenleme**. Kazanç sıfır, çünkü Nedwork'ün
`slate/neutral/red/yellow/green` rampaları **zaten Tailwind varsayılanları** —
birebir aynı hex'ler. Tek fark mekanizma, o da ekranda görünmüyor.

Aynı gerekçeyle Nedwork'ün özel breakpoint'leri de alınmadı (`sm:320`, `md:1024`
→ 501 sessiz kayma). **Kural: algılanamayan bir kazanç için sessiz kırılma
ödenmez.** Planın "125 çifte-inversiyon temizliği" maddesi bu kararla tamamen
ortadan kalktı.

---

## Doğrulama

```bash
npm run test:ui     # tüm kapılar
npm run build       # production derleme
```

İkisi de şu an **yeşil**. `ui-contract` tabanını yenilerken (`UPDATE_UI_CONTRACT=1`)
diff'i satır satır oku — soru "değişti mi" değil, "kasıtlı mı".

### Ortam tuzakları (ısırdı, tekrar ısırır)

- **`git pull` sonrası `npx prisma generate` şart.** Şema değiştiyse üretilmiş
  client bayat kalır, `tsc` yüzlerce sahte hata verir (388 gözlendi).
  **`npm run prisma:sync` KOŞMA** — içindeki `migrate dev` `dev.db`'ye yazar.
- **`next build` ile `next dev` aynı anda koşmaz.** Build `.next/`i baştan yazar,
  çalışan dev sunucusu `Cannot find module './1682.js'` ile ölür. Çare:
  sunucuyu durdur → `rm -rf .next` → yeniden başlat.
- **`NODE_ENV=test …` önekli script'ler Windows'ta npm üzerinden koşmaz**
  (npm cmd.exe kullanıyor). Bash'ten doğrudan çağır; CI ubuntu, orada sorun yok.
- Dev sunucusu: `npx next dev -p 3002` (`.env` → `NEDA_PUBLIC_BASE_URL`).

---

## Sıradaki

**Faz 3 — kabuk/nav/tema köprüsü.** `MarketingShell` firma yüzünde kuruldu;
sıradaki iş aynı kabuğun panel tarafı (`company-shell`, `admin-shell`) ve
`data-density="reading|work"` kurallarının gerçekten CSS'e bağlanması. Tema
geçişi (light/dark toggle) hâlâ yalnız `localStorage` + FOUC script'i; nav'da
görünür bir düğme yok.

Sonrası: Faz 4 dev dosya parçalama · Faz 5-7 yüzeyler (aday → firma → admin) ·
Faz 8 kapanış.

> **Radix `Select` tuzağı (hâlâ geçerli):** `@/components/ui/select` server-render
> edilen form sayfalarında kullanılıyor (`app/jobs/page.tsx`,
> `app/candidate/profile/page.tsx`, `app/admin/accounts/*`). Radix `Select`
> gerçek `<select>` render etmez, `name` ile değer göndermez. Bu yüzden Faz 2'de
> Radix Select KURULMADI, dosya native kaldı.

---

## Açık bırakılanlar

- ~~`app/page.tsx` marka anlatısı~~ ✅ 2026-07-31'de kapandı (landing yeniden
  yazıldı, "NEDA ayrı marka" anlatısına geçti).
- ~~"Nedwork iş ortağı" notu düz metin~~ ✅ `lib/site-config.ts` →
  `NEXT_PUBLIC_NEDWORK_URL`. Env tanımlı değilse **link basılmaz, düz metne
  düşer** — bozuk href basmaktansa doğru davranış. `.env`'e eklenmesi gerekiyor.
- **Demo formu sunucuya yazmıyor** (e-posta taslağı açıyor). Gerekçe: hız
  sınırlama + CSRF yok. Server action'a bağlanması ayrı bir iş.
- ~~Ham palet 351~~ → **68.** Kalanlar bilinçli (kod blokları, sabit renkli
  rozetler). Sabit koyu bantlarda `bg-white/…` yerine marka rampası
  (`neda-50/…`) kullanılıyor — tema token'ı oraya konulamaz, dark'ta invert olur.
- **Tipografi göçü kısmen başladı.** Firma yüzü, auth ve `/jobs` baştan
  `text-b1..b4` / `text-h1..h8` kullanıyor; aday akışı ve panel sayfaları hâlâ
  `text-sm`/`text-2xl`.
- **Aday DEMO akışı** (`/apply/profile`, `/apply/skills`, `/apply/scenario` …)
  bilinçli olarak yenilenmedi — sabit mock veriyle çalışıyor, kullanıcı kararı
  gerçek akışa odaklanmak yönünde. Silinecek mi, karar bekliyor.
- **Firma paneli sayfa içerikleri** (ilan detayı, başvuru listesi, rapor
  ekranı) kabuk + `PageHeader` seviyesinde yenilendi; içerik düzenleri sıradaki
  turda.
- **Admin tabloları `components/ui/table.tsx` primitifine çıkarılmadı** —
  sınıflar normalize edildi, yapı ham `<table>` olarak duruyor.
- **Blog/webinar, ATS entegrasyon sayfası, müşteri hikâyeleri, karşılaştırma
  sayfaları** — bilinçli ertelendi, gerekçeler `rakip-analizi-ve-bosluklar.md` §5.

## Commit'lenmemiş dosya envanteri

**Yeni:** `.github/workflows/neda-ci.yml` · `neda/app/{print,animations}.css` ·
`neda/components/brand/` · `neda/components/motion/` (reveal, spotlight-card,
**marquee**, **float-card**) · `neda/components/site/` (app-shell, auth-layout,
demo-request-form, hero-card-cluster, marketing-{shell,nav,footer}, nav-links,
page-hero, panel-nav, panel-nav-config) ·
`neda/components/ui/` (accordion, alert, avatar, dialog, dropdown-menu, sheet,
skeleton, tabs, tooltip) · `neda/lib/{site-config.ts,marketing/}` ·
`neda/app/{nasil-calisir,cozumler,fiyatlandirma,rehber,sss,hakkimizda,iletisim,guven,ornek-rapor}/` ·
`neda/docs/design/` · `neda/public/` ·
`neda/scripts/{tailwind-lint,design-tokens,contrast}.test.ts` ·
`neda/scripts/ui-contract.test.tsx` · `neda/scripts/__snapshots__/` ·
`neda/tsconfig.scripts.json` · kökte `NEDA-INCELEME-KAPSAM-2026-07-29.md` ·
`.claude/launch.json`

**Silinen:** `neda/components/company/company-nav.tsx` (yerini `PanelNav` aldı).

**Değişen:** ~70 dosya (token göçü 351→68 · `components/ui` Radix yükseltmesi ·
firma+admin+aday kabukları · auth üçlüsü · `app/page.tsx` · `app/jobs/` ·
`scripts/` tip düzeltmeleri · `package.json`/`package-lock` — 11 Radix paketi ·
`.env`/`.env.example` iki yeni `NEXT_PUBLIC_*` değişkeni).

⚠️ **`neda/prisma/dev.db` kirlendi** (dev sunucusu çalıştırıldı). Ortağın
tek-yazarlı dosyası — commit'lemeden önce `git checkout -- neda/prisma/dev.db`.
