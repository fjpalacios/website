import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// A tutorial names its course in the `course` frontmatter field, and the
// build resolves that name by exact equality against the `course_slug` of
// the courses in the tutorial's own language (TutorialsDetailPage loads
// the courses with getCollectionByLanguage before finding). A value that
// matches nothing — one wrong character is enough — resolves to
// undefined and degrades in silence: the lesson renders with no course
// link, is missing from the course index and loses its sibling
// navigation, while the schema (a plain optional string) and the build
// both stay green. This test is the only place that resolution is
// checked, so every declared course has to resolve here.
const COURSES_DIR = join(process.cwd(), "src/content/courses");
const TUTORIALS_DIR = join(process.cwd(), "src/content/tutorials");

interface CourseEntry {
  courseSlug: string;
  language: string;
}

interface TutorialCourseReference {
  file: string;
  language: string;
  course?: string;
}

/**
 * The course references no same-language course can resolve. Each
 * violation names the file and the offending value, so the failure
 * points at the frontmatter line to fix instead of a count.
 */
function findUnresolvedCourseReferences(tutorials: TutorialCourseReference[], courses: CourseEntry[]): string[] {
  return tutorials.flatMap((tutorial) => {
    if (!tutorial.course) return [];
    const resolves = courses.some(
      (course) => course.language === tutorial.language && course.courseSlug === tutorial.course,
    );
    if (resolves) return [];
    return [
      `${tutorial.file}: course "${tutorial.course}" does not match the course_slug of any "${tutorial.language}" course`,
    ];
  });
}

/**
 * The `language` and `course` fields of an MDX frontmatter block. Only
 * the two fields this check reads are extracted; the content schema
 * already owns the shape of the rest.
 */
function extractCourseReference(file: string, content: string): TutorialCourseReference {
  const frontmatter = content.match(/^---\n([\s\S]*?)\n---/);
  const fields = new Map<string, string>();
  if (frontmatter) {
    for (const line of frontmatter[1].split("\n")) {
      const field = line.match(/^(\w+):\s*"([^"]*)"\s*$/);
      if (field) fields.set(field[1], field[2]);
    }
  }
  return { file, language: fields.get("language") ?? "", course: fields.get("course") };
}

function loadCourses(): CourseEntry[] {
  return readdirSync(COURSES_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => {
      const parsed = JSON.parse(readFileSync(join(COURSES_DIR, file), "utf-8")) as {
        course_slug: string;
        language: string;
      };
      return { courseSlug: parsed.course_slug, language: parsed.language };
    });
}

function loadTutorialReferences(): TutorialCourseReference[] {
  return readdirSync(TUTORIALS_DIR)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => extractCourseReference(file, readFileSync(join(TUTORIALS_DIR, file), "utf-8")));
}

describe("tutorial course references", () => {
  const courses: CourseEntry[] = [
    { courseSlug: "html-semantico-y-accesible-desde-cero", language: "es" },
    { courseSlug: "semantic-accessible-html-from-scratch", language: "en" },
  ];

  it("resolves a course declared with the exact slug of a same-language course", () => {
    const tutorials = [
      { file: "estructura.mdx", language: "es", course: "html-semantico-y-accesible-desde-cero" },
      { file: "structure.mdx", language: "en", course: "semantic-accessible-html-from-scratch" },
    ];
    expect(findUnresolvedCourseReferences(tutorials, courses)).toEqual([]);
  });

  it("ignores tutorials that declare no course", () => {
    const tutorials = [{ file: "standalone.mdx", language: "es" }];
    expect(findUnresolvedCourseReferences(tutorials, courses)).toEqual([]);
  });

  it("flags a value that differs from the slug by a single accented character", () => {
    const tutorials = [{ file: "estructura.mdx", language: "es", course: "html-semántico-y-accesible-desde-cero" }];
    expect(findUnresolvedCourseReferences(tutorials, courses)).toEqual([
      'estructura.mdx: course "html-semántico-y-accesible-desde-cero" does not match the course_slug of any "es" course',
    ]);
  });

  it("flags a slug that only exists in the other language", () => {
    const tutorials = [{ file: "estructura.mdx", language: "es", course: "semantic-accessible-html-from-scratch" }];
    expect(findUnresolvedCourseReferences(tutorials, courses)).toHaveLength(1);
  });

  it("reports every unresolved reference, not just the first", () => {
    const tutorials = [
      { file: "one.mdx", language: "es", course: "missing-one" },
      { file: "two.mdx", language: "en", course: "missing-two" },
    ];
    expect(findUnresolvedCourseReferences(tutorials, courses)).toHaveLength(2);
  });

  it("every course declared by a published tutorial resolves to a course in its language", () => {
    const allCourses = loadCourses();
    const tutorials = loadTutorialReferences();
    // Empty listings would pass vacuously and prove nothing.
    expect(allCourses.length).toBeGreaterThan(0);
    expect(tutorials.filter((tutorial) => tutorial.course).length).toBeGreaterThan(0);

    expect(findUnresolvedCourseReferences(tutorials, allCourses)).toEqual([]);
  });
});
