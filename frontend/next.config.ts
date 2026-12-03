import type { NextConfig } from "next";

// Wails embeds frontend/out into the Go binary, so the UI is a fully static
// export: no server features (API routes, server actions, image optimization).
// cacheComponents/partialPrefetching are unsupported with output: "export".
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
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
