import { AppShell, type Crumb } from "@/components/site/app-shell";
import { PanelNav } from "@/components/site/panel-nav";
import { CompanyNotificationCenter } from "@/components/company/company-notification-center";
import {
  ADMIN_NAV,
  COMPANY_NAV,
  GUEST_NAV,
} from "@/components/site/panel-nav-config";
import { getSessionUser } from "@/lib/auth/session";

/**
 * Firma paneli kabuğu. Ortak `AppShell` üzerine yalnız menü seçimini ve
 * bildirim merkezini ekler.
 *
 * Admin bu kabuğa düştüğünde admin menüsünü görür (eskiden de öyleydi) —
 * admin bir firma ilanını incelerken kendi gezinmesini kaybetmesin diye.
 */
export async function CompanyShell({
  children,
  breadcrumbs,
}: {
  children: React.ReactNode;
  breadcrumbs?: Crumb[];
}) {
  const session = await getSessionUser();
  const role = session?.user.role;

  const items =
    role === "ADMIN" ? ADMIN_NAV : role === "COMPANY" ? COMPANY_NAV : GUEST_NAV;

  return (
    <AppShell
      badge="Firma paneli"
      breadcrumbs={breadcrumbs}
      nav={
        <PanelNav
          items={items}
          showLogout={Boolean(role)}
          extras={role === "COMPANY" ? <CompanyNotificationCenter /> : null}
        />
      }
    >
      {children}
    </AppShell>
  );
}
