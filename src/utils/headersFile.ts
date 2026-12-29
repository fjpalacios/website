/**
 * The subset of Cloudflare Pages' _headers format this project uses:
 * a path pattern on its own line, then its headers indented below it.
 * scripts/serve-dist.ts serves the built site with these rules applied
 * so checks exercise the same headers production answers with.
 */
export interface HeadersRule {
  pattern: string;
  headers: Record<string, string>;
}

export function parseHeadersFile(text: string): HeadersRule[] {
  const rules: HeadersRule[] = [];
  let current: HeadersRule | null = null;
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = { pattern: line.trim(), headers: {} };
      rules.push(current);
      continue;
    }
    const separator = line.indexOf(":");
    if (current && separator > 0) {
      current.headers[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
    }
  }
  return rules;
}

function patternMatches(pattern: string, path: string): boolean {
  if (pattern === "*" || pattern === "/*") return true;
  if (pattern.endsWith("/*")) return path.startsWith(pattern.slice(0, -1));
  if (pattern.includes("*")) {
    const source = pattern
      .split("*")
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    return new RegExp(`^${source}$`).test(path);
  }
  return pattern === path;
}

/** Every matching block applies, in file order; a later block wins per header. */
export function headersForPath(rules: HeadersRule[], path: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const rule of rules) {
    if (patternMatches(rule.pattern, path)) Object.assign(headers, rule.headers);
  }
  return headers;
}
