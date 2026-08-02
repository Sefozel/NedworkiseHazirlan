/**
 * Panel (firma + admin) navigasyonunun TEK kaynağı.
 *
 * Header, gruplu açılır menü ve mobil çekmece aynı diziden beslenir. Admin
 * menüsü eskiden 11 düz link olarak yan yana diziliyordu ve 1440'ın altındaki
 * her ekranda iki satıra sarıyordu; artık dört gruba ayrıldı.
 */
export type PanelLink = { href: string; label: string; exact?: boolean };
export type PanelGroup = { label: string; links: PanelLink[] };
/** Tek başına duran link ya da açılır grup. */
export type PanelItem = PanelLink | PanelGroup;

export function isGroup(item: PanelItem): item is PanelGroup {
  return "links" in item;
}

export const COMPANY_NAV: PanelItem[] = [
  { href: "/company", label: "Pano", exact: true },
  { href: "/company/jobs", label: "İlanlarım" },
  {
    label: "İlan analizi",
    links: [
      { href: "/company/job-analysis", label: "Yeni analiz", exact: true },
      { href: "/company/job-analyses", label: "Analizlerim" },
    ],
  },
];

export const ADMIN_NAV: PanelItem[] = [
  { href: "/admin", label: "Pano", exact: true },
  {
    label: "Hesaplar",
    links: [
      { href: "/admin/accounts/companies", label: "Firmalar" },
      { href: "/admin/accounts/candidates", label: "Adaylar" },
    ],
  },
  {
    label: "İşe alım",
    links: [
      { href: "/admin/jobs", label: "İlanlar" },
      { href: "/admin/applications", label: "Başvurular" },
      { href: "/admin/evaluations", label: "Değerlendirmeler" },
      { href: "/admin/sector-insights", label: "Sektör girdileri" },
    ],
  },
  {
    label: "Yapay zekâ",
    links: [
      { href: "/admin/ai/prompts", label: "Prompt'lar" },
      { href: "/admin/ai/payloads", label: "Payload'lar" },
      { href: "/admin/ai/operations", label: "Operasyonlar" },
    ],
  },
  {
    label: "Test",
    links: [
      { href: "/admin/neda-tests", label: "NEDA testleri" },
      { href: "/admin/neda-regression", label: "Regresyon" },
    ],
  },
];

/** Oturumsuz kullanıcı panel kabuğuna düşerse gösterilecek asgari menü. */
export const GUEST_NAV: PanelItem[] = [
  { href: "/jobs", label: "Açık ilanlar" },
  { href: "/auth/login", label: "Giriş", exact: true },
];
