import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules", "out", ".next"] },
  ...tseslint.configs.recommended,
  {
    // Lighting maths must stay pure: no network, database or React.
    files: ["src/lib/lighting/**"],
    rules: {
      "no-restricted-globals": ["error", "fetch", "process"],
      "no-restricted-imports": ["error", { patterns: ["react*", "next*", "@supabase/*", "node:*", "../ai/*"] }],
    },
  },
);
