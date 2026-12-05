import type { NextConfig } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";

if (!existsSync(join(process.cwd(), "public", "brand", "stickers", "manifest.json"))) {
  throw new Error("Brand assets are missing. Run: npm run brand");
}

const nextConfig: NextConfig = {
  agentRules: false,
  images: { formats: ["image/avif", "image/webp"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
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
