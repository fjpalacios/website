import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const COURSES_TEMPLATE_PATH = path.resolve(__dirname, "../../templates/courses-list-page/CoursesListPage.astro");
const COURSE_DETAIL_TEMPLATE_PATH = path.resolve(
  __dirname,
  "../../templates/courses-detail-page/CoursesDetailPage.astro",
);
const COURSES_TIMELINE_COMPONENT_PATH = path.resolve(
  __dirname,
  "../../components/organisms/editor-course-timeline/EditorCourseTimeline.astro",
);
const COURSES_CATALOG_COMPONENT_PATH = path.resolve(
  __dirname,
  "../../components/organisms/editor-courses-catalog/EditorCoursesCatalog.astro",
);
const SPANISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/es/common.json");
const ENGLISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/en/common.json");

describe("Courses editor shell template contracts", () => {
  it("renders the catalog in the Courses shell context without adding a toolbar tab", () => {
    const source = fs.readFileSync(COURSES_TEMPLATE_PATH, "utf8");

    expect(source).toMatch(/<EditorShell[\s\S]*?activeRoute="courses"/);
    expect(source).toContain('activeFile={lang === "es" ? "cursos.md" : "courses.md"}');
    expect(source).toContain("hasTargetContent={hasTargetContent}");
  });

  it("keeps published lesson counts localized and singular only for one in both course views", () => {
    const timelineSource = fs.readFileSync(COURSES_TIMELINE_COMPONENT_PATH, "utf8");
    const catalogSource = fs.readFileSync(COURSES_CATALOG_COMPONENT_PATH, "utf8");
    expect(timelineSource).toContain('totalLessons === 1 ? "courseEditor.publishedLessonOne"');
    expect(catalogSource).toContain('tutorialCount === 1 ? "courseEditor.publishedLessonOne"');

    for (const [localePath, expected] of [
      [SPANISH_LOCALE_PATH, ["0 lecciones publicadas", "1 lección publicada", "2 lecciones publicadas"]],
      [ENGLISH_LOCALE_PATH, ["0 published lessons", "1 published lesson", "2 published lessons"]],
    ] as const) {
      const locale = JSON.parse(fs.readFileSync(localePath, "utf8")) as {
        courseEditor: { publishedLessonOne: string; publishedLessonOther: string };
      };
      const actual = [0, 1, 2].map((count) =>
        (count === 1 ? locale.courseEditor.publishedLessonOne : locale.courseEditor.publishedLessonOther).replace(
          "{{count}}",
          String(count),
        ),
      );
      expect(actual).toEqual(expected);
    }
  });

  it("keeps detail locale switching and head alternates on the course's translated route", () => {
    const source = fs.readFileSync(COURSE_DETAIL_TEMPLATE_PATH, "utf8");

    expect(source).toMatch(/<EditorShell[\s\S]*?activeRoute="courses"/);
    expect(source).toContain("activeFile={`${course.data.course_slug}.md`}");
    expect(source).toContain("translationSlug={course.data.i18n}");
    expect(source).toContain('getUrlSegment(alternateLang, "courses")');
    expect(source).toContain("hasTargetContent={hasTargetContent}");
  });
});
