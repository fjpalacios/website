/**
 * Process synopsis markdown to HTML
 * Handles markdown formatting in book synopsis fields
 */

import { marked, type Tokens } from "marked";

import { escapeHtml, isSafeUrl } from "@/utils/safeUrl";

/**
 * Convert synopsis markdown to HTML
 * - Converts _text_ to <em>text</em>
 * - Converts **text** to <strong>text</strong>
 * - Converts \\n to <br> (literal newlines from YAML)
 * - Converts \\n\\n to paragraph breaks
 * - Handles other markdown syntax
 *
 * @param synopsis - Raw synopsis string from YAML frontmatter
 * @returns HTML string ready for rendering
 */
export function processSynopsis(synopsis: string): string {
  if (!synopsis) return "";

  // Replace literal \\n from YAML with actual newlines
  const withNewlines = synopsis.replace(/\\n/g, "\n");

  // Configure marked to admit only exact, attribute-free formatting tags.
  // The consumer inserts this HTML with set:html, so all other raw HTML must
  // remain escaped (CodeQL alert #9).
  const renderer = new marked.Renderer();
  renderer.html = ({ raw }) => {
    if (/^<\/?(?:em|strong|i|b|br)>$/i.test(raw)) {
      return raw.toLowerCase();
    }

    const paragraph = raw.match(/^<p>([\s\S]*)<\/p>$/i);
    if (paragraph && !/[<>]/.test(paragraph[1])) {
      return `<p>${escapeHtml(paragraph[1])}</p>`;
    }

    return escapeHtml(raw);
  };
  renderer.link = ({ href, title, tokens }: Tokens.Link): string => {
    const text = renderer.parser.parseInline(tokens);

    if (!isSafeUrl(href)) {
      return text;
    }

    const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
    return `<a href="${escapeHtml(href)}"${titleAttribute}>${text}</a>`;
  };

  // Parse markdown to HTML
  const html = marked.parse(withNewlines, {
    async: false,
    breaks: true,
    gfm: true,
    renderer,
  }) as string;

  // Return trimmed HTML (keep multiple <p> tags for multi-paragraph synopsis)
  return html.trim();
}
