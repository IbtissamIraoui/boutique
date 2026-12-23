import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: { AUTH_SECRET: "test-secret-test-secret-test-secret-123" },
    reporters: ["default", "junit"],
    outputFile: { junit: "reports/junit.xml" },
    coverage: {
      provider: "v8",
      // lcov : importé par SonarQube (sonar.javascript.lcov.reportPaths) ; text-summary : lisible dans Jenkins.
      reporter: ["text", "text-summary", "lcov"],
      reportsDirectory: "coverage",
      include: ["lib/**/*.ts", "app/api/**/*.ts", "middleware.ts"],
    },
  },
});
