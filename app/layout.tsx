import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEDWORK İşeHazır — NEDA destekli işe hazırlık platformu",
  description:
    "Firmaların adayları rol bazlı değerlendirmesini ve işe hazır hale getirmesini sağlayan NEDA destekli platform.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" suppressHydrationWarning>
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
