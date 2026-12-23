import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default [
  { ignores: ["node_modules", "out", ".next", ".netlify", "supabase", "next-env.d.ts", "test-results", "playwright-report"] },
  ...next,
  ...typescript,
  {
    // Lighting maths must stay pure: no network, database or React.
    files: ["src/lib/lighting/**"],
    rules: {
      "no-restricted-globals": ["error", "fetch", "process"],
      "no-restricted-imports": ["error", { patterns: ["react*", "next*", "@supabase/*", "node:*", "../ai/*"] }],
    },
  },
];
