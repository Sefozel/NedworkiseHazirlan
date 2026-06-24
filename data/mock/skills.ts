export const AVAILABLE_SKILLS = [
  "React",
  "TypeScript",
  "JavaScript",
  "HTML",
  "CSS",
  "Next.js",
  "Vite",
  "Component",
  "Props",
  "State",
  "Hooks",
  "useEffect",
  "Context API",
  "Redux",
  "Zustand",
  "React Query",
  "Form yönetimi",
  "Routing",
  "Responsive design",
  "REST API",
  "JSON",
  "Fetch/Axios",
  "Async/Await",
  "Error handling",
  "Loading state",
  "Pagination",
  "Filtering",
  "Sorting",
  "Authentication flow",
  "Clean code",
  "Folder structure",
  "Reusable component",
  "Refactoring",
  "Type safety",
  "Git",
  "GitHub",
  "README",
  "Jest",
  "React Testing Library",
  "Cypress",
  "Storybook",
  "Design system",
  "Accessibility",
  "State management",
  "Testing Library",
  "Performance",
  "Component architecture",
  "API integration",
  "Testing",
] as const;

export type Skill = (typeof AVAILABLE_SKILLS)[number];

export const REQUIRED_SKILL_COUNT = 4;

export const DEFAULT_TESTED_SKILLS = [
  "React",
  "TypeScript",
  "REST API",
  "State",
] as const;

export const FRONTEND_SUPPORTING_SKILLS = [
  "Storybook",
  "Design system",
  "Accessibility",
  "State management",
  "Testing Library",
  "Performance",
  "Responsive design",
  "Component architecture",
  "React Query",
  "Form yönetimi",
  "Cypress",
  "Type safety",
] as const;

export const BACKEND_SUPPORTING_SKILLS = [
  "Queue",
  "Event-driven architecture",
  "Observability",
  "Payment integration",
  "Inventory management",
  "Monitoring / alerting",
  "Redis / cache",
  "Message broker",
  "Background jobs",
  "API integration",
  "CI/CD",
  "Testing",
  "Clean architecture",
  "Security basics",
  "Data reconciliation",
  "Incident response",
] as const;

export const GENERAL_SUPPORTING_SKILLS = [
  "Git",
  "GitHub",
  "README",
  "Clean code",
  "Refactoring",
  "Error handling",
  "API integration",
  "Testing",
] as const;

/**
 * Yetenekler aday için anlamlı gruplara ayrılmış halde sunulur.
 * Görsel hiyerarşi: her grup başlığı altında ilgili yetenekler.
 */
export const SKILL_GROUPS: { label: string; skills: Skill[] }[] = [
  {
    label: "Framework ve dil",
    skills: ["React", "TypeScript", "JavaScript", "Next.js", "Vite", "HTML", "CSS"],
  },
  {
    label: "Component ve UI",
    skills: [
      "Component",
      "Props",
      "Reusable component",
      "Responsive design",
      "Form yönetimi",
      "Routing",
    ],
  },
  {
    label: "State ve etkileşim",
    skills: [
      "State",
      "Hooks",
      "useEffect",
      "Context API",
      "Redux",
      "Zustand",
      "React Query",
    ],
  },
  {
    label: "API ve veri akışı",
    skills: [
      "REST API",
      "JSON",
      "Fetch/Axios",
      "Async/Await",
      "Pagination",
      "Filtering",
      "Sorting",
      "Authentication flow",
    ],
  },
  {
    label: "Hata yönetimi ve kalite",
    skills: [
      "Error handling",
      "Loading state",
      "Clean code",
      "Folder structure",
      "Refactoring",
      "Type safety",
    ],
  },
  {
    label: "Test ve sürüm",
    skills: [
      "Git",
      "GitHub",
      "README",
      "Jest",
      "React Testing Library",
      "Cypress",
    ],
  },
];
