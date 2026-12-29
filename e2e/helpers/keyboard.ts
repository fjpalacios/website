import type { Page } from "@playwright/test";

/**
 * Physical keyboard sequences. A real keyboard sends a modifier's
 * own keydown before the key it modifies and its keyup after, and
 * the editor's sequence handling is built to survive exactly that —
 * a Shift keydown landing between z and M must not cancel the
 * pending z. A Playwright chord ("Shift+M") does not promise that
 * event shape, so a spec that means a physical sequence says so
 * through these helpers instead of hand-rolling the down/up pairs.
 */

/** Holds a modifier down for the duration of `run`, like a finger would. */
export async function withModifierHeld(page: Page, modifier: string, run: () => Promise<void>): Promise<void> {
  await page.keyboard.down(modifier);
  try {
    await run();
  } finally {
    await page.keyboard.up(modifier);
  }
}

/** One shifted key the physical way: Shift down, the key's press, Shift up. */
export async function pressShifted(page: Page, key: string): Promise<void> {
  await withModifierHeld(page, "Shift", async () => {
    await page.keyboard.press(key);
  });
}

/**
 * A shifted key through its repeats: the key goes down `times` times
 * under one held Shift and comes up once, the way a finger resting
 * on both keys autorepeats.
 */
export async function repeatShiftedKey(page: Page, key: string, times = 2): Promise<void> {
  await withModifierHeld(page, "Shift", async () => {
    for (let i = 0; i < times; i += 1) await page.keyboard.down(key);
    await page.keyboard.up(key);
  });
}
