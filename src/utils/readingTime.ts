export const WORDS_PER_MINUTE = 220;

/** Returns an editorial reading-time estimate, or undefined when no prose is present. */
export function estimateReadingTime(body: string | undefined): number | undefined {
  if (!body?.trim()) return undefined;

  const prose = body
    .replace(/^import\s+.+?;\s*$/gm, " ")
    .replace(/export\s+const\s+Synopsis\s*=\s*\(\)\s*=>\s*\([\s\S]*?\);/g, " ")
    .replace(/^\s*(```|~~~)[\s\S]*?^\s*\1.*$/gm, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_~>|]/g, " ");
  const wordCount = prose.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;

  return wordCount > 0 ? Math.ceil(wordCount / WORDS_PER_MINUTE) : undefined;
}
