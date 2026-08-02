/**
 * design-tokens — tasarım sisteminin sözleşmesini dondurur.
 *
 * Neden var: Tailwind JIT yalnız KULLANILAN sınıfı üretir. Yeni tipografi
 * ölçeğini (text-b3, text-h5…) henüz hiçbir yüzey kullanmadığı için config'deki
 * bir yazım hatası üretilen CSS'te GÖRÜNMEZ — hata ancak yüzey fazlarında,
 * haftalar sonra ortaya çıkardı. Bu test config'i doğrudan çözümleyip
 * değerleri kontrol eder.
 *
 * Ayrıca Nedwork ile DRIFT kontrolü yapar: "aynı DNA" iddiasının tek somut
 * karşılığı, paylaşılan başlık ölçeğinin iki projede birebir aynı kalmasıdır.
 *
 * Koşum: npm run test:design-tokens
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import resolveConfig from "tailwindcss/resolveConfig";

import tailwindConfig from "../tailwind.config";

const resolved = resolveConfig(tailwindConfig);
const theme = resolved.theme as Record<string, any>;

/** fontSize girdisi ["48px", { lineHeight, fontWeight }] biçiminde. */
function fontSize(key: string): [string, { lineHeight?: string; fontWeight?: string }] {
  const value = theme.fontSize?.[key];
  assert.ok(value, `fontSize.${key} tanımlı değil`);
  assert.ok(Array.isArray(value), `fontSize.${key} dizi biçiminde olmalı`);
  return value as [string, { lineHeight?: string; fontWeight?: string }];
}

function main() {
  // ── Nedwork ile ORTAK: başlık ölçeği ────────────────────────────────────
  const headings: Record<string, string> = {
    h1: "48px",
    h2: "40px",
    h3: "36px",
    h4: "32px",
    h5: "24px",
    h6: "20px",
    h7: "18px",
    h8: "16px",
  };
  for (const [key, size] of Object.entries(headings)) {
    const [value, meta] = fontSize(key);
    assert.equal(value.trim(), size, `text-${key} boyutu`);
    assert.equal(meta.fontWeight, "600", `text-${key} ağırlığı`);
  }
  // Başlık satır aralıkları Nedwork ile aynı kalmalı (h6-h8 130%, üstü 140%).
  for (const key of ["h1", "h2", "h3", "h4", "h5"]) {
    assert.equal(fontSize(key)[1].lineHeight, "140%", `text-${key} satır aralığı`);
  }
  for (const key of ["h6", "h7", "h8"]) {
    assert.equal(fontSize(key)[1].lineHeight, "130%", `text-${key} satır aralığı`);
  }

  // ── NEDA SAPMASI: gövde satır aralıkları bilinçli olarak gevşek ──────────
  // Nedwork b1/b2 = 130%, b3/b4 = 120%. NEDA yoğun bir çalışma aracı; form
  // etiketi/tablo hücresi iki satıra düştüğünde sıkışmasın diye açıldı.
  for (const key of ["b1", "b2"]) {
    assert.equal(fontSize(key)[1].lineHeight, "140%", `text-${key} NEDA sapması`);
  }
  for (const key of ["b3", "b4"]) {
    assert.equal(fontSize(key)[1].lineHeight, "145%", `text-${key} NEDA sapması`);
  }
  const bodySizes: Record<string, string> = {
    b1: "18px",
    b2: "16px",
    b3: "14px",
    b4: "12px",
    tiny: "10px",
  };
  for (const [key, size] of Object.entries(bodySizes)) {
    assert.equal(fontSize(key)[0].trim(), size, `text-${key} boyutu`);
    // Her gövde adımının 4 ağırlık varyantı olmalı.
    if (key !== "tiny") {
      for (const weight of ["medium", "semibold", "bold"]) {
        assert.ok(theme.fontSize?.[`${key}-${weight}`], `text-${key}-${weight} eksik`);
      }
    }
  }

  // ── Tailwind varsayılan ölçeği KORUNMALI ────────────────────────────────
  // Ölçek `extend` içinde eklendi; varsayılanlar ezilirse mevcut yüzlerce
  // text-sm / text-2xl kullanımı sessizce ölür.
  for (const key of ["xs", "sm", "base", "lg", "xl", "2xl", "3xl"]) {
    assert.ok(theme.fontSize?.[key], `Tailwind varsayılanı text-${key} kaybolmuş`);
  }

  // ── Radius: Nedwork ile ortak taban + imza kart yarıçapı ────────────────
  assert.equal(theme.borderRadius?.card, "24px", "rounded-card imza değeri");
  assert.equal(theme.borderRadius?.lg, "var(--radius)", "rounded-lg tabanı");

  // ── Font aileleri değişkene bağlı olmalı (layout.tsx .variable uygular) ──
  assert.match(String(theme.fontFamily?.sans?.[0]), /var\(--font-inter\)/);
  assert.match(String(theme.fontFamily?.display?.[0]), /var\(--font-display\)/);

  // ── Marka rampası ───────────────────────────────────────────────────────
  assert.equal(theme.colors?.neda?.[600], "#3b2fd9", "Neda Indigo anchor");
  assert.equal(theme.colors?.neda?.[500], "#5b4de2", "Neda Indigo dark karşılığı");
  assert.equal(theme.colors?.bridge?.[500], "#10a5ef", "Nedwork köprü rengi");
  // Rampa eksiksiz olmalı.
  for (const step of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) {
    assert.match(
      String(theme.colors?.neda?.[step]),
      /^#[0-9a-f]{6}$/,
      `neda-${step} geçerli hex değil`
    );
  }

  // ── Tailwind varsayılan paleti KORUNMALI ────────────────────────────────
  // Rampalar bilerek var()'a çevrilmedi; çevrilseydi 155 adet /alpha kullanımı
  // sessizce ölürdü (bkz. tailwind.config.ts başındaki not).
  assert.equal(theme.colors?.slate?.[500], "#64748b", "Tailwind slate paleti");
  assert.equal(theme.colors?.neutral?.[500], "#737373", "Tailwind neutral paleti");

  // ── Breakpoint ve container ─────────────────────────────────────────────
  assert.equal(theme.screens?.sm, "640px", "sm varsayılanı korunmalı");
  assert.equal(theme.screens?.md, "768px", "md varsayılanı korunmalı");
  assert.equal(theme.screens?.wide, "1440px", "Nedwork xl karşılığı");
  assert.equal(
    (theme.container as any)?.screens?.xl,
    "1440px",
    "container Nedwork içerik bandına hizalanmalı"
  );

  // ── Nedwork drift kontrolü ──────────────────────────────────────────────
  const nedworkConfigPath = path.resolve(
    process.cwd(),
    "../nedwork/apps/site/tailwind.config.js"
  );
  if (!existsSync(nedworkConfigPath)) {
    console.log("design-tokens: nedwork checkout'u yok → drift kontrolü atlandı");
  } else {
    let nedworkTheme: Record<string, any> | null = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      nedworkTheme = require(nedworkConfigPath)?.theme?.extend ?? null;
    } catch {
      nedworkTheme = null;
    }
    if (!nedworkTheme) {
      console.log(
        "design-tokens: nedwork config'i yüklenemedi (eksik plugin olabilir) → drift kontrolü atlandı"
      );
    } else {
      for (const [key, size] of Object.entries(headings)) {
        // Açık tip şart: assert.ok bir assertion fonksiyonu, tip çıkarımı
        // kendi kendine bağımlı hale gelip TS7022 veriyor.
        const theirs: [string, { lineHeight?: string }] | undefined =
          nedworkTheme.fontSize?.[key];
        assert.ok(theirs, `nedwork fontSize.${key} bulunamadı`);
        assert.equal(
          String(theirs[0]).trim(),
          size,
          `DRIFT: text-${key} iki projede farklı`
        );
        assert.equal(
          theirs[1]?.lineHeight,
          fontSize(key)[1].lineHeight,
          `DRIFT: text-${key} satır aralığı iki projede farklı`
        );
      }
      assert.equal(
        nedworkTheme.borderRadius?.card,
        theme.borderRadius?.card,
        "DRIFT: rounded-card imza değeri iki projede farklı"
      );
      console.log("design-tokens: nedwork drift kontrolü GEÇTİ (başlık ölçeği + radius)");
    }
  }

  console.log("design-tokens tests passed");
}

main();
