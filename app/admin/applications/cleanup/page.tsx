import { AdminShell } from "@/components/admin/admin-shell";
import { ApplicationCleanupReview } from "@/components/admin/application-cleanup-review";
import { requireAdmin } from "@/lib/auth/guards";
import { buildApplicationCleanupReview } from "@/lib/admin/application-cleanup";

export const dynamic = "force-dynamic";

export default async function ApplicationCleanupPage() {
  await requireAdmin("/admin/applications/cleanup");
  const review = await buildApplicationCleanupReview();

  return (
    <AdminShell
      breadcrumbs={[
        { label: "Başvurular", href: "/admin/applications" },
        { label: "Başvuru Temizliği" },
      ]}
    >
      <ApplicationCleanupReview initialReview={review} />
    </AdminShell>
  );
}
