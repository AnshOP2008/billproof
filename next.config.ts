import type { NextConfig } from "next";
import { API_HEADERS, buildPageHeaders } from "./src/lib/security/headers";

const isDevelopment = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    sri: { algorithm: "sha256" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  headers() {
    return Promise.resolve([
      { source: "/:path*", headers: [...buildPageHeaders(isDevelopment)] },
      { source: "/api/:path*", headers: [...API_HEADERS] },
    ]);
  },
};

export default nextConfig;
