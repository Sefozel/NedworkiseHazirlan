import { AppShell, type Crumb } from "@/components/site/app-shell";
import { PanelNav } from "@/components/site/panel-nav";
import { ADMIN_NAV } from "@/components/site/panel-nav-config";

/**
 * Admin kabuğu. Menü eskiden 11 düz linkti ve dar ekranda iki satıra sarıyordu;
 * artık dört gruba ayrıldı (`panel-nav-config.ts`) ve mobilde çekmeceden
 * açılıyor. Tema düğmesi de ortak kabuktan geliyor — admin tarafında hiç yoktu.
 */
export function AdminShell({
  children,
  breadcrumbs,
}: {
  children: React.ReactNode;
  breadcrumbs?: Crumb[];
}) {
  return (
    <AppShell
      badge="Admin"
      breadcrumbs={breadcrumbs}
      nav={<PanelNav items={ADMIN_NAV} />}
    >
      {children}
    </AppShell>
  );
}
