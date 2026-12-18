import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Imagem Docker mínima (servidor Node standalone).
  output: "standalone",
  // Desligado de propósito: todas as telas leem o banco a cada requisição, então o cache não traz ganho.
  // Com Cache Components, notFound() em tempo de requisição responde HTTP 200, e o RF16 exige 404.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
