"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function ApplicationsHashRedirect({ jobId }: { jobId: string }) {
  const router = useRouter();

  useEffect(() => {
    if (window.location.hash === "#applications") {
      router.replace(`/company/jobs/${jobId}/applications`);
    }
  }, [jobId, router]);

  return null;
}
