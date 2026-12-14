import type { ResumeData, ResumeExperience } from "@/types/content";

const HOME_SUMMARY_JOB_COUNT = 4;

export interface EditorExperienceSelection {
  summary: ResumeExperience[];
  detail: ResumeExperience[];
  history: string[];
}

export function getEditorExperience(resume: ResumeData): EditorExperienceSelection {
  const summary = resume.experience.filter((job) => !job.hideOnPrint);
  return {
    summary: summary.slice(0, HOME_SUMMARY_JOB_COUNT),
    detail: resume.experience,
    history: resume.experience
      .filter((job) => job.hideOnPrint && job.historicalPeriod)
      .map((job) => `${job.name} (${job.historicalPeriod})`),
  };
}
