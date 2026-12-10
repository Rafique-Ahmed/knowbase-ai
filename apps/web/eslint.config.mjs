import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import oxlint from "eslint-plugin-oxlint";

export default [
  ...nextVitals,
  ...nextTypescript,
  ...oxlint.configs["flat/recommended"],
];
