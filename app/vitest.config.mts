import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const caminho = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": caminho("./src"),
      // "server-only" lança erro fora do servidor Next; nos testes ele vira um módulo vazio.
      "server-only": caminho("./tests/apoio/server-only-vazio.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    setupFiles: ["./tests/apoio/ambiente.ts"],
  },
});
