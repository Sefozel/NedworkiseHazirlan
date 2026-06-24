import { NedaRegressionRunsPageContent } from "@/components/admin/neda-regression-runs-page";

export const dynamic = "force-dynamic";

export default function NedaRegressionRunsPage() {
  return <NedaRegressionRunsPageContent returnTo="/admin/neda-regression" />;
}
