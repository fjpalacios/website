#!/usr/bin/env node
/**
 * Print the CV to one-page A4 PDFs, one per language.
 *
 * The sheet is laid out from the page box, not the screen, so the browser's
 * settings (minimum font size, tab zoom, remembered margins) cannot distort it:
 * Chromium is driven directly with `preferCSSPageSize`, which honours the
 * `@page { size: A4; margin: 0 }` declared by the CV stylesheet.
 *
 * Usage:
 *   bun run cv:pdf                 # writes ./cv-output/cv-es.pdf and cv-en.pdf
 *   bun run cv:pdf --out ~/Downloads
 *
 * Requires a running server (bun run dev or bun run preview). Set CV_BASE_URL to
 * point somewhere else.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { chromium } from "playwright";

const LANGUAGES = ["es", "en"];
const A4_WIDTH_PX = Math.round((210 * 96) / 25.4);
const A4_HEIGHT_PX = (297 * 96) / 25.4;
const ONE_PAGE_MM = 297;
const BASE_URL = process.env.CV_BASE_URL ?? "http://localhost:4321";

// Playwright's own browser first, then whatever Chromium-family binary the
// machine already has, so this works without downloading anything.
const SYSTEM_BROWSERS = [
  "/usr/sbin/chromium",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/google-chrome",
  "/usr/sbin/brave",
  "/usr/bin/brave-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

function outputDir() {
  const index = process.argv.indexOf("--out");
  if (index === -1) return resolve("cv-output");

  const raw = process.argv[index + 1];
  if (!raw) throw new Error("--out needs a directory");
  return raw.startsWith("~") ? join(homedir(), raw.slice(1)) : resolve(raw);
}

async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch {
    // Playwright's pinned revision is not installed; fall back to the system.
  }

  for (const executablePath of SYSTEM_BROWSERS) {
    if (!existsSync(executablePath)) continue;
    try {
      return await chromium.launch({ executablePath });
    } catch {
      continue;
    }
  }

  throw new Error("No Chromium found. Run `bunx playwright install chromium`, or install Chromium/Brave.");
}

function countPdfPages(file, pdf) {
  try {
    const out = execFileSync("pdfinfo", [file], { encoding: "utf8" });
    const pages = /^Pages:\s+(\d+)/m.exec(out);
    if (pages) return Number(pages[1]);
  } catch {
    // No poppler; fall back to reading the page tree root.
  }

  const count = /\/Count\s+(\d+)/.exec(pdf.toString("latin1"));
  return count ? Number(count[1]) : null;
}

async function printLanguage(browser, lang, dir) {
  const url = `${BASE_URL}/${lang}/cv`;
  const page = await browser.newPage({
    viewport: { width: A4_WIDTH_PX, height: Math.round(A4_HEIGHT_PX) },
  });

  try {
    const response = await page.goto(url, { waitUntil: "networkidle" });
    if (!response?.ok()) {
      throw new Error(`${url} responded ${response?.status() ?? "nothing"}`);
    }

    // Wait for the CV's preloaded monospace font before measuring and printing.
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ media: "print" });

    const cardMm = await page
      .locator(".cv__card")
      .evaluate((card) => +((card.getBoundingClientRect().height * 25.4) / 96).toFixed(1));

    if (cardMm > ONE_PAGE_MM) {
      throw new Error(
        `${url} needs ${cardMm}mm of sheet: trim content or lower the print root font-size (docs/cv-print.md)`,
      );
    }

    const file = join(dir, `cv-${lang}.pdf`);
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
    writeFileSync(file, pdf);

    const pages = countPdfPages(file, pdf);
    if (pages !== null && pages !== 1) {
      throw new Error(`${file} came out with ${pages} pages`);
    }

    console.log(`✓ ${file} — ${cardMm}mm of 297mm, ${pages ?? "?"} page`);
  } finally {
    await page.close();
  }
}

const dir = outputDir();
mkdirSync(dir, { recursive: true });

const browser = await launchBrowser();
try {
  for (const lang of LANGUAGES) {
    await printLanguage(browser, lang, dir);
  }
} finally {
  await browser.close();
}
