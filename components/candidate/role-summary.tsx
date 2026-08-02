import { Briefcase, ShieldCheck, Clock } from "lucide-react";
import { ROLE } from "@/data/mock/role";

/**
 * Aday akışının her adımında görünen kompakt rol özet kartı.
 * Adayın "hangi role başvuruyorum, ne değerlendiriliyor" sorusunun
 * cevabı sürekli ekranda kalsın diye.
 */
export function RoleSummary() {
  return (
    <aside className="rounded-card border border-border bg-card p-5 shadow-card">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Briefcase className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Başvurulan rol
          </p>
          <p className="truncate text-sm font-semibold text-foreground">
            {ROLE.title}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3 text-xs">
        <div className="flex items-start gap-2 text-muted-foreground">
          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Ortalama tamamlanma süresi ~15 dakika</span>
        </div>
        <div className="flex items-start gap-2 text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Cevapların kanıt raporu olarak ekibe iletilir</span>
        </div>
      </div>

      <div className="mt-4 border-t border-border pt-3">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Profil bağlamı
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Seçtiğiniz teknik alanlar, senaryo cevabınız ve proje notunuzla
          birlikte okunur.
        </p>
      </div>
    </aside>
  );
}
