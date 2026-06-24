import { normalizeRoleText } from "@/lib/role-intelligence/text";
import type { RoleSkillAssessment } from "@/lib/role-intelligence/types";

export type JobPostSection = {
  section: RoleSkillAssessment["sourceSection"];
  heading: string;
  text: string;
};

const HEADING_PATTERNS: Array<{
  section: JobPostSection["section"];
  pattern: RegExp;
}> = [
  { section: "title", pattern: /^(title|baslik|başlık)/i },
  { section: "company_description", pattern: /^(about|hakkimizda|hakkımızda|company|firma|sirket|şirket)/i },
  { section: "role_summary", pattern: /^(pozisyon|position|role|rol|summary|hakkinda|hakkında)/i },
  { section: "responsibilities", pattern: /^(responsibilities|what you will do|gorev|görev|sorumluluk|is tanimi|iş tanımı)/i },
  { section: "required", pattern: /^(requirements|required|qualifications|aranan|zorunlu|beklenen|nitelikler)/i },
  { section: "preferred", pattern: /^(preferred|nice to have|tercih|arti|artı|plus|bonus|avantaj)/i },
  { section: "culture", pattern: /^(culture|benefits|yan hak|kultur|kültür|calisma|çalışma)/i },
];

export function segmentJobPost(text: string): JobPostSection[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const sections: JobPostSection[] = [];
  let current: JobPostSection = { section: "unknown", heading: "unknown", text: "" };

  for (const line of lines) {
    const heading = headingSectionFor(line);
    if (heading) {
      if (current.text.trim()) sections.push(trimSection(current));
      current = {
        section: heading.section,
        heading: heading.heading,
        text: heading.inlineText,
      };
      continue;
    }
    current.text += `${current.text ? "\n" : ""}${line}`;
  }

  if (current.text.trim()) sections.push(trimSection(current));
  if (!sections.length) return [{ section: "unknown", heading: "full_text", text }];
  return sections;
}

export function textForSection(
  sections: JobPostSection[],
  section: JobPostSection["section"]
) {
  return sections
    .filter((item) => item.section === section)
    .map((item) => item.text)
    .join("\n");
}

export function sectionForQuote(
  sections: JobPostSection[],
  quote: string
): JobPostSection["section"] {
  const normalizedQuote = normalizeRoleText(quote);
  return (
    sections.find((section) =>
      normalizeRoleText(section.text).includes(normalizedQuote)
    )?.section ?? "unknown"
  );
}

function headingSectionFor(line: string):
  | {
      section: JobPostSection["section"];
      heading: string;
      inlineText: string;
    }
  | undefined {
  const normalized = normalizeRoleText(line.replace(/[:：-]+$/, ""));
  const match = HEADING_PATTERNS.find((item) => item.pattern.test(normalized));
  if (!match) return undefined;
  const inlineText = extractInlineHeadingText(line, match.section);
  return {
    section: match.section,
    heading: inlineText ? line.slice(0, Math.max(0, line.length - inlineText.length)).trim() : line,
    inlineText,
  };
}

function trimSection(section: JobPostSection): JobPostSection {
  return { ...section, text: section.text.trim() };
}

function extractInlineHeadingText(
  line: string,
  section: JobPostSection["section"]
) {
  const colonIndex = line.search(/[:：]/);
  if (colonIndex >= 0) return line.slice(colonIndex + 1).trim();
  if (section === "responsibilities") {
    const match = line.match(/^(responsibilities|sorumluluklar?|gorevler?|görevler?)\s+(include|includes|are|icerir|içerir)?\s*(.+)$/i);
    return match?.[3]?.trim() ?? "";
  }
  if (section === "required") {
    const match = line.match(/^(requirements|required qualifications|qualifications|aranan nitelikler|zorunlu nitelikler)\s+(.+)$/i);
    return match?.[2]?.trim() ?? "";
  }
  if (section === "preferred") {
    const match = line.match(/^(preferred|nice to have|tercihen|avantaj)\s+(.+)$/i);
    return match?.[2]?.trim() ?? "";
  }
  return "";
}
