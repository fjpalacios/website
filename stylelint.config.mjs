/**
 * Stylelint for tokens.css and colocated component CSS. Legacy SCSS is
 * out of scope here; architecture tests cap its !important counts and
 * stylesheet imports instead.
 */
const literalLengthPattern = "/\\d(px|rem|em|ch)\\b/";

const colocatedComponentRules = {
  "fjp/own-block-only": true,
  "declaration-no-important": true,
  "color-no-hex": true,
  "function-disallowed-list": ["rgb", "rgba", "hsl", "hsla", "oklch", "oklab"],
  "at-rule-disallowed-list": ["import"],
  "selector-class-pattern": [
    "^([a-z][a-z0-9-]*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?|(is|has)-[a-z0-9-]+)$",
    { message: "Class names are flat BEM (block, block__element, block--modifier) or is-/has- states" },
  ],
  "declaration-property-value-disallowed-list": {
    "font-size": [literalLengthPattern],
    "line-height": ["/^\\d/"],
    "letter-spacing": ["/\\d/"],
    "/^(padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left)/": [literalLengthPattern],
    "/^(width|height|min-width|min-height|max-width|max-height|inline-size|block-size|min-inline-size|min-block-size|max-inline-size|max-block-size|flex-basis)/":
      [literalLengthPattern],
    "grid-template-columns": ["/\\d(px|ch)\\b/"],
    "/^(border|border-width|border-top|border-right|border-bottom|border-left|border-inline|border-block|outline|outline-offset|border-radius)/":
      ["/\\dpx\\b/"],
    "/^(transition|animation)/": ["/\\d+m?s\\b/"],
  },
  "media-feature-name-value-allowed-list": {
    "min-width": ["768px", "992px", "1200px"],
    "max-width": ["767px", "991px", "1199px"],
  },
  "block-no-empty": true,
  "declaration-block-no-duplicate-properties": true,
  "no-duplicate-selectors": true,
};

export default {
  plugins: ["./scripts/stylelint/component-rules.mjs"],
  rules: {},
  overrides: [
    {
      files: ["src/styles/tokens.css"],
      rules: {
        "fjp/layer-required": "tokens",
        "declaration-no-important": true,
        "at-rule-disallowed-list": ["import"],
        "block-no-empty": true,
        "declaration-block-no-duplicate-properties": true,
      },
    },
    {
      files: ["src/styles/base.css"],
      rules: {
        "fjp/layer-required": "base",
        "color-no-hex": true,
        "at-rule-disallowed-list": ["import"],
        "block-no-empty": true,
        "declaration-block-no-duplicate-properties": true,
      },
    },
    {
      files: ["src/components/atoms/**/*.css"],
      rules: {
        ...colocatedComponentRules,
        "fjp/layer-required": "atoms",
        "selector-max-combinators": 0,
        "selector-max-specificity": "0,2,1",
      },
    },
    {
      files: ["src/components/molecules/**/*.css"],
      rules: {
        ...colocatedComponentRules,
        "fjp/layer-required": "molecules",
        "selector-max-combinators": 0,
        "selector-max-specificity": "0,2,1",
      },
    },
    {
      files: ["src/components/organisms/**/*.css"],
      rules: {
        ...colocatedComponentRules,
        "fjp/layer-required": "organisms",
        "selector-max-specificity": "0,2,2",
      },
    },
    {
      // Pagefind renders its own DOM with an unlayered stylesheet, so
      // this one organism may select its classes and use counted
      // !important declarations; architecture tests cap the count.
      files: ["src/components/organisms/search-modal/search-modal.css"],
      rules: {
        ...colocatedComponentRules,
        "fjp/layer-required": "organisms",
        "declaration-no-important": null,
        "selector-max-specificity": "0,2,2",
      },
    },
    {
      files: ["src/templates/**/*.css"],
      rules: {
        ...colocatedComponentRules,
        "fjp/layer-required": "templates",
        "selector-max-specificity": "0,2,2",
      },
    },
  ],
};
