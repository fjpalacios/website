import { halfScrollAmount, resolveGfFile } from "@scripts/editorShortcuts";
import { describe, expect, it } from "vitest";

describe("halfScrollAmount", () => {
  it("is half the visible height, rounded down and never zero", () => {
    expect(halfScrollAmount(800)).toBe(400);
    expect(halfScrollAmount(801)).toBe(400);
    expect(halfScrollAmount(1)).toBe(1);
  });
});

describe("resolveGfFile", () => {
  const files = [
    { file: "inicio.md", href: "/es/" },
    { file: "libros.md", href: "/es/libros" },
  ];

  it("opens the buffer a full .md name under the cursor names", () => {
    expect(resolveGfFile("libros.md", files)).toBe("/es/libros");
    expect(resolveGfFile("  libros.md  ", files)).toBe("/es/libros");
  });

  it("refuses partial names and files the site does not have", () => {
    expect(resolveGfFile("libros", files)).toBeNull();
    expect(resolveGfFile("no-existe.md", files)).toBeNull();
    expect(resolveGfFile("", files)).toBeNull();
  });
});
