import type { NextConfig } from "next";

// Extra hostnames allowed to load dev-only assets (HMR, dev chunks) when the
// dev server is opened by IP from another device on the network. Machine
// specific, so it comes from .env (DEV_ALLOWED_ORIGINS="192.168.0.10,...").
// Dev only: `next start` serves any host without this list.
const allowedDevOrigins = (process.env.DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins,
  cacheComponents: true,
  experimental: {
    serverActions: {
      // Product form uploads up to 3 images of 2 MB each (default limit: 1 MB).
      bodySizeLimit: "7mb",
    },
  },
  partialPrefetching: true,
  // PDFKit loads its font metric files from disk at runtime; bundling breaks
  // those paths, so it is required natively by Node instead.
  serverExternalPackages: ["pdfkit"],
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
