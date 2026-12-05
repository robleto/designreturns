import type { NextConfig } from "next";

// Static export: `next build` writes plain HTML/CSS/JS to ./out, which Netlify
// serves as-is. Cache Components and Partial Prefetching are not supported with
// static export, so they stay off.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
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
