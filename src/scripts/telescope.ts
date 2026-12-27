/**
 * Telescope selection arithmetic for the search dialog. It lives
 * apart from the shell jokes so the dialog bundle inlines it instead
 * of pulling a shared chunk onto every page.
 */
export function nextTelescopeIndex(current: number, total: number, delta: 1 | -1): number {
  if (total <= 0) return -1;
  if (current < 0 || current >= total) return delta > 0 ? 0 : total - 1;
  return (current + delta + total) % total;
}

/**
 * Which keys travel the results. Ctrl-n/Ctrl-p are the Telescope
 * defaults in Vim, but the browser owns them here (new window,
 * print), so the pair that survives is Ctrl-j/Ctrl-k beside the
 * arrows; plain j/k stay search text while the prompt has focus.
 */
export function telescopeKeyDelta(key: string, ctrlKey: boolean): 1 | -1 | 0 {
  const lower = key.toLowerCase();
  if (key === "ArrowDown" || (ctrlKey && lower === "j")) return 1;
  if (key === "ArrowUp" || (ctrlKey && lower === "k")) return -1;
  return 0;
}

export function telescopeCounter(current: number, total: number): string {
  return total <= 0 || current < 0 ? `0/${Math.max(total, 0)}` : `${current + 1}/${total}`;
}
