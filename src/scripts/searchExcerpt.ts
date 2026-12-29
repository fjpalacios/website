/**
 * Pagefind excerpts open with whatever the index saw first: the
 * breadcrumb's current title, the meta title and the h1 repeat the
 * result title before the prose starts. Dropping leading fragments
 * that are the title (or a piece of it) leaves the excerpt saying
 * something the title did not. Pagefind's own `processResult` hook
 * is the seam, so the index and the ranking stay untouched.
 */
const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// Repeated until stable: one pass can reassemble a tag out of
// nested brackets, and the fragment match must see plain text only.
const plainText = (html: string): string => {
  let text = html;
  let previous: string;
  do {
    previous = text;
    text = text.replace(/<[^>]*>/g, "");
  } while (text !== previous);
  return text;
};

/** Removes the first `count` text characters, keeping markup intact. */
const dropTextPrefix = (html: string, count: number): string => {
  let remaining = count;
  let output = "";
  let index = 0;
  while (index < html.length && remaining > 0) {
    if (html[index] === "<") {
      const end = html.indexOf(">", index);
      if (end === -1) break;
      index = end + 1;
      continue;
    }
    index += 1;
    remaining -= 1;
  }
  output = html.slice(index).replace(/^(?:<\/mark>|\s)+/, "");
  return output;
};

export const stripTitleFromExcerpt = (excerpt: string, title: string): string => {
  const normalizedTitle = normalize(title);
  if (!normalizedTitle) return excerpt;
  let result = excerpt;
  for (;;) {
    const plain = plainText(result).trimStart();
    const boundary = plain.indexOf(". ");
    if (boundary === -1) return result;
    const fragment = normalize(plain.slice(0, boundary));
    if (!fragment || !(normalizedTitle.includes(fragment) || fragment.includes(normalizedTitle))) return result;
    const dropped = dropTextPrefix(result.trimStart(), boundary + 2);
    if (!plainText(dropped).trim()) return result;
    result = dropped;
  }
};
