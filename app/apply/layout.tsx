import { ApplyLayoutShell } from "@/components/candidate/apply-layout-shell";
import { ApplicationProvider } from "@/components/candidate/application-provider";

export default function ApplyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ApplicationProvider>
      <ApplyLayoutShell>{children}</ApplyLayoutShell>
    </ApplicationProvider>
  );
}
