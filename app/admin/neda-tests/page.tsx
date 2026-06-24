import { NedaRegressionRunsPageContent } from "@/components/admin/neda-regression-runs-page";

export const dynamic = "force-dynamic";

export default function NedaTestsPage() {
  return <NedaRegressionRunsPageContent returnTo="/admin/neda-tests" />;
}
