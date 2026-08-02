/**
 * contrast — token paletinin WCAG kontrast oranlarını doğrular.
 *
 * Neden var: renk seçimleri gözle "iyi görünüyor" diye onaylanıyor, sonra bir
 * yüzeyde okunmaz çıkıyor. Bu depoda somut örneği vardı: tamamlanmış stepper
 * adımı `bg-emerald-50` zemine `text-white` yazıyordu — tik görünmüyordu.
 * Test tokenları globals.css'ten OKUR, oranı hesaplar; renk değişince
 * kendiliğinden yeniden ölçülür.
 *
 * Eşikler (WCAG 2.1):
 *   gövde metni        AA 4.5:1   ·  AAA 7:1
 *   büyük metin        AA 3:1
 *   metin dışı (kenar, ikon, buton sınırı)  3:1
 *
 * Koşum: npm run test:contrast
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type Rgb = { r: number; g: number; b: number };

/** `--primary: 244 69% 52%;` biçimindeki HSL üçlülerini okur. */
function readTokens(css: string, selector: ":root" | ".dark"): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start !== -1, `${selector} bloğu bulunamadı`);
  const end = css.indexOf("}", start);
  const body = css.slice(start, end);
  const tokens = new Map<string, string>();
  for (const match of body.matchAll(/--([a-z-]+):\s*([^;]+);/g)) {
    tokens.set(match[1], match[2].trim());
  }
  return tokens;
}

function hslToRgb(value: string): Rgb {
  const match = /^(-?[\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/.exec(value.trim());
  assert.ok(match, `HSL üçlüsü çözümlenemedi: "${value}"`);
  const h = Number(match[1]);
  const s = Number(match[2]) / 100;
  const l = Number(match[3]) / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = l - c / 2;

  let rgb: [number, number, number];
  if (hp < 1) rgb = [c, x, 0];
  else if (hp < 2) rgb = [x, c, 0];
  else if (hp < 3) rgb = [0, c, x];
  else if (hp < 4) rgb = [0, x, c];
  else if (hp < 5) rgb = [x, 0, c];
  else rgb = [c, 0, x];

  return {
    r: Math.round((rgb[0] + m) * 255),
    g: Math.round((rgb[1] + m) * 255),
    b: Math.round((rgb[2] + m) * 255),
  };
}

function relativeLuminance({ r, g, b }: Rgb): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [light, dark] = la > lb ? [la, lb] : [lb, la];
  return (light + 0.05) / (dark + 0.05);
}

type Check = {
  label: string;
  fg: string;
  bg: string;
  min: number;
};

const CHECKS: Check[] = [
  // Gövde metni okunurluğu
  { label: "foreground / canvas", fg: "foreground", bg: "canvas", min: 7 },
  { label: "foreground / card", fg: "foreground", bg: "card", min: 7 },
  { label: "card-foreground / card", fg: "card-foreground", bg: "card", min: 7 },
  { label: "muted-foreground / card", fg: "muted-foreground", bg: "card", min: 4.5 },
  { label: "muted-foreground / canvas", fg: "muted-foreground", bg: "canvas", min: 4.5 },
  // Marka: buton dolgusu üzerindeki metin
  { label: "primary-foreground / primary", fg: "primary-foreground", bg: "primary", min: 4.5 },
  // Marka rengi metin/ikon olarak kart üzerinde
  { label: "primary / card", fg: "primary", bg: "card", min: 3 },
  // Metin dışı: buton/odak sınırının zeminden ayrılması
  { label: "primary / background (metin dışı)", fg: "primary", bg: "background", min: 3 },
  { label: "ring / background (metin dışı)", fg: "ring", bg: "background", min: 3 },
  { label: "border / card (metin dışı)", fg: "border", bg: "card", min: 1.2 },
];

function runTheme(css: string, selector: ":root" | ".dark", themeName: string) {
  const tokens = readTokens(css, selector);
  const failures: string[] = [];
  const report: string[] = [];

  for (const check of CHECKS) {
    const fgValue = tokens.get(check.fg);
    const bgValue = tokens.get(check.bg);
    if (!fgValue || !bgValue) {
      // dark bloğunda bazı token'lar override edilmiyorsa :root'tan miras alınır.
      const rootTokens = readTokens(css, ":root");
      const fg = fgValue ?? rootTokens.get(check.fg);
      const bg = bgValue ?? rootTokens.get(check.bg);
      assert.ok(fg, `${themeName}: --${check.fg} bulunamadı`);
      assert.ok(bg, `${themeName}: --${check.bg} bulunamadı`);
      const ratio = contrast(hslToRgb(fg), hslToRgb(bg));
      report.push(`  ${check.label}: ${ratio.toFixed(2)}:1 (min ${check.min})`);
      if (ratio < check.min) failures.push(`${check.label} → ${ratio.toFixed(2)}:1 < ${check.min}`);
      continue;
    }
    const ratio = contrast(hslToRgb(fgValue), hslToRgb(bgValue));
    report.push(`  ${check.label}: ${ratio.toFixed(2)}:1 (min ${check.min})`);
    if (ratio < check.min) failures.push(`${check.label} → ${ratio.toFixed(2)}:1 < ${check.min}`);
  }

  console.log(`${themeName}:`);
  for (const line of report) console.log(line);

  assert.deepEqual(
    failures,
    [],
    `${themeName} temasında kontrast eşiği karşılanmadı:\n` +
      failures.map((line) => `  ${line}`).join("\n")
  );
}

function main() {
  const css = readFileSync("app/globals.css", "utf8");
  runTheme(css, ":root", "açık tema");
  runTheme(css, ".dark", "koyu tema");
  console.log("contrast tests passed");
}

main();
