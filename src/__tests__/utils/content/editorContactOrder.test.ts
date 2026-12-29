import { orderEditorContacts } from "@utils/content/contact";
import { describe, expect, it } from "vitest";

import type { ContactItem } from "@/types/content";

const item = (icon: ContactItem["icon"]): ContactItem => ({
  name: icon,
  link: `https://example.com/${icon}`,
  icon,
  text: icon,
});

describe("orderEditorContacts", () => {
  it("orders present contact IDs by the editor sequence and omits absent IDs", () => {
    const input = [item("linkedin"), item("mail"), item("github"), item("x"), item("map-pin"), item("phone")];

    expect(orderEditorContacts(input).map(({ icon }) => icon)).toEqual([
      "map-pin",
      "mail",
      "phone",
      "github",
      "linkedin",
      "x",
    ]);
  });

  it("does not mutate the input", () => {
    const input = [item("linkedin"), item("map-pin"), item("mail")];
    const original = [...input];

    orderEditorContacts(input);

    expect(input).toEqual(original);
  });
});
