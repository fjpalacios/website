/**
 * The component's BEM block is its file name: rating.css owns the
 * rating block. The layer order statement belongs to the document
 * head only, never to a component stylesheet.
 */
import stylelint from "stylelint";

const { createPlugin, utils } = stylelint;

const ownBlockRuleName = "fjp/own-block-only";
const ownBlockMessages = utils.ruleMessages(ownBlockRuleName, {
  foreignClass: (name, block) => `Selector class "${name}" does not belong to this component's block "${block}"`,
  foreignProperty: (name, block) => `Custom property "${name}" must be prefixed with this component's block "${block}"`,
});

const proseForeignClasses = new Set([
  "code-toolbar",
  "code-language-label",
  "code-copy-button",
  "code-copy-button__icon",
  "copied",
  "code-copy-label",
  "code-fold-button",
]);

function ownBlockOnly(primary) {
  return (root, result) => {
    if (!primary) return;
    const file = root.source?.input?.file ?? "";
    const block = (file.split("/").pop() ?? "").replace(/\.(css|scss)$/, "");
    if (!block || block === "tokens") return;
    root.walkRules((rule) => {
      const selector = rule.selector.replace(/"[^"]*"|'[^']*'/g, "").replace(/\[[^\]]*\]/g, "");
      for (const match of selector.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) {
        const name = match[1];
        const own = name === block || name.startsWith(`${block}__`) || name.startsWith(`${block}--`);
        // Pagefind's generated DOM is third-party markup the search
        // modal must skin, and the injected code toolbar is generated
        // markup the prose organism must skin; highlighted code
        // itself is selected by data attributes, so no other foreign
        // block gets this pass.
        const thirdParty =
          (block === "search-modal" && (name === "pagefind-ui" || name.startsWith("pagefind-ui__"))) ||
          (block === "prose" && proseForeignClasses.has(name));
        const state = /^(?:is|has)-[a-z0-9-]+$/.test(name);
        if (!own && !state && !thirdParty) {
          utils.report({
            message: ownBlockMessages.foreignClass(name, block),
            node: rule,
            result,
            ruleName: ownBlockRuleName,
          });
        }
      }
    });
    root.walkDecls((decl) => {
      const thirdPartyProperty = block === "search-modal" && decl.prop.startsWith("--pagefind-ui-");
      if (decl.prop.startsWith("--") && !decl.prop.startsWith(`--${block}-`) && !thirdPartyProperty) {
        utils.report({
          message: ownBlockMessages.foreignProperty(decl.prop, block),
          node: decl,
          result,
          ruleName: ownBlockRuleName,
        });
      }
    });
  };
}
ownBlockOnly.ruleName = ownBlockRuleName;
ownBlockOnly.messages = ownBlockMessages;

const layerRuleName = "fjp/layer-required";
const layerMessages = utils.ruleMessages(layerRuleName, {
  outside: (layer) => `Rules must live inside "@layer ${layer} { ... }"`,
  orderStatement: () => "The @layer order statement is declared once, in src/styles/tokens.css",
  missing: (layer) => `Stylesheet must wrap its rules in "@layer ${layer} { ... }"`,
});

function layerRequired(primary) {
  return (root, result) => {
    if (!primary) return;
    const file = root.source?.input?.file ?? "";
    const isTokens = file.endsWith("src/styles/tokens.css");
    let found = false;
    root.each((node) => {
      if (node.type === "comment") return;
      // @page is document geometry, not a component rule, and cannot
      // participate in the cascade layers.
      if (node.type === "atrule" && node.name === "page") return;
      if (node.type === "atrule" && node.name === "layer") {
        if (node.params.includes(",")) {
          if (!isTokens) {
            utils.report({ message: layerMessages.orderStatement(), node, result, ruleName: layerRuleName });
          }
          return;
        }
        if (node.params.trim() === primary && node.nodes) {
          found = true;
          return;
        }
      }
      utils.report({ message: layerMessages.outside(primary), node, result, ruleName: layerRuleName });
    });
    if (!found) {
      utils.report({
        message: layerMessages.missing(primary),
        node: root.first ?? root,
        result,
        ruleName: layerRuleName,
      });
    }
  };
}
layerRequired.ruleName = layerRuleName;
layerRequired.messages = layerMessages;

export default [createPlugin(ownBlockRuleName, ownBlockOnly), createPlugin(layerRuleName, layerRequired)];
