import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";

import "./globals.css";
import "./print.css";
import "./animations.css";

/*
 * Font ailesi Nedwork ile ORTAK — adayın iki ürün arasında geçerken fark ettiği
 * ilk şey tipografi. Gövde Inter, başlıklar Bricolage Grotesque.
 *
 * `.variable` kullanılıyor, `.className` DEĞİL: tailwind.config.ts font-sans'ı
 * `var(--font-inter)` üzerinden okuyor. `.className` uygulanırsa font-family
 * doğrudan basılır ama değişken hiç tanımlanmaz ve Tailwind'in `font-sans`ı
 * sessizce yedeğe düşer. (Nedwork tarafında tam olarak bu durum var; oradaki
 * font yalnız listedeki literal 'Inter' yedeği sayesinde çalışıyor.)
 *
 * latin-ext alt kümesi Türkçe için ŞART — ğ/ı/ş/İ karakterleri onda.
 */
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NEDA — Nedwork iş ortağı",
  description:
    "Firmaların adayları rol bazlı değerlendirmesini ve işe hazır hale getirmesini sağlayan NEDA destekli platform.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    // .dark --background (223 51% 8%) karşılığı — tarayıcı çubuğu temaya uysun.
    { media: "(prefers-color-scheme: dark)", color: "#0a101f" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="tr"
      className={`${inter.variable} ${bricolage.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark');}catch(e){}" +
              // Yazdırırken dark sınıfını geçici kaldır: dark: önekli utility'ler
              // (ör. dark:bg-emerald-950) beyaz kâğıda koyu basmasın. Sonra geri koy.
              "var __printDark=false;" +
              "window.addEventListener('beforeprint',function(){__printDark=document.documentElement.classList.contains('dark');if(__printDark)document.documentElement.classList.remove('dark');});" +
              "window.addEventListener('afterprint',function(){if(__printDark)document.documentElement.classList.add('dark');});" +
              "})();",
          }}
        />
      </head>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
