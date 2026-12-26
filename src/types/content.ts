/**
 * Language keys supported by the application
 * Auto-generated from src/config/languages.ts
 */
export type { LanguageKey } from "@/config/languages";

export interface ContactItem {
  name: string;
  link: string;
  icon: string;
  text: string;
}

export interface BasicListItem {
  name: string;
  url?: string;
  location?: string;
  role?: string;
  dates: string;
  desc: string;
  extendedDesc?: string;
  hideOnPrint?: boolean;
}

export interface LanguagesListItem {
  name: string;
  url?: string;
  dates?: string;
  desc: string;
  languages: string[];
}

export interface ResumeRole {
  title: string;
  current?: boolean;
  url?: string;
  location?: string;
  dates: string;
  desc: string;
  extendedDesc?: string;
  stack?: readonly string[];
}

export interface ResumeExperience extends BasicListItem {
  stack?: readonly string[];
  historicalPeriod?: string;
  roles?: readonly ResumeRole[];
}

export interface ResumeData {
  me: string;
  profile?: string;
  experience: ResumeExperience[];
  education: BasicListItem[];
  freelance: LanguagesListItem[];
  projects: LanguagesListItem[];
  volunteering: LanguagesListItem[];
  talks: BasicListItem[];
}

export interface AboutData {
  me: string;
  internet: string;
}

export interface ShelfBook {
  title: string;
  author: string;
  sortName: string;
  series?: string;
  seriesOrder?: number;
}

export interface ShelfData {
  physical: ShelfBook[];
  digital: ShelfBook[];
}
