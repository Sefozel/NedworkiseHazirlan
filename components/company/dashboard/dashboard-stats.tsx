import { ClipboardCheck, Layers3, Target, TrendingUp, Users } from "lucide-react";
import { MetricCard } from "@/components/ui/metric-card";
import type { CandidateApplication, EvaluationSegment } from "@/types";
import {
  averageOverallFit,
  segmentDistribution,
} from "@/lib/report";

/**
 * Şirket panelinin üst banttaki KPI grid'i.
 *
 * Bütün hesaplamayı kendi içinde yapar. Sayfa, aday listesini geçer,
 * sayılarla ilgili düşünmek zorunda kalmaz.
 */
export function DashboardStats({
  candidates,
}: {
  candidates: CandidateApplication[];
}) {
  const total = candidates.length;
  const evaluatedTotal = candidates.filter((c) => c.status === "evaluated").length;
  const pendingTotal = Math.max(0, total - evaluatedTotal);
  const dist: Record<EvaluationSegment, number> = segmentDistribution(candidates);
  const avg = averageOverallFit(candidates);
  const interviewReady = dist.A;
  const strongBackup = dist.B;
  const manualReview = dist.C;
  const lowFit = dist.D;
  const interviewReadyPct = evaluatedTotal
    ? Math.round((interviewReady / evaluatedTotal) * 100)
    : 0;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <MetricCard
        label="Toplam başvuru"
        value={total.toString()}
        hint={`${evaluatedTotal} değerlendirildi · ${pendingTotal} bekliyor`}
        icon={Users}
      />
      <MetricCard
        label="Görüşmeye hazır"
        value={interviewReady.toString()}
        hint={evaluatedTotal ? `${evaluatedTotal} değerlendirmeden` : "Henüz değerlendirme yok"}
        icon={Target}
        tone="success"
        delta={{ value: `%${interviewReadyPct}`, tone: "success" }}
      />
      <MetricCard
        label="Güçlü yedek"
        value={strongBackup.toString()}
        hint="Mülakatta doğrulanabilir"
        icon={Layers3}
        tone="info"
      />
      <MetricCard
        label="Ek inceleme"
        value={manualReview.toString()}
        hint={`${manualReview} manuel inceleme · ${lowFit} düşük uyum`}
        icon={ClipboardCheck}
        tone="warning"
      />
      <MetricCard
        label="Ortalama uyum"
        value={`${avg}`}
        hint={evaluatedTotal ? "100 üzerinden" : "Bekleyen adaylar var"}
        icon={TrendingUp}
      />
    </div>
  );
}
