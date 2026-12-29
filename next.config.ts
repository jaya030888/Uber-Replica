import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    DATA_MODE: process.env.DATA_MODE ?? "demo",
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
