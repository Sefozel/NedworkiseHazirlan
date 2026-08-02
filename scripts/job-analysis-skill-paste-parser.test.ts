import assert from "node:assert/strict";
import { parseAtomicSkillTags } from "../components/company/job-analysis/job-analysis-wizard";

assert.deepEqual(
  parseAtomicSkillTags(`Machine Learning
Model development
Model deployment
Data preprocessing
Feature engineering
Model optimization
MLOps
Model monitoring
Statistical modeling
Hyperparameter tuning`),
  [
    "Machine Learning",
    "Model development",
    "Model deployment",
    "Data preprocessing",
    "Feature engineering",
    "Model optimization",
    "MLOps",
    "Model monitoring",
    "Statistical modeling",
    "Hyperparameter tuning",
  ],
  "newline paste should become atomic skill chips"
);

assert.deepEqual(
  parseAtomicSkillTags("React, TypeScript; REST API"),
  ["React", "TypeScript", "REST API"],
  "comma and semicolon should split skills"
);

assert.deepEqual(
  parseAtomicSkillTags(`• Debugging
• State management
- API response handling
1. Error handling
2) Test design`),
  [
    "Debugging",
    "State management",
    "API response handling",
    "Error handling",
    "Test design",
  ],
  "bullets, line-start dashes and numbered items should be cleaned"
);

assert.deepEqual(
  parseAtomicSkillTags("React / Next.js / Node.js"),
  ["React", "Next.js", "Node.js"],
  "slash should split only when it has spaces around it"
);

assert.deepEqual(
  parseAtomicSkillTags("CI/CD, UI/UX; A/B testing; TCP/IP; train/test split"),
  ["CI/CD", "UI/UX", "A/B testing", "TCP/IP", "train/test split"],
  "slash terms without surrounding spaces should stay intact"
);

assert.deepEqual(
  parseAtomicSkillTags("Node.js - NestJS\nfront-end development\n- API response handling"),
  ["Node.js - NestJS", "front-end development", "API response handling"],
  "dash should only be treated as a line-start bullet, not as an inline separator"
);

assert.deepEqual(
  parseAtomicSkillTags("React, react, React "),
  ["React"],
  "duplicates should be removed case-insensitively"
);

console.log("[job-analysis-skill-paste-parser] passed");
