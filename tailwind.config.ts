import type { Config } from "tailwindcss";

/**
 * NEDA tasarım sistemi — "aynı DNA, farklı aksan".
 *
 * Nedwork (aday platformu) ile PAYLAŞILAN, yani adayın gözüyle algılanan her şey:
 *   font ailesi · tipografi ölçeği · radius (--radius 10px, rounded-card 24px) ·
 *   spacing ritmi · gölge dili · hareket easing'i ve süreleri.
 *
 * NEDA'ya ÖZGÜ olan:
 *   aksan rengi (Neda Indigo #3B2FD9) · "çalışma tezgahı" yoğunluğu.
 *
 * ── Token mekanizması hakkında (bilerek Nedwork'ten AYRI) ───────────────────
 * Nedwork renk rampalarını CSS değişkeninde tutar (`--slate-500: #64748b`) ve
 * dark modda skalayı TERS ÇEVİRİR. NEDA o mekanizmayı ALMIYOR, çünkü:
 *
 *   1. Nedwork'ün slate/neutral/red/yellow/green rampaları zaten Tailwind'in
 *      VARSAYILAN değerleri — birebir aynı hex'ler. Kopyalamanın görsel kazancı
 *      sıfır; tek farkı mekanizma, o da ekranda görünmüyor.
 *   2. Düz `var()` renklerde Tailwind `/alpha` ÜRETMEZ. Bu depoda o rampalarda
 *      155 adet `/alpha` kullanımı var (bg-slate-800/50 gibi) — hepsi sessizce
 *      ölürdü. Üstüne 125 `dark:` önekli slate/neutral sınıfı çifte ters
 *      çevrilirdi. Toplam 280 sessiz kırılma, görünmeyen bir kazanç için.
 *
 * Bunun yerine: Tailwind varsayılan paleti korunur (alpha çalışır), semantik
 * token'lar NEDA'nın mevcut HSL üçlüsü deseninde kalır (`hsl(var(--x))` —
 * Tailwind bunlarda alpha'yı ENJEKTE EDER, doğrulandı), dark mod açık `dark:`
 * varyantlarıyla sürer. Görsel sonuç aynı, sessiz kırılma sıfır.
 * Bu kararın gerekçesi: neda/docs/design/neda-design-system.md
 */
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      // Nedwork'ün içerik bandına hizalanır; 1440px dizüstünde ekran daralmaz.
      screens: {
        sm: "640px",
        md: "768px",
        lg: "1024px",
        xl: "1440px",
      },
    },
    extend: {
      // Varsayılan eşikler KORUNUR — 235 `sm:` + 81 `md:` kullanımı bunlara göre
      // yazıldı. Nedwork'ün özel eşikleri (sm:320/md:1024) alınsaydı hepsi
      // sessizce kayardı. Nedwork karşılıkları ayrı adla ekleniyor.
      screens: {
        tablet: "768px",
        wide: "1440px",
        ultra: "1920px",
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        canvas: "hsl(var(--canvas))",
        // Modal perdesi — iki temada aynı (globals.css'teki gerekçe).
        overlay: "hsl(var(--overlay))",

        /**
         * Derinlik ölçeği. Kutu içinde kutu problemi bu ölçekle çözülür:
         * `bg-surface-raised` panelin içindeki kart, `bg-surface-sunken`
         * kartın içindeki veri kuyusu. Kenarlık yığmak yerine TON basamağı.
         * Gerekçe ve "raised içine raised koyma" kuralı globals.css'te.
         */
        surface: {
          sunken: "hsl(var(--surface-sunken))",
          raised: "hsl(var(--surface-raised))",
          overlay: "hsl(var(--surface-overlay))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        // Marka rengi. Eskiden `foreground` (neredeyse siyah) idi; artık Neda
        // Indigo. Işık/karanlık geçişi globals.css'teki --primary ile yapılır.
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        // accent artık primary ile AYNI kaynaktan besleniyor: ürünün tek bir
        // vurgu rengi var. (Faz 2'de shadcn'e geçerken accent'in shadcn
        // anlamıyla — nötr hover zemini — ayrışması gözden geçirilecek.)
        accent: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(0 0% 100%)",
        },
        success: { DEFAULT: "hsl(142 70% 38%)", foreground: "hsl(0 0% 100%)" },
        warning: { DEFAULT: "hsl(38 92% 50%)", foreground: "hsl(0 0% 100%)" },

        /**
         * Neda Indigo — markanın kendi rampası.
         * Nedwork Geek Blue #2f54eb = hsl(226 82% 55%); Neda #3B2FD9 =
         * hsl(244 69% 52%). 18° ton kayması, aynı açıklık bandı: sayfada aynı
         * ağırlıkta durur (akraba okunur) ama ayrı bir renktir.
         * Mevcut ada tonlarına (teal 175° · emerald 155° · amber 40° · sky 200°
         * · violet 270°) en yakın mesafe 26° — çakışma yok.
         * Düz hex: Tailwind bunlarda `/alpha` üretebilir (var() olsaydı üretemezdi).
         */
        neda: {
          50: "#eeedfd",
          100: "#dedbfb",
          200: "#c1bcf7",
          300: "#9e96f1",
          400: "#7a6fe9",
          500: "#5b4de2",
          600: "#3b2fd9",
          700: "#2e24b0",
          800: "#251d8c",
          900: "#1f196f",
          950: "#131044",
        },

        /**
         * Köprü rengi — Nedwork'ün cyan tonlu `--blue` rampası (#10a5ef).
         * Tailwind'in varsayılan `blue`'sundan FARKLI, Nedwork'e özgü tek rampa.
         * İki marka arasındaki görünür bağ: NEDA'da yalnız AI işleme yüzeyinde
         * ve veri görselleştirmenin ikinci serisinde kullanılır.
         */
        bridge: {
          50: "#d1eefc",
          100: "#bce6fa",
          200: "#a6def9",
          300: "#66c5f5",
          400: "#3bb5f2",
          500: "#10a5ef",
          600: "#0d87c4",
          700: "#0a6999",
          800: "#084c6e",
          900: "#063d58",
          950: "#052e43",
        },
      },
      borderRadius: {
        // Nedwork ile ortak: --radius 10px tabanı + 24px'lik imza kart yarıçapı.
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "1rem",
        card: "24px",
      },
      fontFamily: {
        // layout.tsx next/font ile .variable uygular (.className DEĞİL —
        // yoksa değişken hiç basılmaz ve font-sans yedeğe düşer).
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-inter)", "Inter", "sans-serif"],
      },
      fontSize: {
        // Nedwork'ün Figma tabanlı ölçeği — `extend` içinde, yani Tailwind'in
        // text-xs..text-5xl varsayılanları YERİNDE KALIR. Mevcut yüzlerce
        // kullanım ilk gün kırılmaz; yüzey fazlarında kademeli göç eder.
        h1: ["48px", { lineHeight: "140%", fontWeight: "600" }],
        h2: ["40px", { lineHeight: "140%", fontWeight: "600" }],
        h3: ["36px", { lineHeight: "140%", fontWeight: "600" }],
        h4: ["32px", { lineHeight: "140%", fontWeight: "600" }],
        h5: ["24px", { lineHeight: "140%", fontWeight: "600" }],
        h6: ["20px", { lineHeight: "130%", fontWeight: "600" }],
        h7: ["18px", { lineHeight: "130%", fontWeight: "600" }],
        h8: ["16px", { lineHeight: "130%", fontWeight: "600" }],

        // NEDA sapması: gövde satır aralıkları Nedwork'ten GEVŞEK.
        // Nedwork b3 = 14px/120%; form etiketi veya tablo hücresi iki satıra
        // düştüğünde sıkışıyor. NEDA yoğun bir çalışma aracı, okunurluk önce
        // gelir: b1/b2 → 140%, b3/b4 → 145%. Başlık ölçeği aynen korunur.
        "b1-bold": ["18px", { lineHeight: "140%", fontWeight: "700" }],
        "b1-semibold": ["18px", { lineHeight: "140%", fontWeight: "600" }],
        "b1-medium": ["18px", { lineHeight: "140%", fontWeight: "500" }],
        b1: ["18px", { lineHeight: "140%", fontWeight: "400" }],

        "b2-bold": ["16px", { lineHeight: "140%", fontWeight: "700" }],
        "b2-semibold": ["16px", { lineHeight: "140%", fontWeight: "600" }],
        "b2-medium": ["16px", { lineHeight: "140%", fontWeight: "500" }],
        b2: ["16px", { lineHeight: "140%", fontWeight: "400" }],

        "b3-bold": ["14px", { lineHeight: "145%", fontWeight: "700" }],
        "b3-semibold": ["14px", { lineHeight: "145%", fontWeight: "600" }],
        "b3-medium": ["14px", { lineHeight: "145%", fontWeight: "500" }],
        b3: ["14px", { lineHeight: "145%", fontWeight: "400" }],

        "b4-bold": ["12px", { lineHeight: "145%", fontWeight: "700" }],
        "b4-semibold": ["12px", { lineHeight: "145%", fontWeight: "600" }],
        "b4-medium": ["12px", { lineHeight: "145%", fontWeight: "500" }],
        b4: ["12px", { lineHeight: "145%", fontWeight: "400" }],

        "tiny-bold": ["10px", { lineHeight: "120%", fontWeight: "700" }],
        "tiny-semibold": ["10px", { lineHeight: "120%", fontWeight: "600" }],
        "tiny-medium": ["10px", { lineHeight: "120%", fontWeight: "500" }],
        tiny: ["10px", { lineHeight: "120%", fontWeight: "400" }],
      },
      spacing: {
        // Nedwork ile ortak ek adımlar (72px → 184px).
        18: "4.5rem",
        22: "5.5rem",
        26: "6.5rem",
        30: "7.5rem",
        34: "8.5rem",
        38: "9.5rem",
        42: "10.5rem",
        46: "11.5rem",
      },
      boxShadow: {
        // NEDA'nın mevcut sakin yükseltme ölçeği korunuyor (28 dosyada kullanımda).
        xs: "0 1px 2px 0 rgb(15 23 42 / 0.04)",
        sm: "0 1px 2px 0 rgb(15 23 42 / 0.06), 0 1px 3px 0 rgb(15 23 42 / 0.04)",
        card: "0 1px 2px 0 rgb(15 23 42 / 0.04), 0 4px 12px -4px rgb(15 23 42 / 0.06)",
        elevated:
          "0 2px 4px -2px rgb(15 23 42 / 0.08), 0 12px 28px -8px rgb(15 23 42 / 0.12)",
        // Odak halkası artık marka renginde (eskiden sabit maviydi).
        focus: "0 0 0 3px hsl(var(--ring) / 0.28)",
      },
      transitionTimingFunction: {
        // Nedwork'ün TEK easing'i. Hareket dilinin ortak paydası.
        brand: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        // Nedwork'ten ortak hareket sözlüğü.
        "fade-in-up": {
          from: { opacity: "0", transform: "translateY(28px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-down": {
          from: { height: "0", opacity: "0" },
          to: { height: "var(--radix-collapsible-content-height)", opacity: "1" },
        },
        "slide-up": {
          from: { height: "var(--radix-collapsible-content-height)", opacity: "1" },
          to: { height: "0", opacity: "0" },
        },

        // ── Radix Presence ─────────────────────────────────────────────────
        // ⚠ Çıkış animasyonları CSS **animation** olmak zorunda: Radix
        // `Presence` öğeyi `animationend`'e kadar tutar, transition'ı izlemez.
        // Geçiş sınıfıyla yazılsaydı paneller anında yok olurdu.
        "fade-out": { from: { opacity: "1" }, to: { opacity: "0" } },
        "accordion-down": {
          from: { height: "0", opacity: "0" },
          to: { height: "var(--radix-accordion-content-height)", opacity: "1" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)", opacity: "1" },
          to: { height: "0", opacity: "0" },
        },
        // Dialog ortalanmış: keyframe merkez translate'i KORUMAK zorunda,
        // yoksa -translate-x-1/2 sınıfını ezip pencereyi sola kaydırır.
        "dialog-in": {
          from: { opacity: "0", transform: "translate(-50%, -48%) scale(0.97)" },
          to: { opacity: "1", transform: "translate(-50%, -50%) scale(1)" },
        },
        "slide-in-right": { from: { transform: "translateX(100%)" }, to: { transform: "translateX(0)" } },
        "slide-out-right": { from: { transform: "translateX(0)" }, to: { transform: "translateX(100%)" } },
        "slide-in-left": { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(0)" } },
        "slide-out-left": { from: { transform: "translateX(0)" }, to: { transform: "translateX(-100%)" } },
        "slide-in-top": { from: { transform: "translateY(-100%)" }, to: { transform: "translateY(0)" } },
        "slide-out-top": { from: { transform: "translateY(0)" }, to: { transform: "translateY(-100%)" } },
        "slide-in-bottom": { from: { transform: "translateY(100%)" }, to: { transform: "translateY(0)" } },
        "slide-out-bottom": { from: { transform: "translateY(0)" }, to: { transform: "translateY(100%)" } },

        // ── Sunum katmanı (Nedwork ile ortak sözlük) ───────────────────────
        // `marquee-x` sonsuz şeridin motoru: içerik iki kez basılır, şerit
        // -%50 ötelenince ikinci kopya birincinin yerine oturur = dikişsiz.
        "marquee-x": { to: { transform: "translateX(-50%)" } },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-16px)" },
        },
        "float-sm": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        blob: {
          "0%, 100%": { transform: "translate(0px, 0px) scale(1)" },
          "33%": { transform: "translate(28px, -22px) scale(1.08)" },
          "66%": { transform: "translate(-22px, 18px) scale(0.94)" },
        },
        shimmer: {
          "0%": { transform: "translateX(-130%)" },
          "55%, 100%": { transform: "translateX(130%)" },
        },
        "spin-slow": { to: { transform: "rotate(360deg)" } },
        "grow-x": {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out",
        "fade-out": "fade-out 0.2s ease-out both",
        "fade-in-up": "fade-in-up 0.7s cubic-bezier(0.16, 1, 0.3, 1) both",
        "slide-down": "slide-down 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-up": "slide-up 0.25s cubic-bezier(0.16, 1, 0.3, 1)",

        "accordion-down": "accordion-down 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
        "accordion-up": "accordion-up 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
        "dialog-in": "dialog-in 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-in-right": "slide-in-right 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-out-right": "slide-out-right 0.24s cubic-bezier(0.16, 1, 0.3, 1) both",
        "slide-in-left": "slide-in-left 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-out-left": "slide-out-left 0.24s cubic-bezier(0.16, 1, 0.3, 1) both",
        "slide-in-top": "slide-in-top 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-out-top": "slide-out-top 0.24s cubic-bezier(0.16, 1, 0.3, 1) both",
        "slide-in-bottom": "slide-in-bottom 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-out-bottom": "slide-out-bottom 0.24s cubic-bezier(0.16, 1, 0.3, 1) both",

        "marquee-x": "marquee-x 28s linear infinite",
        float: "float 6s ease-in-out infinite",
        "float-sm": "float-sm 5s ease-in-out infinite",
        blob: "blob 18s ease-in-out infinite",
        shimmer: "shimmer 3.6s ease-in-out infinite",
        "spin-slow": "spin-slow 16s linear infinite",
        "grow-x": "grow-x 1.1s cubic-bezier(0.16, 1, 0.3, 1) 0.6s both",
      },
    },
  },
  plugins: [],
};

export default config;
