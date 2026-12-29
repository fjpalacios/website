import type { LanguageKey } from "@/config/languages";

export function formatPublicationDate(date: Date, lang: LanguageKey): string {
  return new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
