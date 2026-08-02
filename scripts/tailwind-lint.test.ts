/**
 * tailwind-lint — Tailwind sınıflarının SESSİZ kırılmalarını yakalar.
 *
 * Neden var: Tailwind'de geçersiz bir sınıf hata vermez, sadece CSS üretilmez.
 * `tsc`, `next lint` ve `next build` bunların hiçbirini görmez. Ekranda ise
 * "renk yok" olarak görünür — çoğu zaman fark edilmez.
 *
 * Gerçek örnek (2026-07-30'da bulundu, 20 konum): `dark:bg-emerald-950/400`.
 * Tailwind'de opaklık 0-100 arası; `/400` geçersiz. Sonucu:
 * `components/ui/stepper.tsx`'te tamamlanmış adımın tiki beyaz metin + neredeyse
 * beyaz zemin = görünmez; `components/ui/progress.tsx`'te dolgu barı arka planla
 * aynı renk = ilerleme hiç görünmüyor.
 *
 * Üç kontrol:
 *   A) Opaklık > 100 olan sınıf yok.                              (sıfır tolerans)
 *   B) Kaynakta geçen her opaklıklı sınıf üretilen CSS'te var.    (sıfır tolerans)
 *   C) Ham palet kullanımı (bg-white, text-slate-*) artmıyor.     (cırcır/ratchet)
 *
 * B maddesi asıl kaldıraç: token'lı renklerde `/alpha` üretilip üretilmediğini
 * kanıtlar. Tailwind, düz `var(--x)` renklerde `/alpha` ÜRETMEZ — yani
 * `bg-muted/20` gibi 354 kullanım, token modeli yanlış kurulursa sessizce boş
 * CSS'e döner. Bu test o anı yakalar.
 *
 * Tailwind'in opaklık kuralı (B maddesini okurken bilinmesi gerekir):
 *   - CSS değişkenli renkler (hsl(var(--x))) → HER opaklık değeri üretilir.
 *     bg-muted/20 → background-color: hsl(var(--muted) / 0.2)   ✓
 *     text-foreground/85 de çalışır; 85 ölçekte olmasa bile.
 *   - Tailwind palet renkleri (slate-950, amber-200…) → YALNIZ theme.opacity
 *     ölçeğindeki değerler (0 5 10 20 25 30 40 50 60 70 75 80 90 95 100).
 *     bg-slate-950/20 ✓   ama   bg-slate-950/22 → HİÇBİR CSS ÜRETİLMEZ.
 *   - currentColor'ın alpha kanalı yoktur: border-current + opaklık asla üretilmez.
 * Bu asimetri gözle görülmez; B maddesi tam olarak bunun için var.
 *
 * Bilinen sınırlar:
 *   - Yalnız string sabitlerindeki sınıflar taranır. Şablon dizgisiyle veya
 *     birleştirmeyle ÜRETİLEN sınıf adları (bg-${tone}-500) görülmez —
 *     Tailwind da onları göremediği için zaten üretmez.
 *   - Yorum içinde tırnak/ters-tırnak arasında sınıf adı geçerse yanlış pozitif
 *     olur. Yorumlarda sınıf adını tırnaksız yaz.
 *
 * Koşum: npm run test:tailwind-lint
 * Taban güncelleme (C): UPDATE_TAILWIND_BASELINE=1 npm run test:tailwind-lint
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const SOURCE_DIRS = ["app", "components"];
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx"]);
const BASELINE_PATH = "scripts/__snapshots__/tailwind-raw-palette-baseline.json";

/** Değişken prefiksli (dark:, hover:, sm:…) ve `/opaklık` ekli utility. */
const OPACITY_CLASS = /^(?:[a-z][a-z0-9-]*:)*-?[a-z][a-z0-9-]*\/(\d{1,4})$/;

/** Token yerine ham palet: bg-white, text-slate-600, border-gray-200… */
const RAW_PALETTE =
  /\b(?:bg|text|border|ring|divide|placeholder)-(?:white|black|slate-\d{2,3}|gray-\d{2,3}|zinc-\d{2,3})\b/g;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function sourceFiles(): string[] {
  return SOURCE_DIRS.flatMap((dir) => (existsSync(dir) ? walk(dir) : []));
}

/**
 * String sabitlerinin içinden opaklıklı sınıf adaylarını çıkarır.
 * Şablon dizgisi yer tutucuları (`${…}`) sınır kabul edilir.
 */
function extractOpacityClasses(
  source: string
): Map<string, { opacity: number }> {
  const found = new Map<string, { opacity: number }>();
  const literals = source.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/gs);
  for (const literal of literals) {
    const body = literal[2] ?? "";
    for (const token of body.split(/[\s${}()[\],;]+/)) {
      const match = OPACITY_CLASS.exec(token);
      if (match) found.set(token, { opacity: Number(match[1]) });
    }
  }
  return found;
}

/** Tailwind CLI'ı koşup üretilen CSS'i döndürür. */
function buildCss(): string {
  const cli = "node_modules/tailwindcss/lib/cli.js";
  assert.ok(
    existsSync(cli),
    `Tailwind CLI bulunamadı (${cli}) — 'npm ci' koşuldu mu?`
  );
  const outDir = mkdtempSync(path.join(tmpdir(), "neda-tw-"));
  const outFile = path.join(outDir, "out.css");
  execFileSync(
    process.execPath,
    [cli, "-i", "app/globals.css", "-o", outFile],
    { stdio: ["ignore", "ignore", "pipe"] }
  );
  return readFileSync(outFile, "utf8");
}

/** Üretilen CSS'teki sınıf adları (CSS kaçışları çözülmüş halde). */
function cssClassNames(css: string): Set<string> {
  const names = new Set<string>();
  for (const match of css.matchAll(/\.((?:\\[^\s]|[A-Za-z0-9_-])+)/g)) {
    names.add(match[1].replace(/\\(.)/g, "$1"));
  }
  return names;
}

function main() {
  const files = sourceFiles();
  assert.ok(files.length > 50, `Kaynak dosya bulunamadı (${files.length})`);

  // --- A + B: opaklıklı sınıflar -------------------------------------------
  const perFile = new Map<string, Map<string, { opacity: number }>>();
  for (const file of files) {
    const classes = extractOpacityClasses(readFileSync(file, "utf8"));
    if (classes.size > 0) perFile.set(file, classes);
  }

  const invalidOpacity: string[] = [];
  for (const [file, classes] of perFile) {
    for (const [token, { opacity }] of classes) {
      if (opacity > 100) invalidOpacity.push(`${file}  ${token}`);
    }
  }
  assert.deepEqual(
    invalidOpacity,
    [],
    `Tailwind'de opaklık 0-100 arasıdır; bu sınıflar için CSS ÜRETİLMEZ:\n` +
      invalidOpacity.map((line) => `  ${line}`).join("\n")
  );

  const css = buildCss();
  const generated = cssClassNames(css);

  const missing: string[] = [];
  for (const [file, classes] of perFile) {
    for (const [token, { opacity }] of classes) {
      if (opacity > 100) continue; // A maddesinde raporlandı
      if (!generated.has(token)) missing.push(`${file}  ${token}`);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `Kaynakta geçen ama üretilen CSS'te BULUNMAYAN sınıflar — bunlar ekranda\n` +
      `sessizce etkisizdir (token renklerinde /alpha üretilmemesi en sık nedendir):\n` +
      missing.map((line) => `  ${line}`).join("\n")
  );

  // --- C: ham palet cırcırı -------------------------------------------------
  let rawPaletteCount = 0;
  for (const file of files) {
    rawPaletteCount += (readFileSync(file, "utf8").match(RAW_PALETTE) ?? [])
      .length;
  }

  if (process.env.UPDATE_TAILWIND_BASELINE === "1") {
    mkdirSync(path.dirname(BASELINE_PATH), { recursive: true });
    writeFileSync(
      BASELINE_PATH,
      `${JSON.stringify({ rawPaletteCount }, null, 2)}\n`
    );
    console.log(`tailwind-lint: taban güncellendi → ${rawPaletteCount}`);
  } else {
    assert.ok(
      existsSync(BASELINE_PATH),
      `Taban dosyası yok: ${BASELINE_PATH} — UPDATE_TAILWIND_BASELINE=1 ile oluştur.`
    );
    const baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf8")) as {
      rawPaletteCount: number;
    };
    assert.ok(
      rawPaletteCount <= baseline.rawPaletteCount,
      `Ham palet kullanımı ARTMIŞ: ${baseline.rawPaletteCount} → ${rawPaletteCount}.\n` +
        `Token kullan (bg-card, text-foreground, text-muted-foreground…).\n` +
        `Bu sayı yalnız AZALMALI; yüzey fazlarında sıfıra inecek.`
    );
    if (rawPaletteCount < baseline.rawPaletteCount) {
      console.log(
        `tailwind-lint: ham palet ${baseline.rawPaletteCount} → ${rawPaletteCount} ` +
          `(düştü; tabanı güncellemek için UPDATE_TAILWIND_BASELINE=1)`
      );
    }
  }

  const scanned = [...perFile.values()].reduce((sum, m) => sum + m.size, 0);
  console.log(
    `tailwind-lint tests passed — ${files.length} dosya, ${scanned} opaklıklı sınıf, ` +
      `${rawPaletteCount} ham palet kullanımı`
  );
}

main();
