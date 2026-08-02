/**
 * Halka açık (firma yüzü) navigasyonun TEK kaynağı.
 *
 * Header, mobil çekmece ve footer aynı diziden beslenir; bir sayfa eklenip
 * üçünden birinde unutulması mümkün olmasın diye. NEDA bir B2B ürünü:
 * buradaki her başlık İK/işe alım yöneticisine konuşur, adaya değil.
 * (Aday yüzeyi `/jobs` ve `/apply` — orada sade `SiteHeader` var, menü yok:
 * aday Nedwork'ten başvurmaya gelir, gezinmeye değil.)
 */
export type NavLink = { href: string; label: string; desc?: string };

export const PRIMARY_NAV: NavLink[] = [
  { href: "/nasil-calisir", label: "Nasıl çalışır" },
  { href: "/cozumler", label: "Çözümler" },
  { href: "/fiyatlandirma", label: "Fiyatlandırma" },
  { href: "/rehber", label: "İşveren rehberi" },
];

export const FOOTER_NAV: { title: string; links: NavLink[] }[] = [
  {
    title: "Ürün",
    links: [
      { href: "/nasil-calisir", label: "Nasıl çalışır" },
      { href: "/cozumler", label: "Çözümler" },
      { href: "/fiyatlandirma", label: "Fiyatlandırma" },
      { href: "/ornek-rapor", label: "Örnek değerlendirme raporu" },
    ],
  },
  {
    title: "Kaynaklar",
    links: [
      { href: "/rehber", label: "İşveren rehberi" },
      { href: "/sss", label: "Sık sorulan sorular" },
      { href: "/jobs", label: "Açık ilanlar" },
    ],
  },
  {
    title: "Kurumsal",
    links: [
      { href: "/hakkimizda", label: "Hakkımızda" },
      { href: "/iletisim", label: "İletişim" },
      { href: "/guven", label: "Güven ve şeffaflık" },
    ],
  },
];
