/** Shared technology groups for the two CVs. Labels are localized by the CV. */
export const CV_SKILL_GROUPS = {
  languages: ["Python", "TypeScript", "JavaScript", "Bash Scripting"],
  backend: ["NestJS", "FastAPI", "Django", "React"],
  infra: ["Docker", "CI/CD", "Terraform", "SaltStack", "StackStorm", "Apache Kafka", "Elasticsearch", "Grafana/Loki"],
  testing: ["Pytest", "Selenium", "Jest", "Vitest", "Playwright"],
} as const;
