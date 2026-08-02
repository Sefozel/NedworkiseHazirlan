import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AiProcessingPanel } from "../components/ai/ai-processing-panel";
import { NedaAiProcessingOverlay } from "../components/ai/neda-ai-processing-overlay";
import { getAiProcessingSteps } from "../components/ai/ai-processing-steps";

function main() {
  const inactive = renderToStaticMarkup(
    <AiProcessingPanel scope="job_analysis" isActive={false} />
  );
  assert.equal(inactive, "", "inactive panel should not render");

  const companyMarkup = renderToStaticMarkup(
    <AiProcessingPanel
      scope="job_analysis"
      isActive
      context={{
        companyName: "Good Job Games",
        sector: "Gaming",
        roleTitle: "Backend Developer",
        roleFamily: "Backend Development",
        seniority: null,
        technologies: ["Go", "AWS", "NoSQL"],
        model: "gpt-secret-debug-model",
      }}
    />
  );
  assert.match(companyMarkup, /NEDA ilanınızı analiz ediyor/);
  assert.match(companyMarkup, /Good Job Games/);
  assert.match(companyMarkup, /Gaming/);
  assert.match(companyMarkup, /Go, AWS, NoSQL/);
  assert.match(companyMarkup, /Kıdem sinyalleri analiz ediliyor/);
  assert.doesNotMatch(companyMarkup, /gpt-secret-debug-model/);
  assert.doesNotMatch(companyMarkup, /cache|fallback|schema|prompt/i);

  const adminMarkup = renderToStaticMarkup(
    <AiProcessingPanel
      scope="admin_ai"
      isActive
      showAdminMetadata
      context={{ model: "gpt-5.4-mini" }}
    />
  );
  assert.match(adminMarkup, /Model: gpt-5.4-mini/);

  const inactiveOverlay = renderToStaticMarkup(
    <NedaAiProcessingOverlay scope="job_analysis" active={false} />
  );
  assert.equal(inactiveOverlay, "", "inactive overlay should not render");

  const overlayMarkup = renderToStaticMarkup(
    <NedaAiProcessingOverlay
      scope="job_analysis"
      active
      context={{
        companyName: "Alignerr",
        sector: "AI / ML",
        roleTitle: "AI Chatbot Tester",
        roleFamily: "AI Evaluation",
        workModel: "remote",
        model: "gpt-secret-debug-model",
      }}
    />
  );
  assert.match(overlayMarkup, /data-neda-ai-processing-overlay="job_analysis"/);
  assert.match(overlayMarkup, /NEDA ilanınızı analiz ediyor/);
  assert.match(overlayMarkup, /Firma algılandı: Alignerr/);
  assert.match(overlayMarkup, /Sektör eşleştirildi: AI \/ ML/);
  assert.match(overlayMarkup, /Çalışma modeli alındı: remote/);
  assert.doesNotMatch(overlayMarkup, /gpt-secret-debug-model|cache|fallback|schema|prompt/i);

  const steps = getAiProcessingSteps("job_analysis", {
    companyName: "NEDA",
    roleFamily: "Full Stack Development",
  });
  assert.equal(steps.find((step) => step.id === "company")?.status, "done");
  assert.equal(steps.find((step) => step.id === "role")?.status, "done");
  assert.equal(steps.find((step) => step.id === "seniority")?.value ?? null, null);

  // AI hareket katmanı globals.css'ten app/animations.css'e ayrıldı: token
  // katmanı ile hareket katmanı ayrı gerekçeyle değişsin diye.
  const css = readFileSync("app/animations.css", "utf8");
  assert.match(css, /@keyframes ai-orb-pulse/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /animation: none !important/);

  const wizardSource = readFileSync(
    "components/company/job-analysis/job-analysis-wizard.tsx",
    "utf8"
  );
  assert.match(wizardSource, /NedaAiProcessingOverlay/);
  assert.match(wizardSource, /scope="job_analysis"/);
  assert.match(wizardSource, /scope="evaluation_plan"/);
  assert.doesNotMatch(wizardSource, /showAdminMetadata/);

  const suggestionsSource = readFileSync(
    "components/company/job-analysis/scenario-suggestions-section.tsx",
    "utf8"
  );
  assert.match(suggestionsSource, /NedaAiProcessingOverlay/);
  // scope artık koşullu veriliyor:
  //   scope={selectingId ? "scenario_work_pack" : "scenario_generation"}
  // Eski birebir regex (scope="scenario_generation") bu biçimi tutmuyordu ve
  // test sessizce kırık kalmıştı — toplu koşum komutu olmadığı için fark
  // edilmemiş. Değer referansını doğrulamak iddianın amacı için yeterli.
  assert.match(suggestionsSource, /"scenario_generation"/);

  const publicationSource = readFileSync(
    "components/company/jobs/publication-panel.tsx",
    "utf8"
  );
  assert.match(publicationSource, /scope="scenario_work_pack"/);

  console.log("ai-processing-panel tests passed");
}

main();
