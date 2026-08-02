import {
  Activity,
  AlertTriangle,
  Braces,
  Brain,
  Bug,
  CheckCircle2,
  Database,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  Network,
  ShieldAlert,
  Table2,
  Target,
  Webhook,
  type LucideIcon,
} from "lucide-react";

/**
 * Başvuru ekranının GÖRSEL DİLİ.
 *
 * Sorun neydi: senaryo çalışma paketindeki her kutu (problem, görev, beklenen
 * çıktı) ve her materyal (JSON, CSV, API sözleşmesi) birbirinin aynısı
 * görünüyordu — aynı kenarlık, aynı zemin, aynı tipografi. Aday uzun bir
 * değerlendirme boyunca "şu an neye bakıyorum" sorusunu her seferinde metni
 * okuyarak cevaplamak zorunda kalıyordu.
 *
 * Çözüm: her içerik türüne SABİT bir kimlik — aksan rengi + ikon + etiket.
 * Kimlik tek yerde tanımlı ki iki farklı yerde aynı tür iki farklı renk
 * almasın; aday üçüncü materyalde rengi öğrenmiş olsun.
 *
 * ⚠ Her ton açık/koyu çiftiyle birlikte yazılır. `dark:` unutulan bir sınıf
 * koyu temada okunmayan yazı demek (bkz. 2026-07-31 codemod'u).
 */
export type VisualTone = {
  /** İkon kutusunun zemini + ikon rengi. */
  chip: string;
  /** Etiket metni (küçük, büyük harf). */
  label: string;
  /** Kartın kenar çubuğu (üst ya da sol). */
  bar: string;
  /** Kartın kenarlığı. */
  border: string;
  /**
   * Çok hafif aksan yıkaması.
   *
   * ⚠ TEK KATMANDA kullanılır. Hem kabuğu hem içindeki kartı tonlamak, iki
   * yarı saydam rengi üst üste bindirip çamur üretiyor — başvuru ekranındaki
   * "iç içe kutu" şikâyetinin asıl sebebi buydu. Derinlik `surface-*`
   * basamaklarının işi; bu alan yalnız başlık şeridi gibi TEK bir vurgu
   * yüzeyi için.
   */
  wash: string;
};

/**
 * Panelin içindeki kart yüzeyi.
 *
 * Işık temada kart da panel de beyaz → ayrımı GÖLGE taşır. Koyu temada gölge
 * okunmaz, ayrımı TON taşır (`--surface-raised` karttan bir basamak açık), o
 * yüzden gölge orada kapatılır. Tek sınıf dizgisi iki temayı da doğru sürer.
 */
export const RAISED_SURFACE = "bg-surface-raised shadow-sm dark:shadow-none";

/** Kartın içindeki veri kuyusu (dosya satırı, tablo, kod, önizleme). */
export const SUNKEN_SURFACE = "bg-surface-sunken";

const TONES = {
  problem: {
    chip: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    label: "text-rose-700 dark:text-rose-300",
    bar: "bg-rose-500",
    border: "border-rose-200 dark:border-rose-900/60",
    wash: "bg-rose-50/50 dark:bg-rose-950/20",
  },
  task: {
    chip: "bg-primary/10 text-primary dark:text-neda-300",
    // ⚠ Koyu temada düz `text-primary` YETMEZ: `--primary` orada 246 72% 62%
    // (metin-dışı kullanım için açılmış bir değer) ve koyu kart üzerinde
    // 3.40:1 veriyor — küçük metin için AA eşiği 4.5. Ölçüldü, `neda-300`'e
    // çekildi.
    label: "text-primary dark:text-neda-300",
    bar: "bg-primary",
    border: "border-primary/30",
    wash: "bg-primary/[0.04]",
  },
  outcome: {
    chip: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    label: "text-emerald-700 dark:text-emerald-300",
    bar: "bg-emerald-500",
    border: "border-emerald-200 dark:border-emerald-900/60",
    wash: "bg-emerald-50/50 dark:bg-emerald-950/20",
  },
  data: {
    chip: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
    label: "text-sky-700 dark:text-sky-300",
    bar: "bg-sky-500",
    border: "border-sky-200 dark:border-sky-900/60",
    wash: "bg-sky-50/40 dark:bg-sky-950/20",
  },
  api: {
    chip: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    label: "text-amber-700 dark:text-amber-300",
    bar: "bg-amber-500",
    border: "border-amber-200 dark:border-amber-900/60",
    wash: "bg-amber-50/40 dark:bg-amber-950/20",
  },
  code: {
    chip: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
    label: "text-teal-700 dark:text-teal-300",
    bar: "bg-teal-500",
    border: "border-teal-200 dark:border-teal-900/60",
    wash: "bg-teal-50/40 dark:bg-teal-950/20",
  },
  observation: {
    chip: "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300",
    label: "text-orange-700 dark:text-orange-300",
    bar: "bg-orange-500",
    border: "border-orange-200 dark:border-orange-900/60",
    wash: "bg-orange-50/40 dark:bg-orange-950/20",
  },
  model: {
    chip: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/60 dark:text-fuchsia-300",
    label: "text-fuchsia-700 dark:text-fuchsia-300",
    bar: "bg-fuchsia-500",
    border: "border-fuchsia-200 dark:border-fuchsia-900/60",
    wash: "bg-fuchsia-50/40 dark:bg-fuchsia-950/20",
  },
  visual: {
    chip: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    label: "text-violet-700 dark:text-violet-300",
    bar: "bg-violet-500",
    border: "border-violet-200 dark:border-violet-900/60",
    wash: "bg-violet-50/40 dark:bg-violet-950/20",
  },
  neutral: {
    chip: "bg-muted text-muted-foreground",
    label: "text-muted-foreground",
    bar: "bg-border",
    border: "border-border",
    wash: "bg-muted/30",
  },
} satisfies Record<string, VisualTone>;

export type ToneKey = keyof typeof TONES;

export function tone(key: ToneKey): VisualTone {
  return TONES[key];
}

/**
 * Materyal türü → kimlik. `artifact.type` taksonomisi
 * `lib/candidate-artifact-presentation-model.ts`'teki etiket haritasıyla aynı
 * anahtarları kullanır; orada yeni bir tür açılırsa burada da karşılığı
 * olmalı, yoksa `neutral`'a düşer (sessiz kaybolmaz, gri görünür).
 */
export function artifactIdentity(type: string): {
  toneKey: ToneKey;
  icon: LucideIcon;
} {
  switch (type) {
    case "data":
      return { toneKey: "data", icon: Table2 };
    case "database":
      return { toneKey: "visual", icon: Database };
    case "api":
      return { toneKey: "api", icon: Webhook };
    case "code":
      return { toneKey: "code", icon: Braces };
    case "repro_observation":
    case "existing_test_case":
      return { toneKey: "observation", icon: Bug };
    case "testing":
      return { toneKey: "outcome", icon: FlaskConical };
    case "ai_ml":
      return { toneKey: "model", icon: Brain };
    case "observability":
    case "device_system":
      return { toneKey: "data", icon: Activity };
    case "security":
      return { toneKey: "problem", icon: ShieldAlert };
    case "architecture":
      return { toneKey: "code", icon: Network };
    case "visual":
    case "screen_mock":
    case "wireframe_cards":
    case "flow_map":
    case "ui_ux":
    case "state_cards":
      return { toneKey: "visual", icon: ImageIcon };
    default:
      return { toneKey: "neutral", icon: FileText };
  }
}

/** Brief kutularının kimliği (problem / görev / beklenen çıktı). */
export const BRIEF_IDENTITY = {
  problem: { toneKey: "problem" as ToneKey, icon: AlertTriangle },
  task: { toneKey: "task" as ToneKey, icon: Target },
  outcome: { toneKey: "outcome" as ToneKey, icon: CheckCircle2 },
};

/**
 * Adım kimlikleri.
 *
 * Kullanıcının isteği: *"Kullanıcı burada test olurken fark etmeli.
 * Paragrafların değiştiğini, soruların değiştiğini."* Dokuz adım aynı beyaz
 * kartla açılırsa aday bölüm değiştiğini ancak başlığı okuyarak anlar.
 * Her adımın kendi rengi var ve bu renk HEM sol raydaki ikonda HEM de içerik
 * başlığında görünür — ikisi aynı şeyi söylemek zorunda, yoksa renk bir
 * süsleme olur, sinyal olmaz.
 */
export const STEP_TONE: Record<string, ToneKey> = {
  profile: "data",
  skills: "visual",
  scenario: "task",
  english: "code",
  ownership: "api",
  github: "neutral",
  motivation: "model",
  workstyle: "observation",
  complete: "outcome",
};

export function stepTone(stepKey: string): VisualTone {
  return tone(STEP_TONE[stepKey] ?? "neutral");
}
