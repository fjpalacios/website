import type { Page } from "@playwright/test";

export type JsonLdObject = Record<string, unknown>;

export async function readJsonLdSchemas(page: Page): Promise<JsonLdObject[]> {
  const scripts = await page.locator('script[type="application/ld+json"]').all();
  const schemas: JsonLdObject[] = [];

  for (const script of scripts) {
    const content = await script.textContent();
    const schema = JSON.parse(content ?? "") as JsonLdObject;
    const graph = schema["@graph"];
    if (Array.isArray(graph)) {
      for (const node of graph as JsonLdObject[]) {
        schemas.push(
          node["@context"] === undefined && schema["@context"] !== undefined
            ? { ...node, "@context": schema["@context"] }
            : node,
        );
      }
    } else {
      schemas.push(schema);
    }
  }

  return schemas;
}
