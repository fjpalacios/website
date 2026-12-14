import type { CollectionEntry } from "astro:content";

import type { LanguageKey } from "@/types";

export type CourseEntry = CollectionEntry<"courses">;
export type CourseTutorial = CollectionEntry<"tutorials">;

export interface CourseLessonGroup {
  course: CourseEntry;
  tutorials: CourseTutorial[];
  tutorialCount: number;
}

/** Collections returned by Astro contain published entries; this filters them once by the course's language and slug. */
export function groupRecentCourseLessons(
  courses: CourseEntry[],
  tutorials: CourseTutorial[],
  lang: LanguageKey,
): CourseLessonGroup[] {
  return courses
    .filter((course) => course.data.language === lang)
    .map((course) => {
      const courseTutorials = tutorials.filter(
        (tutorial) => tutorial.data.language === lang && tutorial.data.course === course.data.course_slug,
      );
      return {
        course,
        tutorials: [...courseTutorials].sort((a, b) => b.data.date.getTime() - a.data.date.getTime()).slice(0, 3),
        tutorialCount: courseTutorials.length,
      };
    });
}

export function sortCourseLessonsByOrder(tutorials: CourseTutorial[]): CourseTutorial[] {
  return [...tutorials].sort(
    (a, b) => (a.data.order ?? Number.POSITIVE_INFINITY) - (b.data.order ?? Number.POSITIVE_INFINITY),
  );
}
