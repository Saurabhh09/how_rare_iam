import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["better-sqlite3"],
  // The OG/share renderer reads TTFs from public/fonts at request time; trace
  // them into the serverless bundle so the card never falls back to a system font.
  outputFileTracingIncludes: {
    "/results/[id]/share-card": ["./public/fonts/*.ttf"],
    "/results/[id]/opengraph-image": ["./public/fonts/*.ttf"],
  },
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["motion"],
  },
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
