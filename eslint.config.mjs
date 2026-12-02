import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Regla de dependencia de Clean Architecture: las capas internas no importan capas externas.
const capasExternas = (capas) =>
  capas.flatMap((c) => [`@/${c}`, `@/${c}/**`, `**/${c}/**`, `../${c}`, `../../${c}`]);
const frameworks = ["next", "next/**", "react", "react/**", "react-dom"];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: [...capasExternas(["application", "adapters", "infrastructure", "app"]), ...frameworks],
          message: "CAPA 1 (domain) no puede depender de capas externas ni de frameworks." }],
      }],
    },
  },
  {
    files: ["src/application/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: [...capasExternas(["adapters", "infrastructure", "app"]), ...frameworks],
          message: "CAPA 2 (application) solo puede depender de domain y de sus propios puertos." }],
      }],
    },
  },
  {
    files: ["src/adapters/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: [...capasExternas(["infrastructure", "app"]), ...frameworks],
          message: "CAPA 3 (adapters) no puede depender de infraestructura ni de Next.js." }],
      }],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
