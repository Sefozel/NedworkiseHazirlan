import type {
  OccupationBenchmark,
  OccupationCandidate,
  RoleTaxonomyProvider,
  SkillCandidate,
  TaxonomyDatasetMetadata,
} from "@/lib/role-intelligence/types";
import {
  countMatches,
  hasRoleTextMatch,
  normalizeRoleText,
} from "@/lib/role-intelligence/text";

type NedaOccupation = {
  id: string;
  title: string;
  family: string;
  specialization?: string;
  aliases: string[];
  signals: string[];
  tasks: string[];
  skills: string[];
  avoid?: string[];
};

export const NEDA_TAXONOMY_VERSION = "neda-role-intelligence-v1";

export const NEDA_OCCUPATIONS: NedaOccupation[] = [
  {
    id: "neda-javascript-fullstack",
    title: "Full Stack Developer",
    family: "Full-stack",
    specialization: "JavaScript Full Stack",
    aliases: [
      "full stack developer",
      "full-stack developer",
      "javascript full stack",
      "react node developer",
      "next.js node.js developer",
    ],
    signals: [
      "full stack",
      "full-stack",
      "end-to-end",
      "frontend",
      "backend",
      "javascript",
      "react",
      "next.js",
      "node.js",
      "nestjs",
      "rest api",
      "restful api",
      "mssql",
      "relational database",
      "third-party service",
    ],
    tasks: [
      "End-to-end full-stack feature development",
      "React/Next.js UI davranışı",
      "Node.js/NestJS API akışı",
      "REST API entegrasyonu",
      "MSSQL/relational data access",
      "Validation ve error handling",
      "Query/performance awareness",
    ],
    skills: [
      "JavaScript ecosystem",
      "React.js",
      "Next.js",
      "Node.js",
      "NestJS",
      "HTML",
      "CSS",
      "Responsive UI development",
      "REST API",
      "MSSQL / relational database",
      "Git",
      "Frontend and backend feature development",
    ],
    avoid: [
      "Java backend",
      "DBA operations",
      "PostgreSQL/Patroni/HA",
      "backup/recovery",
      "replication administration",
      "database monitoring/on-call",
      "DevOps ownership",
      "ML model training",
      "frontend-only scenario",
      "backend-only scenario",
    ],
  },
  {
    id: "neda-java-spring-backend",
    title: "Java Backend Developer",
    family: "Backend",
    specialization: "Java / Spring Backend",
    aliases: ["java backend developer", "backend developer", "spring backend"],
    signals: ["java", "spring boot", "spring data jpa", "jpa", "rest api", "backend"],
    tasks: ["REST API davranışı", "validation", "error handling", "JPA / veri erişimi", "Unit testing"],
    skills: ["Java", "Spring Boot", "Spring Data JPA", "REST API", "Database experience", "Debugging", "Unit testing"],
    avoid: ["DBA operations", "backup/recovery incident", "frontend-heavy UI state", "senior cloud architecture"],
  },
  {
    id: "neda-ai-code-evaluation",
    title: "AI Code Evaluation Engineer",
    family: "Other",
    specialization: "AI Code Evaluation",
    aliases: ["ai code evaluation", "ai training code evaluation", "code evaluation"],
    signals: ["ai-generated code", "code review", "debugging", "edge-case", "technical feedback", "multi-language code comparison"],
    tasks: ["AI-generated code review", "edge-case analysis", "technical feedback writing"],
    skills: ["Code review", "Debugging", "Edge-case analysis", "Test reasoning", "Technical feedback writing", "Multi-language code comparison"],
    avoid: ["DBA operations", "SaaS dashboard", "backend report API", "payment reconciliation"],
  },
  {
    id: "neda-data-analyst",
    title: "Data Analyst",
    family: "Data/Analytics",
    specialization: "Product / SQL Analytics",
    aliases: ["data analyst", "product analyst", "analytics specialist"],
    signals: ["data analyst", "sql", "dashboard", "reporting", "metric", "analysis"],
    tasks: ["metric analysis", "SQL query validation", "dashboard/reporting investigation"],
    skills: ["SQL", "Reporting", "Metric definition", "Data quality", "Dashboard analysis"],
    avoid: ["DBA operations", "backup/recovery incident"],
  },
  {
    id: "neda-frontend",
    title: "Frontend Developer",
    family: "Frontend",
    specialization: "React / UI State",
    aliases: ["frontend developer", "react developer", "ui developer"],
    signals: ["react", "component", "ui state", "frontend", "browser", "css"],
    tasks: ["component behavior", "UI state", "API response rendering"],
    skills: ["React", "TypeScript", "UI state", "Component debugging", "API response handling"],
    avoid: ["backend ownership", "DBA operations"],
  },
  {
    id: "neda-devops-sre",
    title: "DevOps / SRE Engineer",
    family: "DevOps/Platform",
    specialization: "Platform Reliability",
    aliases: ["devops engineer", "sre", "site reliability engineer", "platform engineer"],
    signals: ["devops", "sre", "ci/cd", "deployment", "observability", "monitoring", "incident", "on-call", "kubernetes", "cloud"],
    tasks: ["deployment reliability", "incident response", "observability", "CI/CD"],
    skills: ["Cloud", "CI/CD", "Observability", "Deployment", "Incident response", "Kubernetes"],
  },
  {
    id: "neda-dba",
    title: "Database Administrator",
    family: "DevOps/Platform",
    specialization: "Database Operations",
    aliases: ["database administrator", "dba", "database operations"],
    signals: ["database administrator", "dba", "backup", "recovery", "replication", "patroni", "pgbouncer", "wal"],
    tasks: ["backup/recovery", "replication health", "database monitoring"],
    skills: ["Database administration", "Backup & recovery", "Replication", "Monitoring", "SQL evidence"],
  },
  {
    id: "neda-product-manager-ai",
    title: "Product Manager",
    family: "Other",
    specialization: "AI Product Management",
    aliases: ["product manager", "product owner", "product lead"],
    signals: ["product manager", "roadmap", "prioritization", "stakeholder", "discovery", "metrics"],
    tasks: ["product discovery", "roadmap prioritization", "stakeholder alignment"],
    skills: ["Product discovery", "Roadmap", "Prioritization", "Stakeholder management", "Metrics"],
  },
  {
    id: "neda-qa-automation",
    title: "QA / Test Automation Engineer",
    family: "QA/Test Automation",
    specialization: "Test Automation",
    aliases: ["qa engineer", "test automation engineer", "quality assurance"],
    signals: ["qa", "test automation", "selenium", "cypress", "playwright", "test plan"],
    tasks: ["test design", "automation", "regression validation"],
    skills: ["Test automation", "Regression testing", "Bug analysis", "Quality assurance"],
  },
  {
    id: "neda-technical-support",
    title: "Technical Support / Implementation Specialist",
    family: "Other",
    specialization: "Technical Support",
    aliases: ["technical support", "implementation specialist", "customer support"],
    signals: ["technical support", "implementation", "customer issue", "ticket", "configuration", "triage"],
    tasks: ["customer issue triage", "configuration validation", "escalation"],
    skills: ["Support triage", "Configuration", "Log review", "Customer communication"],
  },
];

export class NedaTaxonomyProvider implements RoleTaxonomyProvider {
  provider = "neda" as const;

  async searchOccupations({ query, limit = 5 }: { query: string; limit?: number }) {
    const candidates: OccupationCandidate[] = NEDA_OCCUPATIONS.map((occupation) => {
      const aliasScore = countMatches(query, occupation.aliases) * 0.25;
      const signalScore = countMatches(query, occupation.signals) * 0.12;
      const titleScore = hasRoleTextMatch(query, occupation.title) ? 0.35 : 0;
      return {
        provider: this.provider,
        externalId: occupation.id,
        preferredLabel: occupation.title,
        locale: "en",
        score: Math.min(0.99, titleScore + aliasScore + signalScore),
        matchedLabel: occupation.aliases.find((alias) => hasRoleTextMatch(query, alias)),
        metadata: {
          family: occupation.family,
          specialization: occupation.specialization,
        },
      };
    });
    return candidates
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async searchSkills({ query, limit = 8 }: { query: string; limit?: number }) {
    const skillMap = new Map<string, SkillCandidate>();
    for (const occupation of NEDA_OCCUPATIONS) {
      for (const skill of occupation.skills) {
        const score = hasRoleTextMatch(query, skill)
          ? 0.95
          : normalizeRoleText(skill)
              .split(" ")
              .some((token) => hasRoleTextMatch(query, token))
            ? 0.55
            : 0;
        if (score <= 0) continue;
        const key = normalizeRoleText(skill);
        const existing = skillMap.get(key);
        if (existing && existing.score >= score) continue;
        skillMap.set(key, {
          provider: this.provider,
          externalId: `neda-skill-${key.replace(/[^a-z0-9]+/g, "-")}`,
          preferredLabel: skill,
          conceptType: skill.toLowerCase().includes("java") ? "technology" : "skill",
          locale: "en",
          score,
          metadata: { occupationId: occupation.id },
        });
      }
    }
    return [...skillMap.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  }

  async getOccupationBenchmark(externalOccupationId: string): Promise<OccupationBenchmark | null> {
    const occupation = NEDA_OCCUPATIONS.find((item) => item.id === externalOccupationId);
    if (!occupation) return null;
    return {
      provider: this.provider,
      externalOccupationId,
      title: occupation.title,
      tasks: occupation.tasks,
      skills: occupation.skills,
      knowledge: [],
      workActivities: occupation.tasks,
      technologySkills: occupation.skills.filter((skill) =>
        /java|spring|react|sql|cloud|kubernetes|docker|typescript|python/i.test(skill)
      ),
      metadata: {
        family: occupation.family,
        specialization: occupation.specialization,
        avoid: occupation.avoid ?? [],
      },
    };
  }

  async getDatasetMetadata(): Promise<TaxonomyDatasetMetadata> {
    return {
      provider: "neda",
      version: NEDA_TAXONOMY_VERSION,
      importedAt: new Date(0).toISOString(),
      sourceFileNames: ["internal-neda-taxonomy"],
      languageCodes: ["tr", "en"],
      licenseName: "NEDA internal taxonomy",
      active: true,
    };
  }
}
