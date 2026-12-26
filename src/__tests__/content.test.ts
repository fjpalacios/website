import { about as aboutEn } from "@content/en/about";
import { contact as contactEn } from "@content/en/contact";
import { resume as resumeEn } from "@content/en/resume";
import { about as aboutEs } from "@content/es/about";
import { contact as contactEs } from "@content/es/contact";
import { resume as resumeEs } from "@content/es/resume";
import { describe, it, expect } from "vitest";

const resumes = [resumeEs, resumeEn];
const contacts = [contactEs, contactEn];

describe("Contact content", () => {
  it("links every non-empty contact entry through an allowed URL scheme", () => {
    // Stricter than contact.test.ts's startsWith("http") check, which accepts "httpx://".
    contacts.forEach((contact) => {
      contact.forEach(({ link }) => {
        if (link) {
          expect(link).toMatch(/^(https?:\/\/|mailto:|tel:)/);
        }
      });
    });
  });
});

describe("Bilingual resume and about content", () => {
  it("publishes a non-empty introduction for every language", () => {
    [resumeEs, resumeEn, aboutEs, aboutEn].forEach(({ me }) => {
      expect(me.trim().length).toBeGreaterThan(0);
    });
  });

  it("publishes a non-empty networking history for every language", () => {
    [aboutEs, aboutEn].forEach(({ internet }) => {
      expect(internet.trim().length).toBeGreaterThan(0);
    });
  });

  it("keeps the same resume sections in both languages", () => {
    expect(Object.keys(resumeEs).sort()).toEqual(Object.keys(resumeEn).sort());
  });

  it("dates every resume entry", () => {
    resumes.forEach((resume) => {
      [...resume.experience, ...resume.education].forEach(({ dates }) => {
        expect(dates.trim().length).toBeGreaterThan(0);
      });
    });
  });

  it("links every specified resume URL over HTTP or HTTPS", () => {
    resumes.forEach((resume) => {
      [...resume.experience, ...resume.education].forEach(({ url }) => {
        if (url) {
          expect(url).toMatch(/^https?:\/\//);
        }
      });
    });
  });

  it("lists at least one language for every project", () => {
    resumes.forEach((resume) => {
      resume.projects.forEach(({ languages }) => {
        expect(languages.length).toBeGreaterThan(0);
      });
    });
  });
});
