import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["playwright-report/", "test-results/"] },
  js.configs.recommended,
  {
    files: ["public/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    // Tests run in Node, but the code they send to the page uses browser globals.
    files: ["tests/**/*.js", "*.config.js"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
