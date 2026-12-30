import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([
    ".next/**",
    "out/**","test-results/**","playwright-report/**",".studio-backups/**",
    "next-env.d.ts",
    "public/pdfjs/**",
    "public/reader-assets/**",
    ".npm-cache/**",
    "gitdata-test/**"
  ])
]);