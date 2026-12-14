import type { LanguageKey } from "@/config/languages";
import { formatPublicationDate } from "@/utils/publicationDates";

export function getPublicationDateDisplay(
  date: Date,
  lang: LanguageKey,
): { visual: string; datetime: string; aria: string } {
  return {
    visual: formatPublicationDate(date, lang),
    datetime: date.toISOString().split("T")[0],
    aria: date.toLocaleDateString(lang === "es" ? "es-ES" : "en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
  };
}
