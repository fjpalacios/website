import { CV_SKILL_GROUPS } from "@content/cv/skills";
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

describe("CV profile, locations and technologies", () => {
  it("leads with frontend architecture and performance in both languages", () => {
    expect(resumeEs.profile).toBe("Autodidacta. Arquitectura frontend y rendimiento web; automatizo lo demás.");
    expect(resumeEn.profile).toBe("Self-taught. Frontend architecture and web performance; I automate the rest.");
  });

  it("keeps a location or remote note on every job in both languages", () => {
    expect(resumeEs.experience.map((job) => job.location)).toEqual([
      "Madrid (remoto)",
      "Vigo (remoto)",
      "Valencia (remoto)",
      "Paterna",
      "Murcia (remoto)",
      "Buñol",
      "Castellón (remoto)",
    ]);
    expect(resumeEn.experience.map((job) => job.location)).toEqual([
      "Madrid (remote)",
      "Vigo (remote)",
      "Valencia (remote)",
      "Paterna",
      "Murcia (remote)",
      "Buñol",
      "Castellón (remote)",
    ]);
  });

  it("puts the current role's stack first in the technology groups", () => {
    expect(CV_SKILL_GROUPS.backend.slice(0, 3)).toEqual(["React", "Webpack", "Prebid"]);
    expect(CV_SKILL_GROUPS.infra[0]).toBe("New Relic");
    expect(CV_SKILL_GROUPS.infra).toContain("Terraform");
    expect(CV_SKILL_GROUPS.testing).toContain("Playwright");
  });
});

describe("UST nested roles", () => {
  it("keeps one company entry with the current role first in both languages", () => {
    const expected = [
      {
        resume: resumeEs,
        dates: "Dic 2024 - Presente",
        titles: ["Arquitectura Frontend", "Automatización y Plataformas"],
        roleDates: ["Feb 2026 - Presente", "Dic 2024 - Ene 2026"],
      },
      {
        resume: resumeEn,
        dates: "Dec 2024 - Present",
        titles: ["Frontend Architecture", "Automation & Platforms"],
        roleDates: ["Feb 2026 - Present", "Dec 2024 - Jan 2026"],
      },
    ];
    expected.forEach(({ resume, dates, titles, roleDates }) => {
      const [ust] = resume.experience;
      expect(ust.name).toBe("UST España & LATAM");
      expect(ust.dates).toBe(dates);
      expect(ust.roles?.map((role) => role.title)).toEqual(titles);
      expect(ust.roles?.map((role) => role.dates)).toEqual(roleDates);
      expect(ust.roles?.map((role) => role.current ?? false)).toEqual([true, false]);
    });
  });

  it("keeps the new role anonymised, unquantified and covering preloads and the Service Worker", () => {
    [resumeEs, resumeEn].forEach((resume) => {
      const [current] = resume.experience[0].roles ?? [];
      const text = `${current.desc} ${current.extendedDesc ?? ""}`;
      expect(text).toContain("preload");
      expect(text).toContain("Service Worker");
      expect(text).not.toMatch(/\b\d+\s*ms\b/i);
      expect(text).not.toMatch(/cámaras|chambers|escrutinio|scrutiny|simulacros|rehearsals/i);
      expect(text).not.toMatch(/seis controladores|six page controllers|dieciséis plantillas|sixteen templates/i);
    });
  });
});
