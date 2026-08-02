/**
 * ui-contract — components/ui/* bileşenlerinin ürettiği SINIF DİZGİLERİNİ
 * dondurur ve her koşumda karşılaştırır.
 *
 * Neden var: NEDA'da jest/vitest yok. Bir bileşenin görsel çıktısının farkında
 * olmadan değişmediğini kanıtlayacak başka mekanizma yok — `tsc` sınıf dizgisini
 * görmez, `next build` de görmez. UI yeniden tasarımı boyunca (özellikle
 * shadcn/ui göçünde ve dev dosyaların parçalanmasında) "hiçbir şey değişmemeli"
 * denen adımların tek kanıtı bu snapshot.
 *
 * Kullanım:
 *   npm run test:ui-contract                    → karşılaştır
 *   UPDATE_UI_CONTRACT=1 npm run test:ui-contract → tabanı yenile
 *
 * ÖNEMLİ: tabanı yenilerken diff'i SATIR SATIR oku. Bu dosyanın amacı
 * "değişiklik olmuş mu" değil, "olan değişiklik kasıtlı mı" sorusudur.
 * Körlemesine yenilemek testi anlamsızlaştırır.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Disclosure } from "../components/ui/disclosure";
import { EmptyState } from "../components/ui/empty-state";
import { InfoCallout } from "../components/ui/info-callout";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { CompactMetric, MetricCard } from "../components/ui/metric-card";
import { PageHeader } from "../components/ui/page-header";
import { Progress } from "../components/ui/progress";
import { SectionCard } from "../components/ui/section-card";
import { Select } from "../components/ui/select";
import { Separator } from "../components/ui/separator";
import { SkillChip, SkillChipList } from "../components/ui/skill-chip";
import { StatusBadge } from "../components/ui/status-badge";
import { Stepper } from "../components/ui/stepper";
import { Textarea } from "../components/ui/textarea";

const SNAPSHOT_PATH = "scripts/__snapshots__/ui-contract.txt";

/** Sabit, kütüphaneden bağımsız ikon — lucide sürümü değişse de snapshot kaymaz. */
function TestIcon({ className }: { className?: string }) {
  return <svg className={className} />;
}

type Case = { name: string; node: React.ReactElement };

const BUTTON_VARIANTS = [
  "default",
  "accent",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
] as const;
const BUTTON_SIZES = ["default", "sm", "lg", "icon"] as const;

const BADGE_VARIANTS = [
  "default",
  "secondary",
  "outline",
  "success",
  "warning",
  "danger",
  "info",
  "muted",
] as const;
const BADGE_SHAPES = ["rounded", "pill"] as const;
const BADGE_SIZES = ["sm", "md"] as const;

const STATUS_TONES = [
  "ready",
  "draft",
  "review",
  "active",
  "waiting",
  "done",
  "warning",
  "danger",
  "neutral",
] as const;

const CALLOUT_TONES = ["info", "warning", "success", "danger", "neutral"] as const;
const METRIC_TONES = ["default", "success", "info", "warning", "danger"] as const;
const PROGRESS_TONES = ["default", "success", "warning", "danger"] as const;

function buildCases(): Case[] {
  const cases: Case[] = [];

  for (const variant of BUTTON_VARIANTS) {
    for (const size of BUTTON_SIZES) {
      cases.push({
        name: `Button variant=${variant} size=${size}`,
        node: <Button variant={variant} size={size}>Eylem</Button>,
      });
    }
  }
  cases.push({
    name: "Button disabled",
    node: <Button disabled>Eylem</Button>,
  });

  for (const variant of BADGE_VARIANTS) {
    for (const shape of BADGE_SHAPES) {
      for (const size of BADGE_SIZES) {
        cases.push({
          name: `Badge variant=${variant} shape=${shape} size=${size}`,
          node: <Badge variant={variant} shape={shape} size={size}>Etiket</Badge>,
        });
      }
    }
    cases.push({
      name: `Badge variant=${variant} dot`,
      node: <Badge variant={variant} dot>Etiket</Badge>,
    });
  }

  cases.push(
    { name: "Card", node: <Card>gövde</Card> },
    { name: "Card interactive", node: <Card interactive>gövde</Card> },
    {
      name: "Card full",
      node: (
        <Card>
          <CardHeader>
            <CardTitle>Başlık</CardTitle>
            <CardDescription>Açıklama</CardDescription>
          </CardHeader>
          <CardContent>gövde</CardContent>
          <CardFooter>alt</CardFooter>
        </Card>
      ),
    }
  );

  cases.push(
    { name: "Input", node: <Input placeholder="ad" /> },
    { name: "Input disabled", node: <Input disabled /> },
    { name: "Textarea", node: <Textarea placeholder="not" /> },
    {
      name: "Select",
      node: (
        <Select defaultValue="a">
          <option value="a">A</option>
        </Select>
      ),
    },
    { name: "Label", node: <Label htmlFor="x">Etiket</Label> },
    { name: "Separator horizontal", node: <Separator /> },
    { name: "Separator vertical", node: <Separator orientation="vertical" /> }
  );

  cases.push(
    {
      name: "EmptyState minimal",
      node: <EmptyState title="Kayıt yok" />,
    },
    {
      name: "EmptyState full",
      node: (
        <EmptyState
          icon={TestIcon}
          title="Kayıt yok"
          description="Bu filtrelerle eşleşen kayıt bulunamadı."
          action={<Button size="sm">Temizle</Button>}
        />
      ),
    },
    {
      name: "PageHeader minimal",
      node: <PageHeader title="Başlık" />,
    },
    {
      name: "PageHeader full",
      node: (
        <PageHeader
          eyebrow={<Badge size="sm">Yeni</Badge>}
          title="Başlık"
          description="Açıklama metni."
          actions={<Button size="sm">Eylem</Button>}
        />
      ),
    }
  );

  for (const tone of METRIC_TONES) {
    cases.push({
      name: `MetricCard tone=${tone}`,
      node: (
        <MetricCard
          label="Başvuru"
          value={42}
          hint="son 7 gün"
          icon={TestIcon}
          tone={tone}
          delta={{ value: "+12%", tone }}
        />
      ),
    });
  }
  cases.push({
    name: "MetricCard minimal",
    node: <MetricCard label="Başvuru" value={0} />,
  });
  cases.push({
    name: "CompactMetric",
    node: <CompactMetric label="Ortalama" value="72" />,
  });

  for (const tone of METRIC_TONES) {
    cases.push({
      name: `SectionCard iconTone=${tone}`,
      node: (
        <SectionCard icon={TestIcon} iconTone={tone} title="Bölüm">
          gövde
        </SectionCard>
      ),
    });
  }
  cases.push({
    name: "SectionCard compact",
    node: (
      <SectionCard title="Bölüm" compact>
        gövde
      </SectionCard>
    ),
  });

  for (const tone of STATUS_TONES) {
    cases.push({
      name: `StatusBadge tone=${tone}`,
      node: <StatusBadge tone={tone}>Durum</StatusBadge>,
    });
  }
  cases.push(
    {
      name: "StatusBadge no-dot size=sm",
      node: (
        <StatusBadge tone="ready" dot={false} size="sm">
          Durum
        </StatusBadge>
      ),
    },
    {
      name: "StatusBadge size=md",
      node: (
        <StatusBadge tone="draft" size="md">
          Durum
        </StatusBadge>
      ),
    }
  );

  for (const tone of CALLOUT_TONES) {
    cases.push({
      name: `InfoCallout tone=${tone}`,
      node: (
        <InfoCallout tone={tone} title="Başlık">
          gövde
        </InfoCallout>
      ),
    });
  }

  for (const tone of PROGRESS_TONES) {
    cases.push({
      name: `Progress tone=${tone}`,
      node: <Progress value={40} tone={tone} />,
    });
  }
  cases.push(
    { name: "Progress clamp-low", node: <Progress value={-10} /> },
    { name: "Progress clamp-high", node: <Progress value={999} /> }
  );

  cases.push(
    { name: "SkillChip tone=tested", node: <SkillChip>React</SkillChip> },
    {
      name: "SkillChip tone=supporting",
      node: <SkillChip tone="supporting">Docker</SkillChip>,
    },
    {
      name: "SkillChipList",
      node: <SkillChipList items={["React", "Go"]} label="Yetenekler" />,
    },
    { name: "SkillChipList empty", node: <SkillChipList items={[]} /> }
  );

  cases.push(
    {
      name: "Stepper",
      node: (
        <Stepper
          steps={[
            { title: "Profil", status: "completed" },
            { title: "Yetenekler", hint: "en fazla 5", status: "active" },
            { title: "Senaryo", status: "waiting" },
          ]}
        />
      ),
    },
    {
      name: "Disclosure closed",
      node: <Disclosure title="Detay">gövde</Disclosure>,
    },
    {
      name: "Disclosure open with icon",
      node: (
        <Disclosure title="Detay" defaultOpen icon={TestIcon}>
          gövde
        </Disclosure>
      ),
    }
  );

  return cases;
}

/** Render edilmiş markup'taki class değerlerini belge sırasıyla döndürür. */
function classesOf(markup: string): string[] {
  return [...markup.matchAll(/class="([^"]*)"/g)].map((match) => match[1]);
}

function buildSnapshot(cases: Case[]): string {
  const lines: string[] = [
    "# ui-contract — components/ui/* sınıf dizgileri",
    "# UPDATE_UI_CONTRACT=1 npm run test:ui-contract ile yenilenir.",
    "# Yenilerken diff'i satır satır oku: soru 'değişti mi' değil, 'kasıtlı mı'.",
    "",
  ];
  for (const testCase of cases) {
    lines.push(`### ${testCase.name}`);
    const classes = classesOf(renderToStaticMarkup(testCase.node));
    if (classes.length === 0) lines.push("  (sınıf yok)");
    for (const value of classes) lines.push(`  ${value}`);
    lines.push("");
  }
  return lines.join("\n");
}

function main() {
  const cases = buildCases();

  const names = cases.map((testCase) => testCase.name);
  assert.equal(
    new Set(names).size,
    names.length,
    "Vaka adları benzersiz olmalı (snapshot okunabilirliği için)."
  );

  const snapshot = buildSnapshot(cases);

  if (process.env.UPDATE_UI_CONTRACT === "1") {
    mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
    writeFileSync(SNAPSHOT_PATH, snapshot);
    console.log(
      `ui-contract: taban yenilendi → ${cases.length} vaka, ${SNAPSHOT_PATH}`
    );
    return;
  }

  assert.ok(
    existsSync(SNAPSHOT_PATH),
    `Snapshot yok: ${SNAPSHOT_PATH} — UPDATE_UI_CONTRACT=1 ile oluştur.`
  );
  const expected = readFileSync(SNAPSHOT_PATH, "utf8");

  if (expected !== snapshot) {
    const expectedLines = expected.split("\n");
    const actualLines = snapshot.split("\n");
    const diff: string[] = [];
    for (let i = 0; i < Math.max(expectedLines.length, actualLines.length); i++) {
      if (expectedLines[i] !== actualLines[i]) {
        diff.push(`  satır ${i + 1}`);
        diff.push(`    beklenen: ${expectedLines[i] ?? "(yok)"}`);
        diff.push(`    gelen   : ${actualLines[i] ?? "(yok)"}`);
        if (diff.length > 60) {
          diff.push("  … (kısaltıldı)");
          break;
        }
      }
    }
    assert.fail(
      `components/ui/* sınıf çıktısı DEĞİŞTİ.\n` +
        `Değişiklik kasıtlıysa: UPDATE_UI_CONTRACT=1 npm run test:ui-contract\n` +
        diff.join("\n")
    );
  }

  console.log(`ui-contract tests passed — ${cases.length} vaka`);
}

main();
