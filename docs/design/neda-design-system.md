# NEDA Tasarım Sistemi — v0

**Durum:** Faz 1 tamamlandı (token + tipografi + font + marka).
**Kural:** Yeni bir yüzey yapmadan önce bu dosyayı oku. Kararların gerekçeleri
burada; kodda tekrar tartışma.

---

## 0. Tek cümlelik yön

> Nedwork ile **aynı DNA, farklı aksan.** Adayın gözüyle algılanan her şey ortak
> (font, tipografi ölçeği, radius, kart reçetesi, hareket dili); ayrışma marka
> işareti, aksan rengi ve yoğunlukta.

Bunun sebebi ürün değil kullanıcı: aday Nedwork'te "Başvur"a basıp NEDA'ya
düştüğünde **başka bir siteye geçmiş hissetmemeli.** Süreklilik tasarım
sisteminin işi, ayrım markanın işi.

---

## 1. Token mekanizması

### Karar
Semantik token'lar **HSL üçlüsü** olarak tutulur, Tailwind `hsl(var(--x))` ile
tüketir. Renk rampaları **Tailwind varsayılanlarından** gelir; ayrıca tanımlanmaz.

### Neden Nedwork'ün mekanizması alınmadı
Nedwork rampaları CSS değişkeninde tutar (`--slate-500: #64748b`) ve dark modda
skalayı ters çevirir. NEDA bunu **almıyor**:

1. **Görsel kazanç sıfır.** Nedwork'ün `slate/neutral/red/yellow/green` rampaları
   zaten Tailwind'in varsayılan değerleri — birebir aynı hex'ler. Tek fark
   mekanizma, o da ekranda görünmüyor.
2. **Bedeli 280 sessiz kırılma.** Düz `var()` renklerde Tailwind `/alpha`
   ÜRETMEZ. Bu depoda o rampalarda **155** adet `/alpha` kullanımı var
   (`bg-slate-800/50` gibi) — hepsi sessizce ölürdü. Üstüne **125** `dark:`
   önekli slate/neutral sınıfı çifte ters çevrilirdi.

Aynı gerekçe breakpoint'ler için de geçerli: Nedwork'ün özel eşikleri
(`sm:320`, `md:1024`) alınsaydı 235 `sm:` + 81 `md:` kullanımı sessizce kayardı.
Varsayılanlar korundu, Nedwork karşılıkları `tablet/wide/ultra` adıyla eklendi.

**Kural:** Algılanamayan bir kazanç için sessiz kırılma ödeme.

### Doğrulandı, varsayılmadı
`bg-muted/20` → `background-color: hsl(var(--muted) / 0.2)`. Tailwind bu biçimde
alpha'yı enjekte ediyor. Ölçüm `scripts/tailwind-lint.test.ts` (b maddesi) ile
her koşumda tekrarlanıyor.

### Tailwind'in opaklık asimetrisi (tekrar eden tuzak)
- **CSS değişkenli renkler** → HER opaklık değeri üretilir (`text-foreground/85` ✓)
- **Tailwind palet renkleri** → YALNIZ `theme.opacity` ölçeğindekiler
  (`bg-slate-950/20` ✓ ama `bg-slate-950/22` → **hiç CSS üretilmez**)
- **`currentColor`** → alpha kanalı yok, `border-current/15` asla üretilmez

Bu asimetri gözle görülmez. `tailwind-lint` tam olarak bunun için var.

---

## 2. Renk

### Marka: Neda Indigo
| | Işık | Karanlık |
|---|---|---|
| `--primary` | `244 69% 52%` (#3B2FD9) | `246 72% 62%` |
| `--ring` | `244 69% 52%` | `246 72% 72%` |

Nedwork Geek Blue `#2f54eb` = `hsl(226 82% 55%)`. **18° ton kayması, aynı açıklık
bandı** → sayfada aynı ağırlıkta durur (akraba okunur) ama ayrı bir renktir.
Mevcut ada tonlarına (teal 175° · emerald 155° · amber 40° · sky 200° · violet
270°) en yakın mesafe 26° — çakışma yok.

Karanlıkta bir kademe açılıyor çünkü `#3B2FD9` koyu kart üzerinde 2.95:1 veriyor
(WCAG metin-dışı sınırı 3:1'in altında). `62%` ile 3.40:1 oluyor.

Tam rampa `tailwind.config.ts` → `colors.neda` (düz hex, alpha çalışır).

### Köprü rengi
`colors.bridge` = Nedwork'ün cyan tonlu `--blue` rampası (`#10a5ef`). Nedwork'e
özgü **tek** gerçek rampa. NEDA'da yalnız iki yerde: AI işleme yüzeyi ve veri
görselleştirmenin ikinci serisi. İki marka arasındaki görünür bağın rengi.

### Karanlık yüzeyler
Nedwork'ün hex paletinden çevrildi (`#0a101f`, `#111a2e`, `#1f2b45`…) ki iki ürün
yan yana aynı koyulukta dursun. Yön: **kapkara değil koyu lacivert**, aksanlar
açık pastel yerine derin.

### Kontrast
`scripts/contrast.test.ts` her koşumda 10 çifti iki temada ölçer. Eşikler:
gövde 4.5:1 (kritik yerlerde 7:1), metin dışı 3:1.

> Faz 1'de bir bulgu çıktı ve düzeltildi: `--muted-foreground` zemin üzerinde
> 4.25:1 veriyordu (AA altı). `220 11% 42%`'ye koyulaştırıldı → 5.00:1.

---

## 3. Tipografi

**Ortak (Nedwork ile birebir):** `text-h1..h8` — 48/40/36/32/24/20/18/16px,
ağırlık 600, satır aralığı h1-h5 %140, h6-h8 %130.

**NEDA sapması:** gövde satır aralıkları gevşetildi.
Nedwork `b1/b2` %130, `b3/b4` %120 → NEDA `b1/b2` **%140**, `b3/b4` **%145**.
Gerekçe: NEDA yoğun bir çalışma aracı; 14px/%120 form etiketi veya tablo hücresi
iki satıra düştüğünde sıkışıyor.

**Ölçek `extend` içinde.** Tailwind'in `text-xs..text-5xl` varsayılanları yerinde
kalır — mevcut yüzlerce kullanım ilk gün kırılmaz, yüzey fazlarında göç eder.

Göç eşlemesi:
```
text-xs (12) → text-b4      text-lg  (18) → text-b1
text-sm (14) → text-b3      text-xl  (20) → text-h6
text-base(16)→ text-b2      text-2xl (24) → text-h5
text-[10px]  → text-tiny    text-3xl (30) → text-h4
```

**Font:** gövde Inter, başlık Bricolage Grotesque (`font-display`).
`latin-ext` alt kümesi Türkçe için **şart**. `layout.tsx` `.variable` uygular —
`.className` DEĞİL, yoksa `var(--font-inter)` hiç tanımlanmaz ve `font-sans`
sessizce yedeğe düşer.

Drift kontrolü: `scripts/design-tokens.test.ts` paylaşılan başlık ölçeğini ve
`rounded-card`'ı Nedwork'ün config'iyle karşılaştırır.

---

## 3b. Derinlik: yüzey basamakları

**Sorun.** Başvuru ekranında kutu içinde kutu içinde kutu oluştu: panel →
çalışma paketi kartı → brief kartı. Her katman kendi kenarlığını **ve** kendi
aksan tonunu taşıyordu; iki yarı saydam renk üst üste binince ortaya çamur
çıktı ve göz hiyerarşiyi okuyamadı. Kullanıcı bunu ekran görüntüsünde sayarak
gösterdi.

**Araştırma.** Atlassian'ın elevation dokümanı ve Material'ın tonal elevation
modeli aynı iki kuralı söylüyor:

1. **Derinlik nötr ton basamağıyla anlatılır, anlam renkle.** İkisi karışırsa
   ikisi de okunmaz olur.
2. **Koyu temada gölge okunmaz.** Yükselen yüzey gölge kazanmaz, **açılır**.
   Işık temada tersi: yüzey beyaz kalır, ayrımı gölge taşır.
3. Dört-beş basamaktan fazlası karar yorgunluğu ve kontrast riski.

**NEDA'nın ölçeği** (`globals.css` → `--surface-*`, Tailwind `bg-surface-*`):

| Basamak | Ne için | Işık | Koyu |
|---|---|---|---|
| canvas | sayfa zemini | `232 28% 95%` | `223 51% 6%` |
| `surface-sunken` | kartın İÇİNDEKİ kuyu (dosya satırı, tablo, kod, önizleme) | `228 24% 96%` | `223 45% 9%` |
| `card` | panel / kart | `0 0% 100%` | `221 46% 12%` |
| `surface-raised` | panelin içindeki kart (brief, materyal, soru bloğu) | `0 0% 100%` + gölge | `221 42% 16%` |
| `surface-overlay` | modal, açılır menü, dock | `0 0% 100%` | `221 40% 20%` |

Koyu temada aralar en az 4 açıklık puanı: **6 → 9 → 12 → 16 → 20**. Daha dar
aralık ekranda ayırt edilmiyor, daha genişi kartları "yüzen beyaz kutu"
gösteriyor. Hue ailesi (221–224) sabit; kayarsa yüzeyler iki farklı ürün gibi
durur.

`RAISED_SURFACE` sabiti (`components/candidate/scenario-visual-language.ts`)
iki temayı tek dizgiyle sürüyor: `bg-surface-raised shadow-sm dark:shadow-none`.

### Kurallar

- **`raised` içine `raised` KOYULMAZ.** Üçüncü seviye gerekiyorsa `sunken`
  kuyuya ya da başlık + boşlukla ayrılmış düz bölüme dönüşür. Yoksa bu tokenlar
  da eski kenarlık yığınının yerine geçer.
- **Aksan yıkaması (`wash`) TEK katmanda.** Panelin başlık şeridi alır; içindeki
  kartlar almaz. Kardeş kartlar birbirinden **çubuk + ikon + etiket** rengiyle
  ayrılır, panelden **ton basamağıyla**.
- **Aksan kenarlığı kullanma.** Panel nötr kenarlık taşır; içindeki kart hiç
  taşımaz. İki renkli çerçeve üst üste binerse ikisi de sinyal olmaktan çıkar.

> ⚠ **`tailwind.config.ts` değişince dev sunucusunu YENİDEN BAŞLAT.** Next 14
> dev, config değişikliğinde Tailwind'i yeniden kurmuyor: CSS değişkenleri
> (globals.css'ten) gelir ama yeni `bg-surface-*` utility'leri üretilmez ve
> yüzey saydam kalır. Bu tam olarak bir kez ısırdı; `npm run build` ve
> `tailwind-lint` doğruyu gösterirken tarayıcı yanlış gösteriyordu.

## 4. Biçim ve yoğunluk

`--radius: 10px` (Nedwork ile ortak) · **`rounded-card: 24px` imza değeri.**

İmza kart reçetesi:
```
rounded-card border border-border bg-card p-5|p-6 shadow-sm
+ hover: transition-all duration-300 motion-safe:hover:-translate-y-1
         motion-safe:hover:shadow-md
```

**Yoğunluk iki modda yaşayacak** (Faz 3'te `AppShell` `data-density` ile):

| | `work` (firma+admin) | `reading` (aday, rapor, auth) |
|---|---|---|
| Gövde | `text-b3` 14px | `text-b2` 16px |
| Kart | `p-4`, `rounded-lg` | `p-5\|6`, `rounded-card` |
| Tablo satırı | ~40px | ~48px |
| Form alanı | `h-9` | `h-10` |
| Genişlik | 1440 | 1100 |

**Adayın gördüğü her yüzey `reading`** — yani Nedwork ritmini korur. Bu satır
kullanıcının asıl derdinin doğrudan cevabı. Firma yüzü pazarlama/rehber
sayfaları da `reading`: onlar da okuma yüzeyi, çalışma tezgahı değil.

> **Durum:** `MarketingShell` kökte `data-density="reading"` basıyor ama HENÜZ
> HİÇBİR CSS bunu okumuyor — işaret şimdilik yalnız bir kanca. Yoğunluk
> tablosunu gerçekten sürecek kural seti Faz 3'te (`AppShell`) yazılacak.
> Öznitelik şimdiden basılıyor ki o gün 50 sayfa dolaşmak gerekmesin.

Container `xl: 1440px` — 1440 dizüstünde ekran daralması biter.

---

## 5. Hareket

Tek easing: `cubic-bezier(0.16, 1, 0.3, 1)` (`ease-brand`). Giriş 0.6–0.8s,
mikro etkileşim 0.22–0.3s. Nedwork ile birebir aynı.

**NEDA'nın hareket aksanı süreç telemetrisidir.** Nedwork'ünki sunum
(scroll-reveal, spotlight); NEDA'nınki makinenin çalıştığını gösteren orb, dönen
halkalar, veri akışı, tarama çizgisi — `app/animations.css`.

Kurulu primitifler: `Reveal` · `SpotlightCard` · **`Marquee`** · **`FloatCard`**.
Taşınmayanlar: `AuroraCanvas` (sabit-koyu hero yok, AI orb'uyla yarışır),
`NumberTicker` (sayacak gerçek sayı yok — pilot aşamada uydurma metrik yasak).

> **Karar değişikliği (kullanıcı, 2026-07-31):** `Marquee` ve yüzen kartlar
> ALINDI. Önceki not "sonsuz kaydırılacak içerik yok" diyordu; bu artık doğru
> değil — firma yüzü kurulunca **rol taksonomisi** (10 rol + aile) tam olarak
> o içerik oldu. Izgaraya dizilseydi 10 satır yer kaplar ve kataloğun genişliği
> tek bakışta okunmazdı.
>
> `TiltCard` ayrı bir bileşen olarak alınmadı; eğilme `FloatCard`'ın kapalı
> gelen `tilt` prop'u olarak yaşıyor. Gerekçe aynı kalıyor: **veri kartında
> eğilme gürültüdür**, yalnız hero'nun anlatı kartlarında açılır.

**`Marquee` mekanizması:** children iki kez basılır, şerit `-50%` ötelenir.
Grup-içi boşlukla trailing boşluk EŞİT olmak zorunda, yoksa döngü noktasında
sıçrama görünür. Nedwork'te bu iki ayrı sınıfla yazılıyor (`gapClass` + `pr-3`)
ve ayrışabiliyor; NEDA tek `gapPx` sayısıyla ikisini birden sürüyor. Ölçüldü:
şerit genişliğinin yarısı ile grup genişliği farkı **0.000px**.

**`FloatCard` iki katmanlıdır ve bu bilinçli:** dış katman süzülme
animasyonunu, iç katman hover/tilt dönüşümünü taşır. Tek elemana ikisi birden
verilirse `transform` çakışır ve kart hover anında animasyonun o karedeki
konumuna zıplar. Kümedeki kartlara farklı `delaySec` **ve** farklı süre verilir
(6.4/7.2/6.8s) — eşit süreler birkaç saniye sonra tekrar senkrona girer ve küme
tek bir asansör gibi görünür.

`prefers-reduced-motion` her animasyonu kapatır — istisnasız. Radix'in
`data-[state=…]:animate-*` sınıfları da `motion-safe:` ile sarılıdır; animasyon
düşünce Radix `Presence` öğeyi anında kaldırır (doğru davranış).

**⚠ Radix çıkış animasyonu CSS `animation` olmak ZORUNDA.** `Presence` çıkışı
`animationend` ile bekler, `transition`'ı izlemez — geçiş sınıfıyla yazılan bir
panel anında yok olur. Keyframe'ler `tailwind.config.ts`'te; shadcn'in orijinali
`tailwindcss-animate` eklentisine dayanır, o eklenti burada KURULU DEĞİL ve
`slide-in-from-*` sınıfları hiç CSS üretmez.

---

## 6. Marka

**Karar (kullanıcı, 2026-07-30): NEDA ayrı marka olarak görünür**, Nedwork'e
"iş ortağı" olarak bağlanır.

Kilit: `[◆ NEDA] · Nedwork iş ortağı` — `components/brand/neda-logo.tsx`.
İşaret: yuvarlatılmış kare çerçeve (tezgah) + yükselen çizgi + tepede nokta.
Metafor ölçüm/sinyal. Tümü `currentColor`.

Aday yüzeylerinde "Nedwork iş ortağı" notu görünür (`partner="text"`);
Faz 3'te bir env değişkeniyle **link** olacak (`partner="link"`).

Eskiden marka yerine `<Sparkles/>` lucide ikonu kullanılıyordu — o bir yer
tutucuydu, kaldırıldı.

> **Açık kalan (Faz 5):** `app/page.tsx` hâlâ eski marka hiyerarşisini anlatıyor
> ("NEDWORK çatı markası · İşeHazır ana ürün · NEDA motor"). Bu metin işi, token
> işi değil; landing yeniden yazılırken kullanıcının kararına göre güncellenecek.

---

## 7. Nedwork'ten KOPYALANMAYACAKLAR

| Ne | Neden |
|---|---|
| Skala inversiyonu (`--slate-*` ters çevirme) | 280 sessiz kırılma, görünmeyen kazanç |
| Özel breakpoint'ler (`sm:320`, `md:1024`) | 501 sessiz kayma, algılanamayan kazanç |
| `user-select: none` bloğu | Rapor metni seçilebilir olmak zorunda |
| `body[data-scroll-locked]` navbar hilesi | NEDA'da o navbar deseni yok |
| `libs/ui` bileşenleri | React 19 tipleri, farklı import sözleşmesi, tiptap yükü |
| `AuroraCanvas` · `NumberTicker` · ayrı `TiltCard` | §5 |

> `Marquee` ve yüzen kartlar bu listeden ÇIKARILDI (2026-07-31, kullanıcı
> kararı) — gerekçesiyle birlikte §5'te.

---

## 8. Doğrulama

Her commit'te (`npm run test:ui`):

| Araç | Ne yakalar |
|---|---|
| `typecheck` | prop/export kırılması |
| `tailwind-lint` | geçersiz opaklık · ham palet cırcırı · **kaynakta var CSS'te yok** |
| `design-tokens` | tipografi/radius sözleşmesi + **Nedwork drift'i** |
| `contrast` | WCAG oranları, iki temada |
| `ui-contract` | `components/ui/*` sınıf dizgisi snapshot'ı (125 vaka) |
| `ai-processing-panel` | AI hareket katmanı ve kablolaması |

`ui-contract` tabanını yenilerken **diff'i satır satır oku** — soru "değişti mi"
değil, "kasıtlı mı".
