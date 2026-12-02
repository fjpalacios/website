import { describe, expect, it } from "vitest";

import { groupRecentCourseLessons, sortCourseLessonsByOrder } from "@/utils/courseLessons";

const courses = [
  {
    id: "node",
    collection: "courses" as const,
    data: { course_slug: "node", name: "Node.js", language: "es" as const },
  },
  {
    id: "other",
    collection: "courses" as const,
    data: { course_slug: "other", name: "Other", language: "es" as const },
  },
];

const lessons = [
  {
    id: "old",
    collection: "tutorials" as const,
    data: {
      title: "Older high order",
      post_slug: "old",
      excerpt: "Old",
      date: new Date("2024-01-01"),
      course: "node",
      order: 12,
      language: "es" as const,
      categories: ["development"],
    },
  },
  {
    id: "new",
    collection: "tutorials" as const,
    data: {
      title: "Newest",
      post_slug: "new",
      excerpt: "New",
      date: new Date("2025-03-01"),
      course: "node",
      order: 2,
      language: "es" as const,
      categories: ["development"],
    },
  },
  {
    id: "middle",
    collection: "tutorials" as const,
    data: {
      title: "Middle",
      post_slug: "middle",
      excerpt: "Middle",
      date: new Date("2025-02-01"),
      course: "node",
      order: 1,
      language: "es" as const,
      categories: ["development"],
    },
  },
  {
    id: "third",
    collection: "tutorials" as const,
    data: {
      title: "Third",
      post_slug: "third",
      excerpt: "Third",
      date: new Date("2025-01-01"),
      course: "node",
      order: 3,
      language: "es" as const,
      categories: ["development"],
    },
  },
  {
    id: "en",
    collection: "tutorials" as const,
    data: {
      title: "Wrong language",
      post_slug: "en",
      excerpt: "EN",
      date: new Date("2025-04-01"),
      course: "node",
      order: 4,
      language: "en" as const,
      categories: ["development"],
    },
  },
  {
    id: "other-lesson",
    collection: "tutorials" as const,
    data: {
      title: "Other course",
      post_slug: "other",
      excerpt: "Other",
      date: new Date("2025-04-01"),
      course: "other",
      order: 1,
      language: "es" as const,
      categories: ["development"],
    },
  },
];

describe("course lesson editorial ordering", () => {
  it("groups only matching-language lessons and selects the three newest by publication date", () => {
    const result = groupRecentCourseLessons(courses, lessons, "es");
    expect(
      result.map(({ course, tutorials: recent }) => [
        course.data.course_slug,
        recent.map(({ data }) => data.post_slug),
      ]),
    ).toEqual([
      ["node", ["new", "middle", "third"]],
      ["other", ["other"]],
    ]);
  });

  it("orders course detail lessons by numeric curriculum order, not publication date", () => {
    expect(
      sortCourseLessonsByOrder(lessons.filter(({ data }) => data.course === "node" && data.language === "es")).map(
        ({ data }) => data.post_slug,
      ),
    ).toEqual(["middle", "new", "third", "old"]);
  });
});
