import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import jsxA11y from "eslint-plugin-jsx-a11y";
import sonarjs from "eslint-plugin-sonarjs";

const qualityRules = {
  complexity: ["error", 20],
  "max-depth": ["error", 4],
  "max-params": ["error", 6],
  "max-lines": ["error", { max: 500, skipBlankLines: true, skipComments: true }],
  "max-lines-per-function": ["error", { max: 150, skipBlankLines: true, skipComments: true }],
  "no-nested-ternary": "error",
  curly: ["error", "multi-line"],
  eqeqeq: ["error", "always"],
  "no-console": ["error", { allow: ["warn", "error"] }],
  "no-warning-comments": ["error", { terms: ["todo", "fixme", "xxx"] }],
  "sonarjs/cognitive-complexity": ["error", 15],
  "@typescript-eslint/no-non-null-assertion": "error",
  "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
  "@typescript-eslint/no-explicit-any": "error",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  sonarjs.configs.recommended,
  { rules: jsxA11y.flatConfigs.strict.rules },
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  { files: ["**/*.{ts,tsx,mts}"], rules: qualityRules },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "public/vendor/**",
  ]),
]);
