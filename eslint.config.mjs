import next from "eslint-config-next";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...next,
  ...nextTypescript,
  {
    ignores: [".next/**", "node_modules/**", "internal/**", "next-env.d.ts", "test-results/**", "playwright-report/**"],
  },
];

export default config;
