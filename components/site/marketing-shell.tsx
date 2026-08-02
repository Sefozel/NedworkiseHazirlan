import type { ReactNode } from "react";
import { MarketingNav } from "@/components/site/marketing-nav";
import { MarketingFooter } from "@/components/site/marketing-footer";
import { getSessionUser } from "@/lib/auth/session";
import { roleHomePath } from "@/lib/auth/types";

/**
 * Halka açık firma yüzeyinin kabuğu (landing + tüm pazarlama/rehber sayfaları).
 *
 * Oturum burada SUNUCUDA çözülür ve navigasyona prop olarak iner; nav istemci
 * bileşeni olduğu için kendi başına çözseydi her sayfada fazladan bir istek
 * açardı ve giriş yapmış kullanıcı bir kare boyunca "misafir" görünürdü.
 *
 * `data-density="reading"`: bu yüzeyler okuma yüzeyi, çalışma tezgahı değil
 * (tasarım sistemi §4). Firma/admin panelleri `work` yoğunluğunda kalır.
 */
export async function MarketingShell({ children }: { children: ReactNode }) {
  const session = await getSessionUser();
  const panelHref = session ? roleHomePath(session.user.role ?? "") : null;

  return (
    <div data-density="reading" className="flex min-h-screen flex-col">
      <MarketingNav panelHref={panelHref} isAuthed={Boolean(session)} />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
